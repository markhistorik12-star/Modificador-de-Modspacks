// services/optimizationEngine.cjs
// Motor de optimizacion de archivos (TOML con secciones/claves anidadas, JSON,
// properties/cfg, options.txt, server.properties y respaldo en defaultconfigs/)
// y deteccion de mods de optimizacion esenciales faltantes.

const fs = require('fs/promises');
const path = require('path');
const toml = require('@iarna/toml');
const AdmZip = require('adm-zip');
const sec = require('./security.cjs');
const opt = require('./optimizationManager.cjs');

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function setNestedValue(targetObj, dottedKey, value) {
  const parts = String(dottedKey).split('.').filter(p => p && !UNSAFE_KEYS.has(p));
  if (parts.length === 0) return false;
  let cur = targetObj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!cur[part] || typeof cur[part] !== 'object' || Array.isArray(cur[part])) {
      cur[part] = {};
    }
    cur = cur[part];
  }
  const leaf = parts[parts.length - 1];
  cur[leaf] = value;
  return true;
}

/**
 * Aplica reglas a un archivo TOML de forma segura soportando secciones [tabla]
 * y claves anidadas ('seccion.subclave'). Usa @iarna/toml para parseo y serializacion
 * validos, con respaldo por secciones si el TOML original tiene sintaxis no estandar.
 */
function applyTomlRules(rawContent, rules) {
  if (!rules || typeof rules !== 'object' || Object.keys(rules).length === 0) {
    return { content: rawContent, modified: false };
  }

  try {
    const parsed = rawContent && rawContent.trim() ? toml.parse(rawContent) : {};
    let modified = false;

    for (const [key, value] of Object.entries(rules)) {
      if (key.includes('.')) {
        if (setNestedValue(parsed, key, value)) modified = true;
      } else if (!UNSAFE_KEYS.has(key)) {
        // Si la clave simple ya existe dentro de una unica subtabla existente y no en raiz, actualizarla alli
        if (Object.prototype.hasOwnProperty.call(parsed, key)) {
          parsed[key] = value;
          modified = true;
        } else {
          const matchingTables = Object.keys(parsed).filter(
            t => parsed[t] && typeof parsed[t] === 'object' && !Array.isArray(parsed[t]) && Object.prototype.hasOwnProperty.call(parsed[t], key)
          );
          if (matchingTables.length === 1) {
            parsed[matchingTables[0]][key] = value;
          } else {
            parsed[key] = value;
          }
          modified = true;
        }
      }
    }

    if (!modified) return { content: rawContent, modified: false };
    return { content: toml.stringify(parsed), modified: true };
  } catch {
    return applyTomlSectionFallback(rawContent, rules);
  }
}

/**
 * Fallback consciente de secciones [tabla] si el TOML original no pudo ser parseado por @iarna/toml.
 */
function applyTomlSectionFallback(rawContent, rules) {
  const lines = String(rawContent || '').split(/\r?\n/);
  let modified = false;

  const formatVal = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));

  for (const [rawKey, value] of Object.entries(rules)) {
    const parts = rawKey.split('.');
    const sectionName = parts.length > 1 ? parts.slice(0, -1).join('.') : null;
    const leafKey = parts[parts.length - 1];
    const escapedLeaf = leafKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const keyRegex = new RegExp(`^(\\s*)${escapedLeaf}\\s*=\\s*.*$`);

    let currentSection = null;
    let updated = false;
    let targetSectionEndIdx = -1;

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      const secMatch = trimmed.match(/^\[([^\]]+)\]$/);
      if (secMatch) {
        currentSection = secMatch[1].trim();
        if (sectionName && currentSection === sectionName) {
          targetSectionEndIdx = i;
        }
        continue;
      }
      if (sectionName && currentSection === sectionName) {
        targetSectionEndIdx = i;
      }
      if ((!sectionName && currentSection === null) || (sectionName && currentSection === sectionName)) {
        if (keyRegex.test(lines[i])) {
          lines[i] = lines[i].replace(keyRegex, `$1${leafKey} = ${formatVal(value)}`);
          updated = true;
          modified = true;
          break;
        }
      }
    }

    if (!updated) {
      if (sectionName) {
        if (targetSectionEndIdx >= 0) {
          lines.splice(targetSectionEndIdx + 1, 0, `${leafKey} = ${formatVal(value)}`);
        } else {
          lines.push('', `[${sectionName}]`, `${leafKey} = ${formatVal(value)}`);
        }
      } else {
        lines.unshift(`${leafKey} = ${formatVal(value)}`);
      }
      modified = true;
    }
  }

  return { content: lines.join('\n'), modified };
}

