import { describe, it, expect } from 'vitest';
import { DanceLogic, MixLogic, configForAge, MOVES, LAYERS, STEPS } from '../src/games/danceparty/logic.js';
import manifest from '../src/games/danceparty/manifest.js';
import { mulberry32 } from '../src/lib/rng.js';

describe('DanceLogic', () => {
  it('scales by age', () => {
    expect(configForAge(3).moves).toBe(3);
    expect(configForAge(10).moves).toBe(6);
    expect(configForAge(3).maxLen).toBeLessThan(configForAge(10).maxLen);
    expect(MOVES.length).toBeGreaterThanOrEqual(6);
  });
  it('sequences use valid moves, grow, then cap; never 3 identical in a row', () => {
    const g = new DanceLogic(mulberry32(4), 8);
    const lens = [];
    for (let r = 0; r < 14; r++) {
      expect(g.seq.every((m) => m >= 0 && m < g.moves)).toBe(true);
      for (let i = 2; i < g.seq.length; i++) expect(g.seq[i] === g.seq[i - 1] && g.seq[i] === g.seq[i - 2]).toBe(false);
      lens.push(g.seq.length);
      for (const m of [...g.seq]) g.input(m);
      g.newRound();
    }
    expect(lens[1]).toBeGreaterThan(lens[0]);
    expect(Math.max(...lens)).toBe(g.maxLen);
  });
  it('wrong move restarts the sequence gently, never fails; perfect scores 2', () => {
    const g = new DanceLogic(mulberry32(5), 6);
    expect(g.input((g.seq[0] + 1) % g.moves).type).toBe('wrong');
    expect(g.pos).toBe(0);
    expect(g.score).toBe(0);
    let res;
    for (const m of [...g.seq]) res = g.input(m);
    expect(res).toEqual({ type: 'complete', perfect: false });
    expect(g.score).toBe(1);
    g.newRound();
    for (const m of [...g.seq]) res = g.input(m);
    expect(res.perfect).toBe(true);
    expect(g.score).toBe(3);
  });
  it('rejects invalid input and rapid garbage input', () => {
    const g = new DanceLogic(mulberry32(6), 3);
    for (const bad of [NaN, -1, 99, 1.5, undefined, null]) expect(g.input(bad).type).toBe('invalid');
    for (let i = 0; i < 500; i++) g.input(i % 7);
    expect(g.pos).toBeGreaterThanOrEqual(0);
    expect(g.pos).toBeLessThan(g.seq.length + 1);
  });
  it('bot simulation: star thresholds reachable per age band', () => {
    // A session is ~24 DJ calls (retries after a slip also count, ~3-4 min). Bot taps each move right with probability p.
    const stars = manifest.stars;
    const skill = { 3: 0.82, 6: 0.9, 10: 0.95 };
    const out = {};
    for (const age of [3, 6, 10]) {
      const scores = [];
      for (let s = 0; s < 300; s++) {
        const rnd = mulberry32(1000 + s);
        const g = new DanceLogic(mulberry32(s + 1), age);
        for (let call = 0; call < 24; call++) {
          let res = { type: 'ok' };
          for (let k = 0; k < g.seq.length; k++) {
            const exp = g.expected();
            res = g.input(rnd() < skill[age] ? exp : (exp + 1) % g.moves);
            if (res.type !== 'ok') break;
          }
          if (res.type === 'complete') g.newRound();
        }
        scores.push(g.score);
      }
      scores.sort((a, b) => a - b);
      out[age] = { p10: scores[30], med: scores[150], p90: scores[270], max: scores[299] };
      expect(scores[150]).toBeGreaterThanOrEqual(stars[0]);
      expect(scores[30]).toBeLessThan(stars[2]);
    }
    console.log('danceparty bot sim (24 calls, 300 runs):', JSON.stringify(out), 'stars', stars);
  });
});

describe('MixLogic', () => {
  it('toggle layers and emit notes only for active layers', () => {
    const m = new MixLogic();
    expect(m.notesAt(0)).toEqual([]);
    expect(m.toggle(0)).toBe(true);
    expect(m.notesAt(0).length).toBeGreaterThan(0);
    expect(m.toggle(0)).toBe(false);
    expect(m.toggle(99)).toBe(false);
    expect(m.activeCount).toBe(0);
  });
  it('every step index (even negative/huge) is safe and tiles stay in 0..1', () => {
    const m = new MixLogic();
    LAYERS.forEach((_, i) => m.toggle(i));
    for (const s of [-5, 0, 7, STEPS, 1e6]) {
      expect(() => m.notesAt(s)).not.toThrow();
      const t = m.tiles(6, 5, s);
      expect(t).toHaveLength(30);
      expect(t.every((v) => v >= 0 && v <= 1)).toBe(true);
    }
    let total = 0;
    for (let s = 0; s < STEPS; s++) total += m.notesAt(s).length;
    expect(total).toBeGreaterThan(16);
  });
});
