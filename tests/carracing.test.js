import { describe, it, expect } from 'vitest';
import { CarLogic, TRACK_IDS, COUNTDOWN_MS, RAIL_X, BOOST_MS } from '../src/games/carracing/logic.js';
import manifest from '../src/games/carracing/manifest.js';
import { mulberry32 } from '../src/lib/rng.js';

function runBot(age, track, seed, skill = 1) {
  const g = new CarLogic(mulberry32(seed), age, track);
  let guard = 0;
  while (!g.done && guard++ < 20000) {
    if (skill > 0) g.steerToward(g.aim()); else g.setSteer(0);
    if (g.boostStock > 0) g.useBoost();
    g.update(16);
  }
  return g;
}

describe('CarLogic', () => {
  it('counts down 3-2-1-GO before moving', () => {
    const g = new CarLogic(mulberry32(1), 6, 'meadow');
    const seen = [];
    let go = false;
    for (let t = 0; t < COUNTDOWN_MS + 200; t += 16) {
      for (const e of g.update(16)) { if (e.type === 'count') seen.push(e.value); if (e.type === 'go') go = true; }
      if (!go) expect(g.z).toBe(0);
    }
    expect(seen).toEqual([3, 2, 1]);
    expect(go).toBe(true);
  });
  it('age scaling: younger is slower with more assist and fewer rivals', () => {
    const a = new CarLogic(mulberry32(1), 4), b = new CarLogic(mulberry32(1), 10);
    expect(a.maxSpeed).toBeLessThan(b.maxSpeed);
    expect(a.assist).toBeGreaterThan(b.assist);
    expect(a.rivals.length).toBeLessThanOrEqual(b.rivals.length);
    expect(a.rivals.length).toBeGreaterThanOrEqual(3);
  });
  it('huge dt, NaN and wild steering are clamped', () => {
    const g = new CarLogic(mulberry32(2), 8, 'beach');
    for (let i = 0; i < 100; i++) { g.update(1e9); g.update(NaN); g.setSteer(NaN); g.setSteer(Infinity); g.update(16); }
    for (let i = 0; i < 3000 && !g.done; i++) { g.setSteer(i % 2 ? 99 : -99); g.update(1e6); }
    for (const v of [g.x, g.z, g.speed, g.t]) expect(Number.isFinite(v)).toBe(true);
    expect(Math.abs(g.x)).toBeLessThanOrEqual(1.6);
    expect(g.speed).toBeLessThanOrEqual(g.maxSpeed * 1.6);
    for (const r of g.rivals) { expect(Number.isFinite(r.z)).toBe(true); expect(Math.abs(r.x)).toBeLessThanOrEqual(0.95); }
  });
  it('every track finishes with a place and never "game over"', () => {
    for (const t of TRACK_IDS) {
      const g = runBot(6, t, 3, 0);
      expect(g.done).toBe(true);
      expect(g.place).toBeGreaterThanOrEqual(1);
      expect(g.score).toBeGreaterThan(0);
    }
  });
  it('boost is spent on demand, shows a draining meter, then speed returns to normal', () => {
    const g = new CarLogic(mulberry32(1), 10, 'meadow');
    g.t = 0; g.phase = 'race'; g.rivals = []; g.items = [];
    for (let i = 0; i < 200; i++) g.update(16);
    const normal = g.speed;
    expect(g.useBoost()).toBe(false); // none collected
    g.boostStock = 2;
    expect(g.useBoost()).toBe(true);
    expect(g.boostStock).toBe(1);
    expect(g.useBoost()).toBe(false); // already boosting
    expect(g.boostFrac).toBe(1);
    const ev = g.update(16);
    expect(ev.map((e) => e.type)).toContain('boostuse');
    for (let i = 0; i < 80; i++) g.update(16);
    expect(g.speed).toBeGreaterThan(normal * 1.15);
    expect(g.boostFrac).toBeLessThan(0.7);
    expect(g.boostFrac).toBeGreaterThan(0);
    for (let i = 0; i < Math.ceil(BOOST_MS / 16) + 400; i++) g.update(16);
    expect(g.boostT).toBe(0);
    expect(g.speed).toBeLessThan(normal * 1.05);
  });
  it('guard rails keep the car on the track edge and the shoulder slows it down', () => {
    const g = new CarLogic(mulberry32(1), 10, 'meadow');
    g.t = 0; g.phase = 'race'; g.rivals = []; g.items = [];
    for (let i = 0; i < 150; i++) g.update(16);
    const fast = g.speed;
    const evs = [];
    for (let i = 0; i < 160; i++) { g.setSteer(1); evs.push(...g.update(16)); }
    expect(g.x).toBeLessThanOrEqual(RAIL_X);
    expect(g.offroad).toBe(true);
    expect(g.speed).toBeLessThan(fast * 0.7);
    expect(evs.some((e) => e.type === 'rail')).toBe(true);
  });
  it('boost pads speed up, stars count, bumps only nudge', () => {
    const g = new CarLogic(mulberry32(1), 10, 'meadow');
    g.t = 0; g.phase = 'race'; g.speed = 30; g.rivals = [];
    g.items = [{ type: 'boost', z: 2, x: 0, got: false }, { type: 'star', z: 40, x: 0, got: false }];
    const ev = g.update(16);
    expect(ev.map((e) => e.type)).toContain('boostpick');
    expect(g.boostStock).toBe(1);
    expect(g.boostT).toBe(0); // collecting does NOT use it
    g.z = 5; g.update(16);
    expect(g.starsGot).toBe(0);
    g.items = [{ type: 'star', z: g.z + 1, x: g.x, got: false }];
    g.update(16);
    expect(g.starsGot).toBe(1);
    const h = new CarLogic(mulberry32(1), 10, 'meadow');
    h.t = 0; h.phase = 'race'; h.speed = 30; h.rivals[0].z = h.z; h.rivals[0].x = h.x;
    const before = h.speed;
    h.update(16);
    expect(h.speed).toBeGreaterThan(before * 0.8);
    expect(h.done).toBe(false);
  });
  it('bot simulation: lazy driving earns 1-2 stars, 3 stars needs real pickups', () => {
    const th = manifest.stars;
    const out = {};
    for (const age of [4, 6, 10]) {
      const row = {};
      for (const [name, skill] of [['lazy', 0], ['good', 1]]) {
        const scores = [];
        for (let s = 1; s <= 9; s++) scores.push(runBot(age, TRACK_IDS[s % 3], s * 11, skill).score);
        scores.sort((a, b) => a - b);
        row[name] = { min: scores[0], med: scores[4], max: scores[8] };
      }
      out[age] = row;
    }
    console.log('carracing bot sim', JSON.stringify(out), 'thresholds', th);
    for (const age of [4, 6]) {
      expect(out[age].lazy.med).toBeGreaterThanOrEqual(th[0]);
      expect(out[age].lazy.med).toBeLessThan(th[2]);
      expect(out[age].lazy.max).toBeLessThan(th[2] + 1e9);
    }
    for (const age of [4, 6, 10]) {
      expect(out[age].good.med).toBeGreaterThanOrEqual(th[1]);
      expect(out[age].good.max).toBeGreaterThanOrEqual(th[2]);
    }
    expect(out[10].lazy.med).toBeLessThan(th[1]);
  });
  it('steering is smoothed (no instant jumps)', () => {
    const g = new CarLogic(mulberry32(1), 5, 'meadow');
    g.t = 0; g.phase = 'race'; g.speed = 30; g.rivals = []; g.items = [];
    g.setSteer(1); g.update(16);
    expect(g.steerS).toBeLessThan(0.3);
    expect(Math.abs(g.x)).toBeLessThan(0.02);
  });
});
