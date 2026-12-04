import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import AdmZip from 'adm-zip';
import bottleneck from '../services/bottleneckDetection.cjs';

let tmpDir;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bottleneck-test-'));
});

afterEach(async () => {
  if (tmpDir) {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
});

describe('bottleneckDetection - scanConfigFiles recursivo', () => {
  it('escanea configs en raiz y subdirectorios respetando limite de profundidad', async () => {
    const configDir = path.join(tmpDir, 'config');
    await fs.mkdir(path.join(configDir, 'sub1', 'sub2', 'too_deep'), { recursive: true });
    await fs.mkdir(path.join(configDir, '.hidden'), { recursive: true });

    await fs.writeFile(path.join(configDir, 'sodium-options.json'), JSON.stringify({ quality: { fog: 'FAST' } }));
    await fs.writeFile(path.join(configDir, 'sub1', 'xaero.toml'), 'max_entities = 32\n');
    await fs.writeFile(path.join(configDir, 'sub1', 'sub2', 'oculus.properties'), 'shaderPack=\nfog=false\n');
    await fs.writeFile(path.join(configDir, 'sub1', 'sub2', 'too_deep', 'ignored.json'), '{"a":1}');
    await fs.writeFile(path.join(configDir, '.hidden', 'secret.json'), '{"a":1}');

    const scanned = await bottleneck.scanConfigFiles(configDir, 2);
    const files = scanned.map(c => c.file).sort();

    expect(files).toEqual([
      'sodium-options.json',
      'sub1/sub2/oculus.properties',
      'sub1/xaero.toml',
    ]);
  });
});

describe('bottleneckDetection - analyzeBottlenecks y quickScan', () => {
  it('detecta mods pesados, ausencia de optimizadores y limitaciones de hardware', async () => {
    const modsDir = path.join(tmpDir, 'mods');
    const configDir = path.join(tmpDir, 'config');
    await fs.mkdir(modsDir, { recursive: true });
    await fs.mkdir(path.join(configDir, 'nested'), { recursive: true });

    const heavyNames = ['create', 'mekanism', 'alexsmobs', 'iceandfire', 'enderio', 'thermal'];
    for (const name of heavyNames) {
      const zip = new AdmZip();
      zip.addFile('fabric.mod.json', Buffer.from(JSON.stringify({ name })));
      zip.writeZip(path.join(modsDir, `${name}-1.0.jar`));
    }
    await fs.writeFile(path.join(configDir, 'nested', 'sodium-options.json'), '{"quality":{}}');

    const hardware = {
      cpu: { physicalCores: 2, logicalCores: 4 },
      ram: { totalGB: 6, availableGB: 2 },
      gpu: { vendor: 'Test', model: 'LowGPU', vramGB: 2 },
    };

    const report = await bottleneck.analyzeBottlenecks(tmpDir, hardware);
    expect(report.modSummary.total).toBe(6);
    expect(report.modSummary.heavy).toBe(6);
    expect(report.modSummary.optimization).toBe(0);
    expect(report.configsScanned).toContain('nested/sodium-options.json');
    expect(report.bottlenecks.gpu.severity).toBe('critical');
    expect(report.bottlenecks.cpu.severity).toBe('critical');
    expect(report.recommendations.length).toBeGreaterThan(0);

    const quick = await bottleneck.quickScan(tmpDir);
    expect(quick.modsFound).toBe(6);
    expect(quick.heavyMods).toBe(6);
    expect(quick.hasOptimizationMods).toBe(false);
    expect(quick.riskLevel).toBe('high');
  });
});
