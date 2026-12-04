import { describe, it, expect } from 'vitest';
import AdmZip from 'adm-zip';
import opt from '../services/optimizationManager.cjs';

describe('optimizationManager', () => {
  it('expone listas de mods de optimizacion, mods pesados y reglas consolidadas', () => {
    expect(opt.OPTIMIZATION_MODS).toContain('sodium');
    expect(opt.OPTIMIZATION_MODS).toContain('ferritecore');
    expect(opt.HEAVY_MODS).toContain('create');
    expect(opt.HEAVY_MODS).toContain('iceandfire');

    expect(Object.keys(opt.OPTIMIZATION_CATEGORIES)).toEqual(
      expect.arrayContaining(['gpu_vram', 'cpu_maps', 'cpu_entities', 'engine_system'])
    );
    expect(opt.OPTIMIZATION_RULES['sodium-options.json']).toBeDefined();
    expect(opt.OPTIMIZATION_RULES['iceandfire-common.toml']).toBeDefined();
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
