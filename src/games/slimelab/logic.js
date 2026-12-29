// Pure slime physics + state (no DOM). A ring of spring-connected nodes around a centre.
export const N = 28;
export const PARTS = ['eyes', 'ears', 'nose', 'mouth'];
export const DYES = ['#ff6b9d', '#4dabf7', '#51cf66', '#ffd43b', '#a368f0'];
export const MAX_ITEMS = 70;
const MAX_V = 1400;
const MAX_DT = 1 / 30;

export const hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const rgbToHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

export class SlimeLogic {
  constructor(random, w = 360, h = 480) {
    this.random = random;
    this.color = hexToRgb('#51cf66');
    this.items = []; // glitter / sprinkles: { a, f, kind, color }
    this.parts = {}; // creature parts: { name: {a, f} }
    this.creatures = 0;
    this.touches = 0;
    this.events = [];
    this.handles = new Map();
    this.resize(w, h, true);
  }

  resize(w, h, reset = false) {
    this.w = Math.max(120, w); this.h = Math.max(120, h);
    this.R = Math.max(40, Math.min(this.w, this.h) * 0.3);
    this.home = { x: this.w / 2, y: this.h * 0.48 };
    if (reset || !this.nodes) {
      this.nodes = [];
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        this.nodes.push({ x: this.home.x + Math.cos(a) * this.R, y: this.home.y + Math.sin(a) * this.R, vx: 0, vy: 0 });
      }
      this.cx = this.home.x; this.cy = this.home.y;
    }
    this.clampAll();
  }

  centroid() {
    let x = 0, y = 0;
    for (const n of this.nodes) { x += n.x; y += n.y; }
    return { x: x / N, y: y / N };
  }
  /** Radial distance of the blob outline at angle a (interpolated between nodes). */
  radiusAt(a) {
    const c = this.centroid();
    const t = (((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * N;
    const i = Math.floor(t) % N, j = (i + 1) % N, k = t - Math.floor(t);
    const di = Math.hypot(this.nodes[i].x - c.x, this.nodes[i].y - c.y);
    const dj = Math.hypot(this.nodes[j].x - c.x, this.nodes[j].y - c.y);
    return di + (dj - di) * k;
  }
  /** Position inside the blob from polar item (a angle, f fraction of local radius). */
  itemPos(it) {
    const c = this.centroid();
    const r = this.radiusAt(it.a) * it.f;
    return { x: c.x + Math.cos(it.a) * r, y: c.y + Math.sin(it.a) * r };
  }
  inside(x, y) {
    const c = this.centroid();
    const a = Math.atan2(y - c.y, x - c.x);
    return Math.hypot(x - c.x, y - c.y) <= this.radiusAt(a);
  }

  /** Finger down at (x,y). Returns 'squish' (inside), 'stretch' (grabbed edge) or null. */
  down(id, x, y) {
    if (![x, y].every(Number.isFinite)) return null;
    const c = this.centroid();
    const a = Math.atan2(y - c.y, x - c.x);
    const edge = this.radiusAt(a);
    const d = Math.hypot(x - c.x, y - c.y);
    let kind = null;
    if (d < edge * 0.72) kind = 'squish';
    else if (d < edge + this.R * 0.55) kind = 'stretch';
    if (!kind) return null;
    let best = 0, bd = Infinity;
    this.nodes.forEach((n, i) => { const dd = (n.x - x) ** 2 + (n.y - y) ** 2; if (dd < bd) { bd = dd; best = i; } });
    this.handles.set(id, { kind, node: best, x, y, px: x, py: y });
    this.touches++;
    this.events.push({ type: kind === 'squish' ? 'poke' : 'grab', strength: 0.6, x, y });
    return kind;
  }
  move(id, x, y) {
    const h = this.handles.get(id);
    if (!h || ![x, y].every(Number.isFinite)) return;
    h.x = x; h.y = y;
  }
  up(id) {
    const h = this.handles.get(id);
    if (!h) return;
    this.handles.delete(id);
    if (h.kind === 'stretch') this.events.push({ type: 'release', strength: 0.8, x: h.x, y: h.y });
  }
  /** Kick the whole body (hops, idle wiggles). Clamped. */
  impulse(vx, vy) {
    if (![vx, vy].every(Number.isFinite)) return;
    for (const n of this.nodes) { n.vx += Math.max(-600, Math.min(600, vx)); n.vy += Math.max(-600, Math.min(600, vy)); }
  }
  releaseAll() { this.handles.clear(); }

  /** Advance physics. dtMs is capped; many small substeps keep it stable. */
  step(dtMs) {
    let dt = Math.min(MAX_DT, Math.max(0, (Number.isFinite(dtMs) ? dtMs : 16) / 1000));
    const sub = 3;
    dt /= sub;
    for (let s = 0; s < sub; s++) this.substep(dt);
    this.clampAll();
    // stretch squelch events
    for (const h of this.handles.values()) {
      const n = this.nodes[h.node];
      const sp = Math.hypot(h.x - h.px, h.y - h.py);
      h.px = h.x; h.py = h.y;
      if (h.kind === 'stretch' && sp > 6 && Math.hypot(n.x - this.home.x, n.y - this.home.y) > this.R * 1.2) {
        this.events.push({ type: 'stretch', strength: Math.min(1, sp / 40), x: n.x, y: n.y });
      }
    }
  }

  substep(dt) {
    const R = this.R, nodes = this.nodes;
    const c = this.centroid();
    // area pressure (keeps volume)
    let area = 0;
    for (let i = 0; i < N; i++) { const a = nodes[i], b = nodes[(i + 1) % N]; area += a.x * b.y - b.x * a.y; }
    area = Math.abs(area) / 2;
    const rest = Math.PI * R * R;
    const pressure = Math.max(-1, Math.min(1, (rest - area) / rest));
    const restLink = (2 * Math.PI * R) / N;
    const fx = new Array(N).fill(0), fy = new Array(N).fill(0);
    for (let i = 0; i < N; i++) {
      const n = nodes[i];
      const ang = (i / N) * Math.PI * 2;
      // shape memory toward ideal circle around centroid
      const tx = c.x + Math.cos(ang) * R, ty = c.y + Math.sin(ang) * R;
      fx[i] += (tx - n.x) * 38; fy[i] += (ty - n.y) * 38;
      // pressure outward
      const dx = n.x - c.x, dy = n.y - c.y, dl = Math.hypot(dx, dy) || 1;
      fx[i] += (dx / dl) * pressure * 900; fy[i] += (dy / dl) * pressure * 900;
      // neighbour springs
      for (const j of [(i + 1) % N, (i + N - 1) % N]) {
        const m = nodes[j];
        const ex = m.x - n.x, ey = m.y - n.y, el = Math.hypot(ex, ey) || 1;
        const f = (el - restLink) * 70;
        fx[i] += (ex / el) * f; fy[i] += (ey / el) * f;
      }
    }
    // pointer forces
    for (const h of this.handles.values()) {
      if (h.kind === 'stretch') {
        for (let k = -4; k <= 4; k++) {
          const i = (h.node + k + N) % N;
          const w = Math.exp(-(k * k) / 8);
          fx[i] += (h.x - nodes[i].x) * 160 * w; fy[i] += (h.y - nodes[i].y) * 160 * w;
        }
      } else { // squish: push nodes away from the finger within reach
        for (let i = 0; i < N; i++) {
          const dx = nodes[i].x - h.x, dy = nodes[i].y - h.y, d = Math.hypot(dx, dy) || 1;
          const reach = R * 1.0;
          if (d < reach) { const w = (1 - d / reach); fx[i] += (dx / d) * w * 1500; fy[i] += (dy / d) * w * 1500; }
        }
      }
    }
    // home spring on whole body
    for (let i = 0; i < N; i++) { fx[i] += (this.home.x - c.x) * 14; fy[i] += (this.home.y - c.y) * 14; }
    const damp = Math.exp(-5.5 * dt);
    for (let i = 0; i < N; i++) {
      const n = nodes[i];
      n.vx = (n.vx + fx[i] * dt) * damp; n.vy = (n.vy + fy[i] * dt) * damp;
      const v = Math.hypot(n.vx, n.vy);
      if (v > MAX_V) { n.vx *= MAX_V / v; n.vy *= MAX_V / v; }
      n.x += n.vx * dt; n.y += n.vy * dt;
    }
  }

  clampAll() {
    const c = this.centroid();
    const minR = this.R * 0.45, maxR = this.R * 2.4;
    const m = 6;
    for (const n of this.nodes) {
      if (!Number.isFinite(n.x) || !Number.isFinite(n.y)) { n.x = this.home.x; n.y = this.home.y; n.vx = n.vy = 0; }
      let dx = n.x - c.x, dy = n.y - c.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      const k = Math.max(minR, Math.min(maxR, d)) / d;
      if (k !== 1) { dx *= k; dy *= k; n.x = c.x + dx; n.y = c.y + dy; }
      if (n.x < m) { n.x = m; n.vx = Math.abs(n.vx) * 0.3; }
      if (n.x > this.w - m) { n.x = this.w - m; n.vx = -Math.abs(n.vx) * 0.3; }
      if (n.y < m) { n.y = m; n.vy = Math.abs(n.vy) * 0.3; }
      if (n.y > this.h - m) { n.y = this.h - m; n.vy = -Math.abs(n.vy) * 0.3; }
    }
  }

  // ---- state ----
  mix(hex, amount = 0.4) {
    const t = hexToRgb(hex);
    this.color = this.color.map((v, i) => v + (t[i] - v) * amount);
    this.events.push({ type: 'mix' });
  }
  get colorHex() { return rgbToHex(this.color); }

  addItem(kind, x, y) {
    const c = this.centroid();
    if (!this.inside(x, y)) return false;
    const a = Math.atan2(y - c.y, x - c.x);
    const edge = this.radiusAt(a) || 1;
    const f = Math.max(0, Math.min(0.88, Math.hypot(x - c.x, y - c.y) / edge));
    const pal = kind === 'glitter'
      ? ['#ffffff', '#ffe066', '#ffc2e0', '#c5f6fa']
      : ['#ff6b9d', '#4dabf7', '#ffd43b', '#ffffff', '#ffa94d'];
    this.items.push({ a, f, kind, color: pal[Math.floor(this.random() * pal.length)], s: 0.6 + this.random() * 0.8 });
    if (this.items.length > MAX_ITEMS) this.items.shift();
    this.events.push({ type: 'item', kind });
    return true;
  }
  addPart(name, x, y) {
    if (!PARTS.includes(name) || !this.inside(x, y)) return null;
    const c = this.centroid();
    const a = Math.atan2(y - c.y, x - c.x);
    const f = Math.max(0, Math.min(0.85, Math.hypot(x - c.x, y - c.y) / (this.radiusAt(a) || 1)));
    this.parts[name] = { a, f };
    this.events.push({ type: 'part', name });
    if (PARTS.every((p) => this.parts[p])) {
      this.creatures++;
      this.events.push({ type: 'creature', count: this.creatures });
      return 'creature';
    }
    return 'part';
  }
  clearCreature() { this.parts = {}; }
  tidy() { this.items = []; this.parts = {}; this.events.push({ type: 'tidy' }); }
  partsLeft() { return PARTS.filter((p) => !this.parts[p]); }
  drainEvents() { const e = this.events; this.events = []; if (e.length > 40) e.length = 40; return e; }
}
