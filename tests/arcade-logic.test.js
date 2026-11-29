import { describe, it, expect } from 'vitest';
import { mulberry32 } from '../src/lib/rng.js';
import { SnakeLogic } from '../src/games/snake/index.js';
import { WhackLogic, ROUND_MS } from '../src/games/whackacritter/index.js';
import { FlyLogic, circleRect, WORLD_H, GROUND_H } from '../src/games/flybuddy/index.js';
import { FruitLogic, segmentCircle } from '../src/games/fruitslice/index.js';
import { SpaceLogic, circlesHit } from '../src/games/spacedodge/index.js';
import { DrawLogic } from '../src/games/freedraw/index.js';

const rnd = (seed = 1) => mulberry32(seed);

describe('snake logic', () => {
  it('moves one cell per step keeping length', () => {
    const s = new SnakeLogic(rnd(), { cols: 10, rows: 10, wrap: true });
    s.food = { x: 0, y: 0 };
    const h = { ...s.body[0] };
    expect(s.step()).toBe('moved');
    expect(s.body[0]).toEqual({ x: h.x + 1, y: h.y });
    expect(s.body).toHaveLength(3);
  });
  it('grows and scores on food, food moves off the snake', () => {
    const s = new SnakeLogic(rnd(), { cols: 10, rows: 10 });
    const h = s.body[0];
    s.food = { x: h.x + 1, y: h.y };
    expect(s.step()).toBe('ate');
    expect(s.score).toBe(1);
    expect(s.body).toHaveLength(4);
    expect(s.body.some((b) => b.x === s.food.x && b.y === s.food.y)).toBe(false);
  });
  it('wraps around walls when wrap is on', () => {
    const s = new SnakeLogic(rnd(), { cols: 6, rows: 6, wrap: true });
    s.food = { x: 0, y: 0 };
    let r;
    for (let i = 0; i < 4; i++) r = s.step();
    expect(r).toBe('moved');
    expect(s.alive).toBe(true);
    expect(s.body[0].x).toBeLessThan(3);
  });
  it('dies on walls when wrap is off', () => {
    const s = new SnakeLogic(rnd(), { cols: 6, rows: 6, wrap: false });
    s.food = { x: 0, y: 0 };
    let r = 'moved';
    for (let i = 0; i < 10 && r !== 'dead'; i++) r = s.step();
    expect(r).toBe('dead');
    expect(s.alive).toBe(false);
  });
  it('ignores reversals and dies on self collision', () => {
    const s = new SnakeLogic(rnd(), { cols: 10, rows: 10, wrap: true });
    expect(s.turn('left')).toBe(false);
    s.body = [
      { x: 5, y: 5 }, { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 4, y: 5 }, { x: 4, y: 4 }, { x: 5, y: 4 },
    ];
    s.dir = 'up';
    s.food = { x: 0, y: 0 };
    s.turn('left'); // head (5,5) -> (4,5) is body
    expect(s.step()).toBe('dead');
  });
  it('may move into the cell the tail just left', () => {
    const s = new SnakeLogic(rnd(), { cols: 10, rows: 10 });
    s.body = [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 }];
    s.dir = 'up';
    s.food = { x: 0, y: 0 };
    s.turn('right');
    s.dir = 'right';
    s.queue = [];
    s.turn('down');
    expect(s.step()).toBe('moved');
  });
});

