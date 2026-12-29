// Pure Car Racing logic. Distances in metres, road half-width = 1 (x in -1..1 is on the road).
export const TRACKS = {
  meadow: { name: 'Meadow', curves: [[1, 0.55, 0], [3, 0.3, 1.3]], hill: 0 },
  beach: { name: 'Beach', curves: [[2, 0.6, 0.5], [3, 0.25, 2.1]], hill: 1 },
  space: { name: 'Space', curves: [[2, 0.7, 2.2], [5, 0.3, 0.4]], hill: 2 },
};
export const TRACK_IDS = Object.keys(TRACKS);
export const COUNTDOWN_MS = 3400;
export const MAX_RACE_MS = 125000;
export const PLACE_POINTS = [100, 70, 45, 25, 10];
export const STAR_POINTS = 3;
export const MAX_DT = 50;
export const RAIL_X = 1.2; // guard rails stand just outside the road edge (road is -1..1)
export const BOOST_MS = 2500;
export const MAX_STOCK = 3;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

export class CarLogic {
  constructor(random, age = 6, trackId = 'meadow') {
    this.random = random;
    this.age = age;
    this.trackId = TRACKS[trackId] ? trackId : 'meadow';
    this.track = TRACKS[this.trackId];
    this.laps = 3;
    this.lapLen = age <= 5 ? 750 : 950;
    this.total = this.laps * this.lapLen;
    this.maxSpeed = age <= 5 ? 30 : age < 8 ? 34 : 38; // m/s
    this.assist = age <= 5 ? 0.85 : age < 8 ? 0.4 : 0;
    this.rivalFactor = age <= 5 ? 0.99 : age < 8 ? 1.0 : 1.02;
    this.rivalCount = age <= 5 ? 3 : 4;
    this.reset();
  }

  reset() {
    this.t = -COUNTDOWN_MS;
    this.phase = 'countdown';
    this.z = 0;
    this.x = 0;
    this.speed = 0;
    this.steer = 0;
    this.steerS = 0;
    this.boostT = 0;
    this.boostStock = 0;
    this.railT = 0;
    this.bumpT = 0;
    this.starsGot = 0;
    this.boosts = 0;
    this.lap = 1;
    this.done = false;
    this.place = 0;
    this.score = 0;
    this.lastCount = 4;
    this.items = [];
    const r = this.random;
    for (let z = 60; z < this.total - 20; z += 38 + r() * 40) {
      const boost = r() < 0.3;
      this.items.push({ type: boost ? 'boost' : 'star', z, x: (r() * 2 - 1) * 0.7, got: false });
    }
    const names = ['🐶', '🐱', '🐸', '🐼', '🦊'];
    this.rivals = [];
    for (let i = 0; i < this.rivalCount; i++) {
      this.rivals.push({
        emoji: names[i % names.length], z: 6 + (i % 2) * -6 - i * 3, x: ((i % 3) - 1) * 0.5,
        laneX: ((i % 3) - 1) * 0.5, speed: 0, f: 0.94 + 0.045 * i + (r() - 0.5) * 0.04, finished: false, t: 0, bump: 0,
      });
    }
    this.finishOrder = [];
  }

  curve(z) {
    let c = 0;
    for (const [f, a, ph] of this.track.curves) c += a * Math.sin(((z / this.lapLen) * f * Math.PI * 2) + ph);
    return clamp(c, -1, 1);
  }

  /** -1..1 steer input (touch drag / keys). */
  setSteer(v) { this.steer = clamp(num(v), -1, 1); }

  get progress() { return clamp(this.z / this.total, 0, 1); }
  get speedFrac() { return clamp(this.speed / (this.maxSpeed * 1.4), 0, 1.2); }
  get offroad() { return Math.abs(this.x) > 1.0; }
  get boostFrac() { return clamp(this.boostT / BOOST_MS, 0, 1); }
  get onRail() { return Math.abs(this.x) >= RAIL_X - 0.01; }

