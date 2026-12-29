import { describe, it, expect } from 'vitest';
import { EchoLogic, configForAge, VOICES } from '../src/games/rhythmecho/logic.js';
import manifest from '../src/games/rhythmecho/manifest.js';
import { mulberry32 } from '../src/lib/rng.js';

describe('EchoLogic', () => {
  it('scales members and phrase length by age', () => {
    expect(configForAge(3).members).toBe(3);
    expect(configForAge(10).members).toBe(6);
    expect(configForAge(3).maxLen).toBeLessThan(configForAge(10).maxLen);
    expect(VOICES.length).toBeGreaterThanOrEqual(6);
    expect(new Set(VOICES.map((v) => v.face)).size).toBe(VOICES.length);
  });
  it('phrases only use valid members and grow with success then cap', () => {
    const g = new EchoLogic(mulberry32(3), 6);
    const lens = [];
    for (let r = 0; r < 12; r++) {
      expect(g.phrase.every((m) => m >= 0 && m < g.members)).toBe(true);
      expect(g.rhythm).toHaveLength(g.phrase.length);
      lens.push(g.phrase.length);
      for (const m of [...g.phrase]) g.input(m);
      g.newRound();
    }
    expect(lens[1]).toBeGreaterThan(lens[0]);
    expect(Math.max(...lens)).toBe(g.maxLen);
  });
  it('wrong tap replays and never fails; progress and score are kept', () => {
    const g = new EchoLogic(mulberry32(5), 6);
    const first = g.phrase[0];
    expect(g.input((first + 1) % g.members).type).toBe('wrong');
    expect(g.pos).toBe(0);
    let res;
    for (const m of [...g.phrase]) res = g.input(m);
    expect(res.type).toBe('complete');
    expect(res.perfect).toBe(false);
    expect(g.score).toBe(1);
    g.newRound();
    for (const m of [...g.phrase]) res = g.input(m);
    expect(res.perfect).toBe(true);
    expect(g.score).toBe(3);
  });
  it('rapid / junk input never corrupts state', () => {
    const g = new EchoLogic(mulberry32(9), 8);
    for (let i = 0; i < 500; i++) g.input(Math.floor(i * 7.3) % g.members);
    expect(g.pos).toBeGreaterThanOrEqual(0);
    expect(g.pos).toBeLessThanOrEqual(g.phrase.length);
    expect(Number.isFinite(g.score)).toBe(true);
  });
  it('bot sim: stars reachable for every age band', () => {
    const [s1, s2, s3] = manifest.stars;
    const out = {};
    for (const [age, err] of [[3, 0.15], [5, 0.1], [8, 0.07], [11, 0.05]]) {
      const g = new EchoLogic(mulberry32(age * 11), age);
      let taps = 0, rounds = 0, r1 = 0, r2 = 0, r3 = 0;
      const rnd = mulberry32(age);
      while (g.score < s3 && taps < 20000) {
        const want = g.expected();
        const m = rnd() < err ? (want + 1) % g.members : want;
        const res = g.input(m); taps++;
        if (res.type === 'complete') {
          rounds++;
          if (!r1 && g.score >= s1) r1 = rounds;
          if (!r2 && g.score >= s2) r2 = rounds;
          if (!r3 && g.score >= s3) r3 = rounds;
          g.newRound();
        }
      }
      out[age] = [r1, r2, r3];
      expect(g.score).toBeGreaterThanOrEqual(s3);
      expect(r3).toBeLessThanOrEqual(30);
    }
    console.log('rhythmecho rounds to 1/2/3 stars (noisy bot):', JSON.stringify(out));
  });
});
