import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import AdmZip from 'adm-zip';
import tweaksManager from '../services/tweaksManager.cjs';
import { scanModIds } from '../services/modIdScanner.cjs';
import orphanDetector from '../services/orphanTweaksDetector.cjs';

let tmpDir;

function createMockModJar(jarPath, entries) {
  const zip = new AdmZip();
  for (const [entryName, content] of Object.entries(entries)) {
    zip.addFile(entryName, Buffer.from(typeof content === 'string' ? content : JSON.stringify(content), 'utf-8'));
  }
  zip.writeZip(jarPath);
}

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'modpack-orphan-test-'));
  await fs.mkdir(path.join(tmpDir, 'mods'), { recursive: true });
});

afterEach(async () => {
  if (tmpDir) {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
});

describe('modIdScanner - bloques y namespaces', () => {
  it('extrae items, bloques, entidades y namespaces desde archivos .jar', async () => {
    createMockModJar(path.join(tmpDir, 'mods', 'create-1.20.1.jar'), {
      'META-INF/mods.toml': '[[mods]]\nmodId="create"\n',
      'assets/create/models/item/brass_ingot.json': '{}',
      'assets/create/blockstates/cogwheel.json': '{}',
      'data/create/loot_tables/entities/blaze_burner.json': '{}',
      'assets/create/lang/en_us.json': {
        'item.create.precision_mechanism': 'Precision Mechanism',
        'block.create.mechanical_press': 'Mechanical Press',
        'entity.create.super_glue': 'Super Glue',
      },
    });

    const catalog = await scanModIds(path.join(tmpDir, 'mods'));
    expect(catalog.namespaces).toContain('create');
    expect(catalog.items).toContain('create:brass_ingot');
    expect(catalog.items).toContain('create:precision_mechanism');
    expect(catalog.blocks).toContain('create:cogwheel');
    expect(catalog.blocks).toContain('create:mechanical_press');
    expect(catalog.entities).toContain('create:blaze_burner');
    expect(catalog.entities).toContain('create:super_glue');
    expect(catalog.modJarsCount).toBe(1);
  });
});

describe('orphanTweaksDetector', () => {
  it('detecta tweaks gestionados huerfanos cuando se desinstala un mod y los limpia sin afectar scripts manuales', async () => {
    const createJar = path.join(tmpDir, 'mods', 'create-1.20.1.jar');
    const iceJar = path.join(tmpDir, 'mods', 'iceandfire-1.20.1.jar');

    createMockModJar(createJar, {
      'META-INF/mods.toml': '[[mods]]\nmodId="create"\n',
      'assets/create/models/item/wrench.json': '{}',
    });
    createMockModJar(iceJar, {
      'META-INF/mods.toml': '[[mods]]\nmodId="iceandfire"\n',
      'assets/iceandfire/models/item/dragonbone_sword.json': '{}',
      'data/iceandfire/loot_tables/entities/fire_dragon.json': '{}',
    });

    await tweaksManager.upsertItemTweak({ itemId: 'create:wrench', damage: '8' }, tmpDir);
    await tweaksManager.upsertItemTweak({ itemId: 'iceandfire:dragonbone_sword', damage: '20' }, tmpDir);
    await tweaksManager.upsertEntityTweak({ entityId: 'iceandfire:fire_dragon', health: '500' }, tmpDir);

    // Con ambos mods instalados no hay huerfanos
    const beforeReport = await orphanDetector.detectOrphanTweaks(tmpDir);
    expect(beforeReport.success).toBe(true);
    expect(beforeReport.orphans.length).toBe(0);

    // Desinstalamos iceandfire
    await fs.unlink(iceJar);

    const afterReport = await orphanDetector.detectOrphanTweaks(tmpDir);
    expect(afterReport.success).toBe(true);
    expect(afterReport.missingMods).toEqual(['iceandfire']);
    expect(afterReport.orphans.length).toBe(2);
    expect(afterReport.managedOrphansCount).toBe(2);
    expect(afterReport.orphans.map(o => o.referencedId).sort()).toEqual([
      'iceandfire:dragonbone_sword',
      'iceandfire:fire_dragon',
    ]);

    // Limpieza automatica de gestionados
    const cleaned = await orphanDetector.cleanManagedOrphans(tmpDir);
    expect(cleaned.success).toBe(true);
    expect(cleaned.removedCount).toBe(2);
    expect(cleaned.report.orphans.length).toBe(0);
    // El tweak de create:wrench debe permanecer intacto
    expect(cleaned.state.items['create:wrench']).toBeDefined();
    expect(cleaned.state.items['iceandfire:dragonbone_sword']).toBeUndefined();
  });

  it('escanea scripts manuales .js y datapacks .json, ignora comentarios, vanilla y registros de KubeJS', async () => {
    createMockModJar(path.join(tmpDir, 'mods', 'create-1.20.1.jar'), {
      'META-INF/mods.toml': '[[mods]]\nmodId="create"\n',
      'assets/create/models/item/andesite_alloy.json': '{}',
      'assets/create/blockstates/cogwheel.json': '{}',
    });

    const startupDir = path.join(tmpDir, 'kubejs', 'startup_scripts');
    const serverDir = path.join(tmpDir, 'kubejs', 'server_scripts');
    const dataDir = path.join(tmpDir, 'kubejs', 'data', 'alexsmobs', 'loot_tables', 'entities');
    await fs.mkdir(startupDir, { recursive: true });
    await fs.mkdir(serverDir, { recursive: true });
    await fs.mkdir(dataDir, { recursive: true });

    // Item custom registrado en startup_scripts
    await fs.writeFile(
      path.join(startupDir, 'custom_items.js'),
      `StartupEvents.registry('item', event => {\n  event.create('mypack:golden_token');\n});\n`,
      'utf-8'
    );

    // Script manual con comentarios, vanilla, mod instalado, ID faltante y mods desinstalados
    await fs.writeFile(
      path.join(serverDir, 'recipes.js'),
      [
        'ServerEvents.recipes(event => {',
        "  // Comentario: 'thaumcraft:wand' debe ignorarse",
        "  /* Bloque comentado: 'botania:terrasteel_ingot' */",
        "  event.shaped('2x mekanism:atomic_disassembler', [' A ', ' B '], {",
        "    A: 'create:andesite_alloy',",
        "    B: 'minecraft:cobblestone',",
        "    C: '#forge:ingots/iron',",
        "    D: 'mypack:golden_token'",
        '  });',
        "  BlockEvents.broken('biomesoplenty:magic_log', e => {});",
        "  Item.of('create:non_existent_part');",
        '});',
      ].join('\n'),
      'utf-8'
    );

    // Loot table JSON en kubejs/data/ para un mod desinstalado
    await fs.writeFile(
      path.join(dataDir, 'grizzly_bear.json'),
      JSON.stringify({
        type: 'minecraft:entity',
        pools: [{ rolls: 1, entries: [{ type: 'minecraft:item', name: 'alexsmobs:bear_fur' }] }],
      }),
      'utf-8'
    );

    const report = await orphanDetector.detectOrphanTweaks(tmpDir);
    expect(report.success).toBe(true);
    expect(report.scannedFilesCount).toBe(3);

    const ids = report.orphans.map(o => o.referencedId);
    expect(ids).toContain('mekanism:atomic_disassembler');
    expect(ids).toContain('biomesoplenty:magic_log');
    expect(ids).toContain('create:non_existent_part');
    expect(ids).toContain('alexsmobs:grizzly_bear');
    expect(ids).toContain('alexsmobs:bear_fur');

    // No debe haber falsos positivos
    expect(ids).not.toContain('thaumcraft:wand');
    expect(ids).not.toContain('botania:terrasteel_ingot');
    expect(ids).not.toContain('create:andesite_alloy');
    expect(ids).not.toContain('minecraft:cobblestone');
    expect(ids).not.toContain('#forge:ingots/iron');
    expect(ids).not.toContain('mypack:golden_token');

    const blockOrphan = report.orphans.find(o => o.referencedId === 'biomesoplenty:magic_log');
    expect(blockOrphan.kind).toBe('block');
    expect(blockOrphan.reason).toBe('missing_mod');
    expect(blockOrphan.line).toBe(10);

    const missingIdOrphan = report.orphans.find(o => o.referencedId === 'create:non_existent_part');
    expect(missingIdOrphan.reason).toBe('missing_id');
  });
});
