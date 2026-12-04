import { describe, it, expect } from 'vitest';
import hw from '../services/hardwareRecommendations.cjs';

describe('hardwareRecommendations', () => {
  it('clasifica segun el componente mas limitante (cuello de botella)', () => {
    const unbalanced = hw.generateRecommendation({
      cpu: { manufacturer: 'AMD', brand: 'Ryzen 9', logicalCores: 32 },
      ram: { totalGB: 32 },
      gpu: { vendor: 'Intel', model: 'UHD', vramGB: 1 },
    });
    expect(unbalanced.cpuTier).toBe('extreme');
    expect(unbalanced.ramTier).toBe('high');
    expect(unbalanced.gpuTier).toBe('low');
    expect(unbalanced.tier).toBe('low');
    expect(unbalanced.profile).toBe('heavy-modpack');
    expect(unbalanced.priority).toBe('critical');
  });

  it('clasifica correctamente hardware de gama media, alta y extrema', () => {
    const mid = hw.generateRecommendation({
      cpu: { manufacturer: 'Intel', brand: 'i5', logicalCores: 8 },
      ram: { totalGB: 16 },
      gpu: { vendor: 'NVIDIA', model: 'RTX 3060', vramGB: 6 },
    });
    expect(mid.tier).toBe('mid');
    expect(mid.priority).toBe('recommended');

    const extreme = hw.generateRecommendation({
      cpu: { manufacturer: 'AMD', brand: 'Threadripper', logicalCores: 32 },
      ram: { totalGB: 64 },
      gpu: { vendor: 'NVIDIA', model: 'RTX 4090', vramGB: 24 },
    });
    expect(extreme.tier).toBe('extreme');
    expect(extreme.profile).toBe('default');
    expect(extreme.categories).toEqual(['engine_system']);
  });

  it('devuelve descripciones de categorias y perfil completo', async () => {
    const descs = hw.getCategoryDescriptions();
    expect(descs.gpu_vram).toBeTruthy();
    expect(descs.cpu_entities).toBeTruthy();

    const full = await hw.getHardwareOptimizationProfile({
      cpu: { manufacturer: 'Intel', brand: 'i7', logicalCores: 16 },
      ram: { totalGB: 32 },
      gpu: { vendor: 'NVIDIA', model: 'RTX 4070', vramGB: 12 },
    });
    expect(full.recommendation.tier).toBe('high');
    expect(Array.isArray(full.availableProfiles)).toBe(true);
    expect(full.availableProfiles).toContain('default');
  });
});
