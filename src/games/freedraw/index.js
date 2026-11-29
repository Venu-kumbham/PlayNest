import manifest from './manifest.js';

export const COLORS = [
  '#e03131', '#ff922b', '#ffd43b', '#51cf66', '#2f9e44', '#4dabf7',
  '#1c7ed6', '#845ef7', '#f783ac', '#a0522d', '#868e96', '#212529',
];
export const SIZES = [4, 10, 22];
export const STAMPS = ['⭐', '❤️', '🌈', '🐱', '🦋', '🌸'];
export const MAX_STROKES = 300;

/** Pure stroke store with undo. Strokes are plain objects. */
export class DrawLogic {
  constructor(max = MAX_STROKES) {
    this.max = max;
    this.strokes = [];
  }
  add(stroke) {
    this.strokes.push(stroke);
    if (this.strokes.length > this.max) this.strokes.shift();
    return stroke;
  }
  undo() {
    return this.strokes.pop() ?? null;
  }
  clear() {
    // clear is itself undoable: remember it as a marker stroke
    if (!this.strokes.length || this.strokes[this.strokes.length - 1].type === 'clear') return false;
    this.add({ type: 'clear' });
    return true;
  }
  get canUndo() {
    return this.strokes.length > 0;
  }
  /** strokes that must be replayed (everything after the last clear marker) */
  visible() {
    let start = 0;
    for (let i = this.strokes.length - 1; i >= 0; i--) {
      if (this.strokes[i].type === 'clear') {
        start = i + 1;
        break;
      }
    }
    return this.strokes.slice(start);
  }
}

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const segColor = (s, i) => (s.rainbow ? `hsl(${(i * 9) % 360},90%,55%)` : s.color);

function drawDot(ctx, s) {
  const p = s.pts[0];
  ctx.fillStyle = segColor(s, 0);
  ctx.beginPath();
  ctx.arc(p.x, p.y, s.size / 2, 0, Math.PI * 2);
  ctx.fill();
}

/** draw smoothed segment i (i >= 1) of a stroke: quadratic through midpoints */
function drawSeg(ctx, s, i, final) {
  const p = s.pts;
  const from = i === 1 ? p[0] : mid(p[i - 2], p[i - 1]);
  const to = final ? p[i] : mid(p[i - 1], p[i]);
  ctx.strokeStyle = segColor(s, i);
  ctx.lineWidth = s.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(p[i - 1].x, p[i - 1].y, to.x, to.y);
  ctx.stroke();
}

