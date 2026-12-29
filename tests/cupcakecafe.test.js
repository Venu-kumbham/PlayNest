import { describe, it, expect } from 'vitest';
import { CafeLogic, configForAge, OPTIONS, CUSTOMERS } from '../src/games/cupcakecafe/logic.js';
import manifest from '../src/games/cupcakecafe/manifest.js';
import { mulberry32 } from '../src/lib/rng.js';

describe('CafeLogic', () => {
  it('scales ingredients and choices by age', () => {
    expect(configForAge(3).steps).toHaveLength(2);
    expect(configForAge(6).steps).toHaveLength(3);
    expect(configForAge(10).steps).toHaveLength(4);
    expect(configForAge(3).choices).toBeLessThan(configForAge(10).choices);
    expect(CUSTOMERS.length).toBeGreaterThanOrEqual(8);
    for (const k of Object.keys(OPTIONS)) expect(new Set(OPTIONS[k].map((o) => o.id)).size).toBe(OPTIONS[k].length);
  });
  it('choices always include the right answer, are unique and sized by age', () => {
    for (const age of [3, 6, 9, 10]) {
      const g = new CafeLogic(mulberry32(age), age);
      for (let n = 0; n < 40; n++) {
        for (const s of g.steps) {
          expect(g.step).toBe(s);
          expect(g.choices).toHaveLength(g.nChoices);
          expect(new Set(g.choices).size).toBe(g.choices.length);
          expect(g.choices).toContain(g.order[s]);
          g.pick(g.order[s]);
        }
        expect(g.ready).toBe(true);
        g.serve();
      }
    }
  });
  it('wrong pick is gentle: nothing committed, mistakes only lower the tip', () => {
    const g = new CafeLogic(mulberry32(7), 6);
    const wrong = g.choices.find((id) => id !== g.order.base);
    expect(g.pick(wrong)).toEqual({ type: 'wrong', step: 'base' });
    expect(g.stepIdx).toBe(0);
    expect(g.pick('nonsense').type).toBe('invalid');
    for (const s of [...g.steps]) g.pick(g.order[s]);
    expect(g.serve()).toEqual({ type: 'served', coins: 5, tip: 2, perfect: false });
    expect(g.score).toBe(1);
  });
  it('serve before ready is invalid; perfect order scores 2 and max tip', () => {
    const g = new CafeLogic(mulberry32(8), 3);
    expect(g.serve().type).toBe('invalid');
    for (const s of [...g.steps]) g.pick(g.order[s]);
    expect(g.serve()).toEqual({ type: 'served', coins: 6, tip: 3, perfect: true });
    expect(g.score).toBe(2);
    expect(g.pick(g.choices[0] ?? 'x').type === 'invalid' || g.step === 'base').toBe(true);
  });
  it('many mistakes never go negative and never block progress; customers differ in a row', () => {
    const g = new CafeLogic(mulberry32(9), 10);
    let prev = g.customer;
    for (let n = 0; n < 30; n++) {
      for (let k = 0; k < 20; k++) g.pick(g.choices.find((id) => id !== g.hint()));
      expect(g.tip()).toBe(0);
      for (const s of [...g.steps]) g.pick(g.order[s]);
      expect(g.serve().coins).toBe(3);
      expect(g.customer).not.toBe(prev);
      prev = g.customer;
    }
  });
  it('bot simulation: stars reachable per age band (12 orders)', () => {
    // Bot knows the order but taps a random choice with probability 1-skill on each pick.
    const stars = manifest.stars;
    const skill = { 3: 0.6, 6: 0.7, 10: 0.85 };
    const out = {};
    for (const age of [3, 6, 10]) {
      const scores = [];
      for (let s = 0; s < 300; s++) {
        const rnd = mulberry32(500 + s);
        const g = new CafeLogic(mulberry32(s + 1), age);
        for (let o = 0; o < 12; o++) {
          while (!g.ready) {
            const id = rnd() < skill[age] ? g.hint() : g.choices[Math.floor(rnd() * g.choices.length)];
            g.pick(id);
          }
          g.serve();
        }
        scores.push(g.score);
      }
      scores.sort((a, b) => a - b);
      out[age] = { p10: scores[30], med: scores[150], p90: scores[270], max: scores[299] };
      expect(scores[150]).toBeGreaterThanOrEqual(stars[0]);
      expect(scores[299]).toBeGreaterThanOrEqual(stars[2]);
    }
    console.log('cupcakecafe bot sim (12 orders, 300 runs):', JSON.stringify(out), 'stars', stars);
  });
});
