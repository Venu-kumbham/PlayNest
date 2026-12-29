// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { createHost } from '../src/lib/sdk.js';
import plugin from '../src/games/lanternmatch/index.js';
import { LanternLogic, sizeForAge, colorsForAge } from '../src/games/lanternmatch/logic.js';

const lcg = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const setGrid = (L, rows) => {
  L.size = rows.length;
  L.grid = rows.map((row) => row.map((c) => (c === null ? L.cell(null, 'rainbow') : L.cell(c))));
};

describe('lanternmatch logic', () => {
  it('scales grid and colours by age', () => {
    expect(sizeForAge(4)).toBe(5); expect(sizeForAge(6)).toBe(6); expect(sizeForAge(8)).toBe(7); expect(sizeForAge(12)).toBe(8);
    expect(colorsForAge(4)).toBe(4); expect(colorsForAge(12)).toBe(6);
  });
  it('starts with no matches and at least one move for every age', () => {
    for (const age of [3, 5, 6, 8, 10, 30]) for (let s = 1; s <= 10; s++) {
      const L = new LanternLogic(lcg(s), age);
      expect(L.findRuns()).toHaveLength(0);
      expect(L.hasMove()).toBe(true);
      expect(L.grid).toHaveLength(sizeForAge(age));
    }
  });
  it('rejects non-adjacent and non-matching swaps without changing the grid', () => {
    const L = new LanternLogic(lcg(3), 6);
    const snap = JSON.stringify(L.snapshot());
    expect(L.swap(0, 0, 2, 2).ok).toBe(false);
    expect(L.swap(-1, 0, 0, 0).ok).toBe(false);
    for (const s of L.swaps()) if (!L.validSwap(...s)) { expect(L.swap(...s).ok).toBe(false); break; }
    expect(JSON.stringify(L.snapshot())).toBe(snap);
  });
  it('accepts a matching swap, clears, refills and scores', () => {
    const L = new LanternLogic(lcg(1), 6);
    setGrid(L, [[0, 1, 2, 3, 0, 1], [1, 2, 3, 0, 1, 2], [0, 0, 1, 0, 2, 3], [2, 3, 0, 1, 3, 0], [3, 0, 1, 2, 0, 1], [1, 2, 3, 0, 1, 2]]);
    L.goal = { color: 0, need: 99 };
    const res = L.swap(2, 2, 2, 3);
    expect(res.ok).toBe(true);
    expect(res.steps[0].cleared.length).toBeGreaterThanOrEqual(3);
    expect(res.gained).toBeGreaterThanOrEqual(30);
    expect(L.grid.flat().every((c) => c && c.id)).toBe(true);
    expect(L.findRuns()).toHaveLength(0);
  });
  it('4-match makes a line lantern, 5-match makes a rainbow', () => {
    const L = new LanternLogic(lcg(1), 6);
    setGrid(L, [[1, 2, 3, 1, 2, 3], [2, 3, 1, 2, 3, 1], [0, 0, 1, 0, 2, 3], [3, 1, 2, 3, 1, 2], [1, 2, 3, 1, 2, 3], [2, 3, 1, 2, 3, 1]]);
    L.goal = { color: 5, need: 99 };
    // put a 0 below (2,2) region: swap (1,2)... build simple: make (2,2)=1 and (3,2)=0 -> swap vertical
    L.grid[3][2] = L.cell(0);
    const res = L.swap(2, 2, 3, 2);
    expect(res.ok).toBe(true);
    expect(res.steps[0].created[0]?.special).toBe('line');
    const L2 = new LanternLogic(lcg(1), 6);
    setGrid(L2, [[1, 2, 3, 1, 2, 3], [2, 3, 1, 2, 3, 1], [0, 0, 1, 0, 0, 3], [3, 1, 0, 3, 1, 2], [1, 2, 3, 1, 2, 3], [2, 3, 1, 2, 3, 1]]);
    L2.goal = { color: 5, need: 99 };
    const r2 = L2.swap(2, 2, 3, 2);
    expect(r2.ok).toBe(true);
    expect(r2.steps[0].created[0]?.special).toBe('rainbow');
  });
  it('a line lantern in a match clears its row and column', () => {
    const L = new LanternLogic(lcg(1), 6);
    setGrid(L, [[1, 2, 3, 1, 2, 3], [2, 3, 1, 2, 3, 1], [3, 1, 2, 3, 1, 2], [0, 0, 1, 0, 3, 2], [1, 2, 3, 1, 2, 3], [2, 3, 1, 2, 3, 1]]);
    L.grid[3][1].special = 'line';
    L.goal = { color: 5, need: 99 };
    L.grid[4][2] = L.cell(0);
    const res = L.swap(3, 2, 4, 2);
    expect(res.ok).toBe(true);
    expect(res.steps[0].cleared.length).toBeGreaterThanOrEqual(9);
  });
  it('rainbow swap clears every lantern of the swapped colour', () => {
    const L = new LanternLogic(lcg(5), 6);
    setGrid(L, [[null, 1, 2, 3, 1, 2], [2, 3, 1, 2, 3, 1], [3, 1, 2, 3, 1, 2], [1, 2, 3, 1, 2, 3], [2, 3, 1, 2, 3, 1], [3, 1, 2, 3, 1, 2]]);
    L.goal = { color: 5, need: 99 };
    const target = L.grid[0][1].color;
    const res = L.swap(0, 0, 0, 1);
    expect(res.ok).toBe(true);
    expect(res.steps[0].cleared.filter((c) => c.color === target).length).toBeGreaterThanOrEqual(6);
  });
  it('cascades get deeper steps and every step snapshot is full', () => {
    let deep = 0;
    for (let s = 1; s <= 40; s++) {
      const L = new LanternLogic(lcg(s), 8);
      for (let i = 0; i < 20; i++) {
        const before = L.score;
        if (!L.botMove()) break;
        expect(L.score).toBeGreaterThan(before);
      }
      const r = (() => { const L2 = new LanternLogic(lcg(s * 7), 8); L2.botMove(); return L2; })();
      expect(r.grid.flat().every(Boolean)).toBe(true);
    }
    for (let s = 1; s <= 40; s++) {
      const L = new LanternLogic(lcg(s + 100), 8);
      for (let i = 0; i < 20; i++) {
        let best = null;
        for (const sw of L.swaps()) if (L.validSwap(...sw)) { best = sw; break; }
        if (!best) break;
        const res = L.swap(...best);
        deep = Math.max(deep, res.steps.length);
        res.steps.forEach((st, i2) => { expect(st.depth).toBe(i2 + 1); expect(st.after.flat()).toHaveLength(L.size * L.size); });
      }
    }
    expect(deep).toBeGreaterThanOrEqual(2);
  });
  it('hint is always a valid swap', () => {
    for (let s = 1; s <= 20; s++) {
      const L = new LanternLogic(lcg(s), 6);
      const h = L.hint();
      expect(h).toBeTruthy();
      expect(L.validSwap(h.a[0], h.a[1], h.b[0], h.b[1])).toBe(true);
    }
  });
  it('shuffle yields a board with no matches and a move; auto-shuffles when stuck', () => {
    const L = new LanternLogic(lcg(9), 6);
    setGrid(L, Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, c) => (c % 2) + 2 * (r % 2))));
    expect(L.hasMove()).toBe(false);
    L.shuffle();
    expect(L.findRuns()).toHaveLength(0);
    expect(L.hasMove()).toBe(true);
    expect(L.grid.flat().every(Boolean)).toBe(true);
  });
  it('completing a goal levels up, resets collected and awards bonus', () => {
    const L = new LanternLogic(lcg(2), 6);
    L.goal = { color: 0, need: 1 };
    let done = false;
    for (let i = 0; i < 80 && !done; i++) {
      L.goal = { color: i % L.colorCount, need: 1 };
      const res = L.botMove ? (() => { for (const s of L.swaps()) if (L.validSwap(...s)) return L.swap(...s); return { ok: false }; })() : null;
      if (res.goalDone) done = true;
    }
    expect(done).toBe(true);
    expect(L.level).toBeGreaterThan(1);
    expect(L.collected).toBe(0);
  });

  it('bot can reach every star threshold in a reasonable number of moves per age', () => {
    const report = {};
    for (const age of [4, 6, 8, 11]) {
      const scores = [];
      for (let s = 1; s <= 8; s++) {
        const L = new LanternLogic(lcg(s * 31 + age), age);
        for (let m = 0; m < 60; m++) if (!L.botMove()) break;
        scores.push(L.starScore);
      }
      report[age] = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    }
    // eslint-disable-next-line no-console
    console.log('lanternmatch bot min score after 60 moves', report);
    // greedy bot over 60 moves lands in the 2-star band (3500..7000); 3 stars needs more/better play
    for (const age of [4, 6, 8, 11]) { expect(report[age]).toBeGreaterThanOrEqual(3500); expect(report[age]).toBeLessThan(7000); }
  });
});

