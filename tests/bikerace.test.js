import { describe, it, expect } from 'vitest';
import { BikeLogic, RIDE_MS } from '../src/games/bikerace/logic.js';
import manifest from '../src/games/bikerace/manifest.js';
import { mulberry32 } from '../src/lib/rng.js';

// bot: always pedals; in the air spins back while height is large and levels off before landing.
function ride(age, seed, mode) {
  const g = new BikeLogic(mulberry32(seed), age);
  let guard = 0;
  while (!g.done && guard++ < 20000) {
    let lean = 0, pedal = 1;
    if (mode === 'idle') pedal = 0;
    if (mode === 'tricks' && g.air) lean = g.y - g.ground(g.x) > 0.6 && g.airRot < Math.PI * 2.1 ? 1 : 0;
    g.setInput(pedal, lean);
    g.update(16);
  }
  return g;
}

describe('BikeLogic', () => {
  it('terrain is finite and rider rides 90s without ending early', () => {
    const g = ride(8, 1, 'pedal');
    expect(g.done).toBe(true);
    expect(g.t).toBeGreaterThanOrEqual(RIDE_MS);
    expect(g.distance).toBeGreaterThan(300);
  });
  it('huge dt, NaN and rapid input never break physics', () => {
    const g = new BikeLogic(mulberry32(3), 10);
    for (let i = 0; i < 4000 && !g.done; i++) {
      g.setInput(i % 2, (i >> 1) % 2);
      g.update(i % 7 === 0 ? 1e9 : i % 5 === 0 ? NaN : 16);
      g.setInput(NaN, Infinity);
      g.update(-50);
    }
    for (const v of [g.x, g.y, g.vx, g.vy, g.angle, g.t]) expect(Number.isFinite(v)).toBe(true);
    expect(g.vx).toBeLessThanOrEqual(g.maxSpeed * 1.2);
    expect(Math.abs(g.vy)).toBeLessThanOrEqual(30);
    expect(g.y).toBeLessThan(80);
    expect(g.y).toBeGreaterThan(-50);
  });
  it('ramps launch the rider and landings never end the ride', () => {
    const g = ride(10, 2, 'tricks');
    let jumped = 0;
    const h = new BikeLogic(mulberry32(2), 10);
    for (let i = 0; i < 6000 && !h.done; i++) { h.setInput(1, 0); for (const e of h.update(16)) if (e.type === 'jump') jumped++; }
    expect(jumped).toBeGreaterThan(2);
    expect(g.done).toBe(true);
    expect(g.tricks).toBeGreaterThan(0); // a flipping bot actually lands flips
  });
  it('flips give trick bonus and coins increase score', () => {
    const g = new BikeLogic(mulberry32(1), 10);
    g.air = true; g.y = g.ground(g.x) + 5; g.vy = 0; g.airRot = Math.PI * 2.2; g.angle = 0;
    const ev = [];
    g.land(g.ground(g.x), ev);
    expect(ev.some((e) => e.type === 'trick' && e.flips === 1)).toBe(true);
    expect(g.trickPoints).toBeGreaterThan(0);
    const s = g.computeScore();
    g.coinsGot += 5;
    expect(g.computeScore()).toBe(s + 5);
  });
  it('bad (rotated) landing crashes and restarts from the last checkpoint', () => {
    const g = new BikeLogic(mulberry32(1), 10);
    g.maxX = g.x = 300; g.checkpoint = 240; g.invuln = 0;
    g.air = true; g.angle = 2.5; g.vx = 10; g.y = g.ground(g.x) - 0.1;
    const ev = [];
    g.land(g.ground(g.x), ev);
    expect(ev.some((e) => e.type === 'crash')).toBe(true);
    expect(g.x).toBe(240);
    expect(g.air).toBe(false);
    expect(g.vx).toBeLessThan(5);
    expect(g.crashes).toBe(1);
    expect(g.distance).toBe(300); // best distance is kept, only time is lost
    expect(g.invuln).toBeGreaterThan(0);
  });
  it('a tilted landing right after a restart only wobbles (no crash loop)', () => {
    const g = new BikeLogic(mulberry32(1), 10);
    g.invuln = 1000; g.air = true; g.angle = 2.5; g.vx = 10;
    const ev = [];
    g.land(g.ground(g.x), ev);
    expect(ev.some((e) => e.type === 'wobble')).toBe(true);
    expect(g.air).toBe(false);
  });
  it('take-off speed is capped so jumps stay low', () => {
    const g = new BikeLogic(mulberry32(3), 10);
    let maxY = -1e9, base = 0;
    for (let i = 0; i < 6000 && !g.done; i++) { g.setInput(1, 0); g.update(16); if (g.air) maxY = Math.max(maxY, g.y - g.ground(g.x)); }
    expect(maxY).toBeLessThan(5);
  });
  it('age scaling: young riders are slower, gentler and auto-pedal', () => {
    const a = new BikeLogic(mulberry32(1), 4), b = new BikeLogic(mulberry32(1), 10);
    expect(a.maxSpeed).toBeLessThan(b.maxSpeed);
    expect(a.hillAmp).toBeLessThan(b.hillAmp);
    expect(a.autoPedal).toBeGreaterThan(0);
    expect(b.autoPedal).toBe(0);
  });
  it('bot simulation: stars need real play (idle 0-1, pedal 2, flips 3)', () => {
    const th = manifest.stars;
    const out = {};
    for (const age of [4, 6, 10]) {
      const row = {};
      for (const mode of ['idle', 'pedal', 'tricks']) {
        const sc = [];
        for (let s = 1; s <= 9; s++) sc.push(ride(age, s * 7, mode).score);
        sc.sort((x, y) => x - y);
        row[mode] = { min: sc[0], med: sc[4], max: sc[8] };
      }
      out[age] = row;
    }
    console.log('bikerace bot sim', JSON.stringify(out), 'thresholds', th);
    expect(out[4].idle.med).toBeGreaterThanOrEqual(th[0]);
    expect(out[4].idle.med).toBeLessThan(th[1]);
    expect(out[4].pedal.max).toBeGreaterThanOrEqual(th[1]);
    expect(out[4].tricks.max).toBeGreaterThanOrEqual(th[2]);
    for (const age of [6, 10]) {
      expect(out[age].pedal.med).toBeGreaterThanOrEqual(th[1]);
      expect(out[age].pedal.max).toBeLessThan(th[2]);
      expect(out[age].tricks.med).toBeGreaterThanOrEqual(th[2]);
    }
    expect(out[10].idle.med).toBeLessThan(th[0]);
  });
});
