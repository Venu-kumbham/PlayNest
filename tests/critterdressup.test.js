import { describe, it, expect } from 'vitest';
import { HATS, GLASSES, DressLogic, optionsFor, sanitize, defaultOutfit, MAX_GALLERY, SLOTS, BACKGROUNDS } from '../src/games/critterdressup/logic.js';
import { mulberry32 } from '../src/lib/rng.js';

describe('DressLogic', () => {
  it('age scales option counts', () => {
    for (const s of SLOTS) {
      expect(optionsFor(s, 3).length).toBeLessThanOrEqual(optionsFor(s, 6).length);
      expect(optionsFor(s, 6).length).toBeLessThanOrEqual(optionsFor(s, 10).length);
    }
  });
  it('set rejects unknown values, step wraps', () => {
    const g = new DressLogic(mulberry32(1), 10);
    expect(g.set('hat', 'nope')).toBe(false);
    expect(g.set('nope', 'x')).toBe(false);
    expect(g.set('hat', '👑')).toBe(true);
    const n = g.options('hat').length;
    for (let i = 0; i < n; i++) g.step('hat', 1);
    expect(g.cur.hat).toBe('👑');
    g.step('hat', -1);
    expect(g.cur.hat).not.toBe('👑');
  });
  it('shuffle is deterministic per seed and stays inside age options', () => {
    const a = new DressLogic(mulberry32(7), 3).shuffle();
    const b = new DressLogic(mulberry32(7), 3).shuffle();
    expect(a).toEqual(b);
    for (const s of SLOTS) expect(optionsFor(s, 3)).toContain(a[s]);
  });
  it('gallery holds at most 6, newest first, remove/load work', () => {
    const g = new DressLogic(mulberry32(1), 8);
    for (let i = 0; i < 9; i++) { g.step('hat'); g.save(); }
    expect(g.gallery).toHaveLength(MAX_GALLERY);
    const newest = g.gallery[0];
    expect(newest.hat).toBe(g.cur.hat);
    g.step('hat');
    expect(g.load(0)).toBe(true);
    expect(g.cur).toEqual(newest);
    expect(g.remove(99)).toBe(false);
    expect(g.remove(0)).toBe(true);
    expect(g.gallery).toHaveLength(5);
    expect(g.load(9)).toBe(false);
  });
  it('serialize/restore round-trips and survives garbage', () => {
    const g = new DressLogic(mulberry32(1), 8);
    g.shuffle(); g.save(); g.shuffle(); g.save();
    const h = new DressLogic(mulberry32(2), 8);
    expect(h.restore(JSON.parse(JSON.stringify(g.serialize())))).toBe(true);
    expect(h.cur).toEqual(g.cur);
    expect(h.gallery).toEqual(g.gallery);
    expect(h.restore(null)).toBe(false);
    h.restore({ cur: { critter: 'x', hat: 5 }, gallery: [1, null, { bg: 'beach' }, ...Array(20).fill({})] });
    expect(h.cur).toEqual(defaultOutfit());
    expect(h.gallery).toHaveLength(MAX_GALLERY);
    expect(h.gallery[2].bg).toBe('beach');
  });
  it('hats and glasses are accessories, not full faces', () => {
    for (const f of ['🤠', '🤓', '🥸', '😎']) { expect(HATS).not.toContain(f); expect(GLASSES).not.toContain(f); }
  });
  it('every background has a known song', () => {
    for (const b of BACKGROUNDS) expect(['meadow', 'candy', 'space', 'ocean', 'disco']).toContain(b.song);
  });
});
