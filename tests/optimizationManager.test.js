import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import AdmZip from 'adm-zip';
import toml from '@iarna/toml';
import opt from '../services/optimizationManager.cjs';
import engine from '../services/optimizationEngine.cjs';

let tmpDir;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'modpack-opt-test-'));
});

afterEach(async () => {
  if (tmpDir) {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
});

describe('optimizationManager', () => {
  it('expone listas de mods de optimizacion, categoria memory y reglas de mods modernos', () => {
    expect(opt.OPTIMIZATION_MODS).toContain('sodium');
    expect(opt.OPTIMIZATION_MODS).toContain('ferritecore');
    expect(opt.OPTIMIZATION_MODS).toContain('noisium');
    expect(opt.OPTIMIZATION_MODS).toContain('c2me');
    expect(opt.HEAVY_MODS).toContain('create');
    expect(opt.HEAVY_MODS).toContain('iceandfire');

    expect(Object.keys(opt.OPTIMIZATION_CATEGORIES)).toEqual(
      expect.arrayContaining(['gpu_vram', 'cpu_maps', 'cpu_entities', 'engine_system', 'memory'])
    );
    expect(opt.OPTIMIZATION_CATEGORIES.memory['modernfix-mixins.properties']).toBeDefined();
    expect(opt.OPTIMIZATION_CATEGORIES.memory['ferritecore-mixin.toml']).toBeDefined();
    expect(opt.OPTIMIZATION_CATEGORIES.gpu_vram['immediatelyfast.json']).toBeDefined();
    expect(opt.OPTIMIZATION_CATEGORIES.engine_system['lithium.properties']).toBeDefined();
    expect(opt.OPTIMIZATION_CATEGORIES.engine_system['noisium.json']).toBeDefined();
    expect(opt.OPTIMIZATION_CATEGORIES.engine_system['c2me.toml']).toBeDefined();
  });

  it('extrae nombre de mod desde fabric.mod.json y META-INF/mods.toml', () => {
    const fabricZip = new AdmZip();
    fabricZip.addFile('fabric.mod.json', Buffer.from(JSON.stringify({ name: 'Sodium Extra' })));
    expect(opt.getModNameFromJar(fabricZip, 'random.jar')).toBe('sodiumextra');

    const forgeZip = new AdmZip();
    forgeZip.addFile('META-INF/mods.toml', Buffer.from('[[mods]]\nmodId="ice_and_fire"\n'));
    expect(opt.getModNameFromJar(forgeZip, 'other.jar')).toBe('iceandfire');
  });

  it('usa el nombre del archivo como fallback cuando el JAR no tiene metadatos', () => {
    const emptyZip = new AdmZip();
    expect(opt.getModNameFromJar(emptyZip, 'My_Custom-Mod.jar')).toBe('mycustommod.jar');
  });

  it('parseConfigValue devuelve null si la clave no coincide con una regla conocida', () => {
    expect(opt.parseConfigValue('', 'inexistente.toml')).toBeNull();
  });
});

describe('optimizationEngine', () => {
  it('edita TOML con secciones anidadas sin colisionar con claves repetidas en otras tablas', () => {
    const rawToml = [
      '[ioSystem]',
      'async = false',
      'enabled = false',
      '',
      '[threadedWorldGen]',
      'enabled = false',
      '',
      '[unrelated]',
      'enabled = false',
    ].join('\n');

    const { content, modified } = engine.applyTomlRules(rawToml, {
      'ioSystem.async': true,
      'threadedWorldGen.enabled': true,
      'vanillaWorldGenOptimizations.enabled': true,
    });

    expect(modified).toBe(true);
    const parsed = toml.parse(content);
    expect(parsed.ioSystem.async).toBe(true);
    expect(parsed.ioSystem.enabled).toBe(false);
    expect(parsed.threadedWorldGen.enabled).toBe(true);
    expect(parsed.unrelated.enabled).toBe(false);
    expect(parsed.vanillaWorldGenOptimizations.enabled).toBe(true);
  });

  it('optimiza config/, defaultconfigs/ (respaldo), options.txt segun tier y server.properties con rollback completo', async () => {
    await fs.mkdir(path.join(tmpDir, 'config'), { recursive: true });
    await fs.mkdir(path.join(tmpDir, 'defaultconfigs'), { recursive: true });

    const origOptions = 'renderDistance:16\nsimulationDistance:12\nentityShadows:true\nmipmapLevels:4\nmaxFps:260\n';
    const origServerProps = 'view-distance=12\nsimulation-distance=10\nnetwork-compression-threshold=512\n';
    const origDefaultToml = '[client]\nalwaysSetupTerrainOffThread = false\n';
    const origModernfix = 'mixin.perf.dynamic_resources=false\n';

    await fs.writeFile(path.join(tmpDir, 'options.txt'), origOptions, 'utf-8');
    await fs.writeFile(path.join(tmpDir, 'server.properties'), origServerProps, 'utf-8');
    await fs.writeFile(path.join(tmpDir, 'defaultconfigs', 'forge-client.toml'), origDefaultToml, 'utf-8');
    await fs.writeFile(path.join(tmpDir, 'config', 'modernfix-mixins.properties'), origModernfix, 'utf-8');

    const activeRules = {
      'forge-client.toml': { 'client.alwaysSetupTerrainOffThread': true },
      'modernfix-mixins.properties': { 'mixin.perf.dynamic_resources': true },
    };

    const res = await engine.runOptimization({
      packPath: tmpDir,
      activeRules,
      profileId: 'default',
      hardwareTier: 'low',
      includeClientOptions: true,
      includeServerProperties: true,
    });

    expect(res.success).toBe(true);
    expect(res.results.map(r => r.file).sort()).toEqual([
      'config/modernfix-mixins.properties',
      'defaultconfigs/forge-client.toml',
      'options.txt',
      'server.properties',
    ]);

    const newOptions = await fs.readFile(path.join(tmpDir, 'options.txt'), 'utf-8');
    expect(newOptions).toContain('renderDistance:6');
    expect(newOptions).toContain('entityShadows:false');
    expect(newOptions).toContain('mipmapLevels:0');

    const newServer = await fs.readFile(path.join(tmpDir, 'server.properties'), 'utf-8');
    expect(newServer).toContain('view-distance=8');
    expect(newServer).toContain('simulation-distance=6');
    expect(newServer).toContain('network-compression-threshold=256');

    const newDefaultToml = toml.parse(await fs.readFile(path.join(tmpDir, 'defaultconfigs', 'forge-client.toml'), 'utf-8'));
    expect(newDefaultToml.client.alwaysSetupTerrainOffThread).toBe(true);

    // Rollback debe restaurar los 4 archivos a su contenido exacto original
    const rb = await engine.rollbackOptimization(tmpDir);
    expect(rb.success).toBe(true);
    expect(await fs.readFile(path.join(tmpDir, 'options.txt'), 'utf-8')).toBe(origOptions);
    expect(await fs.readFile(path.join(tmpDir, 'server.properties'), 'utf-8')).toBe(origServerProps);
    expect(await fs.readFile(path.join(tmpDir, 'defaultconfigs', 'forge-client.toml'), 'utf-8')).toBe(origDefaultToml);
    expect(await fs.readFile(path.join(tmpDir, 'config', 'modernfix-mixins.properties'), 'utf-8')).toBe(origModernfix);
  });

  it('detecta mods de optimizacion faltantes segun loader y respeta equivalencias instaladas', async () => {
    const modsDir = path.join(tmpDir, 'mods');
    await fs.mkdir(modsDir, { recursive: true });

    const ferriteZip = new AdmZip();
    ferriteZip.addFile('META-INF/mods.toml', Buffer.from('[[mods]]\nmodId="ferritecore"\n'));
    ferriteZip.writeZip(path.join(modsDir, 'ferritecore-1.20.1.jar'));

    const embeddiumZip = new AdmZip();
    embeddiumZip.addFile('META-INF/mods.toml', Buffer.from('[[mods]]\nmodId="embeddium"\n'));
    embeddiumZip.writeZip(path.join(modsDir, 'embeddium-1.20.1.jar'));

    const forgeReport = await engine.detectMissingOptimizationMods(tmpDir, '1.20.1', 'Forge');
    expect(forgeReport.success).toBe(true);
    expect(forgeReport.installedOptMods).toContain('FerriteCore');
    expect(forgeReport.installedOptMods).toContain('Embeddium');
    const missingIds = forgeReport.missingMods.map(m => m.id);
    expect(missingIds).toContain('modernfix');
    expect(missingIds).toContain('entityculling');
    expect(missingIds).toContain('canary');
    expect(missingIds).not.toContain('ferritecore');
    expect(missingIds).not.toContain('embeddium');
    expect(missingIds).not.toContain('sodium');
  });
});
