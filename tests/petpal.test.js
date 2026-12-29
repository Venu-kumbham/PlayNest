import { describe, it, expect } from 'vitest';
import { mulberry32 } from '../src/lib/rng.js';
import { PetLogic, CatchLogic, SPECIES, UNLOCKS, actionsFor, EGG_TAPS } from '../src/games/petpal/index.js';

describe('petpal logic', () => {
  it('egg needs several taps then hatches a seeded species', () => {
    const L = new PetLogic(mulberry32(7), 6);
    for (let i = 0; i < EGG_TAPS - 1; i++) expect(L.tapEgg()).toBe('crack');
    expect(L.tapEgg()).toBe('hatched');
    expect(SPECIES).toContain(L.species);
    const L2 = new PetLogic(mulberry32(7), 6);
    for (let i = 0; i < EGG_TAPS; i++) L2.tapEgg();
    expect(L2.species).toBe(L.species);
  });
  it('care raises love, grows the pet, unlocks items - love never decreases', () => {
    const L = new PetLogic(mulberry32(1), 6);
    expect(L.care('feed').gain).toBe(0);
    for (let i = 0; i < EGG_TAPS; i++) L.tapEgg();
    let prev = 0;
    let grew = 0;
    const got = [];
    for (let i = 0; i < 40; i++) {
      const r = L.care(i % 2 ? 'feed' : 'wash');
      expect(L.love).toBeGreaterThanOrEqual(prev);
      prev = L.love;
      if (r.grew) grew++;
      got.push(...r.unlocked.map((u) => u.item));
    }
    expect(grew).toBe(2);
    expect(L.stage).toBe(2);
    expect(new Set(got).size).toBe(UNLOCKS.length);
    expect(L.hats.length).toBe(3);
  });
  it('age scales available actions and scrub goal', () => {
    expect(actionsFor(3)).toEqual(['feed', 'play']);
    expect(actionsFor(6)).toHaveLength(4);
    expect(new PetLogic(Math.random, 10).scrubGoal).toBeGreaterThan(new PetLogic(Math.random, 6).scrubGoal);
    const L = new PetLogic(Math.random, 6);
    let done = false;
    for (let i = 0; i < L.scrubGoal; i++) done = L.scrubStep();
    expect(done).toBe(true);
  });
  it('serialize / restore round-trips and ignores junk', () => {
    const L = new PetLogic(mulberry32(3), 6);
    for (let i = 0; i < EGG_TAPS; i++) L.tapEgg();
    L.care('play', 10);
    L.setHat(L.hats[0]);
    const R = new PetLogic(Math.random, 6, JSON.parse(JSON.stringify(L.serialize())));
    expect(R.species).toBe(L.species);
    expect(R.love).toBe(L.love);
    expect(R.hat).toBe(L.hat);
    const J = new PetLogic(Math.random, 6, { species: 'bad', love: -5 });
    expect(J.hatched).toBe(false);
    expect(J.love).toBe(0);
  });
  it('catch mini-game finishes and only counts catches (no failure)', () => {
    const g = new CatchLogic(mulberry32(5), 6);
    let guard = 0;
    while (!g.done && guard++ < 5000) {
      g.moveTo(g.items[0]?.x ?? 0.5);
      g.update(16);
    }
    expect(g.done).toBe(true);
    expect(g.caught).toBe(6);
    const h = new CatchLogic(mulberry32(5), 4);
    h.moveTo(0);
    guard = 0;
    while (!h.done && guard++ < 5000) h.update(16);
    expect(h.done).toBe(true);
    expect(h.caught + h.missed).toBe(4);
  });
});

import { SquashSpring } from '../src/games/petpal/index.js';
describe('squash spring', () => {
  it('stays bounded under rapid pokes and huge dt', () => {
    const sp = new SquashSpring();
    for (let i = 0; i < 2000; i++) {
      sp.poke(0.5);
      sp.update(i % 7 === 0 ? 5000 : i % 3 ? 16 : 100);
      expect(sp.x).toBeGreaterThanOrEqual(0.7);
      expect(sp.x).toBeLessThanOrEqual(1.3);
      expect(sp.y).toBeGreaterThanOrEqual(0.7);
      expect(sp.y).toBeLessThanOrEqual(1.3);
      expect(Math.abs(sp.vx)).toBeLessThanOrEqual(0.121);
    }
  });
  it('settles back to rest', () => {
    const sp = new SquashSpring();
    sp.poke(1);
    for (let i = 0; i < 400; i++) sp.update(16);
    expect(Math.abs(sp.x - 1)).toBeLessThan(0.02);
    expect(Math.abs(sp.y - 1)).toBeLessThan(0.02);
  });
});
