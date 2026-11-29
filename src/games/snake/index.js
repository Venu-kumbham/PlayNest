import manifest from './manifest.js';

export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** Pure snake logic on a cols x rows grid. */
export class SnakeLogic {
  constructor(random, { cols = 10, rows = 10, wrap = true } = {}) {
    this.random = random;
    this.cols = cols;
    this.rows = rows;
    this.wrap = wrap;
    this.reset();
  }
  reset() {
    const cy = Math.floor(this.rows / 2);
    const cx = Math.floor(this.cols / 2);
    this.body = [
      { x: cx, y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy },
    ]; // head first
    this.dir = 'right';
    this.queue = [];
    this.score = 0;
    this.alive = true;
    this.won = false;
    this.food = null;
    this.placeFood();
  }
  /** queue a turn; ignores reversals and repeats. */
  turn(name) {
    if (!DIRS[name] || !this.alive) return false;
    const last = this.queue.length ? this.queue[this.queue.length - 1] : this.dir;
    if (name === last || name === OPPOSITE[last]) return false;
    if (this.queue.length >= 2) return false;
    this.queue.push(name);
    return true;
  }
  placeFood() {
    const occ = new Set(this.body.map((s) => s.x + ',' + s.y));
    const free = [];
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) if (!occ.has(x + ',' + y)) free.push({ x, y });
    if (!free.length) {
      this.food = null;
      return false;
    }
    this.food = free[Math.floor(this.random() * free.length)];
    return true;
  }
  /** advance one cell. Returns 'moved' | 'ate' | 'dead' | 'won' */
  step() {
    if (!this.alive) return 'dead';
    if (this.queue.length) this.dir = this.queue.shift();
    const d = DIRS[this.dir];
    const head = this.body[0];
    let nx = head.x + d.x;
    let ny = head.y + d.y;
    if (nx < 0 || nx >= this.cols || ny < 0 || ny >= this.rows) {
      if (!this.wrap) {
        this.alive = false;
        return 'dead';
      }
      nx = (nx + this.cols) % this.cols;
      ny = (ny + this.rows) % this.rows;
    }
    const eating = this.food && nx === this.food.x && ny === this.food.y;
    // the tail cell frees up this step unless we grow
    const check = eating ? this.body : this.body.slice(0, -1);
    if (check.some((s) => s.x === nx && s.y === ny)) {
      this.alive = false;
      return 'dead';
    }
    this.body.unshift({ x: nx, y: ny });
    if (eating) {
      this.score++;
      if (!this.placeFood()) {
        this.won = true;
        this.alive = false;
        return 'won';
      }
      return 'ate';
    }
    this.body.pop();
    return 'moved';
  }
}

const SEG = ['#51cf66', '#40c057', '#69db7c'];

