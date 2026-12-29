import manifest from './manifest.js';

export const SHAPES = ['heart', 'star', 'rainbow', 'unicorn', 'flower'];
export const MELODY = [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0];
const COLORS = ['#ff6b9d', '#ffa94d', '#ffd43b', '#51cf66', '#4dabf7', '#a368f0'];

export const sizeFor = (age) => (age <= 4 ? 5 : age <= 7 ? 7 : 9);

function inShape(shape, x, y) {
  const r = Math.hypot(x, y);
  const a = Math.atan2(y, x);
  switch (shape) {
    case 'heart': {
      const hx = x * 1.15;
      const hy = -y * 1.1 + 0.15;
      return (hx * hx + hy * hy - 1) ** 3 - hx * hx * hy ** 3 <= 0;
    }
    case 'star':
      return r <= 0.7 + 0.3 * Math.cos(5 * (a + Math.PI / 2)) + 0.08;
    case 'rainbow':
      return r <= 1 && r >= 0.38 && y <= 0.6;
    case 'unicorn': {
      const head = Math.hypot((x - 0.05) / 0.6, (y - 0.3) / 0.62) <= 1;
      const snout = Math.hypot(x - 0.6, y - 0.5) <= 0.34;
      const mane = Math.hypot(x + 0.6, y - 0.05) <= 0.34 || Math.hypot(x + 0.68, y - 0.55) <= 0.32;
      const horn = y >= -1 && y <= -0.15 && Math.abs(x - 0.2 - (y + 1) * 0.15) < 0.1 + (y + 1) * 0.25;
      return head || snout || mane || horn;
    }
    case 'flower': {
      if (r <= 0.3) return true;
      for (let k = 0; k < 5; k++) {
        const ang = (k * 2 * Math.PI) / 5 - Math.PI / 2;
        if (Math.hypot(x - Math.cos(ang) * 0.62, y - Math.sin(ang) * 0.62) <= 0.38) return true;
      }
      return false;
    }
    default:
      return r <= 1;
  }
}

/** Boolean mask (n*n, row-major) of the bubble positions for a shape. */
export function shapeMask(shape, n) {
  const m = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) m.push(inShape(shape, ((c + 0.5) / n) * 2 - 1, ((r + 0.5) / n) * 2 - 1));
  }
  return m;
}

/** Pure game logic: board generation, popping, cursor, scoring. */
export class PopLogic {
  constructor(random = Math.random, age = 6) {
    this.random = random;
    this.age = age;
    this.n = sizeFor(age);
    this.boards = 0;
    this.popCount = 0;
    this.shapeIdx = Math.floor(random() * SHAPES.length);
    this.melody = false;
    this.melodyIdx = 0;
    this.newBoard();
  }
  get shape() {
    return SHAPES[this.shapeIdx % SHAPES.length];
  }
  newBoard() {
    const mask = shapeMask(this.shape, this.n);
    this.cells = [];
    this.grid = Array(this.n * this.n).fill(-1);
    mask.forEach((on, k) => {
      if (!on) return;
      const r = Math.floor(k / this.n);
      const c = k % this.n;
      this.grid[k] = this.cells.length;
      this.cells.push({ r, c, popped: false, color: COLORS[(this.shape === 'rainbow' ? r : r + c) % COLORS.length] });
    });
    this.cursor = this.cells.length ? Math.floor(this.cells.length / 2) : 0;
    this.remaining = this.cells.length;
  }
  get cleared() {
    return this.remaining === 0;
  }
  indexAt(r, c) {
    if (r < 0 || c < 0 || r >= this.n || c >= this.n) return -1;
    return this.grid[r * this.n + c];
  }
  /** Pop bubble i. Returns { points, cleared } or null if invalid / already popped. */
  pop(i) {
    const cell = this.cells[i];
    if (!cell || cell.popped) return null;
    cell.popped = true;
    this.remaining--;
    this.popCount++;
    const degree = this.melody ? MELODY[this.melodyIdx++ % MELODY.length] : this.degreeOf(i);
    const cleared = this.remaining === 0;
    if (cleared) this.boards++;
    return { degree, cleared };
  }
  degreeOf(i) {
    const { r, c } = this.cells[i];
    return Math.min(11, c + (this.n - 1 - r));
  }
  /** Unpopped neighbours within `radius` cells, with distance (for ripple). */
  neighbours(i, radius = 2) {
    const a = this.cells[i];
    const out = [];
    this.cells.forEach((b, j) => {
      if (j === i || b.popped) return;
      const d = Math.hypot(a.r - b.r, a.c - b.c);
      if (d <= radius) out.push({ i: j, d });
    });
    return out;
  }
  nearestUnpopped(from = this.cursor) {
    const a = this.cells[from] || { r: 0, c: 0 };
    let best = -1;
    let bd = Infinity;
    this.cells.forEach((b, j) => {
      if (b.popped) return;
      const d = Math.hypot(a.r - b.r, a.c - b.c);
      if (d < bd) { bd = d; best = j; }
    });
    return best;
  }
  moveCursor(dx, dy) {
    const a = this.cells[this.cursor];
    if (!a) return this.cursor;
    let r = a.r;
    let c = a.c;
    for (let s = 0; s < this.n; s++) {
      r += dy;
      c += dx;
      const j = this.indexAt(r, c);
      if (j >= 0) { this.cursor = j; break; }
      if (r < 0 || c < 0 || r >= this.n || c >= this.n) break;
    }
    return this.cursor;
  }
  nextBoard() {
    this.shapeIdx++;
    this.melodyIdx = 0;
    this.newBoard();
  }
}

