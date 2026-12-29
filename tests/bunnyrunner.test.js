import { describe, it, expect } from 'vitest';
import { RunLogic, JUMP_MS } from '../src/games/bunnyrunner/logic.js';
import { mulberry32 } from '../src/lib/rng.js';

const place = (g, items) => { g.items = items; g.nextSpawn = 1e9; };

describe('RunLogic', () => {
  it('scales lanes and speed by age', () => {
    expect(new RunLogic(mulberry32(1), 4).lanes).toBe(2);
    expect(new RunLogic(mulberry32(1), 6).lanes).toBe(3);
    expect(new RunLogic(mulberry32(1), 6).baseSpeed).toBeLessThan(new RunLogic(mulberry32(1), 10).baseSpeed);
  });
  it('lane changes are clamped', () => {
    const g = new RunLogic(mulberry32(1), 6);
    g.lane = 0;
    expect(g.moveLeft()).toBe(false);
    expect(g.moveRight()).toBe(true);
    g.lane = 2;
    expect(g.moveRight()).toBe(false);
  });
  it('collects carrots and gems, combo raises pitch, milestones fire once', () => {
    const g = new RunLogic(mulberry32(1), 10);
    place(g, [{ type: 'carrot', lane: g.lane, dist: 0.2 }, { type: 'gem', lane: g.lane, dist: 0.4 }]);
    const ev = g.update(16);
    expect(g.score).toBe(6);
    expect(g.combo).toBe(2);
    expect(ev.filter((e) => e.type === 'gem' || e.type === 'carrot')).toHaveLength(2);
    place(g, [{ type: 'gem', lane: g.lane, dist: 0.1 }]);
    g.score = 48;
    const e2 = g.update(16);
    expect(e2.some((e) => e.type === 'milestone' && e.value === 50)).toBe(true);
    place(g, [{ type: 'carrot', lane: g.lane, dist: 0.1 }]);
    expect(g.update(16).some((e) => e.type === 'milestone')).toBe(false);
  });
  it('rock hit = oops: resets combo, invulnerable, never game over', () => {
    const g = new RunLogic(mulberry32(1), 6);
    g.combo = 7;
    place(g, [{ type: 'rock', lane: g.lane, dist: 0.2 }]);
    const ev = g.update(16);
    expect(ev.some((e) => e.type === 'oops')).toBe(true);
    expect(g.combo).toBe(0);
    expect(g.invuln).toBeGreaterThan(0);
    expect(g.done).toBe(false);
    place(g, [{ type: 'rock', lane: g.lane, dist: 0.2 }]);
    expect(g.update(16).some((e) => e.type === 'oops')).toBe(false); // flicker protects
    expect(g.oopsCount).toBe(1);
  });
  it('jump clears rocks, slide clears branches, wrong move does not', () => {
    const g = new RunLogic(mulberry32(1), 6);
    g.jump();
    g.update(JUMP_MS / 2 - 100);
    place(g, [{ type: 'rock', lane: g.lane, dist: 0.1 }]);
    g.jumpT = JUMP_MS / 2;
    expect(g.update(16).some((e) => e.type === 'oops')).toBe(false);
    const g2 = new RunLogic(mulberry32(1), 6);
    g2.slide();
    place(g2, [{ type: 'branch', lane: g2.lane, dist: 0.1 }]);
    expect(g2.update(16).some((e) => e.type === 'oops')).toBe(false);
    const g3 = new RunLogic(mulberry32(1), 6);
    g3.jump();
    place(g3, [{ type: 'branch', lane: g3.lane, dist: 0.1 }]);
    g3.jumpT = JUMP_MS / 2;
    expect(g3.update(16).some((e) => e.type === 'oops')).toBe(true);
  });
  it('speed rises gently to a cap and the trip ends', () => {
    const g = new RunLogic(mulberry32(4), 8, 10000);
    const s0 = g.speed;
    let done = false;
    for (let i = 0; i < 1000 && !done; i++) { g.lane = i % 3; done = g.update(16).some((e) => e.type === 'done'); }
    expect(done).toBe(true);
    expect(g.speed).toBeGreaterThan(s0);
    expect(g.speed).toBeLessThanOrEqual(g.maxSpeed);
  });
  it('spawns ahead and hint points at the richest lane', () => {
    const g = new RunLogic(mulberry32(3), 6);
    g.update(16);
    expect(g.items.length).toBeGreaterThan(0);
    place(g, [{ type: 'carrot', lane: 2, dist: 10 }, { type: 'carrot', lane: 2, dist: 12 }, { type: 'carrot', lane: 0, dist: 11 }]);
    expect(g.bestLane()).toBe(2);
  });
  it('is deterministic per seed', () => {
    const run = () => { const g = new RunLogic(mulberry32(7), 9); g.update(16); return g.items.map((i) => i.type + i.lane); };
    expect(run()).toEqual(run());
  });
});