class Game {
  manifest = manifest;
  init({ host, container }) {
    this.host = host;
    this.container = container;
  }
  mount() {
    const age = this.host.profile.age ?? 6;
    this.age = age;
    const size = age <= 8 ? 10 : 14;
    this.stepMs = age <= 7 ? 340 : age <= 8 ? 280 : age <= 10 ? 210 : 160;
    this.logic = new SnakeLogic(() => this.host.session.random(), { cols: size, rows: size, wrap: age <= 8 });
    this.best = 0;
    this.acc = 0;
    this.hintMs = 0;
    this.overAt = 0;
    this.t = 0;

    const c = this.container;
    c.innerHTML = '';
    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px;box-sizing:border-box;background:linear-gradient(#e6fcf5,#c3fae8);user-select:none;-webkit-user-select:none;touch-action:none;overflow:hidden;font-family:inherit;';
    c.appendChild(this.root);

    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText =
      'flex:none;font-weight:bold;font-size:22px;color:#444;background:#fff;border-radius:18px;padding:2px 16px;box-shadow:0 4px 0 rgba(0,0,0,.18);';
    this.root.appendChild(this.scoreEl);

    this.area = document.createElement('div');
    this.area.style.cssText = 'flex:1;min-height:0;width:100%;position:relative;touch-action:none;';
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText =
      'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:18px;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:none;display:block;';
    this.area.appendChild(this.canvas);
    this.overlay = document.createElement('div');
    this.overlay.style.cssText =
      'position:absolute;inset:0;display:none;align-items:center;justify-content:center;text-align:center;pointer-events:none;';
    this.area.appendChild(this.overlay);
    this.root.appendChild(this.area);

    // d-pad
    const pad = document.createElement('div');
    pad.style.cssText =
      'flex:none;display:grid;grid-template-columns:repeat(3,56px);grid-template-rows:repeat(2,56px);gap:6px;justify-content:center;';
    const mk = (label, dir, col, row) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.setAttribute('aria-label', dir);
      b.style.cssText = `grid-column:${col};grid-row:${row};font-family:inherit;font-size:26px;border:none;border-radius:18px;background:#4dabf7;color:#fff;box-shadow:0 5px 0 rgba(0,0,0,.18);cursor:pointer;touch-action:none;`;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault?.();
        e.stopPropagation?.();
        this.input(dir);
      });
      pad.appendChild(b);
    };
    mk('▲', 'up', 2, 1);
    mk('◀', 'left', 1, 2);
    mk('▼', 'down', 2, 2);
    mk('▶', 'right', 3, 2);
    this.root.appendChild(pad);
    this.pad = pad;

    this.ctx = null;
    try {
      this.ctx = this.canvas.getContext('2d');
    } catch {
      this.ctx = null;
    }
    this.px = 0;
    this.fit();

    // swipe
    this.sw = null;
    this.onDown = (e) => {
      this.sw = { x: e.clientX, y: e.clientY, id: e.pointerId };
      if (this.logic.alive === false) this.tryRestart();
    };
    this.onMove = (e) => {
      if (!this.sw || e.pointerId !== this.sw.id) return;
      const dx = e.clientX - this.sw.x;
      const dy = e.clientY - this.sw.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      this.input(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
      this.sw = { x: e.clientX, y: e.clientY, id: e.pointerId };
    };
    this.onUp = () => {
      this.sw = null;
    };
    this.area.addEventListener('pointerdown', this.onDown);
    this.area.addEventListener('pointermove', this.onMove);
    this.area.addEventListener('pointerup', this.onUp);
    this.area.addEventListener('pointercancel', this.onUp);
    this.onKey = (e) => {
      const map = {
        ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
        w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault?.();
        this.input(dir);
      } else if ((e.key === ' ' || e.key === 'Enter') && !this.logic.alive) this.tryRestart();
    };
    document.addEventListener('keydown', this.onKey);
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.fit());
      this.ro.observe(this.area);
    }
    this.onResize = () => this.fit();
    window.addEventListener('resize', this.onResize);
    this.host.session.setHint(() => {
      this.hintMs = 3500;
      this.host.audio.sparkle();
    });
    this.updateScore();
    this.host.session.registerDisposer(() => this.teardown());
  }
  input(dir) {
    if (!this.logic.alive) {
      this.tryRestart();
      return;
    }
    this.logic.turn(dir);
  }
  tryRestart() {
    if (performance.now() - this.overAt < 500) return;
    this.logic.reset();
    this.acc = 0;
    this.overlay.style.display = 'none';
    this.updateScore();
  }
  updateScore() {
    this.scoreEl.textContent = `🍎 ${this.logic.score}`;
  }
  fit() {
    const r = this.area.getBoundingClientRect();
    const w = r.width || this.container.clientWidth || 360;
    const h = r.height || (this.container.clientHeight ? this.container.clientHeight - 150 : 360);
    const cells = this.logic.cols;
    const px = Math.max(60, Math.floor(Math.min(w - 8, h - 8, 640) / cells) * cells);
    if (px === this.px) return;
    this.px = px;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.style.width = px + 'px';
    this.canvas.style.height = px + 'px';
    this.canvas.width = Math.floor(px * dpr);
    this.canvas.height = Math.floor(px * dpr);
    this.dpr = dpr;
  }
  update(dtMs) {
    if (!this.logic) return;
    if (!this.px || !this.dpr) this.fit();
    const dt = Math.min(dtMs, 100);
    this.t += dt;
    if (this.hintMs > 0) this.hintMs -= dt;
    const L = this.logic;
    if (L.alive) {
      this.acc += dt;
      let guard = 0;
      while (this.acc >= this.stepMs && guard++ < 3 && L.alive) {
        this.acc -= this.stepMs;
        const r = L.step();
        if (r === 'ate' || r === 'won') {
          this.host.audio.catch();
          this.updateScore();
          if (L.score > this.best) {
            this.best = L.score;
            this.host.session.reportScore(this.best);
          }
          if (L.score % 5 === 0) this.host.session.cheer();
          if (r === 'won') this.host.session.reportWin('You filled the whole board!');
        } else if (r === 'dead') {
          this.host.audio.wrong();
          this.overAt = performance.now();
          this.showOver();
        }
      }
    }
    this.draw();
  }
  showOver() {
    this.overlay.innerHTML = '';
    const b = document.createElement('div');
    b.textContent = this.logic.won ? '🎉 Amazing! Tap to play again' : `Oops! 🍎 ${this.logic.score} — Tap to try again`;
    b.style.cssText =
      'background:rgba(255,255,255,.93);border-radius:24px;padding:14px 22px;font-weight:bold;font-size:24px;color:#444;box-shadow:0 6px 0 rgba(0,0,0,.18);max-width:80%;';
    this.overlay.appendChild(b);
    this.overlay.style.display = 'flex';
  }
  draw() {
    const ctx = this.ctx;
    if (!ctx || !this.px) return;
    const L = this.logic;
    const cell = (this.px / L.cols) * this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let y = 0; y < L.rows; y++)
      for (let x = 0; x < L.cols; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#d3f9d8' : '#b2f2bb';
        ctx.fillRect(x * cell, y * cell, cell + 1, cell + 1);
      }
    // hint: glow on food + line from head
    if (this.hintMs > 0 && L.food) {
      const pulse = 0.5 + 0.5 * Math.sin(this.t / 120);
      const fx = (L.food.x + 0.5) * cell;
      const fy = (L.food.y + 0.5) * cell;
      const hd = L.body[0];
      ctx.save();
      ctx.strokeStyle = 'rgba(255,212,59,.9)';
      ctx.lineWidth = cell * 0.18;
      ctx.setLineDash([cell * 0.3, cell * 0.3]);
      ctx.beginPath();
      ctx.moveTo((hd.x + 0.5) * cell, (hd.y + 0.5) * cell);
      ctx.lineTo(fx, fy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(255,212,59,${0.35 + pulse * 0.4})`;
      ctx.beginPath();
      ctx.arc(fx, fy, cell * (0.6 + pulse * 0.25), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (L.food) {
      ctx.font = `${cell * 0.8}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🍎', (L.food.x + 0.5) * cell, (L.food.y + 0.55) * cell);
    }
    const pad = cell * 0.06;
    for (let i = L.body.length - 1; i >= 0; i--) {
      const s = L.body[i];
      ctx.fillStyle = i === 0 ? '#2f9e44' : SEG[i % SEG.length];
      this.rr(ctx, s.x * cell + pad, s.y * cell + pad, cell - pad * 2, cell - pad * 2, cell * 0.3);
    }
    const hd = L.body[0];
    ctx.font = `${cell * 0.62}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(L.alive ? '😀' : '😵‍💫', (hd.x + 0.5) * cell, (hd.y + 0.55) * cell);
  }
  rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
    ctx.fill();
  }
  teardown() {
    if (this.area) {
      this.area.removeEventListener('pointerdown', this.onDown);
      this.area.removeEventListener('pointermove', this.onMove);
      this.area.removeEventListener('pointerup', this.onUp);
      this.area.removeEventListener('pointercancel', this.onUp);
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
