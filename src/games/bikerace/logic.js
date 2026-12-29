// Pure Bike Racing logic. Metres / seconds; world y is UP. A bad (rotated / upside-down) landing is a crash:
// the rider restarts from the last checkpoint.
export const RIDE_MS = 90000;
export const MAX_DT = 50;
export const SUBSTEP = 8; // ms
export const CHECKPOINT_EVERY = 120; // m
export const CRASH_ERR = 0.9; // rad: landing tilt beyond this = crash
export const MAX_LAUNCH = 9.5; // m/s cap on take-off speed, keeps jumps low and calm
const G = 24;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const smooth = (t) => t * t * (3 - 2 * t);

export class BikeLogic {
  constructor(random, age = 6, rideMs = RIDE_MS) {
    this.random = random;
    this.age = age;
    this.rideMs = rideMs;
    this.maxSpeed = age <= 5 ? 8 : age < 8 ? 10.5 : 13;
    this.pedalAccel = age <= 5 ? 7 : 8.5;
    this.hillAmp = age <= 5 ? 0.6 : age < 8 ? 0.85 : 1.1;
    this.autoPedal = age <= 5 ? 0.4 : age < 8 ? 0.15 : 0; // young riders keep rolling without holding
    this.flipAssist = age <= 5 ? 0.6 : 0; // auto-levels in the air
    const r = random;
    this.ph = [r() * 6.28, r() * 6.28, r() * 6.28];
    this.ramps = [];
    let x = 55;
    while (x < 1800) { this.ramps.push({ x, len: 6 + r() * 2, h: 1.8 + r() * 1.0 }); x += 70 + r() * 50; }
    this.reset();
  }

  reset() {
    this.t = 0;
    this.x = 0;
    this.vx = 3.5;
    this.y = this.ground(0);
    this.vy = 0;
    this.angle = 0; // radians, positive = nose up (leaning back)
    this.air = false;
    this.airRot = 0;
    this.airT = 0;
    this.pedal = 0;
    this.lean = 0;
    this.wobble = 0;
    this.coinsGot = 0;
    this.tricks = 0;
    this.trickPoints = 0;
    this.done = false;
    this.score = 0;
    this.coins = [];
    this.nextCoinX = 25;
    this.slopeGround = 0;
    this.maxX = 0;
    this.checkpoint = 0;
    this.crashes = 0;
    this.invuln = 0;
  }

  /** Terrain height (m, up). Smooth hills + kicker ramps (rise then sudden drop). */
  ground(x) {
    const a = this.hillAmp;
    let y = (Math.sin(x * 0.045 + this.ph[0]) * 1.6 + Math.sin(x * 0.11 + this.ph[1]) * 0.7 + Math.sin(x * 0.021 + this.ph[2]) * 2.4) * a;
    y *= smooth(clamp(x / 30, 0, 1));
    for (const r of this.ramps) {
      if (x >= r.x && x <= r.x + r.len) y += r.h * Math.pow((x - r.x) / r.len, 1.6);
    }
    return y;
  }

  setInput(pedal, lean) { this.pedal = clamp(num(pedal), 0, 1); this.lean = clamp(num(lean), 0, 1); }

  get distance() { return Math.max(0, this.maxX); }
  get progress() { return clamp(this.t / this.rideMs, 0, 1); }
  get speedFrac() { return clamp(this.vx / this.maxSpeed, 0, 1.3); }

  spawnCoins() {
    while (this.nextCoinX < this.x + 90) {
      const r = this.random;
      const n = 3 + Math.floor(r() * 4);
      const arc = r() < 0.4;
      for (let i = 0; i < n; i++) {
        const cx = this.nextCoinX + i * 2.2;
        const lift = arc ? Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 2.5 : 0;
        this.coins.push({ x: cx, y: this.ground(cx) + 1.3 + lift, got: false });
      }
      this.nextCoinX += n * 2.2 + 14 + r() * 28;
    }
    if (this.coins.length > 80) this.coins = this.coins.filter((c) => c.x > this.x - 20);
  }

  update(dtMs) {
    const ev = [];
    const total = clamp(num(dtMs), 0, MAX_DT);
    if (total === 0 || this.done) return ev;
    let left = total;
    while (left > 0 && !this.done) {
      const d = Math.min(SUBSTEP, left);
      left -= d;
      this.step(d, ev);
    }
    return ev;
  }

