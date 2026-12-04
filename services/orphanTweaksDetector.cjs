// services/orphanTweaksDetector.cjs
// Detector de "tweaks huerfanos" en KubeJS.
// Cruza todos los IDs usados en kubejs/ (registro de tweaks, scripts .js y tablas/recetas .json)
// contra los namespaces e IDs reales extraidos por scanModIds desde la carpeta mods/.

const fs = require('fs/promises');
const path = require('path');
const sec = require('./security.cjs');
const { scanModIds } = require('./modIdScanner.cjs');
const tweaksManager = require('./tweaksManager.cjs');

const SYSTEM_NAMESPACES = new Set([
  'minecraft', 'forge', 'neoforge', 'c', 'fabric', 'quilt', 'kubejs', 'realms',
]);

const IGNORED_URI_SCHEMES = new Set([
  'http', 'https', 'file', 'ws', 'wss', 'ftp', 'mailto', 'data', 'javascript', 'node', 'about', 'chrome',
]);

// Subcarpetas internas de KubeJS que contienen caches, documentacion de ProbeJS o texturas, no scripts de juego
const IGNORED_KUBEJS_DIRS = new Set([
  'node_modules', '.git', 'probe', 'cache', 'local', 'exported', 'assets', 'config',
]);

/**
 * Extrae todos los literales de cadena ('...', "...", `...` sin interpolacion compleja)
 * ignorando comentarios de linea (//) y de bloque (/* ... *\/), conservando el numero de linea exacto.
 */
function extractStringsFromJs(source) {
  const results = [];
  const len = source.length;
  let i = 0;
  let line = 1;

  while (i < len) {
    const ch = source[i];
    const next = source[i + 1];

    if (ch === '\n') {
      line++;
      i++;
      continue;
    }

    // Comentario de una linea //
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < len && source[i] !== '\n') i++;
      continue;
    }

    // Comentario de bloque /* ... */
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') line++;
        i++;
      }
      i += 2;
      continue;
    }

    // Literal de cadena
    if (ch === '\'' || ch === '"' || ch === '`') {
      const quote = ch;
      const startLine = line;
      i++;
      let value = '';
      let hasInterpolation = false;

      while (i < len && source[i] !== quote) {
        if (source[i] === '\\') {
          if (source[i + 1] === '\n') line++;
          value += source[i + 1] || '';
          i += 2;
          continue;
        }
        if (quote === '`' && source[i] === '$' && source[i + 1] === '{') {
          hasInterpolation = true;
        }
        if (source[i] === '\n') line++;
        value += source[i];
        i++;
      }
      i++; // saltar comilla de cierre

      if (!hasInterpolation && value.length > 0 && value.length <= 160) {
        results.push({ value, line: startLine });
      }
      continue;
    }

    i++;
  }

  return results;
}

/**
 * Analiza si una cadena corresponde a un ResourceLocation de Minecraft/KubeJS (ej: 'create:cogwheel', '3x mekanism:ingot_osmium', '#forge:ingots').
 */