function deepMergeSafe(target, source) {
  const output = { ...target };
  if (!source || typeof source !== 'object' || Array.isArray(source)) return output;
  for (const key of Object.keys(source)) {
    if (UNSAFE_KEYS.has(key)) continue;
    const srcVal = source[key];
    const tgtVal = target ? target[key] : undefined;
    if (
      srcVal && typeof srcVal === 'object' && !Array.isArray(srcVal) &&
      tgtVal && typeof tgtVal === 'object' && !Array.isArray(tgtVal)
    ) {
      output[key] = deepMergeSafe(tgtVal, srcVal);
    } else {
      output[key] = srcVal;
    }
  }
  return output;
}

function applyJsonRules(rawContent, rules) {
  if (!rules || typeof rules !== 'object' || Object.keys(rules).length === 0) {
    return { content: rawContent, modified: false };
  }
  const obj = rawContent && rawContent.trim() ? JSON.parse(rawContent) : {};
  const mergedRules = {};
  for (const [jkey, jval] of Object.entries(rules)) {
    setNestedValue(mergedRules, jkey, jval);
  }
  const nextObj = deepMergeSafe(obj, mergedRules);
  return { content: JSON.stringify(nextObj, null, 2), modified: true };
}

function applyKeyValueRules(rawContent, rules, separator = '=') {
  if (!rules || typeof rules !== 'object' || Object.keys(rules).length === 0) {
    return { content: rawContent, modified: false };
  }
  let raw = String(rawContent || '');
  let modified = false;

  for (const [key, value] of Object.entries(rules)) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`^[#!]?\\s*${escapedKey}\\s*[=:]\\s*.*$`, 'm');
    const line = `${key}${separator}${value}`;
    if (regex.test(raw)) {
      raw = raw.replace(regex, line);
      modified = true;
    } else {
      raw = raw.length > 0 && !raw.endsWith('\n') ? `${raw}\n${line}` : `${raw}${line}`;
      modified = true;
    }
  }

  return { content: raw, modified };
}

function applyConfigFileRules(fileName, rawContent, rules) {
  const baseLower = path.basename(fileName).toLowerCase();
  const ext = path.extname(baseLower);

  if (baseLower === 'options.txt') {
    return applyKeyValueRules(rawContent, rules, ':');
  }
  if (ext === '.toml') {
    return applyTomlRules(rawContent, rules);
  }
  if (ext === '.json') {
    return applyJsonRules(rawContent, rules);
  }
  if (ext === '.properties' || ext === '.cfg' || ext === '.config') {
    return applyKeyValueRules(rawContent, rules, '=');
  }
  return { content: rawContent, modified: false };
}

async function listFilesRecursive(rootDir, maxDepth = 4) {
  const results = [];
  const walk = async (dir, prefix, depth) => {
    if (depth > maxDepth) return;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(full, rel, depth + 1);
      } else if (entry.isFile()) {
        results.push(rel);
      }
    }
  };
  await walk(rootDir, '', 0);
  return results;
}

/**
 * Ejecuta la optimizacion completa sobre config/, defaultconfigs/ (como respaldo),
 * options.txt del cliente (segun tier de hardware) y server.properties (en perfil server).
 */
