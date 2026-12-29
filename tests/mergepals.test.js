import { describe, it, expect } from 'vitest';
import { MergeLogic, RADII, TIERS } from '../src/games/mergepals/logic.js';

const rng = (seq) => { let i = 0; return () => seq[i++ % seq.length]; };
const run = (L, sec) => { const ev = []; for (let t = 0; t < sec; t += 0.016) ev.push(...L.update(0.016)); return ev; };

describe('mergepals logic', () => {
  it('has 10 tiers with growing radii', () => {
    expect(TIERS).toHaveLength(10);
    for (let i = 1; i < RADII.length; i++) expect(RADII[i]).toBeGreaterThan(RADII[i - 1]);
  });
  it('scales drop tiers and jar by age', () => {
    expect(new MergeLogic(rng([0.1]), 6).dropTiers).toBe(3);
    expect(new MergeLogic(rng([0.1]), 10).dropTiers).toBe(4);
    expect(new MergeLogic(rng([0.1]), 6).W).toBeGreaterThan(new MergeLogic(rng([0.1]), 10).W);
  });
  it('drops fall and settle on the floor', () => {
    const L = new MergeLogic(rng([0.1]), 6);
    const b = L.drop(100);
    expect(b).toBeTruthy();
    expect(L.drop(100)).toBeNull(); // cooldown
    run(L, 2);
    expect(L.balls[0].y).toBeCloseTo(L.H - L.balls[0].r, 0);
  });
  it('merges two equal pals into the next tier and scores', () => {
    const L = new MergeLogic(rng([0.1]), 6); // always tier 0
    L.drop(150); run(L, 1); L.cooldown = 0; L.drop(160);
    const ev = run(L, 2);
    const m = ev.find((e) => e.type === 'merge');
    expect(m).toBeTruthy();
    expect(m.tier).toBe(1);
    expect(m.isNew).toBe(true);
    expect(L.balls).toHaveLength(1);
    expect(L.balls[0].tier).toBe(1);
    expect(L.score).toBe(2);
    expect(L.discovered.has(1)).toBe(true);
  });
  it('chains multiply the merge value', () => {
    const L = new MergeLogic(rng([0.1]), 6);
    L.chain = 2; L.chainT = 1;
    const a = { id: 1, tier: 1, r: RADII[1], x: 100, y: 400, vx: 0, vy: 0 };
    const b = { ...a, id: 2, x: 110 };
    L.balls.push(a, b);
    const ev = []; L.merge(a, b, ev);
    expect(ev[0].chain).toBe(3);
    expect(L.score).toBe(4 * 3);
  });
  it('overflow tidies the top layer, keeps score and collection', () => {
    const L = new MergeLogic(rng([0.9]), 6);
    L.score = 123; L.discovered.add(5);
    for (let i = 0; i < 6; i++) L.balls.push({ id: 100 + i, tier: i % 3 + 1, r: RADII[2], x: 60 + i * 40, y: L.lineY, vx: 0, vy: 0, age: 5, wob: 0, landed: true });
    const before = L.balls.length;
    let tidied = false;
    for (let i = 0; i < 400 && !tidied; i++) {
      // hold balls in place to simulate a full jar
      for (const b of L.balls) { b.y = L.lineY - 5; b.vy = 0; }
      tidied = L.update(0.016).some((e) => e.type === 'tidy');
    }
    expect(tidied).toBe(true);
    expect(L.balls.length).toBeLessThan(before);
    expect(L.score).toBeGreaterThanOrEqual(123);
    expect(L.discovered.has(5)).toBe(true);
  });
  it('hint finds a matching pair and drop column', () => {
    const L = new MergeLogic(rng([0.1]), 6);
    L.balls.push({ id: 1, tier: 0, r: 15, x: 50, y: 420, vx: 0, vy: 0 }, { id: 2, tier: 0, r: 15, x: 120, y: 420, vx: 0, vy: 0 });
    const h = L.hint();
    expect(h.pair).toHaveLength(2);
    expect(h.dropX).toBeGreaterThan(0);
  });

  for (const age of [5, 10]) {
    it('packed jar (age ' + age + '): nothing escapes, overlaps stay small', () => {
      let r = 7; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
      for (const mode of ['center', 'random']) {
        const L = new MergeLogic(rnd, age);
        let tidies = 0, maxOv = 0, esc = 0;
        for (let f = 0; f < 60 * 300; f++) {
          if (f % 30 === 0) L.drop(mode === 'center' ? L.W / 2 : rnd() * L.W);
          L.update(1 / 60);
          for (const b of L.balls) if (b.x < b.r - 1 || b.x > L.W - b.r + 1 || b.y < b.r - 1 || b.y > L.H - b.r + 1) esc++;
          if (f % 20 === 0) for (let i = 0; i < L.balls.length; i++) for (let j = i + 1; j < L.balls.length; j++) { const a = L.balls[i], c = L.balls[j]; maxOv = Math.max(maxOv, a.r + c.r - Math.hypot(a.x - c.x, a.y - c.y)); }
        }
        expect(esc).toBe(0);
        expect(maxOv).toBeLessThan(25);
      }
    });
  }
});