function parseResourceCandidate(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  const match = trimmed.match(/^(?:(\d+)x\s+)?(#?)([a-z][a-z0-9_.-]{0,63}):([a-z0-9_./-]+)$/);
  if (!match) return null;

  const stackPrefix = match[1] || null;
  const isTag = match[2] === '#';
  const namespace = match[3];
  const idPath = match[4];

  if (IGNORED_URI_SCHEMES.has(namespace)) return null;
  if (idPath.includes('//') || idPath.startsWith('/') || idPath.endsWith('/')) return null;
  if (namespace.length < 2 && namespace !== 'c') return null;

  return {
    fullId: `${isTag ? '#' : ''}${namespace}:${idPath}`,
    cleanId: `${namespace}:${idPath}`,
    namespace,
    idPath,
    isTag,
    hasStackPrefix: Boolean(stackPrefix),
  };
}

function inferKindFromLine(lineText, parsed) {
  if (parsed.isTag) return 'tag';
  if (parsed.hasStackPrefix) return 'item';
  if (!lineText) return 'reference';

  if (/\b(EntityEvents|createEntity|entity\.type|entityId|MA_ENTITY_RULES|MA_SPAWN_RULES|MA_ENTITY_DROPS)\b/.test(lineText)) {
    return 'entity';
  }
  if (/\b(BlockEvents|Block\.id|setBlock|block\.id)\b/.test(lineText)) {
    return 'block';
  }
  if (/\b(ItemEvents|Item\.of|popItem|modify|shaped|shapeless|smelting|blasting|smoking|campfireCooking|stonecutting|smithing)\b/.test(lineText)) {
    return 'item';
  }
  return 'reference';
}

async function collectKubejsFiles(kubejsRoot) {
  const jsFiles = [];
  const jsonDataFiles = [];

  async function walk(currentDir, relFromKubejs) {
    let entries;
    try {
      entries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (IGNORED_KUBEJS_DIRS.has(entry.name)) continue;
        const nextRel = relFromKubejs ? `${relFromKubejs}/${entry.name}` : entry.name;
        await walk(path.join(currentDir, entry.name), nextRel);
      } else if (entry.isFile()) {
        const relFile = `kubejs/${relFromKubejs ? `${relFromKubejs}/` : ''}${entry.name}`;
        const fullPath = path.join(currentDir, entry.name);
        if (entry.name.endsWith('.js')) {
          jsFiles.push({ relFile, fullPath });
        } else if (entry.name.endsWith('.json') && relFromKubejs.startsWith('data')) {
          jsonDataFiles.push({ relFile, fullPath });
        }
      }
    }
  }

  await walk(kubejsRoot, '');
  return { jsFiles, jsonDataFiles };
}

/**
 * Extrae items/bloques/entidades personalizados creados por el propio usuario en startup_scripts (StartupEvents.registry).
 */
async function scanCustomKubejsRegistrations(jsFiles) {
  const customIds = new Set();
  const customNamespaces = new Set();

  for (const { relFile, fullPath } of jsFiles) {
    if (!relFile.includes('startup_scripts')) continue;
    try {
      await sec.validateFileSize(fullPath, sec.MAX_READ_SIZE);
      const raw = await fs.readFile(fullPath, 'utf-8');
      if (!raw.includes('registry') && !raw.includes('.create(')) continue;
      const createMatches = raw.matchAll(/\.create\(\s*['"`]([a-z0-9_.-]+(?::[a-z0-9_./-]+)?)['"`]/g);
      for (const m of createMatches) {
        const val = m[1];
        if (val.includes(':')) {
          const [ns] = val.split(':');
          customIds.add(val);
          customNamespaces.add(ns);
        } else {
          customIds.add(`kubejs:${val}`);
        }
      }
    } catch {
      // Ignorar archivo ilegible
    }
  }

  return { customIds, customNamespaces };
}

function collectJsonStrings(node, parentKey = '', out = []) {
  if (!node) return out;
  if (typeof node === 'string') {
    out.push({ value: node, parentKey });
  } else if (Array.isArray(node)) {
    for (const item of node) collectJsonStrings(item, parentKey, out);
  } else if (typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      collectJsonStrings(v, k, out);
    }
  }
  return out;
}

/**
 * Detecta todos los tweaks y scripts huerfanos en kubejs/ cruzando contra scanModIds.
 * @param {string} packPath - Ruta absoluta de la raiz del modpack
 * @param {object|null} providedCatalog - Catalogo opcional ya calculado por scanModIds
 */
async function detectOrphanTweaks(packPath, providedCatalog = null) {
  if (!packPath || typeof packPath !== 'string' || packPath.includes('..') || packPath.includes('~') || !path.isAbsolute(packPath)) {
    return {
      success: false,
      message: 'Ruta del modpack invalida.',
      orphans: [],
      missingMods: [],
      scannedFilesCount: 0,
      managedOrphansCount: 0,
      manualOrphansCount: 0,
    };
  }

  const kubejsDir = sec.sanitizePath('kubejs', packPath);
  if (!kubejsDir) {
    return {
      success: false,
      message: 'Ruta kubejs invalida.',
      orphans: [],
      missingMods: [],
      scannedFilesCount: 0,
      managedOrphansCount: 0,
      manualOrphansCount: 0,
    };
  }

  // Verificar si existe la carpeta kubejs/
  try {
    const st = await fs.stat(kubejsDir);
    if (!st.isDirectory()) {
      return {
        success: true,
        orphans: [],
        missingMods: [],
        scannedFilesCount: 0,
        managedOrphansCount: 0,
        manualOrphansCount: 0,
      };
    }
  } catch {
    return {
      success: true,
      orphans: [],
      missingMods: [],
      scannedFilesCount: 0,
      managedOrphansCount: 0,
      manualOrphansCount: 0,
    };
  }

  const modsDir = path.join(packPath, 'mods');
  const catalog = providedCatalog && typeof providedCatalog === 'object'
    ? providedCatalog
    : await scanModIds(modsDir);

  const allKnownIds = new Set();
  for (const list of [catalog.all, catalog.items, catalog.blocks, catalog.entities, catalog.chests]) {
    if (Array.isArray(list)) {
      for (const id of list) {
        if (typeof id === 'string') allKnownIds.add(id.toLowerCase());
      }
    }
  }

  const installedNamespaces = new Set(
    Array.isArray(catalog.namespaces) ? catalog.namespaces.map(n => n.toLowerCase()) : []
  );
  const namespacesWithExtractedIds = new Set();

  for (const id of allKnownIds) {
    const idx = id.indexOf(':');
    if (idx > 0) {
      const ns = id.slice(0, idx);
      if (!SYSTEM_NAMESPACES.has(ns)) {
        installedNamespaces.add(ns);
        namespacesWithExtractedIds.add(ns);
      }
    }
  }

  const { jsFiles, jsonDataFiles } = await collectKubejsFiles(kubejsDir);
  const { customIds, customNamespaces } = await scanCustomKubejsRegistrations(jsFiles);
  for (const cid of customIds) allKnownIds.add(cid);

  const orphanMap = new Map();

  const evaluateCandidate = ({ rawId, kind, relFile, line = null, managedTweak = null }) => {
    const parsed = parseResourceCandidate(rawId);
    if (!parsed) return;
    const { namespace, cleanId, fullId, isTag } = parsed;

    if (SYSTEM_NAMESPACES.has(namespace) || customNamespaces.has(namespace)) {
      return;
    }

    let reason = null;
    let message = '';

    if (!installedNamespaces.has(namespace)) {
      reason = 'missing_mod';
      message = `El mod '${namespace}' no esta instalado en mods/ (posiblemente fue desinstalado).`;
    } else if (
      !isTag &&
      ['item', 'block', 'entity', 'loot'].includes(kind) &&
      namespacesWithExtractedIds.has(namespace) &&
      !allKnownIds.has(cleanId)
    ) {
      reason = 'missing_id';
      message = `El ID '${cleanId}' no se encontro dentro de los recursos del mod instalado '${namespace}'.`;
    }

    if (!reason) return;

    const mapKey = `${relFile}::${fullId}`;
    const existing = orphanMap.get(mapKey);
    if (existing) {
      if (existing.line === null && line !== null) existing.line = line;
      if (!existing.managedTweak && managedTweak) existing.managedTweak = managedTweak;
      if (existing.kind === 'reference' && kind !== 'reference') existing.kind = kind;
      return;
    }

    orphanMap.set(mapKey, {
      key: mapKey,
      referencedId: fullId,
      namespace,
      kind,
      reason,
      file: relFile,
      line,
      message,
      managedTweak,
    });
  };

  // 1. Revisar el registro persistente de Modpack Assist (kubejs/.modpack_assist_tweaks.json)
  let state = { items: {}, entities: {}, spawns: {}, loots: {} };
  try {
    state = await tweaksManager.loadState(packPath);
  } catch {
    // Continuar con estado vacio si no existe registro
  }

  for (const item of Object.values(state.items || {})) {
    evaluateCandidate({
      rawId: item.itemId,
      kind: 'item',
      relFile: 'kubejs/startup_scripts/1_item_tweaks.js',
      managedTweak: { category: 'items', id: item.itemId },
    });
  }

  for (const entity of Object.values(state.entities || {})) {
    evaluateCandidate({
      rawId: entity.entityId,
      kind: 'entity',
      relFile: 'kubejs/server_scripts/2_entity_tweaks.js',
      managedTweak: { category: 'entities', id: entity.entityId },
    });
  }

  for (const spawn of Object.values(state.spawns || {})) {
    const managedRef = { category: 'spawns', id: spawn.id };
    evaluateCandidate({
      rawId: spawn.entityId,
      kind: 'entity',
      relFile: 'kubejs/server_scripts/3_spawn_tweaks.js',
      managedTweak: managedRef,
    });
    if (spawn.replaceWith) {
      evaluateCandidate({
        rawId: spawn.replaceWith,
        kind: 'entity',
        relFile: 'kubejs/server_scripts/3_spawn_tweaks.js',
        managedTweak: managedRef,
      });
    }
    if (spawn.dimension && spawn.dimension !== 'all') {
      evaluateCandidate({
        rawId: spawn.dimension,
        kind: 'dimension',
        relFile: 'kubejs/server_scripts/3_spawn_tweaks.js',
        managedTweak: managedRef,
      });
    }
  }

  for (const loot of Object.values(state.loots || {})) {
    const relFile = loot.lootFilePath || 'kubejs/server_scripts/4_loot_tweaks.js';
    const managedRef = { category: 'loots', id: loot.id };
    if (loot.targetType === 'entity' || loot.targetType === 'chest') {
      evaluateCandidate({
        rawId: loot.targetId,
        kind: loot.targetType === 'entity' ? 'entity' : 'loot',
        relFile,
        managedTweak: managedRef,
      });
    }
    if (Array.isArray(loot.drops)) {
      for (const drop of loot.drops) {
        evaluateCandidate({
          rawId: drop.itemId,
          kind: 'item',
          relFile,
          managedTweak: managedRef,
        });
      }
    }
  }

  // 2. Escanear todos los scripts .js dentro de kubejs/ (startup_scripts, server_scripts, client_scripts, etc.)
  for (const { relFile, fullPath } of jsFiles) {
    try {
      await sec.validateFileSize(fullPath, sec.MAX_READ_SIZE);
      const raw = await fs.readFile(fullPath, 'utf-8');
      const lines = raw.split(/\r?\n/);
      const stringTokens = extractStringsFromJs(raw);

      for (const token of stringTokens) {
        const parsed = parseResourceCandidate(token.value);
        if (!parsed) continue;
        const lineText = lines[token.line - 1] || '';
        const kind = inferKindFromLine(lineText, parsed);
        evaluateCandidate({
          rawId: token.value,
          kind,
          relFile,
          line: token.line,
          managedTweak: null,
        });
      }
    } catch {
      // Ignorar archivos que excedan el limite o no puedan leerse
    }
  }

  // 3. Escanear archivos .json en kubejs/data/ (loot tables, recetas datapack, tags)
  for (const { relFile, fullPath } of jsonDataFiles) {
    // Verificar si la propia carpeta kubejs/data/<namespace>/... apunta a un mod desinstalado
    const pathNsMatch = relFile.match(/^kubejs\/data\/([a-z][a-z0-9_.-]{1,63})\/(.+)\.json$/);
    if (pathNsMatch) {
      const dataNs = pathNsMatch[1];
      const dataSubPath = pathNsMatch[2].replace(/^loot_tables?\//, '').replace(/^entities\//, '');
      if (!SYSTEM_NAMESPACES.has(dataNs) && !customNamespaces.has(dataNs) && !installedNamespaces.has(dataNs)) {
        evaluateCandidate({
          rawId: `${dataNs}:${dataSubPath}`,
          kind: 'loot',
          relFile,
          line: 1,
          managedTweak: null,
        });
      }
    }

    try {
      await sec.validateFileSize(fullPath, sec.MAX_READ_SIZE);
      const raw = await fs.readFile(fullPath, 'utf-8');
      const parsedJson = JSON.parse(raw);
      const jsonStrings = collectJsonStrings(parsedJson);
      for (const { value, parentKey } of jsonStrings) {
        const parsed = parseResourceCandidate(value);
        if (!parsed) continue;
        const kind = ['name', 'item', 'result', 'ingredient'].includes(parentKey)
          ? 'item'
          : parentKey === 'block'
            ? 'block'
            : parentKey === 'entity'
              ? 'entity'
              : 'reference';
        evaluateCandidate({
          rawId: value,
          kind,
          relFile,
          line: null,
          managedTweak: null,
        });
      }
    } catch {
      // Ignorar JSON malformado
    }
  }

  const orphans = Array.from(orphanMap.values()).sort((a, b) => {
    if (a.reason !== b.reason) return a.reason === 'missing_mod' ? -1 : 1;
    if (a.file !== b.file) return a.file.localeCompare(b.file);
    return (a.line || 0) - (b.line || 0);
  });

  const missingMods = [...new Set(orphans.filter(o => o.reason === 'missing_mod').map(o => o.namespace))].sort();
  const managedOrphansCount = orphans.filter(o => Boolean(o.managedTweak)).length;
  const manualOrphansCount = orphans.length - managedOrphansCount;

  return {
    success: true,
    scannedFilesCount: jsFiles.length + jsonDataFiles.length,
    orphans,
    missingMods,
    managedOrphansCount,
    manualOrphansCount,
  };
}

/**
 * Elimina automaticamente del registro de Modpack Assist todos los ajustes gestionados
 * cuyos mods hayan sido desinstalados o cuyos IDs sean huerfanos, regenerando los scripts.
 */
async function cleanManagedOrphans(packPath, providedCatalog = null) {
  const initialReport = await detectOrphanTweaks(packPath, providedCatalog);
  if (!initialReport.success) {
    return { success: false, message: initialReport.message || 'No se pudo analizar kubejs/.' };
  }

  const uniqueManaged = new Map();
  for (const orphan of initialReport.orphans) {
    if (orphan.managedTweak?.category && orphan.managedTweak?.id) {
      const key = `${orphan.managedTweak.category}::${orphan.managedTweak.id}`;
      uniqueManaged.set(key, orphan.managedTweak);
    }
  }

  let latestState = await tweaksManager.loadState(packPath);
  let removedCount = 0;

  for (const { category, id } of uniqueManaged.values()) {
    const delRes = await tweaksManager.deleteTweak(packPath, category, id);
    if (delRes?.success) {
      removedCount++;
      if (delRes.state) latestState = delRes.state;
    }
  }

  const updatedReport = await detectOrphanTweaks(packPath, providedCatalog);
  return {
    success: true,
    removedCount,
    message: removedCount > 0
      ? `Se limpiaron ${removedCount} ajuste(s) huerfano(s) de KubeJS.`
      : 'No habia ajustes gestionados huerfanos para limpiar.',
    state: latestState,
    report: updatedReport,
  };
}

module.exports = {
  detectOrphanTweaks,
  cleanManagedOrphans,
  extractStringsFromJs,
  parseResourceCandidate,
};