class Game {
  manifest = manifest;
  init({ host, container }) {
    this.host = host;
    this.container = container;
  }
  mount() {
    const { host } = this;
    const c = this.container;
    c.innerHTML = '';
    this.alive = true;
    this.pending = [];
    this.calm = false;
    this.cellEls = [];
    this.pointers = new Map();
    this.logic = new PopLogic(() => host.session.random(), host.profile?.age ?? 6);
    this.parts = host.fx.particles();
    this.shake = host.fx.shake();

    const root = (this.root = document.createElement('div'));
    root.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px;box-sizing:border-box;background:linear-gradient(160deg,#ffe3f1,#e3ddff 55%,#d4f1ff);user-select:none;-webkit-user-select:none;touch-action:none;overflow:hidden;font-family:inherit;';
    c.appendChild(root);

    const head = document.createElement('div');
    head.style.cssText = 'width:min(96%,560px);display:flex;align-items:center;gap:8px;flex:none;';
    this.countEl = this.pill('🫧 0');
    this.boardEl = this.pill('⭐ 0');
    const spacer = document.createElement('div');
    spacer.style.flex = '1';
    this.calmBtn = this.btn('🔔', 'Calm mode');
    this.calmBtn.onclick = () => this.setCalm(!this.calm);
    head.append(this.countEl, this.boardEl, spacer);
    if (this.logic.age >= 8) {
      this.melBtn = this.btn('🎵', 'Pop-a-Melody');
      this.melBtn.onclick = () => {
        this.logic.melody = !this.logic.melody;
        this.logic.melodyIdx = 0;
        this.melBtn.style.opacity = this.logic.melody ? '1' : '.55';
        host.fx.pop(this.melBtn);
      };
      this.melBtn.style.opacity = '.55';
      head.appendChild(this.melBtn);
    }
    head.appendChild(this.calmBtn);
    root.appendChild(head);

    const wrap = document.createElement('div');
    wrap.style.cssText = 'flex:1;min-height:0;width:100%;display:flex;align-items:center;justify-content:center;';
    this.board = document.createElement('div');
    this.board.style.cssText =
      'height:100%;max-width:100%;aspect-ratio:1;display:grid;padding:2%;box-sizing:border-box;border-radius:28px;background:rgba(255,255,255,.55);box-shadow:0 8px 0 rgba(0,0,0,.14);touch-action:none;';
    wrap.appendChild(this.board);
    root.appendChild(wrap);

    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext ? this.canvas.getContext('2d') : null;

    this.buildBoard();

    this.onDown = (e) => { this.pointers.set(e.pointerId, true); this.hitAt(e); };
    this.onMove = (e) => { if (this.pointers.has(e.pointerId)) this.hitAt(e); };
    this.onUp = (e) => this.pointers.delete(e.pointerId);
    this.board.addEventListener('pointerdown', this.onDown);
    this.board.addEventListener('pointermove', this.onMove);
    this.board.addEventListener('pointerup', this.onUp);
    this.board.addEventListener('pointercancel', this.onUp);
    this.board.addEventListener('pointerleave', this.onUp);
    this.onKey = (e) => {
      const L = this.logic;
      const k = e.key;
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (dir) { this.usedKey = true; L.moveCursor(dir[0], dir[1]); this.showCursor(); e.preventDefault?.(); }
      else if (k === ' ' || k === 'Enter') { this.usedKey = true; this.showCursor(); this.popAt(L.cursor); e.preventDefault?.(); }
    };
    document.addEventListener('keydown', this.onKey);

    this.resize = () => {
      const w = root.clientWidth || 360;
      const h = root.clientHeight || 480;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.W = w; this.H = h;
      this.canvas.width = w * dpr; this.canvas.height = h * dpr;
      this.ctx?.setTransform?.(dpr, 0, 0, dpr, 0, 0);
    };
    this.head = head;
    this.alignHead = () => {
      const w = this.board.getBoundingClientRect().width;
      if (w) this.head.style.width = Math.round(w) + 'px';
    };
    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => { this.resize(); this.alignHead(); });
      this.ro.observe(root);
      this.ro.observe(this.board);
    }
    else window.addEventListener('resize', this.resize);

