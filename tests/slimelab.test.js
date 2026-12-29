import { describe, it, expect } from 'vitest';
import { SlimeLogic, N, PARTS, MAX_ITEMS } from '../src/games/slimelab/logic.js';
import { mulberry32 } from '../src/lib/rng.js';

const mk = () => new SlimeLogic(mulberry32(1), 360, 520);
const sane = (s) => s.nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y) && n.x >= 0 && n.x <= s.w && n.y >= 0 && n.y <= s.h);

describe('SlimeLogic', () => {
  it('rests as a circle and stays stable', () => {
    const s = mk();
    for (let i = 0; i < 300; i++) s.step(16);
    expect(sane(s)).toBe(true);
    expect(s.nodes).toHaveLength(N);
    const c = s.centroid();
    expect(Math.hypot(c.x - s.home.x, c.y - s.home.y)).toBeLessThan(5);
  });
  it('inside touch squishes, edge touch stretches; far touch ignored', () => {
    const s = mk();
    expect(s.down(1, s.home.x, s.home.y)).toBe('squish');
    expect(s.down(2, s.home.x + s.R * 1.1, s.home.y)).toBe('stretch');
    expect(s.down(3, 2, 2)).toBeNull();
  });
  it('stretch follows the finger then springs back', () => {
    const s = mk();
    s.down(1, s.home.x + s.R, s.home.y);
    for (let i = 0; i < 60; i++) { s.move(1, s.home.x + s.R * 2, s.home.y); s.step(16); }
    const far = Math.max(...s.nodes.map((n) => n.x - s.home.x));
    expect(far).toBeGreaterThan(s.R * 1.3);
    s.up(1);
    for (let i = 0; i < 400; i++) s.step(16);
    expect(Math.max(...s.nodes.map((n) => Math.hypot(n.x - s.home.x, n.y - s.home.y)))).toBeLessThan(s.R * 1.25);
  });
  it('huge dt, NaN, and rapid multi-touch input never explode or escape', () => {
    const s = mk();
    const rng = mulberry32(5);
    for (let i = 0; i < 600; i++) {
      const id = i % 5;
      if (i % 3 === 0) s.down(id, rng() * s.w, rng() * s.h);
      s.move(id, rng() * s.w * 1.5 - 50, rng() * s.h * 1.5 - 50);
      if (i % 7 === 0) s.up(id);
      if (i % 50 === 0) { s.move(id, NaN, 3); s.down(id, Infinity, 1); }
      s.step(i % 11 === 0 ? 5000 : i % 13 === 0 ? NaN : 16);
      expect(sane(s)).toBe(true);
    }
    s.releaseAll();
    for (let i = 0; i < 400; i++) s.step(1e9);
    expect(sane(s)).toBe(true);
    const r = s.nodes.map((n) => Math.hypot(n.x - s.centroid().x, n.y - s.centroid().y));
    expect(Math.min(...r)).toBeGreaterThan(s.R * 0.4);
    expect(Math.max(...r)).toBeLessThan(s.R * 2.5);
  });
  it('mixes colours towards the dye', () => {
    const s = mk();
    const before = s.colorHex;
    s.mix('#ff6b9d', 0.5);
    expect(s.colorHex).not.toBe(before);
    for (let i = 0; i < 40; i++) s.mix('#ff6b9d', 0.5);
    expect(s.colorHex).toBe('#ff6b9d');
  });
  it('glitter/sprinkles only inside, capped, follow the blob', () => {
    const s = mk();
    expect(s.addItem('glitter', 1, 1)).toBe(false);
    for (let i = 0; i < MAX_ITEMS + 30; i++) expect(s.addItem(i % 2 ? 'glitter' : 'sprinkle', s.home.x + (i % 9) - 4, s.home.y + 3)).toBe(true);
    expect(s.items).toHaveLength(MAX_ITEMS);
    const p0 = s.itemPos(s.items[0]);
    s.down(1, s.home.x + s.R, s.home.y);
    for (let i = 0; i < 30; i++) { s.move(1, s.home.x + s.R * 1.8, s.home.y); s.step(16); }
    const p1 = s.itemPos(s.items[0]);
    expect(Number.isFinite(p1.x)).toBe(true);
    expect(p0.x).not.toBe(p1.x);
  });
  it('creature goal completes after all parts, tidy resets', () => {
    const s = mk();
    expect(s.addPart('wings', s.home.x, s.home.y)).toBeNull();
    PARTS.forEach((p, i) => {
      const r = s.addPart(p, s.home.x + i * 5, s.home.y - 10);
      expect(r).toBe(i === PARTS.length - 1 ? 'creature' : 'part');
    });
    expect(s.creatures).toBe(1);
    expect(s.partsLeft()).toEqual([]);
    s.clearCreature();
    expect(s.partsLeft()).toHaveLength(PARTS.length);
    s.addItem('glitter', s.home.x, s.home.y); s.tidy();
    expect(s.items).toHaveLength(0);
  });
  it('resize keeps everything inside the new bounds', () => {
    const s = mk();
    s.resize(320, 300);
    for (let i = 0; i < 50; i++) s.step(16);
    expect(sane(s)).toBe(true);
  });
});