  /** Spend one collected booster. Returns true if a boost started. */
  useBoost() {
    if (this.done || this.phase !== 'race' || this.boostStock <= 0 || this.boostT > 0) return false;
    this.boostStock--;
    this.boostT = BOOST_MS;
    this.boosts++;
    this.pendingEv = this.pendingEv || [];
    this.pendingEv.push({ type: 'boostuse', left: this.boostStock });
    return true;
  }
  get countdownValue() { return this.t < 0 ? Math.ceil(-this.t / 1000 - 0.4) : 0; }

  rank() {
    let ahead = 0;
    for (const r of this.rivals) if (r.finished || r.z > this.z) ahead++;
    return ahead + 1;
  }

  update(dtMs) {
    const ev = this.pendingEv ? this.pendingEv.splice(0) : [];
    const dt = clamp(num(dtMs), 0, MAX_DT);
    if (dt === 0 || this.done) return ev;
    const s = dt / 1000;
    this.t += dt;
    if (this.phase === 'countdown') {
      const cv = this.t >= 0 ? 0 : Math.min(3, Math.ceil(-this.t / 1000 - 0.4));
      if (cv !== this.lastCount && cv >= 1) ev.push({ type: 'count', value: cv });
      if (cv >= 1) this.lastCount = cv;
      if (this.t >= 0) { this.phase = 'race'; ev.push({ type: 'go' }); }
      else return ev;
    }
    // ---- player ----
    const maxS = this.maxSpeed * (this.boostT > 0 ? 1.4 : 1) * (this.offroad ? 0.5 : 1) * (this.bumpT > 0 ? 0.88 : 1);
    this.speed = clamp(this.speed + (maxS - this.speed) * Math.min(1, s * (this.boostT > 0 ? 3 : 1.1)), 0, this.maxSpeed * 1.6);
    if (this.offroad) this.speed = Math.max(this.maxSpeed * 0.3, this.speed - this.speed * 1.6 * s); // shoulder drags you down
    if (this.boostT > 0) this.boostT = Math.max(0, this.boostT - dt);
    if (this.railT > 0) this.railT -= dt;
    if (this.bumpT > 0) this.bumpT = Math.max(0, this.bumpT - dt);
    const sf = clamp(this.speed / this.maxSpeed, 0, 1.5);
    const cur = this.curve(this.z);
    // smoothed steering: younger drivers get a slower, calmer response
    const resp = this.age <= 6 ? 4 : 7;
    this.steerS += (this.steer - this.steerS) * Math.min(1, s * resp);
    const rate = this.age <= 7 ? 1.2 : 1.6;
    let dx = this.steerS * rate * (0.45 + 0.55 * sf) * s;
    dx -= cur * sf * 0.75 * (1 - this.assist) * s;
    if (this.assist > 0) dx += (-this.x * 1.1 + 0) * this.assist * s * (this.steer === 0 ? 1 : 0.3);
    this.x = clamp(this.x + dx, -RAIL_X, RAIL_X);
    if (this.onRail && Math.sign(dx) === Math.sign(this.x)) {
      this.speed = Math.max(this.maxSpeed * 0.3, this.speed * (1 - 2.5 * s)); // scraping the rail
      if (this.railT <= 0) { this.railT = 500; ev.push({ type: 'rail', side: Math.sign(this.x) }); }
    }
    const prevZ = this.z;
    this.z += this.speed * s;
    // items
    for (const it of this.items) {
      if (it.got || it.z < prevZ - 3 || it.z > this.z + 3) continue;
      if (Math.abs(it.z - this.z) < 4 && Math.abs(it.x - this.x) < 0.32) {
        it.got = true;
        if (it.type === 'boost') { this.boostStock = Math.min(MAX_STOCK, this.boostStock + 1); ev.push({ type: 'boostpick', item: it, stock: this.boostStock }); }
        else { this.starsGot++; ev.push({ type: 'star', item: it, count: this.starsGot }); }
      }
    }
    // laps
    const lap = Math.min(this.laps, Math.floor(this.z / this.lapLen) + 1);
    if (lap > this.lap) { this.lap = lap; ev.push({ type: 'lap', lap }); }
    // ---- rivals ----
    const pf = this.maxSpeed * this.rivalFactor;
    for (const r of this.rivals) {
      if (r.finished) { r.z += pf * 0.8 * s; continue; }
      const gap = this.z - r.z; // positive: rival is behind the player
      const band = clamp(gap / 150, -0.08, 0.2);
      const target = pf * r.f * (1 + band);
      r.speed += (target - r.speed) * Math.min(1, s * 1.2);
      r.speed = clamp(r.speed, 0, this.maxSpeed * 1.3);
      r.z += r.speed * s;
      let want = r.laneX + Math.sin(r.z / 37 + r.f * 9) * 0.18;
      if (Math.abs(r.z - this.z) < 10 && Math.abs(want - this.x) < 0.35) want += (want >= this.x ? 1 : -1) * 0.45;
      r.x = clamp(r.x + clamp(want - r.x, -1, 1) * 1.6 * s, -0.95, 0.95);
      r.t += dt;
      if (r.z >= this.total) { r.finished = true; this.finishOrder.push(r); }
    }
    // ---- gentle bumps ----
    for (const r of this.rivals) {
      const dz = r.z - this.z, ddx = r.x - this.x;
      if (Math.abs(dz) < 5 && Math.abs(ddx) < 0.34) {
        const dir = ddx >= 0 ? 1 : -1;
        this.x = clamp(this.x - dir * 1.2 * s, -RAIL_X, RAIL_X);
        r.x = clamp(r.x + dir * 1.2 * s, -0.95, 0.95);
        if (r.bump <= 0) {
          this.bumpT = 500;
          r.bump = 800;
          ev.push({ type: 'bump', x: this.x, z: this.z });
        }
      }
      if (r.bump > 0) r.bump -= dt;
    }
    // ---- finish ----
    if (this.z >= this.total || this.t >= MAX_RACE_MS) this.finish(ev);
    return ev;
  }

