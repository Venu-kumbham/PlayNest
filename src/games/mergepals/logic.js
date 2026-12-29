// Merge Pals pure logic: circle physics in a jar, merging, scoring, gentle overflow tidy. No DOM.
export const TIERS = ['🥚', '🐣', '🐥', '🐔', '🦆', '🐰', '🦊', '🐻', '🦄', '🐲'];
export const RADII = [15, 20, 26, 32, 39, 47, 56, 66, 77, 89];
export const GRAVITY = 900;
const SUB = 1 / 120;

export class MergeLogic {
  constructor(random, age = 6) {
    this.random = random;
    this.age = age;
    this.dropTiers = age >= 8 ? 4 : 3;
    this.W = age >= 8 ? 300 : 340;
    this.H = 440;
    this.lineY = age >= 8 ? 70 : 60; // overflow line
    this.balls = [];
    this.score = 0;
    this.best = -1;
    this.maxTier = 0;
    this.discovered = new Set([0]);
    this.chain = 0;
    this.chainT = 0;
    this.cooldown = 0;
    this.overT = 0;
    this.aimX = this.W / 2;
    this.nextId = 1;
    this.current = this.pickTier();
    this.next = this.pickTier();
    this.tidies = 0;
  }
  pickTier() { return Math.floor(this.random() * this.dropTiers); }
  get canDrop() { return this.cooldown <= 0; }
  clampX(x, tier = this.current) {
    const r = RADII[tier];
    return Math.max(r + 2, Math.min(this.W - r - 2, x));
  }
  aim(x) { this.aimX = this.clampX(x); }
  /** Drop the current pal at x. Returns the ball or null if cooling down. */
  drop(x = this.aimX) {
    if (!this.canDrop) return null;
    const tier = this.current;
    const sx = this.clampX(x, tier), sy = Math.max(RADII[tier], this.lineY - RADII[tier] - 4);
    if (this.balls.some((o) => Math.hypot(o.x - sx, o.y - sy) < o.r + RADII[tier] - 2)) {
      this.overT += 0.4; // spawn spot is blocked by a full jar: nudge the gentle tidy along
      return null;
    }
    const b = { id: this.nextId++, tier, r: RADII[tier], x: this.clampX(x, tier), y: Math.max(RADII[tier], this.lineY - RADII[tier] - 4), vx: 0, vy: 0, wob: 0, landed: false, age: 0 };
    this.balls.push(b);
    this.current = this.next;
    this.next = this.pickTier();
    this.cooldown = 0.5;
    this.aimX = this.clampX(this.aimX);
    return b;
  }
  /** Advance physics by dtSec. Returns events [{type:'merge'|'land'|'tidy', ...}]. */
  update(dtSec) {
    const events = [];
    let left = Math.min(dtSec, 0.05);
    this.cooldown = Math.max(0, this.cooldown - left);
    if (this.chain > 0) {
      this.chainT -= left;
      if (this.chainT <= 0) this.chain = 0;
    }
    while (left > 1e-6) {
      const h = Math.min(SUB, left);
      left -= h;
      this.step(h, events);
    }
    for (const b of this.balls) { b.age += dtSec; b.wob *= Math.max(0, 1 - dtSec * 4); }
    this.checkOverflow(dtSec, events);
    return events;
  }
  clampBall(b, events) {
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.3; }
    if (b.x > this.W - b.r) { b.x = this.W - b.r; b.vx = -Math.abs(b.vx) * 0.3; }
    if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.3; }
    if (b.y > this.H - b.r) {
      const impact = b.vy;
      b.y = this.H - b.r;
      b.vy = -b.vy * 0.2;
      b.vx *= 0.98;
      if (events) this.landed(b, impact, events);
    }
  }
  step(h, events) {
    const balls = this.balls;
    for (const b of balls) {
      b.vy += GRAVITY * h;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 900) { b.vx *= 900 / sp; b.vy *= 900 / sp; }
      b.x += b.vx * h;
      b.y += b.vy * h;
      this.clampBall(b, events);
    }
    for (let pass = 0; pass < 8; pass++) {
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i], c = balls[j];
          if (a.dead || c.dead) continue;
          const dx = c.x - a.x, dy = c.y - a.y;
          const rr = a.r + c.r;
          if (dx * dx + dy * dy >= rr * rr) continue;
          if (a.tier === c.tier) {
            this.merge(a, c, events);
            continue;
          }
          const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
          const nx = dx / d, ny = dy / d;
          const overlap = rr - d;
          const ma = a.r * a.r, mc = c.r * c.r, mt = ma + mc;
          a.x -= nx * overlap * (mc / mt); a.y -= ny * overlap * (mc / mt);
          c.x += nx * overlap * (ma / mt); c.y += ny * overlap * (ma / mt);
          if (pass === 0) {
            const rvn = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
            if (rvn < 0) {
              const imp = -1.1 * rvn / (1 / ma + 1 / mc);
              a.vx -= (imp * nx) / ma; a.vy -= (imp * ny) / ma;
              c.vx += (imp * nx) / mc; c.vy += (imp * ny) / mc;
              this.landed(a, -rvn, events); this.landed(c, -rvn, events);
            }
          }
        }
      }
      for (const b of balls) if (!b.dead) this.clampBall(b, null);
    }
    for (const b of balls) {
      if (b.dead) continue;
      // damping + sleep so a packed jar settles instead of jittering
      b.vx *= 0.995; b.vy *= 0.998;
      if (Math.abs(b.vx) < 8 && Math.abs(b.vy) < 12 && b.y + b.r >= this.H - 1) { b.vx = 0; b.vy = 0; }
    }
    if (this.balls.some((b) => b.dead)) this.balls = this.balls.filter((b) => !b.dead);
  }
  landed(b, impact, events) {
    if (b.landed || impact < 60) return;
    b.landed = true;
    b.wob = Math.min(1, impact / 500);
    events.push({ type: 'land', id: b.id, x: b.x, y: b.y, tier: b.tier, impact });
  }
  merge(a, c, events) {
    a.dead = c.dead = true;
    const tier = a.tier;
    const x = (a.x + c.x) / 2, y = (a.y + c.y) / 2;
    this.chain = this.chain + 1;
    this.chainT = 0.9;
    const top = tier >= TIERS.length - 1;
    const nt = top ? tier : tier + 1;
    const gained = (2 ** (tier + 1)) * this.chain;
    this.score += gained;
    const isNew = !this.discovered.has(nt);
    if (top) {
      events.push({ type: 'merge', tier: nt, x, y, gained: gained * 5, chain: this.chain, isNew: false, vanish: true });
      this.score += gained * 4;
      return;
    }
    this.discovered.add(nt);
    this.maxTier = Math.max(this.maxTier, nt);
    const nb = { id: this.nextId++, tier: nt, r: RADII[nt], x, y, vx: (a.vx + c.vx) / 2, vy: (a.vy + c.vy) / 2 - 40, wob: 1, landed: true, age: 0 };
    nb.x = Math.max(nb.r, Math.min(this.W - nb.r, nb.x));
    nb.y = Math.min(nb.y, this.H - nb.r);
    this.balls.push(nb);
    events.push({ type: 'merge', tier: nt, x, y, gained, chain: this.chain, isNew, id: nb.id });
  }
  /** Jar full: a ball resting above the line for ~1.5s triggers a gentle tidy of the top layer. */
  checkOverflow(dt, events) {
    const area = this.balls.reduce((t, b) => t + b.r * b.r * Math.PI, 0);
    const full = area > this.W * this.H * 0.66;
    const over = full || this.balls.some((b) => b.age > 1.2 && b.y < this.lineY && b.vy < 400);
    this.overT = over ? this.overT + dt : Math.max(0, this.overT - dt * 2);
    if (this.overT > 1.5) {
      this.overT = 0;
      events.push(this.tidy());
    }
  }
  tidy() {
    const sorted = [...this.balls].sort((a, b) => a.y - b.y);
    const n = Math.max(3, Math.ceil(sorted.length * 0.4));
    const gone = sorted.slice(0, n);
    const ids = new Set(gone.map((b) => b.id));
    this.balls = this.balls.filter((b) => !ids.has(b.id));
    this.tidies++;
    return { type: 'tidy', removed: gone.map((b) => ({ x: b.x, y: b.y, tier: b.tier })) };
  }
  /** Fraction (0..1) of overflow warning, for a gentle visual cue. */
  get warn() { return Math.min(1, this.overT / 1.5); }
  /** Best hint: the pair of same-tier balls closest together, else a drop x matching a ball of the current tier. */
  hint() {
    let best = null, bd = Infinity;
    for (let i = 0; i < this.balls.length; i++) {
      for (let j = i + 1; j < this.balls.length; j++) {
        const a = this.balls[i], b = this.balls[j];
        if (a.tier !== b.tier) continue;
        const d = Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
        if (d < bd) { bd = d; best = { pair: [a, b] }; }
      }
    }
    const match = this.balls.filter((b) => b.tier === this.current).sort((a, b) => a.y - b.y).pop();
    return { ...(best || {}), dropX: match ? this.clampX(match.x) : this.W / 2 };
  }
}