function drawStroke(ctx, s) {
  if (s.type === 'stamp') {
    ctx.font = `${s.size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    ctx.fillText(s.emoji, s.x, s.y);
    return;
  }
  if (s.type !== 'pen') return;
  if (s.pts.length === 1) return drawDot(ctx, s);
  for (let i = 1; i < s.pts.length; i++) drawSeg(ctx, s, i, i === s.pts.length - 1);
}

const BTN_CSS =
  'font-family:inherit;min-width:48px;min-height:48px;border:none;border-radius:16px;background:#fff;font-size:24px;cursor:pointer;box-shadow:0 4px 0 rgba(0,0,0,.18);touch-action:manipulation;padding:0 6px;display:inline-flex;align-items:center;justify-content:center;';

class Game {
  manifest = manifest;
  init({ host, container }) {
    this.host = host;
    this.container = container;
  }
  mount() {
    const c = this.container;
    c.innerHTML = '';
    this.model = new DrawLogic();
    this.tool = { mode: 'pen', color: COLORS[0], rainbow: false, size: SIZES[1], emoji: STAMPS[0] };
    this.cur = null;
    this.pid = null;
    this.clearArmed = false;
    this.clearTimer = null;
    this.cw = 0;
    this.ch = 0;
    this.dpr = 1;
    this.buttons = [];

    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;background:#fff4e6;user-select:none;-webkit-user-select:none;font-family:inherit;';
    c.appendChild(this.root);

    this.bar = document.createElement('div');
    this.bar.style.cssText =
      'flex:none;display:flex;flex-wrap:wrap;gap:6px;padding:6px;justify-content:center;align-items:center;max-height:42%;overflow-y:auto;box-sizing:border-box;touch-action:pan-y;';
    this.root.appendChild(this.bar);
    this.buildToolbar();

    this.area = document.createElement('div');
    this.area.style.cssText =
      'flex:1;min-height:0;position:relative;margin:0 6px 6px;border-radius:18px;overflow:hidden;box-shadow:0 5px 0 rgba(0,0,0,.18);background:#fff;touch-action:none;';
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block;cursor:crosshair;';
    this.area.appendChild(this.canvas);
    this.root.appendChild(this.area);

    this.ctx = null;
    try {
      this.ctx = this.canvas.getContext('2d');
    } catch {
      this.ctx = null;
    }

    this.onDown = (e) => {
      e.preventDefault?.();
      if (this.pid !== null) return;
      const p = this.pos(e);
      if (this.tool.mode === 'stamp') {
        const st = this.model.add({ type: 'stamp', emoji: this.tool.emoji, x: p.x, y: p.y, size: this.tool.size * 2.6 + 24 });
        if (this.ctx) {
          this.ctx.save();
          drawStroke(this.ctx, st);
          this.ctx.restore();
        }
        this.host.audio.pop();
        this.syncButtons();
        return;
      }
      this.pid = e.pointerId;
      try {
        this.canvas.setPointerCapture?.(e.pointerId);
      } catch {
        /* ignore */
      }
      const erase = this.tool.mode === 'eraser';
      this.cur = this.model.add({
        type: 'pen',
        color: erase ? '#ffffff' : this.tool.color,
        rainbow: !erase && this.tool.rainbow,
        size: erase ? this.tool.size * 1.8 + 8 : this.tool.size,
        pts: [p],
      });
      if (this.ctx) drawDot(this.ctx, this.cur);
      this.syncButtons();
    };
    this.onMove = (e) => {
      if (this.pid === null || e.pointerId !== this.pid || !this.cur) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
      for (const ev of evs && evs.length ? evs : [e]) this.addPoint(this.pos(ev));
    };
    this.onUp = (e) => {
      if (this.pid === null || (e && e.pointerId !== this.pid)) return;
      const s = this.cur;
      if (s && s.pts.length > 1 && this.ctx) {
        // finish the tail so the line reaches the final point
        const i = s.pts.length - 1;
        const p = s.pts;
        const from = mid(p[i - 1], p[i]);
        this.ctx.strokeStyle = segColor(s, i);
        this.ctx.lineWidth = s.size;
        this.ctx.lineCap = 'round';
        this.ctx.beginPath();
        this.ctx.moveTo(from.x, from.y);
        this.ctx.lineTo(p[i].x, p[i].y);
        this.ctx.stroke();
      }
      this.cur = null;
      this.pid = null;
    };
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onUp);
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.fit());
      this.ro.observe(this.area);
    }
    this.onResize = () => this.fit();
    window.addEventListener('resize', this.onResize);
    this.fit();
    this.syncButtons();
    this.host.session.registerDisposer(() => this.teardown());
  }
  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  addPoint(p) {
    const s = this.cur;
    const last = s.pts[s.pts.length - 1];
    if (Math.abs(p.x - last.x) + Math.abs(p.y - last.y) < 1.5) return;
    s.pts.push(p);
    if (this.ctx && s.pts.length >= 2) drawSeg(this.ctx, s, s.pts.length - 1, false);
  }
  fit() {
    const r = this.area.getBoundingClientRect();
    const w = Math.floor(r.width || this.container.clientWidth || 360);
    const h = Math.floor(r.height || this.container.clientHeight || 400);
    if (w === this.cw && h === this.ch) return;
    this.cw = w;
    this.ch = h;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.floor(w * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(h * this.dpr));
    this.redraw();
  }
  redraw() {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const s of this.model.visible()) {
      ctx.save();
      drawStroke(ctx, s);
      ctx.restore();
    }
  }
  update() {
    if (!this.cw || !this.dpr) this.fit();
  }
  btn(label, title, onClick, extra = '') {
    const b = document.createElement('button');
    b.textContent = label;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.style.cssText = BTN_CSS + extra;
    b.addEventListener('click', onClick);
    this.bar.appendChild(b);
    return b;
  }
  buildToolbar() {
    const reg = (el, active) => this.buttons.push({ el, active });
    COLORS.forEach((col) => {
      const b = this.btn('', col, () => {
        this.tool.mode = 'pen';
        this.tool.color = col;
        this.tool.rainbow = false;
        this.syncButtons();
      }, `background:${col};width:48px;`);
      reg(b, () => this.tool.mode === 'pen' && !this.tool.rainbow && this.tool.color === col);
    });
    const rb = this.btn('🌈', 'rainbow pen', () => {
      this.tool.mode = 'pen';
      this.tool.rainbow = true;
      this.syncButtons();
    });
    reg(rb, () => this.tool.mode === 'pen' && this.tool.rainbow);
    SIZES.forEach((sz, i) => {
      const dot = 10 + i * 9;
      const b = this.btn('', `brush ${i + 1}`, () => {
        this.tool.size = sz;
        this.syncButtons();
      });
      const d = document.createElement('span');
      d.style.cssText = `display:block;width:${dot}px;height:${dot}px;border-radius:50%;background:#444;`;
      b.appendChild(d);
      reg(b, () => this.tool.size === sz);
    });
    const er = this.btn('🧽', 'eraser', () => {
      this.tool.mode = this.tool.mode === 'eraser' ? 'pen' : 'eraser';
      this.syncButtons();
    });
    reg(er, () => this.tool.mode === 'eraser');
    STAMPS.forEach((em) => {
      const b = this.btn(em, 'sticker ' + em, () => {
        this.tool.mode = 'stamp';
        this.tool.emoji = em;
        this.syncButtons();
      });
      reg(b, () => this.tool.mode === 'stamp' && this.tool.emoji === em);
    });
    this.undoBtn = this.btn('↩️', 'undo', () => {
      if (this.model.undo()) {
        this.host.audio.flip();
        this.redraw();
      }
      this.syncButtons();
    });
    this.clearBtn = this.btn('🗑️', 'clear', () => {
      if (!this.clearArmed) {
        this.clearArmed = true;
        this.clearBtn.textContent = '❓';
        this.clearBtn.style.background = '#ffc9c9';
        this.clearTimer = setTimeout(() => this.disarmClear(), 2000);
        return;
      }
      this.disarmClear();
      if (this.model.clear()) {
        this.host.audio.flip();
        this.redraw();
      }
      this.syncButtons();
    });
    this.saveBtn = this.btn('💾', 'save', () => this.save(), 'background:#d3f9d8;');
  }
  disarmClear() {
    this.clearArmed = false;
    if (this.clearTimer) clearTimeout(this.clearTimer);
    this.clearTimer = null;
    if (this.clearBtn) {
      this.clearBtn.textContent = '🗑️';
      this.clearBtn.style.background = '#fff';
    }
  }
  syncButtons() {
    for (const { el, active } of this.buttons) {
      const on = active();
      el.style.outline = on ? '4px solid #845ef7' : 'none';
      el.style.transform = on ? 'translateY(2px)' : 'none';
    }
    if (this.undoBtn) this.undoBtn.style.opacity = this.model.canUndo ? '1' : '0.45';
  }
  save() {
    if (!this.ctx || !this.canvas.toBlob) return;
    this.canvas.toBlob((blob) => {
      if (!blob) return;
      const file = typeof File !== 'undefined' ? new File([blob], 'my-drawing.png', { type: 'image/png' }) : null;
      try {
        if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
          navigator.share({ files: [file], title: 'My drawing' }).catch(() => this.download(blob));
          return;
        }
      } catch {
        /* fall through to download */
      }
      this.download(blob);
    }, 'image/png');
  }
  download(blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-drawing.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    this.host.audio.sparkle();
  }
  teardown() {
    const c = this.canvas;
    if (c) {
      c.removeEventListener('pointerdown', this.onDown);
      c.removeEventListener('pointermove', this.onMove);
      c.removeEventListener('pointerup', this.onUp);
      c.removeEventListener('pointercancel', this.onUp);
    }
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.ro?.disconnect();
    this.ro = null;
    this.onResize = null;
    if (this.clearTimer) clearTimeout(this.clearTimer);
    this.clearTimer = null;
  }
  destroy() {
    this.teardown();
    if (this.canvas) {
      this.canvas.width = 0;
      this.canvas.height = 0;
    }
    this.container.innerHTML = '';
    this.buttons = [];
    this.ctx = null;
  }
}

export default { manifest, create: () => new Game() };