  finish(ev) {
    this.done = true;
    this.phase = 'finished';
    this.place = this.rank();
    this.score = this.computeScore();
    ev.push({ type: 'finish', place: this.place, score: this.score });
  }

  computeScore() {
    const place = this.place || this.rank();
    return (PLACE_POINTS[Math.min(PLACE_POINTS.length, place) - 1] || 0) + this.starsGot * STAR_POINTS;
  }

  /** Final order: [{emoji, player}] first to last. */
  standings() {
    const fin = this.finishOrder.map((r) => ({ emoji: r.emoji, player: false }));
    const rest = this.rivals.filter((r) => !r.finished).sort((a, b) => b.z - a.z).map((r) => ({ emoji: r.emoji, player: false }));
    const list = [...fin, ...rest];
    list.splice(Math.min(list.length, Math.max(0, (this.place || this.rank()) - 1)), 0, { emoji: '🧒', player: true });
    return list;
  }

  /** Bot helper: steer target x -> steer input in -1..1 */
  steerToward(tx) { this.setSteer((tx - this.x) * 3); }
  /** Best x to aim for: nearest uncollected item ahead within 60 m (prefers boosts). */
  aim() {
    let best = null, bs = 1e9;
    for (const it of this.items) {
      if (it.got || it.z < this.z || it.z > this.z + 70) continue;
      const sc = (it.z - this.z) * (it.type === 'boost' ? 0.6 : 1) + Math.abs(it.x - this.x) * 10;
      if (sc < bs) { bs = sc; best = it; }
    }
    return best ? best.x : 0;
  }
}

export function starsFor(score, thresholds) { return thresholds.filter((t) => score >= t).length; }