async function runOptimization({
  packPath,
  activeRules,
  profileId = 'default',
  hardwareTier = 'mid',
  includeClientOptions = true,
  includeServerProperties = false,
}) {
  const backupDir = sec.sanitizePath('.modpack_assist_backups', packPath);
  const configDir = sec.sanitizePath('config', packPath);
  const defaultConfigsDir = sec.sanitizePath('defaultconfigs', packPath);
  if (!backupDir || !configDir || !defaultConfigsDir) {
    return { success: false, message: 'Ruta invalida.', results: [] };
  }

  await fs.mkdir(backupDir, { recursive: true });

  const configFiles = await listFilesRecursive(configDir, 4);
  const defaultConfigFiles = await listFilesRecursive(defaultConfigsDir, 4);

  const results = [];
  const processedPackRelPaths = new Set();

  const applyToTargetFile = async (relToPack, rules, sourceLabel) => {
    const normalizedRel = relToPack.replace(/\\/g, '/');
    if (processedPackRelPaths.has(normalizedRel.toLowerCase())) return;
    processedPackRelPaths.add(normalizedRel.toLowerCase());

    const fullPath = sec.sanitizePath(normalizedRel, packPath);
    const backupPath = sec.sanitizePath(normalizedRel, backupDir);
    if (!fullPath || !backupPath) return;

    try {
      await sec.validateFileSize(fullPath, sec.MAX_READ_SIZE);
      const raw = await fs.readFile(fullPath, 'utf-8');
      const { content: nextContent, modified } = applyConfigFileRules(normalizedRel, raw, rules);
      if (!modified || nextContent === raw) return;

      await fs.mkdir(path.dirname(backupPath), { recursive: true });
      await fs.copyFile(fullPath, backupPath);
      await fs.writeFile(fullPath, nextContent, 'utf-8');
      results.push({ file: normalizedRel, source: sourceLabel, status: 'optimized' });
    } catch {
      // Si un archivo esta corrupto o bloqueado, continuar con los demas
    }
  };

  // 1. Aplicar reglas de mods en config/ o en defaultconfigs/ como respaldo
  for (const [ruleFile, rules] of Object.entries(activeRules || {})) {
    const ruleLower = ruleFile.toLowerCase();

    // Archivos raiz especiales (options.txt / server.properties)
    if (ruleLower === 'options.txt' || ruleLower === 'server.properties') {
      const rootFile = sec.sanitizePath(ruleFile, packPath);
      if (rootFile) {
        try {
          await fs.access(rootFile);
          await applyToTargetFile(ruleFile, rules, 'root');
        } catch {
          // No existe en raiz
        }
      }
      continue;
    }

    const configMatch = configFiles.find(
      f => f.toLowerCase() === ruleLower || f.toLowerCase().endsWith('/' + ruleLower)
    );
    if (configMatch) {
      await applyToTargetFile(`config/${configMatch}`, rules, 'config');
      continue;
    }

    const defaultMatch = defaultConfigFiles.find(
      f => f.toLowerCase() === ruleLower || f.toLowerCase().endsWith('/' + ruleLower)
    );
    if (defaultMatch) {
      await applyToTargetFile(`defaultconfigs/${defaultMatch}`, rules, 'defaultconfigs');
    }
  }

  // 2. Optimizar options.txt del cliente segun tier de hardware (excepto perfil dedicado server)
  if (includeClientOptions && profileId !== 'server') {
    const optionsPath = sec.sanitizePath('options.txt', packPath);
    if (optionsPath) {
      try {
        await fs.access(optionsPath);
        const effectiveTier = profileId === 'heavy-modpack' ? 'low' : (opt.CLIENT_OPTIONS_BY_TIER[hardwareTier] ? hardwareTier : 'mid');
        await applyToTargetFile('options.txt', opt.CLIENT_OPTIONS_BY_TIER[effectiveTier], 'client');
      } catch {
        // options.txt aun no existe
      }
    }
  }

  // 3. Optimizar server.properties en perfil server o si se solicito explicitamente
  if (includeServerProperties || profileId === 'server') {
    const serverPropsPath = sec.sanitizePath('server.properties', packPath);
    if (serverPropsPath) {
      try {
        await fs.access(serverPropsPath);
        await applyToTargetFile('server.properties', opt.SERVER_PROPERTIES_RULES, 'server');
      } catch {
        // server.properties no existe en este modpack
      }
    }
  }

  if (results.length === 0) {
    await fs.rm(backupDir, { recursive: true, force: true }).catch(() => {});
    return {
      success: true,
      message: 'No se encontraron archivos optimizables en config/, defaultconfigs/ ni options.txt.',
      results: [],
    };
  }

  return {
    success: true,
    message: `Optimizados ${results.length} archivo(s) con respaldo creado.`,
    results,
  };
}