describe('whackacritter logic', () => {
  it('uses 6 holes for age<=5 and 9 otherwise', () => {
    expect(new WhackLogic(rnd(), 4).holeCount).toBe(6);
    expect(new WhackLogic(rnd(), 8).holeCount).toBe(9);
  });
  it('spawns critters over time but respects maxUp', () => {
    const w = new WhackLogic(rnd(3), 8);
    let max = 0;
    for (let i = 0; i < 200; i++) {
      w.update(50);
      max = Math.max(max, w.upCount);
      expect(w.upCount).toBeLessThanOrEqual(w.maxUp);
    }
    expect(max).toBeGreaterThan(0);
  });
  it('scores 1 for critters, 3 for golden, 0 for empty/double hits', () => {
    const w = new WhackLogic(rnd(), 8);
    expect(w.whack(0)).toBe(0);
    w.slots[1] = { id: 1, emoji: '🐹', gold: false, ttl: 1000, age: 0, hit: false };
    w.slots[2] = { id: 2, emoji: '🌟', gold: true, ttl: 1000, age: 0, hit: false };
    expect(w.whack(1)).toBe(1);
    expect(w.whack(1)).toBe(0);
    expect(w.whack(2)).toBe(3);
    expect(w.score).toBe(4);
  });
  it('critters expire and the round ends at 45s', () => {
    const w = new WhackLogic(rnd(), 8);
    w.slots[0] = { id: 9, emoji: '🐭', gold: false, ttl: 100, age: 0, hit: false };
    w.update(150);
    expect(w.slots[0]).toBeNull();
    for (let t = 0; t < ROUND_MS + 1000; t += 100) w.update(100);
    expect(w.over).toBe(true);
    expect(w.timeLeft).toBe(0);
  });
});

describe('flybuddy logic', () => {
  it('gate gap always fits within the playfield', () => {
    for (const age of [4, 6, 8, 12]) {
      const f = new FlyLogic(rnd(age), age, 360);
      for (let i = 0; i < 100; i++) {
        const g = f.makeGate(400);
        expect(g.gapY - g.gapH / 2).toBeGreaterThanOrEqual(39);
        expect(g.gapY + g.gapH / 2).toBeLessThanOrEqual(WORLD_H - GROUND_H - 39);
      }
    }
  });
  it('gaps are bigger for little kids', () => {
    expect(new FlyLogic(rnd(), 4).gap).toBeGreaterThan(new FlyLogic(rnd(), 12).gap);
  });
  it('circleRect collision math', () => {
    expect(circleRect(5, 5, 3, 0, 0, 10, 10)).toBe(true);
    expect(circleRect(15, 5, 3, 0, 0, 10, 10)).toBe(false);
    expect(circleRect(12, 5, 3, 0, 0, 10, 10)).toBe(true);
  });
  it('starts on first flap, falls with gravity, bonks on ground', () => {
    const f = new FlyLogic(rnd(), 6);
    f.update(100);
    expect(f.state).toBe('ready');
    f.flap();
    expect(f.state).toBe('playing');
    let ev = [];
    for (let i = 0; i < 200 && f.state === 'playing'; i++) ev = ev.concat(f.update(16));
    expect(ev).toContain('bonk');
    expect(f.state).toBe('over');
  });
  it('hits a gate wall but passes through the gap and scores', () => {
    const f = new FlyLogic(rnd(), 6);
    f.state = 'playing';
    f.buddy.y = 100;
    f.buddy.vy = 0;
    f.gates = [{ x: f.buddy.x - 10, gapY: 400, gapH: 240, passed: false }];
    expect(f.hits(f.gates[0])).toBe(true);
    f.gates = [{ x: f.buddy.x - 10, gapY: 100, gapH: 240, passed: false }];
    expect(f.hits(f.gates[0])).toBe(false);
    f.nextGateX = 10000;
    f.gates[0].x = f.buddy.x - f.gateW - f.buddy.r - 1;
    f.buddy.vy = -f.gravity * 0.016;
    const ev = f.update(16);
    expect(ev).toContain('pass');
    expect(f.score).toBe(1);
  });
});

