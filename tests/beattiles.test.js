import { describe, it, expect } from 'vitest';
import { BeatLogic, SONGS, SONG_IDS, laneCountFor, bpmFor } from '../src/games/beattiles/logic.js';
import { mulberry32 as makeRng } from '../src/lib/rng.js';

describe('BeatLogic', () => {
  it('scales lanes and tempo by age', () => {
    expect([laneCountFor(4), laneCountFor(6), laneCountFor(9)]).toEqual([2, 3, 4]);
    expect(bpmFor(3)).toBeLessThan(bpmFor(6));
    expect(bpmFor(6)).toBeLessThan(bpmFor(10));
  });
  it('builds every song within lane range, in time order', () => {
    for (const id of SONG_IDS) {
      for (const age of [3, 6, 10]) {
        const g = new BeatLogic(makeRng(5), age, id);
        expect(g.total).toBeGreaterThanOrEqual(SONGS[id].melody.length);
        for (const n of g.notes) expect(n.lane).toBeGreaterThanOrEqual(0), expect(n.lane).toBeLessThan(g.lanes);
        for (let i = 1; i < g.notes.length; i++) expect(g.notes[i].t).toBeGreaterThanOrEqual(g.notes[i - 1].t);
      }
    }
  });
  it('perfect and good hits score, combo multiplier rises', () => {
    const g = new BeatLogic(makeRng(1), 10, 'nest');
    g.update(g.notes[0].t - g.time);
    const r = g.tap(g.notes[0].lane);
    expect(r.judge).toBe('perfect');
    expect(r.points).toBe(100);
    g.combo = 8;
    expect(g.multiplier).toBe(2);
    g.combo = 99;
    expect(g.multiplier).toBe(4);
    const g2 = new BeatLogic(makeRng(1), 10, 'nest');
    g2.update(g2.notes[0].t - g2.time + 150);
    expect(g2.tap(g2.notes[0].lane).judge).toBe('good');
  });
  it('tap with nothing in window is harmless', () => {
    const g = new BeatLogic(makeRng(1), 6, 'ode');
    expect(g.tap(0)).toBeNull();
    expect(g.score).toBe(0);
    expect(g.combo).toBe(0);
  });
  it('missed notes reset combo, never end the game early, song finishes', () => {
    const g = new BeatLogic(makeRng(2), 6, 'twinkle');
    g.combo = 5;
    let misses = 0;
    for (let i = 0; i < 4000 && !g.done; i++) misses += g.update(16).filter((e) => e.type === 'miss').length;
    expect(g.done).toBe(true);
    expect(misses).toBe(g.total);
    expect(g.combo).toBe(0);
    expect(g.starsEarned([300, 900, 1800])).toBe(0);
  });
  it('perfect play earns stars; thresholds scale with song length', () => {
    const g = new BeatLogic(makeRng(3), 8, 'nest');
    for (const n of [...g.notes]) {
      g.update(Math.max(0, n.t - g.time));
      g.tap(n.lane);
    }
    g.update(1000);
    expect(g.done).toBe(true);
    expect(g.perfects).toBe(g.total);
    expect(g.starsEarned([300, 900, 1800])).toBe(3);
    expect(g.starThresholds([300, 900, 1800])[0]).toBeLessThan(300);
  });
  it('is deterministic for a seed', () => {
    const a = new BeatLogic(makeRng(9), 10, 'ode').notes.map((n) => n.lane);
    const b = new BeatLogic(makeRng(9), 10, 'ode').notes.map((n) => n.lane);
    expect(a).toEqual(b);
  });
});
