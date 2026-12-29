import { describe, it, expect } from 'vitest';
import { HopLogic, configForAge, harmonyDegree, MIN_D, MAX_D } from '../src/games/skyhopper/logic.js';
import manifest from '../src/games/skyhopper/manifest.js';
import { mulberry32 } from '../src/lib/rng.js';

// Bot: waits until the meter matches the aim (plus noise), taps, runs the hop out.
function simulate(age, sigma, hops, seed) {
  const g = new HopLogic(mulberry32(seed), age);
  const rnd = mulberry32(seed + 99);
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) * 2; // ~N(0, 1)
  let whoops = 0, guard = 0;
  while (g.landings + g.whoops < hops && guard++ < 2e6) {
    if (g.state === 'ground') {
      const want = Math.min(1, Math.max(0, g.meterFor(g.nextCloud) + gauss() * sigma));
      let n = 0;
      while (Math.abs(g.meter - want) > 0.012 && n++ < 1000) g.update(8);
      g.tap();
    }
    g.update(16);
  }
  whoops = g.whoops;
  return { g, whoops };
}

describe('HopLogic', () => {
  it('scales cloud size and tempo by age', () => {
    expect(configForAge(3).w).toBeGreaterThan(configForAge(10).w);
    expect(configForAge(3).bpm).toBeLessThan(configForAge(10).bpm);
  });
  it('meter is a beat-locked triangle wave within 0..1', () => {
    const g = new HopLogic(mulberry32(1), 6);
    let lo = 1, hi = 0;
    for (let i = 0; i < 400; i++) { g.update(10); lo = Math.min(lo, g.meter); hi = Math.max(hi, g.meter); }
    expect(lo).toBeLessThan(0.05);
    expect(hi).toBeGreaterThan(0.95);
  });
  it('hop distance maps the meter and lands on a cloud with a rising note', () => {
    const g = new HopLogic(mulberry32(2), 6);
    expect(g.distanceFor(0)).toBe(MIN_D);
    expect(g.distanceFor(1)).toBe(MAX_D);
    const target = g.nextCloud;
    let n = 0;
    while (Math.abs(g.meter - g.meterFor(target)) > 0.01 && n++ < 2000) g.update(5);
    expect(g.tap()).toBe(true);
    expect(g.tap()).toBe(false); // already airborne
    const ev = g.update(2000);
    const land = ev.find((e) => e.type === 'land');
    expect(land).toBeTruthy();
    expect(land.degree).toBe(harmonyDegree(0));
    expect(g.score).toBeGreaterThan(0);
  });
  it('harmony climbs over time and stays finite', () => {
    expect(harmonyDegree(0)).toBeLessThan(harmonyDegree(16));
    expect(harmonyDegree(16)).toBeLessThan(harmonyDegree(64));
    expect(Number.isFinite(harmonyDegree(1e6))).toBe(true);
  });
  it('a miss is a whoops: falls, bounces back to the last cloud, score kept', () => {
    const g = new HopLogic(mulberry32(4), 6);
    g.score = 5; g.landings = 3;
    // force a hop into empty sky
    let n = 0;
    while (g.aim && n++ < 2000) g.update(5);
    expect(g.aim).toBeNull();
    g.tap();
    const evs = g.update(500).concat(g.update(3000));
    expect(evs.some((e) => e.type === 'whoops')).toBe(true);
    expect(evs.some((e) => e.type === 'rescued')).toBe(true);
    expect(g.state).toBe('ground');
    expect(g.x).toBe(g.cur.x);
    expect(g.score).toBe(5);
    expect(g.combo).toBe(0);
  });
  it('huge dt and rapid taps never break the state', () => {
    const g = new HopLogic(mulberry32(7), 8);
    for (let i = 0; i < 300; i++) { g.tap(); g.update(i % 7 === 0 ? 1e9 : 3); }
    for (const v of [g.x, g.y, g.t, g.score]) expect(Number.isFinite(v)).toBe(true);
    expect(g.clouds.length).toBeLessThan(80);
    g.update(NaN);
    expect(Number.isFinite(g.x)).toBe(true);
  });
  it('bot sim: stars reachable for every age band', () => {
    const [s1, s2, s3] = manifest.stars;
    const out = {};
    for (const [age, sigma] of [[3, 0.12], [5, 0.1], [8, 0.08], [11, 0.06]]) {
      const { g, whoops } = simulate(age, sigma, 80, age * 5);
      // score after 80 attempts, with whoops
      out[age] = { score: g.score, landings: g.landings, whoops, height: +g.height.toFixed(1) };
      expect(g.score).toBeGreaterThanOrEqual(s1);
    }
    // a good (low-noise) player reaches 3 stars within ~60 hops at every age
    for (const age of [3, 6, 9, 12]) {
      const { g } = simulate(age, 0.03, 60, age);
      out['good' + age] = g.score;
      expect(g.score).toBeGreaterThanOrEqual(s3);
    }
    console.log('skyhopper bot sims:', JSON.stringify(out), 'stars', s1, s2, s3);
    expect(MAX_D).toBeGreaterThan(MIN_D);
  });
});