describe('fruitslice logic', () => {
  it('segmentCircle intersection', () => {
    expect(segmentCircle(0, 0, 10, 0, 5, 3, 4)).toBe(true);
    expect(segmentCircle(0, 0, 10, 0, 5, 5, 4)).toBe(false);
    expect(segmentCircle(0, 0, 10, 0, 14, 0, 3)).toBe(false); // beyond endpoint
    expect(segmentCircle(0, 0, 10, 0, 12, 0, 3)).toBe(true);
    expect(segmentCircle(2, 2, 2, 2, 2, 3, 2)).toBe(true); // zero-length
  });
  it('slicing scores, splits into halves and heals every 10', () => {
    const f = new FruitLogic(rnd(), 6, 360);
    f.lives = 3;
    for (let i = 0; i < 10; i++) {
      const fr = f.spawnOne();
      fr.x = 100; fr.y = 100; fr.snail = false;
      const ev = f.slice(0, 100, 200, 100);
      expect(ev.some((e) => e.type === 'slice')).toBe(true);
    }
    expect(f.score).toBe(10);
    expect(f.lives).toBe(4);
    expect(f.halves.length).toBeGreaterThan(0);
    expect(f.parts.length).toBeGreaterThan(0);
  });
  it('missed fruit cost hearts until the round ends', () => {
    const f = new FruitLogic(rnd(), 6, 360);
    let over = false;
    for (let i = 0; i < 2000 && !over; i++) over = f.update(100).some((e) => e.type === 'over');
    expect(over).toBe(true);
    expect(f.lives).toBe(0);
  });
  it('snails only for age >= 9 and cost no heart', () => {
    expect(new FruitLogic(rnd(), 8).snails).toBe(false);
    const f = new FruitLogic(rnd(), 10, 360);
    expect(f.snails).toBe(true);
    const s = f.spawnOne();
    s.snail = true; s.x = 50; s.y = 50;
    f.combo = 4;
    const ev = f.slice(0, 50, 100, 50);
    expect(ev[0].type).toBe('snail');
    expect(f.lives).toBe(5);
    expect(f.combo).toBe(0);
    expect(f.score).toBe(0);
  });
});

describe('spacedodge logic', () => {
  it('circlesHit', () => {
    expect(circlesHit(0, 0, 5, 8, 0, 5)).toBe(true);
    expect(circlesHit(0, 0, 5, 11, 0, 5)).toBe(false);
  });
  it('catching a star scores, rock costs a life with invulnerability', () => {
    const s = new SpaceLogic(rnd(), 8);
    s.nextIn = 1e9;
    const r = s.rocket;
    s.items = [{ type: 'star', x: r.x, y: r.y, vy: 0, r: 20, rot: 0 }];
    expect(s.update(16)).toContain('star');
    expect(s.score).toBe(1);
    s.items = [{ type: 'rock', x: r.x, y: r.y, vy: 0, r: 24, rot: 0 }];
    expect(s.update(16)).toContain('hit');
    expect(s.lives).toBe(2);
    expect(s.invuln).toBeGreaterThan(1000);
    s.items = [{ type: 'rock', x: r.x, y: r.y, vy: 0, r: 24, rot: 0 }];
    expect(s.update(16)).not.toContain('hit');
    expect(s.lives).toBe(2);
  });
  it('ends at zero lives; shield blocks hits', () => {
    const s = new SpaceLogic(rnd(), 8);
    s.nextIn = 1e9;
    const r = s.rocket;
    s.shield(4000);
    s.items = [{ type: 'rock', x: r.x, y: r.y, vy: 0, r: 24, rot: 0 }];
    s.update(16);
    expect(s.lives).toBe(3);
    s.invuln = 0;
    s.lives = 1;
    s.items = [{ type: 'rock', x: r.x, y: r.y, vy: 0, r: 24, rot: 0 }];
    expect(s.update(16)).toContain('over');
    expect(s.over).toBe(true);
  });
  it('young kids get fewer/slower rocks and the rocket stays in bounds', () => {
    const a = new SpaceLogic(rnd(), 4);
    const b = new SpaceLogic(rnd(), 10);
    expect(a.rockChance).toBeLessThan(b.rockChance);
    expect(a.baseSpeed).toBeLessThan(b.baseSpeed);
    a.rocket.target = 99999;
    a.nextIn = 1e9;
    for (let i = 0; i < 100; i++) a.update(16, 1);
    expect(a.rocket.x).toBeLessThanOrEqual(a.W);
  });
});

describe('freedraw store', () => {
  it('keeps at least 20 undo steps and clear is undoable', () => {
    const d = new DrawLogic();
    for (let i = 0; i < 25; i++) d.add({ type: 'pen', pts: [{ x: i, y: i }], size: 4, color: '#000' });
    expect(d.visible()).toHaveLength(25);
    d.clear();
    expect(d.visible()).toHaveLength(0);
    d.undo();
    expect(d.visible()).toHaveLength(25);
    for (let i = 0; i < 20; i++) expect(d.undo()).not.toBeNull();
    expect(d.strokes).toHaveLength(5);
  });
});
