import manifest from './manifest.js';

export const WORLD_H = 600;
export const GROUND_H = 56;

/** circle vs axis-aligned rect overlap */
export function circleRect(cx, cy, r, rx, ry, rw, rh) {
  const nx = Math.max(rx, Math.min(cx, rx + rw));
  const ny = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

/** Pure flappy logic in world units (height 600, width varies). */
export class FlyLogic {
  constructor(random, age = 6, width = 360) {
    this.random = random;
    this.age = age;
    this.W = width;
    this.H = WORLD_H;
    this.gateW = 66;
    this.gap = age <= 4 ? 270 : age <= 6 ? 240 : age <= 9 ? 200 : 170;
    this.speed = age <= 4 ? 105 : age <= 6 ? 125 : age <= 9 ? 150 : 175;
    this.spacing = age <= 6 ? 250 : 230;
    this.gravity = 1400;
    this.flapV = -400;
    this.maxFall = 620;
    this.reset();
  }
  reset() {
    this.buddy = { x: 110, y: this.H * 0.45, vy: 0, r: 17 };
    this.gates = [];
    this.score = 0;
    this.state = 'ready'; // ready | playing | over
    this.t = 0;
    this.sinceGate = this.spacing; // distance travelled since last spawn
    this.nextGateX = this.W + 80;
  }
  /** valid vertical range for a gap centre */
  gapRange() {
    const margin = 40;
    return [margin + this.gap / 2, this.H - GROUND_H - margin - this.gap / 2];
  }
  makeGate(x) {
    const [lo, hi] = this.gapRange();
    const gapY = lo + this.random() * Math.max(0, hi - lo);
    return { x, gapY, gapH: this.gap, passed: false };
  }
  flap() {
    if (this.state === 'over') return false;
    if (this.state === 'ready') this.state = 'playing';
    this.buddy.vy = this.flapV;
    return true;
  }
  hits(g) {
    const b = this.buddy;
    const top = circleRect(b.x, b.y, b.r, g.x, -50, this.gateW, g.gapY - g.gapH / 2 + 50);
    const bot = circleRect(b.x, b.y, b.r, g.x, g.gapY + g.gapH / 2, this.gateW, this.H);
    return top || bot;
  }
  /** returns list of events: 'pass' | 'bonk' */
  update(dt) {
    const ev = [];
    const s = dt / 1000;
    this.t += s;
    const b = this.buddy;
    if (this.state === 'ready') {
      b.y = this.H * 0.45 + Math.sin(this.t * 4) * 8;
      return ev;
    }
    if (this.state === 'over') {
      // gently drop to the ground
      b.vy = Math.min(this.maxFall, b.vy + this.gravity * s);
      b.y = Math.min(this.H - GROUND_H - b.r, b.y + b.vy * s);
      return ev;
    }
    b.vy = Math.min(this.maxFall, b.vy + this.gravity * s);
    b.y += b.vy * s;
    if (b.y < b.r) {
      b.y = b.r;
      if (b.vy < 0) b.vy = 0;
    }
    // scroll
    const dx = this.speed * s;
    for (const g of this.gates) g.x -= dx;
    this.nextGateX -= dx;
    if (this.nextGateX <= this.W + 20) {
      this.gates.push(this.makeGate(this.W + 20));
      this.nextGateX = this.W + 20 + this.gateW + this.spacing;
    }
    while (this.gates.length && this.gates[0].x + this.gateW < -20) this.gates.shift();
    for (const g of this.gates) {
      if (!g.passed && g.x + this.gateW < b.x - b.r) {
        g.passed = true;
        this.score++;
        ev.push('pass');
      }
      if (this.hits(g)) {
        this.state = 'over';
        b.vy = -120;
        ev.push('bonk');
        return ev;
      }
    }
    if (b.y + b.r >= this.H - GROUND_H) {
      b.y = this.H - GROUND_H - b.r;
      this.state = 'over';
      ev.push('bonk');
    }
    return ev;
  }
}

const COLS = ['#ff6b9d', '#ffa94d', '#ffd43b', '#51cf66', '#4dabf7', '#a368f0'];

class Game {
  manifest = manifest;
  init({ host, container }) {
    this.host = host;
    this.container = container;
  }
  mount() {
    const c = this.container;
    c.innerHTML = '';
    this.wrap = document.createElement('div');
    this.wrap.style.cssText =
      'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;';
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block;';
    this.wrap.appendChild(this.canvas);
    this.overlay = document.createElement('div');
    this.overlay.style.cssText =
      'position:absolute;left:0;right:0;top:30%;display:none;text-align:center;pointer-events:none;padding:0 16px;';
    this.wrap.appendChild(this.overlay);
    c.appendChild(this.wrap);
    this.ctx = null;
    try {
      this.ctx = this.canvas.getContext('2d');
    } catch {
      this.ctx = null;
    }
    this.cw = 0;
    this.ch = 0;
    this.scale = 1;
    this.best = 0;
    this.slow = 0;
    this.overAt = 0;
    this.clouds = [0.1, 0.45, 0.8].map((x, i) => ({ x, y: 40 + i * 90, s: 0.8 + i * 0.25 }));
    this.fit();
    this.logic = new FlyLogic(() => this.host.session.random(), this.host.profile.age ?? 6, this.worldW());

    this.onDown = (e) => {
      e.preventDefault?.();
      this.flap();
    };
    this.onKey = (e) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'Enter') {
        e.preventDefault?.();
        this.flap();
      }
    };
    this.canvas.addEventListener('pointerdown', this.onDown);
    // Fallback for environments without pointer events on non-canvas targets
    this.overlay.addEventListener('pointerdown', this.onDown);
    document.addEventListener('keydown', this.onKey);
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.fit());
      this.ro.observe(this.wrap);
    }
    window.addEventListener('resize', this.onResize = () => this.fit());
    this.host.session.setHint(() => {
      this.slow = 3000;
      this.host.audio.sparkle();
    });
    this.host.session.registerDisposer(() => this.teardown());
  }
  worldW() {
    return Math.max(280, (this.cw / this.ch) * WORLD_H || 360);
  }
  fit() {
    const r = this.wrap.getBoundingClientRect();
    const w = Math.floor(r.width || this.container.clientWidth || 360);
    const h = Math.floor(r.height || this.container.clientHeight || 560);
    if (w === this.cw && h === this.ch) return;
    this.cw = w;
    this.ch = h;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.dpr = dpr;
    this.scale = h / WORLD_H;
    if (this.logic) this.logic.W = this.worldW();
  }
  flap() {
    const L = this.logic;
    if (L.state === 'over') {
      if (performance.now() - this.overAt < 500) return;
      this.restart();
      L.flap();
      this.host.audio.tone(520, 70);
      return;
    }
    if (L.flap()) {
      this.host.audio.tone(520 + Math.min(L.score, 10) * 10, 70);
    }
  }
  restart() {
    this.logic.reset();
    this.overlay.style.display = 'none';
  }
  update(dtMs) {
    if (!this.logic) return;
    if (!this.cw) this.fit();
    let dt = Math.min(dtMs, 50);
    if (this.slow > 0) {
      this.slow -= dtMs;
      dt *= 0.5;
    }
    const ev = this.logic.update(dt);
    for (const e of ev) {
      if (e === 'pass') {
        this.host.audio.catch();
        if (this.logic.score > this.best) {
          this.best = this.logic.score;
          this.host.session.reportScore(this.best);
        }
        if (this.logic.score % 5 === 0) this.host.session.cheer();
      } else if (e === 'bonk') {
        this.host.audio.wrong();
        this.overAt = performance.now();
        this.showOops();
      }
    }
    for (const cl of this.clouds) {
      cl.x -= (dt / 1000) * 0.02;
      if (cl.x < -0.3) cl.x = 1.1;
    }
    this.draw();
  }
  showOops() {
    this.overlay.innerHTML = '';
    const box = document.createElement('div');
    box.style.cssText =
      'display:inline-block;background:rgba(255,255,255,.92);border-radius:24px;padding:14px 22px;font-weight:bold;font-size:24px;color:#444;box-shadow:0 6px 0 rgba(0,0,0,.18);';
    box.textContent = `Oops! Score ${this.logic.score} — tap to try again`;
    this.overlay.appendChild(box);
    this.overlay.style.display = 'block';
  }
  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const L = this.logic;
    const k = this.scale * this.dpr;
    const W = this.cw / this.scale;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
    g.addColorStop(0, '#7cc8ff');
    g.addColorStop(1, '#d8f3ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    // clouds
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (const cl of this.clouds) {
      const x = cl.x * W;
      ctx.beginPath();
      ctx.arc(x, cl.y, 22 * cl.s, 0, Math.PI * 2);
      ctx.arc(x + 24 * cl.s, cl.y + 6, 18 * cl.s, 0, Math.PI * 2);
      ctx.arc(x - 24 * cl.s, cl.y + 8, 16 * cl.s, 0, Math.PI * 2);
      ctx.fill();
    }
    // gates
    for (const gt of L.gates) {
      const top = gt.gapY - gt.gapH / 2;
      const bot = gt.gapY + gt.gapH / 2;
      this.column(ctx, gt.x, -40, L.gateW, top + 40, true);
      this.column(ctx, gt.x, bot, L.gateW, WORLD_H - GROUND_H - bot + 10, false);
    }
    // ground
    ctx.fillStyle = '#8fd36b';
    ctx.fillRect(0, WORLD_H - GROUND_H, W, GROUND_H);
    ctx.fillStyle = '#6bbf4a';
    ctx.fillRect(0, WORLD_H - GROUND_H, W, 10);
    // buddy
    const b = L.buddy;
    ctx.save();
    ctx.translate(b.x, b.y);
    const tilt = Math.max(-0.5, Math.min(0.8, b.vy / 700));
    ctx.rotate(L.state === 'over' ? 0.4 : tilt);
    ctx.font = '40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🐥', 0, 2);
    ctx.restore();
    // score
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,.25)';
    ctx.strokeText(String(L.score), W / 2, 16);
    ctx.fillStyle = '#fff';
    ctx.fillText(String(L.score), W / 2, 16);
    if (L.state === 'ready') {
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.strokeText('Tap to flap!', W / 2, WORLD_H * 0.62);
      ctx.fillText('Tap to flap!', W / 2, WORLD_H * 0.62);
    }
    if (this.slow > 0) {
      ctx.font = '26px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('🐌', 12, 16);
    }
  }
  column(ctx, x, y, w, h, capBottom) {
    if (h <= 0) return;
    const stripe = w / COLS.length;
    ctx.save();
    COLS.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(x + i * stripe, y, stripe + 0.5, h);
    });
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.fillRect(x + 4, y, 8, h);
    // rounded cap
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 0.9;
    const cy = capBottom ? y + h - 8 : y + 8;
    ctx.beginPath();
    ctx.ellipse(x + w / 2, cy, w / 2 + 4, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  teardown() {
    this.canvas?.removeEventListener('pointerdown', this.onDown);
    this.overlay?.removeEventListener('pointerdown', this.onDown);
    document.removeEventListener('keydown', this.onKey);
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.ro?.disconnect();
    this.ro = null;
    this.onResize = null;
  }
  destroy() {
    this.teardown();
    if (this.canvas) {
      this.canvas.width = 0;
      this.canvas.height = 0;
    }
    this.container.innerHTML = '';
    this.logic = null;
    this.ctx = null;
  }
}

export default { manifest, create: () => new Game() };