    host.session.setHint(() => this.hint());
    host.music.play('meadow', { bpm: 78, volume: 0.55 });
    this.stopLoop = host.fx.loop((dt) => this.tick(dt));
    host.session.registerDisposer(() => this.teardown());
  }
  pill(t) {
    const d = document.createElement('div');
    d.style.cssText = 'font-weight:bold;font-size:22px;color:#444;background:#fff;border-radius:18px;padding:4px 14px;box-shadow:0 4px 0 rgba(0,0,0,.18);';
    d.textContent = t;
    return d;
  }
  btn(t, label) {
    const b = document.createElement('button');
    b.textContent = t;
    b.setAttribute('aria-label', label);
    b.style.cssText = 'width:56px;height:56px;border:0;border-radius:20px;background:#fff;font-size:28px;box-shadow:0 6px 0 rgba(0,0,0,.18);cursor:pointer;touch-action:manipulation;';
    return b;
  }
  setCalm(v) {
    this.calm = v;
    this.calmBtn.textContent = v ? '🌙' : '🔔';
    this.host.music.setVolume?.(v ? 0.3 : 0.55);
    this.host.fx.pop(this.calmBtn);
  }
  buildBoard() {
    const L = this.logic;
    this.board.innerHTML = '';
    this.cellEls = [];
    this.board.style.gridTemplateColumns = `repeat(${L.n},1fr)`;
    this.board.style.gridTemplateRows = `repeat(${L.n},1fr)`;
    for (let r = 0; r < L.n; r++) {
      for (let c = 0; c < L.n; c++) {
        const idx = L.indexAt(r, c);
        const cell = document.createElement('div');
        cell.style.cssText = 'position:relative;perspective:300px;min-width:0;min-height:0;';
        if (idx >= 0) {
          const col = L.cells[idx].color;
          const bub = document.createElement('div');
          bub.style.cssText = 'position:absolute;inset:6%;transform-style:preserve-3d;transition:transform .24s cubic-bezier(.34,1.56,.64,1);will-change:transform;';
          const face = (back) => {
            const f = document.createElement('div');
            f.style.cssText = `position:absolute;inset:0;border-radius:50%;backface-visibility:hidden;-webkit-backface-visibility:hidden;${
              back
                ? `transform:rotateX(180deg);background:radial-gradient(circle at 60% 65%,#fff8,${col} 45%,#0003);box-shadow:inset 0 5px 8px rgba(0,0,0,.3);`
                : `background:radial-gradient(circle at 35% 30%,#fff 0,#fff9 12%,${col} 45%,${col}cc);box-shadow:0 5px 0 rgba(0,0,0,.2);`
            }`;
            return f;
          };
          bub.append(face(false), face(true));
          cell.appendChild(bub);
          cell._bub = bub;
          cell.dataset.i = idx;
          this.cellEls[idx] = cell;
        }
        this.board.appendChild(cell);
      }
    }
    this.showCursor();
    this.updateHud();
  }
  showCursor() {
    this.cellEls.forEach((el, i) => {
      if (el) el.style.outline = i === this.logic.cursor && this.usedKey ? '3px dashed #845ef7' : '';
    });
  }
  updateHud() {
    this.countEl.textContent = '🫧 ' + this.logic.popCount;
    this.boardEl.textContent = '⭐ ' + this.logic.boards;
  }
  hitAt(e) {
    const rect = this.board.getBoundingClientRect();
    const L = this.logic;
    const pad = rect.width * 0.02;
    const cw = (rect.width - pad * 2) / L.n;
    const ch = (rect.height - pad * 2) / L.n;
    if (!cw || !ch) return;
    const c = Math.floor((e.clientX - rect.left - pad) / cw);
    const r = Math.floor((e.clientY - rect.top - pad) / ch);
    const i = L.indexAt(r, c);
    if (i >= 0) this.popAt(i);
  }
  popAt(i) {
    const L = this.logic;
    if (this.locked) return;
    const res = L.pop(i);
    if (!res) return;
    const { host } = this;
    const cell = this.cellEls[i];
    if (cell?._bub) cell._bub.style.transform = 'rotateX(180deg)';
    const g = this.calm ? 0.07 : 0.14;
    host.music.degree('bell', res.degree, 'pentatonic', this.calm ? 55 : 60, { gain: g });
    host.audio.pop?.();
    const p = this.centerOf(cell);
    if (!this.calm) this.parts.burst(p.x, p.y, { count: 8, speed: 120, size: 5, life: 0.5 });
    else this.parts.sparkles(p.x, p.y, 3);
    host.fx.squash(cell, 260);
    // ripple wave to neighbours
    for (const n of L.neighbours(i, 2)) {
      const el = this.cellEls[n.i];
      this.pending.push({ t: n.d * 70, fn: () => host.fx.squash(el, 240) });
    }
    host.session.reportScore(L.boards);
    this.updateHud();
    if (res.cleared) this.onCleared();
  }
  centerOf(el) {
    const rr = this.root.getBoundingClientRect();
    const r = el?.getBoundingClientRect?.() || { left: 0, top: 0, width: 0, height: 0 };
    return { x: r.left - rr.left + r.width / 2, y: r.top - rr.top + r.height / 2 };
  }
  onCleared() {
    const { host } = this;
    this.locked = true;
    const W = this.W || 360;
    const H = this.H || 480;
    const n = this.calm ? 2 : 5;
    for (let k = 0; k < n; k++) {
      this.pending.push({
        t: k * 260,
        fn: () => {
          const x = W * (0.2 + 0.6 * Math.random());
          const y = H * (0.2 + 0.4 * Math.random());
          this.parts.burst(x, y, { count: 24, speed: 260, size: 6, life: 0.9 });
          this.parts.stars(x, y, 6);
          host.music.degree('sparkle', 4 + k * 2, 'pentatonic', 72);
        },
      });
    }
    this.parts.confetti(W / 2, H / 3, this.calm ? 15 : 50);
    this.shake.trigger(this.calm ? 2 : 5, 300);
    host.session.cheer();
    host.session.reportWin('Board cleared!');
    host.session.reportScore(this.logic.boards);
    this.pending.push({
      t: 1900,
      fn: () => {
        this.logic.nextBoard();
        this.buildBoard();
        this.locked = false;
      },
    });
  }
  hint() {
    const i = this.logic.nearestUnpopped();
    const el = this.cellEls[i];
    if (!el) return;
    this.host.fx.pulse(el, 500, 4);
    el.style.filter = 'drop-shadow(0 0 10px #ffd43b)';
    this.pending.push({ t: 2200, fn: () => { el.style.filter = ''; } });
  }
  tick(dt) {
    if (!this.alive) return;
    for (const p of this.pending) p.t -= dt;
    const due = this.pending.filter((p) => p.t <= 0);
    if (due.length) {
      this.pending = this.pending.filter((p) => p.t > 0);
      due.forEach((p) => p.fn());
    }
    this.parts.update(dt);
    this.shake.update(dt);
    const ctx = this.ctx;
    if (ctx) {
      ctx.clearRect(0, 0, this.W, this.H);
      ctx.save();
      ctx.translate(this.shake.x, this.shake.y);
      this.parts.draw(ctx);
      ctx.restore();
    }
  }
  teardown() {
    this.alive = false;
    this.stopLoop?.();
    document.removeEventListener('keydown', this.onKey);
    window.removeEventListener('resize', this.resize);
    this.ro?.disconnect();
    this.board?.removeEventListener('pointerdown', this.onDown);
    this.board?.removeEventListener('pointermove', this.onMove);
    this.board?.removeEventListener('pointerup', this.onUp);
    this.board?.removeEventListener('pointercancel', this.onUp);
    this.board?.removeEventListener('pointerleave', this.onUp);
    this.pending = [];
  }
  destroy() {
    this.teardown();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