/**
 * Restaura los archivos respaldados en .modpack_assist_backups/ a sus ubicaciones
 * originales (config/, defaultconfigs/, options.txt, server.properties).
 * Mantiene retrocompatibilidad con respaldos antiguos sin prefijo config/.
 */
async function rollbackOptimization(packPath) {
  const backupDir = sec.sanitizePath('.modpack_assist_backups', packPath);
  const configDir = sec.sanitizePath('config', packPath);
  if (!backupDir || !configDir) {
    return { success: false, message: 'Ruta invalida.' };
  }

  const backupFiles = await listFilesRecursive(backupDir, 5);
  if (backupFiles.length === 0) {
    return { success: false, message: 'No hay respaldo disponible.' };
  }

  for (const file of backupFiles) {
    const src = sec.sanitizePath(file, backupDir);
    if (!src) continue;

    const lower = file.toLowerCase();
    const isRootRelative =
      lower.startsWith('config/') ||
      lower.startsWith('defaultconfigs/') ||
      lower === 'options.txt' ||
      lower === 'server.properties';

    const dst = isRootRelative
      ? sec.sanitizePath(file, packPath)
      : sec.sanitizePath(file, configDir);

    if (dst) {
      await fs.mkdir(path.dirname(dst), { recursive: true });
      await fs.copyFile(src, dst);
    }
  }

  await fs.rm(backupDir, { recursive: true, force: true });
  return { success: true, message: `Restaurados ${backupFiles.length} archivo(s) a su estado original.` };
}

/**
 * Cruza los mods instalados en mods/ contra la lista de mods de optimizacion esenciales
 * para el loader y version de Minecraft del modpack.
 */
async function detectMissingOptimizationMods(packPath, gameVersion = '1.20.1', loader = 'forge') {
  const modsDir = sec.sanitizePath('mods', packPath);
  if (!modsDir) {
    return { success: false, message: 'Ruta invalida.', missingMods: [], installedOptMods: [] };
  }

  const rawLoader = String(loader || 'forge').toLowerCase();
  const safeLoader = rawLoader.includes('neoforge')
    ? 'neoforge'
    : rawLoader.includes('quilt')
      ? 'quilt'
      : rawLoader.includes('fabric')
        ? 'fabric'
        : 'forge';

  const installedNames = new Set();
  const installedOptMods = [];

  try {
    const files = await fs.readdir(modsDir);
    const jarFiles = files.filter(f => f.toLowerCase().endsWith('.jar'));

    for (const file of jarFiles) {
      const cleanFile = file.toLowerCase().replace(/[\s_-]/g, '');
      installedNames.add(cleanFile);

      try {
        const jarPath = path.join(modsDir, file);
        await sec.validateFileSize(jarPath, sec.MAX_ZIP_SIZE);
        const zip = new AdmZip(jarPath);
        const modName = opt.getModNameFromJar(zip, file);
        if (modName) installedNames.add(modName);
      } catch {
        // Usar solo el nombre del archivo si el JAR no se puede leer
      }
    }
  } catch {
    // Si aun no existe mods/, todos los esenciales del loader seran recomendados
  }

  const installedList = Array.from(installedNames);

  const missingMods = [];
  for (const candidate of opt.ESSENTIAL_OPTIMIZATION_MODS) {
    if (!candidate.loaders.includes(safeLoader)) continue;
    // En NeoForge, priorizar Sodium sobre Embeddium si ninguno esta instalado
    if (safeLoader === 'neoforge' && candidate.id === 'embeddium') continue;

    const isInstalled = candidate.matchKeys.some(mk =>
      installedList.some(inst => inst.includes(mk))
    );

    if (isInstalled) {
      installedOptMods.push(candidate.name);
    } else {
      missingMods.push({
        ...candidate,
        loader: safeLoader,
        gameVersion,
      });
    }
  }

  missingMods.sort((a, b) => (a.priority || 9) - (b.priority || 9));

  return {
    success: true,
    loader: safeLoader,
    gameVersion,
    missingMods,
    installedOptMods,
  };
}

module.exports = {
  applyTomlRules,
  applyJsonRules,
  applyKeyValueRules,
  applyConfigFileRules,
  runOptimization,
  rollbackOptimization,
  detectMissingOptimizationMods,
  listFilesRecursive,
};
