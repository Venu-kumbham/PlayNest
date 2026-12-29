import { describe, it, expect } from 'vitest';
import { scale, midiToFreq, stepSeconds, stepsDue, SONGS, createMusic } from '../src/lib/music.js';
import { ease, Tween, Particles, PARTICLE_CAP, ComboMeter, Shake, createFx } from '../src/lib/fx.js';

describe('music helpers', () => {
  it('midiToFreq', () => {
    expect(midiToFreq(69)).toBeCloseTo(440);
    expect(midiToFreq(60)).toBeCloseTo(261.63, 1);
  });
  it('scale degrees wrap octaves', () => {
    expect(scale('pentatonic', 0, 60)).toBeCloseTo(midiToFreq(60));
    expect(scale('pentatonic', 5, 60)).toBeCloseTo(midiToFreq(72));
    expect(scale('pentatonic', -1, 60)).toBeCloseTo(midiToFreq(57));
    expect(scale('major', 6, 60)).toBeCloseTo(midiToFreq(71));
    expect(scale('nope', 2, 60)).toBeCloseTo(midiToFreq(64));
  });
  it('stepSeconds', () => {
    expect(stepSeconds(120)).toBeCloseTo(0.125);
  });
  it('stepsDue schedules ahead and wraps', () => {
    const st = { nextTime: null, step: 30, bpm: 120, length: 32 };
    const a = stepsDue(st, 1, 0.35);
    expect(a.map((e) => e.step)).toEqual([30, 31, 0]);
    expect(a[0].time).toBeCloseTo(1.05);
    expect(stepsDue(st, 1, 0.35)).toHaveLength(0);
    const b = stepsDue(st, 1.2, 0.35);
    expect(b[0].step).toBe(1);
  });
  it('stepsDue recovers after a stall', () => {
    const st = { nextTime: 1, step: 0, bpm: 120, length: 32 };
    const a = stepsDue(st, 10, 0.1);
    expect(a[0].time).toBeCloseTo(10.05);
  });
  it('songs are well formed', () => {
    for (const s of Object.values(SONGS)) {
      expect(s.melody.notes).toHaveLength(32);
      expect(s.bass.notes).toHaveLength(32);
    }
  });
  it('player degrades silently without AudioContext and stop/destroy are idempotent', () => {
    const m = createMusic({ isMuted: () => false });
    m.play('candy');
    expect(m.playing).toBe(true);
    m.note('bell', 440);
    m.stop();
    m.stop();
    expect(m.playing).toBe(false);
    m.play('disco');
    m.destroy();
    m.destroy();
    m.play('meadow');
    expect(m.playing).toBe(false);
  });
});

describe('easing & tween', () => {
  it('endpoints', () => {
    for (const f of Object.values(ease)) {
      expect(f(0)).toBeCloseTo(0);
      expect(f(1)).toBeCloseTo(1);
    }
  });
  it('easeOutBack overshoots', () => {
    expect(Math.max(...[0.5, 0.6, 0.7, 0.8].map(ease.easeOutBack))).toBeGreaterThan(1);
  });
  it('Tween runs to completion once', () => {
    let done = 0;
    const t = new Tween(0, 10, 100, 'linear', () => done++);
    expect(t.update(50)).toBeCloseTo(5);
    expect(t.update(100)).toBe(10);
    t.update(100);
    expect(t.done).toBe(true);
    expect(done).toBe(1);
  });
});

describe('particles', () => {
  it('caps count and expires', () => {
    const p = new Particles({ cap: 1000 });
    p.confetti(0, 0, 400);
    expect(p.count).toBeLessThanOrEqual(PARTICLE_CAP);
    for (let i = 0; i < 200; i++) p.update(50);
    expect(p.count).toBe(0);
  });
  it('update math: velocity, gravity, drag-free', () => {
    const p = new Particles();
    p.add({ x: 0, y: 0, vx: 100, vy: 0, g: 100, max: 5 });
    p.update(1000 / 20 * 1); // 50ms
    const q = p.list[0];
    expect(q.x).toBeCloseTo(5);
    expect(q.vy).toBeCloseTo(5);
    p.update(5000); // clamped to 50ms
    expect(q.x).toBeCloseTo(10);
  });
});

describe('combo meter', () => {
  it('multiplier, decay and best', () => {
    const c = new ComboMeter({ windowMs: 1000, stepEvery: 3, maxMultiplier: 3 });
    for (let i = 0; i < 3; i++) c.hit();
    expect(c.multiplier).toBe(2);
    for (let i = 0; i < 20; i++) c.hit();
    expect(c.multiplier).toBe(3);
    c.update(500);
    expect(c.fraction).toBeCloseTo(0.5);
    c.update(600);
    expect(c.combo).toBe(0);
    expect(c.best).toBe(23);
    expect(c.multiplier).toBe(1);
  });
});

describe('shake & fx factory', () => {
  it('shake decays to zero', () => {
    const s = new Shake();
    s.trigger(10, 100);
    s.update(50);
    s.update(60);
    expect(s.x).toBe(0);
    expect(s.y).toBe(0);
  });
  it('createFx loop is cancelled on dispose', async () => {
    const fx = createFx();
    let n = 0;
    fx.loop(() => n++);
    await new Promise((r) => setTimeout(r, 60));
    fx.dispose();
    const at = n;
    await new Promise((r) => setTimeout(r, 60));
    expect(n).toBe(at);
    expect(fx.loop(() => n++)).toBeTypeOf('function');
  });
});