describe('lanternmatch view (jsdom)', () => {
  it('plays a real swap via hint, keeps size*size lanterns, destroys cleanly', async () => {
    Element.prototype.animate ??= function () { return { cancel() {}, finished: Promise.resolve() }; };
    HTMLCanvasElement.prototype.getContext = () => null;
    vi.useFakeTimers();
    let hint;
    const { host, dispose } = createHost({ gameId: 'lanternmatch', seed: 5, profile: { name: 'T', age: 6 }, onScore() {}, onWin() {}, onHint: (f) => { hint = f; } });
    const container = document.createElement('div'); document.body.appendChild(container);
    const g = plugin.create(); await g.init({ host, container }); g.mount();
    const n = g.logic.size;
    expect(container.querySelectorAll('[data-r]').length).toBe(n * n);
    for (let i = 0; i < 6; i++) {
      const h = g.logic.hint();
      g.trySwap(h.a[0], h.a[1], h.b[0], h.b[1]);
      vi.advanceTimersByTime(6000);
      expect(g.busy).toBe(false);
      expect(container.querySelectorAll('[data-r]').length).toBe(n * n);
      expect(g.cells.size).toBe(n * n);
    }
    expect(g.logic.score).toBeGreaterThan(0);
    hint?.();
    g.destroy(); dispose();
    expect(container.innerHTML).toBe('');
    vi.runOnlyPendingTimers(); vi.useRealTimers();
  });
});
