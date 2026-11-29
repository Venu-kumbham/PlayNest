import manifest from './manifest.js';

export const WORLD_H = 600;
export const FRUITS = [
  { e: '🍉', c: '#ff5c7a' },
  { e: '🍊', c: '#ffa94d' },
  { e: '🍋', c: '#ffe066' },
  { e: '🍎', c: '#ff6b6b' },
  { e: '🍇', c: '#9775fa' },
  { e: '🍓', c: '#ff4d6d' },
];
const SNAIL = { e: '🐌', c: '#c9a27a' };

/** Does segment (x1,y1)-(x2,y2) touch circle (cx,cy,r)? */
export function segmentCircle(x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((cx - x1) * dx + (cy - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + t * dx;
  const py = y1 + t * dy;
  const ex = cx - px;
  const ey = cy - py;
  return ex * ex + ey * ey <= r * r;
}

/** Pure fruit-toss logic in world units (height 600). */
export class FruitLogic {
  constructor(random, age = 6, width = 360) {
    this.random = random;
    this.age = age;
    this.W = width;
    this.H = WORLD_H;
    this.gravity = 800;
    this.gapMs = age <= 6 ? 1300 : age <= 8 ? 1050 : 850;
    this.burst = age >= 9 ? 3 : age >= 7 ? 2 : 1;
    this.snails = age >= 9;
    this.reset();
  }
  reset() {
    this.fruits = [];
    this.halves = [];
    this.parts = [];
    this.score = 0;
    this.lives = 5;
    this.maxLives = 5;
    this.combo = 0;
    this.sinceHeal = 0;
    this.over = false;
    this.nextIn = 600;
    this._id = 0;
  }
  spawnOne() {
    const r = 34;
    const x = this.W * (0.15 + this.random() * 0.7);
    const rise = this.H * (0.5 + this.random() * 0.35);
    const vy = -Math.sqrt(2 * this.gravity * rise);
    const target = this.W * (0.25 + this.random() * 0.5);
    const tFlight = (2 * -vy) / this.gravity;
    const vx = (target - x) / (tFlight / 2);
    const snail = this.snails && this.random() < 0.12;
    const def = snail ? SNAIL : FRUITS[Math.floor(this.random() * FRUITS.length)];
    const f = { id: ++this._id, x, y: this.H + r, vx: vx * 0.6, vy, r, def, snail, rot: 0, vrot: (this.random() - 0.5) * 3, sliced: false };
    this.fruits.push(f);
    return f;
  }
  /** returns events [{type:'slice'|'miss'|'snail'|'over'|'heal'}] */
  update(dt) {
    const ev = [];
    const s = dt / 1000;
    if (this.over) {
      this.stepEffects(s);
      return ev;
    }
    this.nextIn -= dt;
    if (this.nextIn <= 0) {
      const n = 1 + Math.floor(this.random() * this.burst);
      for (let i = 0; i < n; i++) this.spawnOne();
      this.nextIn = this.gapMs * (0.75 + this.random() * 0.5);
    }
    for (let i = this.fruits.length - 1; i >= 0; i--) {
      const f = this.fruits[i];
      f.vy += this.gravity * s;
      f.x += f.vx * s;
      f.y += f.vy * s;
      f.rot += f.vrot * s;
      if (f.vy > 0 && f.y - f.r > this.H) {
        this.fruits.splice(i, 1);
        if (!f.snail) {
          this.combo = 0;
          this.lives = Math.max(0, this.lives - 1);
          ev.push({ type: 'miss' });
          if (this.lives <= 0) {
            this.over = true;
            ev.push({ type: 'over' });
            break;
          }
        }
      }
    }
    this.stepEffects(s);
    return ev;
  }
  stepEffects(s) {
    for (const h of this.halves) {
      h.vy += this.gravity * s;
      h.x += h.vx * s;
      h.y += h.vy * s;
      h.rot += h.vrot * s;
      h.life -= s;
    }
    this.halves = this.halves.filter((h) => h.life > 0 && h.y < this.H + 80);
    for (const p of this.parts) {
      p.vy += this.gravity * 0.6 * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
      p.life -= s;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
  }
  /** swipe segment; returns events for fruits cut */
  slice(x1, y1, x2, y2) {
    const ev = [];
    if (this.over) return ev;
    for (let i = this.fruits.length - 1; i >= 0; i--) {
      const f = this.fruits[i];
      if (!segmentCircle(x1, y1, x2, y2, f.x, f.y, f.r)) continue;
      this.fruits.splice(i, 1);
      this.split(f);
      if (f.snail) {
        this.combo = 0;
        ev.push({ type: 'snail', fruit: f });
      } else {
        this.score++;
        this.combo++;
        this.sinceHeal++;
        ev.push({ type: 'slice', fruit: f });
        if (this.sinceHeal >= 10) {
          this.sinceHeal = 0;
          if (this.lives < this.maxLives) {
            this.lives++;
            ev.push({ type: 'heal' });
          }
        }
      }
    }
    return ev;
  }
  split(f) {
    for (const side of [-1, 1]) {
      this.halves.push({
        e: f.def.e, side, x: f.x, y: f.y, r: f.r, rot: f.rot,
        vx: f.vx * 0.5 + side * (60 + this.random() * 60),
        vy: f.vy * 0.4 - 80,
        vrot: side * (1 + this.random() * 2),
        life: 1.2,
      });
    }
    const n = f.snail ? 4 : 12;
    for (let i = 0; i < n; i++) {
      const a = this.random() * Math.PI * 2;
      const sp = 80 + this.random() * 200;
      this.parts.push({ x: f.x, y: f.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, r: 3 + this.random() * 5, c: f.def.c, life: 0.5 + this.random() * 0.4 });
    }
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
      'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:linear-gradient(#ffe8cc,#ffd8a8 60%,#f7b267);';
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
    this.slow = 0;
    this.overAt = 0;
    this.trail = [];
    this.last = null;
    this.pid = null;
    this.toast = null;
    this.fit();
    this.logic = new FruitLogic(() => this.host.session.random(), this.host.profile.age ?? 6, this.worldW());

    this.toWorld = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / this.scale, y: (e.clientY - r.top) / this.scale };
    };
    this.onDown = (e) => {
      e.preventDefault?.();
      if (this.logic.over) {
        if (performance.now() - this.overAt > 600) this.restart();
        return;
      }
      this.pid = e.pointerId;
      try {
        this.canvas.setPointerCapture?.(e.pointerId);
      } catch {
        /* ignore */
      }
      const p = this.toWorld(e);
      this.last = p;
      this.trail = [{ x: p.x, y: p.y, age: 0 }];
    };
    this.onMove = (e) => {
      if (this.pid === null || e.pointerId !== this.pid || !this.last) return;
      const p = this.toWorld(e);
      this.trail.push({ x: p.x, y: p.y, age: 0 });
      this.handle(this.logic.slice(this.last.x, this.last.y, p.x, p.y));
      this.last = p;
    };
    this.onUp = (e) => {
      if (e && this.pid !== null && e.pointerId !== this.pid) return;
      this.pid = null;
      this.last = null;
    };
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onUp);
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.fit());
      this.ro.observe(this.wrap);
    }
    this.onResize = () => this.fit();
    window.addEventListener('resize', this.onResize);
    this.onKey = (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && this.logic.over && performance.now() - this.overAt > 600) this.restart();
    };
    document.addEventListener('keydown', this.onKey);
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
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.floor(w * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(h * this.dpr));
    this.scale = h / WORLD_H;
    if (this.logic) this.logic.W = this.worldW();
  }
  restart() {
    this.logic.reset();
    this.overlay.style.display = 'none';
  }
  handle(events) {
    for (const ev of events) {
      if (ev.type === 'slice') {
        this.host.audio.pop();
        if (this.logic.score > this.best) {
          this.best = this.logic.score;
          this.host.session.reportScore(this.best);
        }
        if (this.logic.score % 10 === 0) this.host.session.cheer();
      } else if (ev.type === 'snail') {
        this.host.audio.tone(300, 160);
        this.toast = { text: '🐌 Sleepy snail! Combo reset', t: 1200 };
      } else if (ev.type === 'heal') {
        this.host.audio.sparkle();
        this.toast = { text: '❤️ +1 heart!', t: 1000 };
      }
    }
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
      if (e.type === 'miss') this.host.audio.wrong();
      if (e.type === 'over') {
        this.overAt = performance.now();
        this.showOver();
      }
    }
    for (const t of this.trail) t.age += dtMs;
    this.trail = this.trail.filter((t) => t.age < 260);
    if (this.toast && (this.toast.t -= dtMs) <= 0) this.toast = null;
    this.draw();
  }
  showOver() {
    this.overlay.innerHTML = '';
    const b = document.createElement('div');
    b.innerHTML = `Great job! 🍉 ${this.logic.score}<br><span style="font-size:20px">Tap to play again</span>`;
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
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // fruits
    ctx.font = '64px sans-serif';
    for (const f of L.fruits) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.fillText(f.def.e, 0, 4);
      ctx.restore();
    }
    // halves (clip emoji to each side)
    for (const h of L.halves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, h.life / 0.5));
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rot);
      ctx.beginPath();
      if (h.side < 0) ctx.rect(-h.r - 4, -h.r - 4, h.r + 4, h.r * 2 + 8);
      else ctx.rect(0, -h.r - 4, h.r + 4, h.r * 2 + 8);
      ctx.clip();
      ctx.font = '64px sans-serif';
      ctx.fillText(h.e, 0, 4);
      ctx.restore();
    }
    for (const p of L.parts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // trail
    if (this.trail.length > 1) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < this.trail.length; i++) {
        const a = this.trail[i - 1];
        const b = this.trail[i];
        const t = 1 - b.age / 260;
        ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, t)})`;
        ctx.lineWidth = 3 + 10 * t;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    // HUD
    const W = this.cw / this.scale;
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,.2)';
    ctx.fillStyle = '#fff';
    ctx.strokeText(`🍉 ${L.score}`, 12, 10);
    ctx.fillText(`🍉 ${L.score}`, 12, 10);
    ctx.textAlign = 'right';
    ctx.font = '24px sans-serif';
    ctx.fillText('❤️'.repeat(L.lives) + '🤍'.repeat(L.maxLives - L.lives), W - 10, 14);
    if (L.combo >= 3) {
      ctx.textAlign = 'left';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = '#d9480f';
      ctx.fillText(`Combo x${L.combo}`, 14, 54);
    }
    if (this.toast) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = '#444';
      ctx.fillText(this.toast.text, W / 2, 90);
    }
    if (this.slow > 0) {
      ctx.textAlign = 'center';
      ctx.font = '30px sans-serif';
      ctx.fillText('🐌', W / 2, 14);
    }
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
