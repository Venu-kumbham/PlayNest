import { describe, it, expect } from 'vitest';
import { TowerLogic, configFor, WORLD } from '../src/games/towerstack/logic.js';
import { mulberry32 } from '../src/lib/rng.js';

const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

describe('TowerLogic', () => {
  it('scales difficulty by age', () => {
    expect(configFor(3).baseW).toBeGreaterThan(configFor(6).baseW);
    expect(configFor(6).baseW).toBeGreaterThan(configFor(10).baseW);
    expect(configFor(3).periodMs).toBeGreaterThan(configFor(10).periodMs);
  });
  it('perfect drop keeps width, combo grows points', () => {
    const g = new TowerLogic(mulberry32(1), 6);
    const w0 = g.width;
    const r = g.dropAt(g.top.x + 0.5);
    expect(r.type).toBe('perfect');
    expect(g.width).toBe(w0);
    const r2 = g.dropAt(g.top.x);
    expect(r2.points).toBeGreaterThan(r.points);
    const g2 = new TowerLogic(mulberry32(1), 6);
    g2.dropAt(g2.top.x + 8);
    const w1 = g2.width;
    for (let i = 0; i < 3; i++) g2.dropAt(g2.top.x);
    expect(g2.width).toBeGreaterThan(w1);
    for (let i = 0; i < 30; i++) g2.dropAt(g2.top.x);
    expect(g2.width).toBeLessThanOrEqual(g2.cfg.baseW);
  });
  it('overhang is trimmed', () => {
    const g = new TowerLogic(mulberry32(1), 6);
    const w0 = g.width;
    const r = g.dropAt(g.top.x + 10);
    expect(r.type).toBe('good');
    expect(g.width).toBeCloseTo(w0 - 10, 5);
    expect(r.cut.w).toBeCloseTo(10, 5);
    expect(g.combo).toBe(0);
  });
  it('a miss restarts a fresh tower but keeps best', () => {
    const g = new TowerLogic(mulberry32(1), 6);
    g.dropAt(g.top.x); g.dropAt(g.top.x);
    const best = g.best;
    expect(best).toBeGreaterThan(0);
    const r = g.dropAt(0);
    expect(r.type).toBe('miss');
    expect(g.height).toBe(0);
    expect(g.score).toBe(0);
    expect(g.best).toBe(best);
    expect(g.bestHeight).toBe(2);
    expect(g.towers).toBe(1);
  });
  it('huge dt, NaN and rapid input never break state', () => {
    const g = new TowerLogic(mulberry32(2), 5);
    for (let i = 0; i < 2000; i++) {
      g.update(i % 7 === 0 ? 1e12 : i % 5 === 0 ? NaN : 16);
      expect(Number.isFinite(g.x)).toBe(true);
      expect(g.x).toBeGreaterThanOrEqual(0);
      expect(g.x).toBeLessThanOrEqual(WORLD);
      if (i % 3 === 0) g.drop();
      if (i % 11 === 0) g.dropAt(NaN);
      expect(g.width).toBeGreaterThan(0);
      expect(g.blocks.length).toBeGreaterThanOrEqual(1);
    }
  });
  it('width never shrinks below minW', () => {
    const g = new TowerLogic(mulberry32(3), 10);
    for (let i = 0; i < 200; i++) g.dropAt(g.top.x + g.width * 0.4);
    for (const b of g.blocks) expect(b.w).toBeGreaterThanOrEqual(g.cfg.minW);
  });

  it('bot simulation: star thresholds reachable per age', async () => {
    const { default: manifest } = await import('../src/games/towerstack/manifest.js');
    const sigma = { 3: 11, 6: 7, 10: 4 }; // aiming error std-dev in world units for a casual child of that age
    const ATTEMPTS = 8; // towers in one play session
    const out = {};
    for (const age of [3, 6, 10]) {
      const bests = [];
      for (let s = 0; s < 60; s++) {
        const r = mulberry32(100 + s);
        const g = new TowerLogic(r, age);
        let drops = 0;
        while (g.towers < ATTEMPTS && drops < 4000) { g.dropAt(g.top.x + gauss(r) * sigma[age]); drops++; }
        bests.push(g.best);
      }
      bests.sort((a, b) => a - b);
      out[age] = { p10: bests[6], median: bests[30], p90: bests[54] };
    }
    console.log('towerstack bot (best score of 8 towers):', JSON.stringify(out), 'stars', manifest.stars);
    for (const age of [3, 6, 10]) {
      expect(out[age].median).toBeGreaterThanOrEqual(manifest.stars[0]);
    }
    expect(out[10].median).toBeGreaterThanOrEqual(manifest.stars[1]);
    expect(out[3].median).toBeLessThan(manifest.stars[2]);
    expect(out[3].p90).toBeGreaterThanOrEqual(manifest.stars[1]);
    expect(out[10].p90).toBeGreaterThanOrEqual(manifest.stars[2]);
  });
});
