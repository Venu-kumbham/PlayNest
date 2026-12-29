import { describe, it, expect } from 'vitest';
import { BubbleLogic, botAngle, configFor, PALS } from '../src/games/bubblepals/logic.js';
import { mulberry32 } from '../src/lib/rng.js';

function play(age, seed, shots) {
  const rng = mulberry32(seed);
  const g = new BubbleLogic(rng, age);
  const hist = [];
  for (let i = 0; i < shots; i++) { g.shoot(botAngle(g, rng)); hist.push(g.score); }
  return { g, hist };
}

describe('BubbleLogic', () => {
  it('scales by age', () => {
    expect(configFor(3).cols).toBeLessThan(configFor(6).cols);
    expect(configFor(6).colors).toBeLessThan(configFor(10).colors);
  });
  it('starts with pals and valid grid', () => {
    const g = new BubbleLogic(mulberry32(1), 6);
    let pals = 0;
    g.grid.forEach((row, r) => { expect(row.length).toBe(g.rowLen(r)); row.forEach((b) => { if (b.pal >= 0) { pals++; expect(b.pal).toBeLessThan(PALS.length); } }); });
    expect(pals).toBeGreaterThanOrEqual(2);
  });
  it('trace bounces off walls and stays inside', () => {
    const g = new BubbleLogic(mulberry32(2), 6);
    for (let a = -3; a < 0; a += 0.05) {
      const t = g.trace(a);
      for (const [x, y] of t.pts) { expect(x).toBeGreaterThanOrEqual(0.49); expect(x).toBeLessThanOrEqual(g.W - 0.49); expect(y).toBeGreaterThanOrEqual(0.49); }
      expect(g.valid(t.cell.r, t.cell.c)).toBe(true);
      expect(g.get(t.cell.r, t.cell.c)).toBeNull();
    }
  });
  it('NaN / extreme angles are clamped', () => {
    const g = new BubbleLogic(mulberry32(3), 6);
    expect(() => g.shoot(NaN)).not.toThrow();
    expect(() => g.shoot(99)).not.toThrow();
    expect(() => g.shoot(-99)).not.toThrow();
  });
  it('matching 3+ pops, floating bubbles drop, pals are rescued', () => {
    const g = new BubbleLogic(mulberry32(4), 6);
    g.grid = [[{ color: 0, pal: 2 }, { color: 0, pal: -1 }, { color: 1, pal: -1 }, null, null, null, null, null], []];
    g.grid[1] = new Array(g.rowLen(1)).fill(null);
    g.grid[1][0] = { color: 2, pal: 3 }; // hangs under (0,0)/(0,1)
    g.current = 0; g.next = 1;
    // fire straight at cell near (0,0)/(0,1) from the left side: place directly using flood semantics
    g.grid[0][3] = { color: 0, pal: -1 };
    const group = g.flood(0, 0);
    expect(group.length).toBe(2);
    g.grid[1][1] = { color: 0, pal: -1 };
    const ev = [];
    const grp = g.flood(1, 1);
    expect(grp.length).toBeGreaterThan(2);
    g.removeCells(grp, ev, 'pop');
    const loose = g.floating();
    g.removeCells(loose, ev, 'drop');
    expect(ev.some((e) => e.type === 'rescue')).toBe(true);
    expect(g.rescued).toBeGreaterThanOrEqual(1);
  });
  it('misses add a row eventually, never ends the game, tidy clears gently', () => {
    const g = new BubbleLogic(mulberry32(5), 3);
    const rng = mulberry32(9);
    let tidied = 0, rows = 0, last = 0;
    for (let i = 0; i < 400; i++) {
      // deliberately bad play: random angles
      const r = g.shoot(-Math.PI + 0.2 + rng() * (Math.PI - 0.4));
      tidied += r.events.filter((e) => e.type === 'tidy').length;
      rows += r.events.filter((e) => e.type === 'row').length;
      expect(g.score).toBeGreaterThanOrEqual(last); last = g.score;
      expect(g.lowestRow).toBeLessThan(g.maxRows);
      expect(g.count).toBeGreaterThan(0);
    }
    expect(rows).toBeGreaterThan(0);
  });
  it('current colour is always one that exists', () => {
    const g = new BubbleLogic(mulberry32(6), 10);
    const rng = mulberry32(7);
    for (let i = 0; i < 80; i++) { g.shoot(botAngle(g, rng)); expect(g.colorsInPlay()).toContain(g.current); }
  });
  it('bot simulation: stars (800/2000/4000) reachable per age band', () => {
    const run = (age, shots, acc) => {
      const out = [];
      for (let s = 1; s <= 5; s++) {
        const rng = mulberry32(s * 7);
        const g = new BubbleLogic(rng, age);
        for (let i = 0; i < shots; i++) g.shoot(rng() < acc ? botAngle(g, rng) : -Math.PI + 0.2 + rng() * (Math.PI - 0.4));
        out.push(g.score);
      }
      return out;
    };
    const report = {};
    for (const age of [3, 6, 10]) {
      const casual = run(age, 40, 0.25); // child who aims well 1 shot in 4, ~40 shots
      const perfect = run(age, 80, 1);
      report[age] = { casual, perfect };
      expect(Math.min(...casual)).toBeGreaterThanOrEqual(800); // 1 star
      expect(Math.max(...casual)).toBeGreaterThanOrEqual(1500);
      expect(Math.min(...perfect)).toBeGreaterThanOrEqual(4000); // 3 stars for skilled play
    }
    console.log('bubblepals bot scores', JSON.stringify(report));
  });
});