  step(dtMs, ev) {
    const s = dtMs / 1000;
    this.t += dtMs;
    const pedal = Math.max(this.pedal, this.autoPedal);
    if (!this.air) {
      const slope = clamp(this.slopeGround, -1.6, 1.6);
      let a = pedal * this.pedalAccel - slope * G * 0.5 / Math.sqrt(1 + slope * slope);
      a -= this.vx * 0.22; // drag
      if (this.lean > 0) a -= 1.5; // leaning back = light brake / wheelie
      if (this.wobble > 0) a -= 2;
      this.vx = clamp(this.vx + a * s, 2.5, this.maxSpeed * (this.wobble > 0 ? 0.85 : 1.15));
      const nx = this.x + this.vx * s;
      const g2 = this.ground(nx);
      const vyG = slope * this.vx;
      // take off when the ground falls away faster than gravity pulls us
      if (g2 < this.y + vyG * s - 0.5 * G * s * s - 0.02) {
        this.air = true; this.vy = clamp(vyG, -6, MAX_LAUNCH); this.x = nx; this.y = this.y + vyG * s; this.airRot = 0; this.airT = 0;
        ev.push({ type: 'jump', power: clamp(vyG, 0, MAX_LAUNCH) });
      } else {
        const gb = this.ground(nx - 0.25);
        this.slopeGround = clamp((g2 - gb) / 0.25, -1.6, 1.6);
        this.x = nx; this.y = g2;
        // pitch follows slope; leaning back lifts the nose (wheelie)
        const target = Math.atan(this.slopeGround) + this.lean * 0.45;
        this.angle += (target - this.angle) * Math.min(1, s * 10);
      }
    } else {
      this.airT += dtMs;
      this.vy = clamp(this.vy - G * s, -30, 30);
      this.x += this.vx * s;
      this.y += this.vy * s;
      // rotate: lean back = backflips; otherwise the bike levels itself. Capped angular speed.
      const spin = this.lean * 11;
      let w = spin;
      if (spin === 0) w = -this.angle * 3 * Math.max(0.25, this.flipAssist);
      this.angle = clamp(this.angle + w * s, -60, 60);
      this.airRot += w * s;
      const gnd = this.ground(this.x);
      if (this.y <= gnd) this.land(gnd, ev);
      if (this.airT > 6000) { this.y = gnd; this.land(gnd, ev); } // safety net
    }
    if (this.wobble > 0) this.wobble = Math.max(0, this.wobble - dtMs);
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dtMs);
    if (this.x > this.maxX) this.maxX = this.x;
    const cp = this.safeCheckpoint(Math.floor(this.maxX / CHECKPOINT_EVERY) * CHECKPOINT_EVERY);
    if (cp > this.checkpoint) { this.checkpoint = cp; ev.push({ type: 'checkpoint', x: cp }); }
    this.y = clamp(num(this.y), -50, 80);
    this.x = num(this.x);
    // coins
    this.spawnCoins();
    for (const c of this.coins) {
      if (c.got || Math.abs(c.x - this.x) > 1.3) continue;
      if (Math.abs(c.y - (this.y + 0.9)) < 1.5) { c.got = true; this.coinsGot++; ev.push({ type: 'coin', count: this.coinsGot, x: c.x, y: c.y }); }
    }
    if (this.t >= this.rideMs) {
      this.done = true;
      this.score = this.computeScore();
      ev.push({ type: 'done', score: this.score });
    }
  }

  /** Checkpoint x nudged off any ramp so the rider restarts on flat-ish ground. */
  safeCheckpoint(x) {
    if (x <= 0) return 0;
    for (const r of this.ramps) if (x >= r.x - 6 && x <= r.x + r.len + 4) return Math.max(0, r.x - 7);
    return x;
  }

  crash(ev) {
    this.crashes++;
    const x = this.checkpoint;
    this.x = x;
    this.y = this.ground(x);
    this.slopeGround = clamp((this.ground(x) - this.ground(x - 0.25)) / 0.25, -1.6, 1.6);
    this.angle = Math.atan(this.slopeGround);
    this.vx = 3.5; this.vy = 0;
    this.air = false; this.airRot = 0; this.airT = 0;
    this.wobble = 0; this.invuln = 1800;
    ev.push({ type: 'crash', x, count: this.crashes });
  }

  land(gnd, ev) {
    const flips = Math.floor(Math.abs(this.airRot) / (Math.PI * 1.6));
    const slopeAng = Math.atan(this.slopeGround);
    // normalise angle to nearest equivalent, measure landing error
    const twoPi = Math.PI * 2;
    let err = ((this.angle - slopeAng) % twoPi + twoPi * 3) % twoPi;
    if (err > Math.PI) err -= twoPi;
    this.y = gnd;
    this.air = false;
    this.vy = 0;
    this.angle = slopeAng + err; // eased back to slope by ground pitch controller
    const hard = Math.abs(err) > CRASH_ERR;
    if (hard && this.invuln <= 0) { this.crash(ev); return; }
    if (hard) { this.wobble = 900; this.vx = Math.max(3, this.vx * 0.8); ev.push({ type: 'wobble' }); this.angle = slopeAng + clamp(err, -0.9, 0.9); }
    if (flips > 0) {
      const pts = flips * 60 * (hard ? 0.5 : 1);
      this.tricks += flips; this.trickPoints += pts;
      this.vx = clamp(this.vx + 1.5 * flips, 0, this.maxSpeed * 1.15);
      ev.push({ type: 'trick', flips, points: pts, clean: !hard });
    } else if (this.airT > 900) {
      this.trickPoints += 1;
      ev.push({ type: 'air', points: 1 });
    }
    ev.push({ type: 'land', hard });
    this.airRot = 0;
    this.airT = 0;
  }

  computeScore() {
    // normalised by top speed so slower (younger) riders can reach the same stars
    const m = 13 / this.maxSpeed;
    return Math.round((this.distance / 20 + this.coinsGot + this.trickPoints) * m);
  }
  get liveScore() { return this.computeScore(); }
}

export function starsFor(score, thresholds) { return thresholds.filter((t) => score >= t).length; }
