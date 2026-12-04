import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { SearchCache } from '../services/searchCache.cjs';

let tmpCacheDir;

beforeEach(async () => {
  tmpCacheDir = await fs.mkdtemp(path.join(os.tmpdir(), 'search-cache-test-'));
});

afterEach(async () => {
  if (tmpCacheDir) {
    await fs.rm(tmpCacheDir, { recursive: true, force: true }).catch(() => {});
  }
});

describe('SearchCache', () => {
  it('almacena, recupera e invalida entradas correctamente', async () => {
    const cache = new SearchCache({ cacheDir: tmpCacheDir, ttlMs: 60_000 });
    const payload = { success: true, results: [{ title: 'Sodium' }] };

    const ok = await cache.set('sodium', '1.20.1', 'fabric', 'downloads', '', payload);
    expect(ok).toBe(true);

    const hit = await cache.get('sodium', '1.20.1', 'fabric', 'downloads', '');
    expect(hit).toEqual(payload);

    const miss = await cache.get('create', '1.20.1', 'forge', 'downloads', '');
    expect(miss).toBeNull();

    const removed = await cache.invalidate('sod');
    expect(removed).toBe(1);
    expect(await cache.get('sodium', '1.20.1', 'fabric', 'downloads', '')).toBeNull();
  });

  it('devuelve estadisticas seguras cuando la cache esta vacia y cuando tiene entradas', async () => {
    const cache = new SearchCache({ cacheDir: tmpCacheDir, ttlMs: 60_000 });
    const emptyStats = await cache.getStats();
    expect(emptyStats.entries).toBe(0);
    expect(emptyStats.oldestEntry).toBeNull();
    expect(emptyStats.newestEntry).toBeNull();

    await cache.set('jei', '1.20.1', 'forge', 'downloads', '', { results: [{ title: 'JEI' }] });
    const stats = await cache.getStats();
    expect(stats.entries).toBe(1);
    expect(stats.totalSizeBytes).toBeGreaterThan(0);
    expect(typeof stats.oldestEntry).toBe('number');

    await cache.clear();
    const afterClear = await cache.getStats();
    expect(afterClear.entries).toBe(0);
  });

  it('expira entradas antiguas segun ttlMs y aplica limite maxEntries', async () => {
    const shortCache = new SearchCache({ cacheDir: tmpCacheDir, ttlMs: 20 });
    await shortCache.set('old', '1.20.1', 'forge', 'downloads', '', { results: [] });
    await new Promise(r => setTimeout(r, 40));
    expect(await shortCache.get('old', '1.20.1', 'forge', 'downloads', '')).toBeNull();

    const boundedCache = new SearchCache({ cacheDir: tmpCacheDir, ttlMs: 60_000, maxEntries: 2 });
    await boundedCache.set('q1', '1.20.1', 'forge', 'downloads', '', { results: [1] });
    await boundedCache.set('q2', '1.20.1', 'forge', 'downloads', '', { results: [2] });
    await boundedCache.set('q3', '1.20.1', 'forge', 'downloads', '', { results: [3] });
    const stats = await boundedCache.getStats();
    expect(stats.entries).toBeLessThanOrEqual(2);
  });
});
