import manifest from './manifest.js';

export const WORLD_H = 600;

export function circlesHit(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const rr = ar + br;
  return dx * dx + dy * dy < rr * rr;
}

/** Pure Star Catcher logic in world units (height 600). */
export class SpaceLogic {
  constructor(random, age = 6, width = 360) {
    this.random = random;
    this.age = age;
    this.W = width;
    this.H = WORLD_H;
    this.easy = age <= 6;
    this.rockChance = this.easy ? 0.25 : 0.4;
    this.baseSpeed = this.easy ? 130 : 190;
    this.baseGap = this.easy ? 950 : 700;
    this.reset();
  }
  reset() {
    this.rocket = { x: this.W / 2, y: this.H - 70, r: 20, target: this.W / 2 };
    this.items = [];
    this.score = 0;
    this.lives = 3;
    this.invuln = 0;
    this.over = false;
    this.elapsed = 0;
    this.nextIn = 500;
  }
  /** 0..1 over the first 75 seconds */
  get ramp() {
    return Math.min(1, this.elapsed / 75000);
  }
  shield(ms) {
    this.invuln = Math.max(this.invuln, ms);
  }
  spawn() {
    const rock = this.random() < this.rockChance + this.ramp * 0.15;
    const r = rock ? 24 : 20;
    const speed = (this.baseSpeed + this.random() * 60) * (1 + this.ramp * 0.8);
    const item = { type: rock ? 'rock' : 'star', x: r + this.random() * Math.max(1, this.W - 2 * r), y: -r, vy: speed, r, rot: 0 };
    this.items.push(item);
    return item;
  }
  /** events: 'star' | 'hit' | 'over' */
  update(dt, moveDir = 0) {
    const ev = [];
    if (this.over) return ev;
    const s = dt / 1000;
    this.elapsed += dt;
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    const rk = this.rocket;
    if (moveDir) rk.target = Math.max(rk.r, Math.min(this.W - rk.r, rk.target + moveDir * 520 * s));
    const dx = rk.target - rk.x;
    const step = 1100 * s;
    rk.x += Math.abs(dx) <= step ? dx : Math.sign(dx) * step;
    this.nextIn -= dt;
    if (this.nextIn <= 0) {
      this.spawn();
      this.nextIn = (this.baseGap * (1 - this.ramp * 0.5)) * (0.7 + this.random() * 0.6);
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.y += it.vy * s;
      it.rot += s * (it.type === 'rock' ? 2 : 1);
      if (it.y - it.r > this.H) {
        this.items.splice(i, 1);
        continue;
      }
      if (circlesHit(rk.x, rk.y, rk.r, it.x, it.y, it.r * 0.85)) {
        if (it.type === 'star') {
          this.items.splice(i, 1);
          this.score++;
          ev.push('star');
        } else if (this.invuln <= 0) {
          this.items.splice(i, 1);
          this.lives--;
          this.invuln = 1200;
          ev.push('hit');
          if (this.lives <= 0) {
            this.over = true;
            ev.push('over');
            break;
          }
        }
      }
    }
    return ev;
  }
}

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
      'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:linear-gradient(#1b1b4b,#3b2a7a 60%,#6b4bb0);';
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block;';
    this.wrap.appendChild(this.canvas);
    this.overlay = document.createElement('div');
    this.overlay.style.cssText =
      'position:absolute;inset:0;display:none;align-items:center;justify-content:center;text-align:center;pointer-events:none;';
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
    this.dpr = 1;
    this.best = 0;
    this.overAt = 0;
    this.held = { left: false, right: false };
    this.t = 0;
    this.stars = [];
    this.fit();
    this.logic = new SpaceLogic(() => this.host.session.random(), this.host.profile.age ?? 6, this.worldW());
    // background star field (uses host random for determinism)
    for (let i = 0; i < 40; i++) this.stars.push({ x: this.host.session.random(), y: this.host.session.random(), s: 0.5 + this.host.session.random() * 1.5 });

    this.dragging = null;
    this.toWorldX = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return (e.clientX - r.left) / this.scale;
    };
    this.setTarget = (x) => {
      const L = this.logic;
      L.rocket.target = Math.max(L.rocket.r, Math.min(L.W - L.rocket.r, x));
    };
    this.onDown = (e) => {
      e.preventDefault?.();
      if (this.logic.over) {
        if (performance.now() - this.overAt > 600) this.restart();
        return;
      }
      this.dragging = e.pointerId;
      try {
        this.canvas.setPointerCapture?.(e.pointerId);
      } catch {
        /* ignore */
      }
      this.setTarget(this.toWorldX(e));
    };
    this.onMove = (e) => {
      if (this.dragging === null || e.pointerId !== this.dragging) return;
      this.setTarget(this.toWorldX(e));
    };
    this.onUp = (e) => {
      if (e && this.dragging !== null && e.pointerId !== this.dragging) return;
      this.dragging = null;
    };
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onUp);
    this.onKey = (e) => {
      const down = e.type === 'keydown';
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.held.left = down;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.held.right = down;
      else if (down && (e.key === ' ' || e.key === 'Enter') && this.logic.over && performance.now() - this.overAt > 600) this.restart();
    };
    document.addEventListener('keydown', this.onKey);
    document.addEventListener('keyup', this.onKey);
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.fit());
      this.ro.observe(this.wrap);
    }
    this.onResize = () => this.fit();
    window.addEventListener('resize', this.onResize);
    this.host.session.setHint(() => {
      this.logic.shield(4000);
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
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.floor(w * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(h * this.dpr));
    this.scale = h / WORLD_H;
    if (this.logic) {
      this.logic.W = this.worldW();
      this.setTarget(this.logic.rocket.target);
      this.logic.rocket.x = Math.min(this.logic.rocket.x, this.logic.W - this.logic.rocket.r);
    }
  }
  restart() {
    this.logic.reset();
    this.overlay.style.display = 'none';
  }
  update(dtMs) {
    if (!this.logic) return;
    if (!this.cw) this.fit();
    const dt = Math.min(dtMs, 50);
    this.t += dt;
    const dir = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
    const ev = this.logic.update(dt, dir);
    for (const e of ev) {
      if (e === 'star') {
        this.host.audio.catch();
        if (this.logic.score > this.best) {
          this.best = this.logic.score;
          this.host.session.reportScore(this.best);
        }
        if (this.logic.score % 10 === 0) this.host.session.cheer();
      } else if (e === 'hit') {
        this.host.audio.wrong();
      } else if (e === 'over') {
        this.overAt = performance.now();
        this.showOver();
      }
    }
    this.draw();
  }
  showOver() {
    this.overlay.innerHTML = '';
    const b = document.createElement('div');
    b.innerHTML = `Nice flying! ⭐ ${this.logic.score}<br><span style="font-size:20px">Tap to play again</span>`;
    b.style.cssText =
      'background:rgba(255,255,255,.93);border-radius:24px;padding:16px 26px;font-weight:bold;font-size:28px;color:#444;box-shadow:0 6px 0 rgba(0,0,0,.18);';
    this.overlay.appendChild(b);
    this.overlay.style.display = 'flex';
  }
  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const L = this.logic;
    const k = this.scale * this.dpr;
    const W = this.cw / this.scale;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    for (const s of this.stars) {
      const y = (s.y * WORLD_H + this.t * 0.02 * s.s) % WORLD_H;
      ctx.fillRect(s.x * W, y, s.s * 1.5, s.s * 1.5);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const it of L.items) {
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.rotate(it.type === 'rock' ? it.rot : Math.sin(it.rot * 3) * 0.3);
      ctx.font = it.type === 'rock' ? '50px sans-serif' : '42px sans-serif';
      ctx.fillText(it.type === 'rock' ? '☄️' : '⭐', 0, 3);
      ctx.restore();
    }
    const rk = L.rocket;
    const flick = L.invuln > 0 && Math.floor(this.t / 90) % 2 === 0;
    if (!(flick && L.invuln <= 1200)) {
      ctx.font = '48px sans-serif';
      ctx.fillText('🚀', rk.x, rk.y + 2);
    }
    if (L.invuln > 1200) {
      ctx.strokeStyle = 'rgba(120,220,255,.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rk.x, rk.y, 34, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#fff';
    ctx.fillText(`⭐ ${L.score}`, 12, 10);
    ctx.textAlign = 'right';
    ctx.font = '26px sans-serif';
    ctx.fillText('❤️'.repeat(L.lives) + '🤍'.repeat(3 - L.lives), W - 10, 14);
  }
  teardown() {
    const c = this.canvas;
    if (c) {
      c.removeEventListener('pointerdown', this.onDown);
      c.removeEventListener('pointermove', this.onMove);
      c.removeEventListener('pointerup', this.onUp);
      c.removeEventListener('pointercancel', this.onUp);
    }
    document.removeEventListener('keydown', this.onKey);
    document.removeEventListener('keyup', this.onKey);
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
