// Sky Hopper: pure logic. Units are "cloud units"; y points up. No DOM, no timers.

export const MIN_D = 1.0;
export const MAX_D = 7.0;
export const RANGE = MAX_D - MIN_D;
const GRACE = 0.12;
const FALL_MS = 800;
const RESCUE_MS = 650;
const MAX_STEP = 50; // dt cap (ms) per integration step

export function configForAge(age) {
  const a = Number.isFinite(age) ? age : 6;
  if (a <= 4) return { w: 2.8, bpm: 90, gapMax: 5.2 };
  if (a <= 6) return { w: 2.3, bpm: 100, gapMax: 5.0 };
  if (a <= 9) return { w: 1.9, bpm: 110, gapMax: 5.3 };
  return { w: 1.6, bpm: 120, gapMax: 5.6 };
}

const MOTIF = [0, 1, 2, 4, 2, 3, 4, 6];
/** Scale degree (pentatonic) of the n-th landing: a motif that climbs one step per 8 landings. */
export function harmonyDegree(n) {
  const i = Math.max(0, Math.floor(n));
  return MOTIF[i % 8] + 2 * Math.min(6, Math.floor(i / 8));
}

export class HopLogic {
  constructor(random, age) {
    this.random = random;
    const c = configForAge(age);
    this.cfg = c;
    this.bpm = c.bpm;
    this.beatMs = 60000 / c.bpm;
    this.periodMs = this.beatMs * 4; // full meter sweep 0 -> 1 -> 0
    this.hopMs = this.beatMs;
    this.t = 0;
    this.clouds = [];
    this.nextId = 0;
    this.addCloud(0, 0);
    this.cur = this.clouds[0];
    this.x = 0;
    this.y = 0;
    this.state = 'ground'; // ground | air | fall | rescue
    this.flight = null;
    this.fallT = 0;
    this.landings = 0;
    this.perfects = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.whoops = 0;
    this.maxY = 0;
    this.score = 0;
    this.ensureClouds();
  }

  addCloud(x, y) {
    const c = { id: this.nextId++, x, y, w: this.cfg.w };
    this.clouds.push(c);
    return c;
  }

  ensureClouds() {
    let last = this.clouds[this.clouds.length - 1];
    while (last.x < this.x + 26) {
      const gMin = this.cfg.w + 0.9;
      const gap = gMin + this.random() * (this.cfg.gapMax - gMin);
      let dy = -0.6 + this.random() * 1.6;
      let ny = Math.max(0, last.y + dy);
      if (ny - last.y > 1.2) ny = last.y + 1.2;
      last = this.addCloud(last.x + gap, ny);
    }
    // prune far behind
    while (this.clouds.length > 6 && this.clouds[0].x < this.x - 14 && this.clouds[0] !== this.cur) this.clouds.shift();
  }

  /** Meter value 0..1 (triangle wave locked to the beat). */
  get meter() {
    const p = ((this.t % this.periodMs) + this.periodMs) % this.periodMs / this.periodMs;
    return p < 0.5 ? p * 2 : 2 - p * 2;
  }

  distanceFor(m) { return MIN_D + Math.min(1, Math.max(0, m)) * RANGE; }

  /** Meter value that would land exactly on the centre of cloud c from the current x. */
  meterFor(c) { return Math.min(1, Math.max(0, (c.x - this.x - MIN_D) / RANGE)); }

  cloudAt(x) {
    let best = null, bd = Infinity;
    for (const c of this.clouds) {
      const d = Math.abs(x - c.x);
      if (d <= c.w / 2 + GRACE && d < bd) { best = c; bd = d; }
    }
    return best;
  }

  /** The cloud the sparkle is currently aiming at (for UI preview). */
  get aim() { return this.cloudAt(this.x + this.distanceFor(this.meter)); }

  /** Next cloud ahead of the player (for hints). */
  get nextCloud() {
    let best = null;
    for (const c of this.clouds) if (c.x > this.x + 0.5 && (!best || c.x < best.x)) best = c;
    return best;
  }

  /** Tap: hop with the current meter value. Returns true if a hop started. */
  tap() {
    if (this.state !== 'ground') return false;
    const x1 = this.x + this.distanceFor(this.meter);
    const target = this.cloudAt(x1);
    const y1 = target ? target.y : this.y;
    const apex = 1.1 + (x1 - this.x) * 0.14;
    this.flight = { x0: this.x, y0: this.y, x1, y1, apex, t: 0, T: this.hopMs, target };
    this.state = 'air';
    return true;
  }

  /** Advance time by dtMs (huge dt is clamped to safe sub-steps). Returns events. */
  update(dtMs) {
    const events = [];
    let left = Math.max(0, Math.min(Number.isFinite(dtMs) ? dtMs : 0, 2000));
    while (left > 0) {
      const dt = Math.min(MAX_STEP, left);
      left -= dt;
      this.step(dt, events);
    }
    return events;
  }

  step(dt, events) {
    this.t += dt;
    if (this.state === 'air') {
      const f = this.flight;
      f.t += dt;
      const s = Math.min(1, f.t / f.T);
      this.x = f.x0 + (f.x1 - f.x0) * s;
      this.y = f.y0 + (f.y1 - f.y0) * s + 4 * f.apex * s * (1 - s);
      if (s >= 1) this.land(events);
    } else if (this.state === 'fall') {
      this.fallT += dt;
      const s = Math.min(1, this.fallT / FALL_MS);
      this.y = this.fallFromY - 3.5 * s * s;
      if (s >= 1) {
        this.state = 'rescue';
        this.flight = { x0: this.x, y0: this.y, x1: this.cur.x, y1: this.cur.y, apex: 2.2, t: 0, T: RESCUE_MS };
        events.push({ type: 'bounce' });
      }
    } else if (this.state === 'rescue') {
      const f = this.flight;
      f.t += dt;
      const s = Math.min(1, f.t / f.T);
      this.x = f.x0 + (f.x1 - f.x0) * s;
      this.y = f.y0 + (f.y1 - f.y0) * s + 4 * f.apex * s * (1 - s);
      if (s >= 1) {
        this.x = this.cur.x;
        this.y = this.cur.y;
        this.state = 'ground';
        this.flight = null;
        events.push({ type: 'rescued' });
      }
    }
    if (this.y > this.maxY) this.maxY = this.y;
  }

  land(events) {
    const f = this.flight;
    const c = f.target;
    this.flight = null;
    if (!c) {
      this.x = f.x1;
      this.y = f.y0;
      this.fallFromY = this.y;
      this.fallT = 0;
      this.state = 'fall';
      this.combo = 0;
      this.whoops++;
      events.push({ type: 'whoops' });
      return;
    }
    this.x = f.x1;
    this.y = c.y;
    this.cur = c;
    this.state = 'ground';
    const perfect = Math.abs(f.x1 - c.x) <= c.w * 0.18;
    const idx = this.landings;
    this.landings++;
    this.combo++;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    let pts = 1;
    if (perfect) { this.perfects++; pts = 2; }
    this.score += pts;
    events.push({ type: 'land', cloud: c, perfect, index: idx, degree: harmonyDegree(idx), points: pts, combo: this.combo });
    if (this.landings % 10 === 0) events.push({ type: 'milestone', value: this.landings });
    this.ensureClouds();
  }

  /** Height in cloud units reached (for sky colour). */
  get height() { return Math.max(this.maxY, this.cur.y); }
}
