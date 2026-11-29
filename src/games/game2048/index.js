import manifest from './manifest.js';
import { shake, flash } from '../../lib/ui.js';

const DIRS = ['left', 'right', 'up', 'down'];

/**
 * Slide + merge an ordered list of tiles ({id,v}|null) toward index 0.
 * Each tile merges at most once per move.
 */
export function slideTiles(tiles) {
  const out = [];
  const merged = new Set();
  const absorbed = [];
  let gain = 0;
  for (const t of tiles) {
    if (!t) continue;
    const prev = out[out.length - 1];
    if (prev && prev.v === t.v && !merged.has(prev)) {
      prev.v *= 2;
      merged.add(prev);
      gain += prev.v;
      absorbed.push({ tile: t, into: prev });
    } else out.push(t);
  }
  while (out.length < tiles.length) out.push(null);
  return { out, gain, absorbed, merged: [...merged] };
}

/** Pure helper on plain numbers: slide a row left. */
export function slideLine(values) {
  const { out, gain } = slideTiles(values.map((v, i) => (v ? { id: i, v } : null)));
  const line = out.map((t) => (t ? t.v : 0));
  return { line, gain, moved: line.some((v, i) => v !== values[i]) };
}

export class Logic2048 {
  constructor(random, size = 4) {
    this.random = random;
    this.size = size;
    this.nextId = 1;
    this.grid = new Array(size * size).fill(null);
    this.score = 0;
  }

  setGrid(values) {
    this.grid = values.map((v) => (v ? { id: this.nextId++, v } : null));
  }

  values() {
    return this.grid.map((t) => (t ? t.v : 0));
  }

  maxTile() {
    return Math.max(0, ...this.values());
  }

  emptyCells() {
    const e = [];
    this.grid.forEach((t, i) => !t && e.push(i));
    return e;
  }

  spawn() {
    const e = this.emptyCells();
    if (!e.length) return null;
    const idx = e[Math.floor(this.random() * e.length)];
    const tile = { id: this.nextId++, v: this.random() < 0.9 ? 2 : 4 };
    this.grid[idx] = tile;
    return tile;
  }

  lines(dir) {
    const n = this.size;
    const res = [];
    for (let a = 0; a < n; a++) {
      const idx = [];
      for (let b = 0; b < n; b++) {
        if (dir === 'left') idx.push(a * n + b);
        else if (dir === 'right') idx.push(a * n + (n - 1 - b));
        else if (dir === 'up') idx.push(b * n + a);
        else idx.push((n - 1 - b) * n + a);
      }
      res.push(idx);
    }
    return res;
  }

  /** Apply a move. Spawns a tile only if something moved. */
  move(dir, { spawn = true } = {}) {
    let gain = 0;
    let moved = false;
    let merges = 0;
    const removed = [];
    const mergedIds = [];
    const next = new Array(this.grid.length).fill(null);
    for (const idx of this.lines(dir)) {
      const res = slideTiles(idx.map((i) => this.grid[i]));
      gain += res.gain;
      merges += res.absorbed.length;
      res.absorbed.forEach((a) => removed.push({ id: a.tile.id, intoId: a.into.id }));
      res.merged.forEach((t) => mergedIds.push(t.id));
      res.out.forEach((t, k) => {
        next[idx[k]] = t;
        if (t !== this.grid[idx[k]]) moved = true;
      });
    }
    if (merges) moved = true;
    if (!moved) return { moved: false, scoreGain: 0, merges: 0, removed: [], merged: [], spawned: null };
    this.grid = next;
    this.score += gain;
    const spawned = spawn ? this.spawn() : null;
    return { moved: true, scoreGain: gain, merges, removed, merged: mergedIds, spawned };
  }

  canMove() {
    if (this.emptyCells().length) return true;
    const n = this.size;
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        const v = this.grid[r * n + c].v;
        if (c + 1 < n && this.grid[r * n + c + 1].v === v) return true;
        if (r + 1 < n && this.grid[(r + 1) * n + c].v === v) return true;
      }
    return false;
  }

  /** Direction with most merges (ties: most score, then any that moves). */
  bestMove() {
    let best = null;
    let bestKey = [-1, -1];
    for (const d of DIRS) {
      const sim = new Logic2048(() => 0.5, this.size);
      sim.setGrid(this.values());
      const r = sim.move(d, { spawn: false });
      if (!r.moved) continue;
      const key = [r.merges, r.scoreGain];
      if (key[0] > bestKey[0] || (key[0] === bestKey[0] && key[1] > bestKey[1])) {
        best = d;
        bestKey = key;
      }
    }
    return best;
  }
}

const TILE_COLORS = {
  2: ['#eee4da', '#776e65'],
  4: ['#ede0c8', '#776e65'],
  8: ['#ffa94d', '#fff'],
  16: ['#ff922b', '#fff'],
  32: ['#ff6b6b', '#fff'],
  64: ['#f03e3e', '#fff'],
  128: ['#ffd43b', '#fff'],
  256: ['#fcc419', '#fff'],
  512: ['#51cf66', '#fff'],
  1024: ['#4dabf7', '#fff'],
  2048: ['#a368f0', '#fff'],
};

class Game {
  manifest = manifest;
  timers = [];
  tiles = new Map();
  locked = false;
  reported = 0;
  won = false;
  keepGoing = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.size = host.profile.age <= 10 ? 3 : 4;
    this.target = this.size === 3 ? 256 : 2048;
  }

  mount() {
    this.container.innerHTML = '';
    const root = document.createElement('div');
    root.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vmin;padding:10px;box-sizing:border-box;overflow:hidden;';
    const top = document.createElement('div');
    top.style.cssText =
      'display:flex;gap:12px;align-items:center;justify-content:center;font-weight:bold;color:#444;flex-wrap:wrap;';
    this.scoreEl = this.chip('#ffa94d');
    this.bestEl = this.chip('#a368f0');
    const reset = document.createElement('button');
    reset.textContent = '↻';
    reset.setAttribute('aria-label', 'New game');
    reset.style.cssText =
      'font-family:inherit;font-weight:bold;border:none;border-radius:16px;color:#fff;background:#4dabf7;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,0.18);width:56px;height:56px;font-size:1.6rem;touch-action:manipulation;';
    reset.addEventListener('click', () => this.newGame());
    top.append(this.scoreEl, this.bestEl, reset);

    this.boardEl = document.createElement('div');
    this.boardEl.style.cssText =
      '--b:min(92vw,44vh,460px);position:relative;width:var(--b);aspect-ratio:1;background:#bbada0;border-radius:18px;touch-action:none;user-select:none;box-shadow:0 6px 0 rgba(0,0,0,0.18);';
    this.buildBackground();
    this.overlay = document.createElement('div');
    this.overlay.style.cssText =
      'position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(255,255,255,0.88);border-radius:18px;z-index:5;text-align:center;padding:12px;';
    this.boardEl.appendChild(this.overlay);

    this.pad = document.createElement('div');
    this.pad.style.cssText =
      'display:grid;grid-template-columns:repeat(3,64px);grid-template-rows:repeat(2,56px);gap:8px;justify-content:center;';
    const mk = (sym, dir, col, row) => {
      const b = document.createElement('button');
      b.textContent = sym;
      b.setAttribute('aria-label', dir);
      b.style.cssText = `grid-column:${col};grid-row:${row};font-family:inherit;font-weight:bold;border:none;border-radius:16px;color:#fff;background:#5c7cfa;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,0.18);font-size:1.6rem;touch-action:manipulation;`;
      b.addEventListener('click', () => this.doMove(dir));
      this.pad.appendChild(b);
      return b;
    };
    this.arrowBtns = {
      up: mk('▲', 'up', 2, 1),
      left: mk('◀', 'left', 1, 2),
      down: mk('▼', 'down', 2, 2),
      right: mk('▶', 'right', 3, 2),
    };

    root.append(top, this.boardEl, this.pad);
    this.container.appendChild(root);

    this.boardEl.addEventListener('pointerdown', this.onDown);
    this.boardEl.addEventListener('pointerup', this.onUp);
    this.boardEl.addEventListener('pointercancel', this.onCancel);
    document.addEventListener('keydown', this.onKey);
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.cleanup());
    this.newGame();
  }

  chip(color) {
    const d = document.createElement('div');
    d.style.cssText = `background:${color};color:#fff;border-radius:14px;padding:6px 14px;min-width:84px;text-align:center;font-size:clamp(.9rem,3vmin,1.2rem);box-shadow:0 4px 0 rgba(0,0,0,0.18);`;
    return d;
  }

  cleanup() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    document.removeEventListener('keydown', this.onKey);
    this.boardEl?.removeEventListener('pointerdown', this.onDown);
    this.boardEl?.removeEventListener('pointerup', this.onUp);
    this.boardEl?.removeEventListener('pointercancel', this.onCancel);
  }

  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  get gap() {
    return this.size === 3 ? 4 : 3;
  }
  get cellPct() {
    return (100 - this.gap * (this.size + 1)) / this.size;
  }
  posOf(idx) {
    const r = Math.floor(idx / this.size);
    const c = idx % this.size;
    const step = this.cellPct + this.gap;
    return { left: this.gap + c * step, top: this.gap + r * step };
  }

  buildBackground() {
    for (let i = 0; i < this.size * this.size; i++) {
      const p = this.posOf(i);
      const d = document.createElement('div');
      d.style.cssText = `position:absolute;left:${p.left}%;top:${p.top}%;width:${this.cellPct}%;height:${this.cellPct}%;background:rgba(238,228,218,0.4);border-radius:12px;`;
      this.boardEl.appendChild(d);
    }
  }

  newGame() {
    this.locked = false;
    this.won = false;
    this.keepGoing = false;
    this.overlay.style.display = 'none';
    this.tiles.forEach((el) => el.remove());
    this.tiles.clear();
    this.logic = new Logic2048(() => this.host.session.random(), this.size);
    this.addTile(this.logic.spawn());
    this.addTile(this.logic.spawn());
    this.sync(true);
  }

  tileEl(tile) {
    let el = this.tiles.get(tile.id);
    if (!el) {
      el = document.createElement('div');
      el.style.cssText = `position:absolute;width:${this.cellPct}%;height:${this.cellPct}%;border-radius:12px;display:flex;align-items:center;justify-content:center;font-weight:bold;transition:left .12s ease-out,top .12s ease-out;box-shadow:0 3px 0 rgba(0,0,0,0.15);`;
      this.boardEl.appendChild(el);
      this.tiles.set(tile.id, el);
      el.dataset.fresh = '1';
    }
    return el;
  }

  addTile(tile) {
    if (tile) this.tileEl(tile);
  }

  paint(tile, el) {
    const [bg, fg] = TILE_COLORS[tile.v] || ['#845ef7', '#fff'];
    const digits = String(tile.v).length;
    const k = (this.size === 3 ? 1.3 : 1) * (digits <= 2 ? 0.1 : digits === 3 ? 0.08 : 0.062);
    el.style.background = bg;
    el.style.color = fg;
    el.style.fontSize = `calc(var(--b) * ${k})`;
    el.textContent = String(tile.v);
  }

  sync(initial = false) {
    this.logic.grid.forEach((tile, idx) => {
      if (!tile) return;
      const el = this.tileEl(tile);
      const p = this.posOf(idx);
      this.paint(tile, el);
      el.style.left = p.left + '%';
      el.style.top = p.top + '%';
      if (el.dataset.fresh) {
        delete el.dataset.fresh;
        el.animate?.([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 160, delay: initial ? 0 : 110 });
      }
    });
    this.scoreEl.textContent = `Score ${this.logic.score}`;
    this.bestEl.textContent = `Best ${this.logic.maxTile() || 0}`;
  }

  doMove(dir) {
    if (this.locked) return;
    const r = this.logic.move(dir);
    if (!r.moved) {
      shake(this.boardEl);
      return;
    }
    // absorbed tiles slide into their partner then disappear
    const posById = new Map();
    this.logic.grid.forEach((t, i) => t && posById.set(t.id, i));
    for (const rm of r.removed) {
      const el = this.tiles.get(rm.id);
      const dest = posById.get(rm.intoId);
      if (el && dest !== undefined) {
        const p = this.posOf(dest);
        el.style.left = p.left + '%';
        el.style.top = p.top + '%';
        el.style.zIndex = '0';
        this.tiles.delete(rm.id);
        this.later(() => el.remove(), 140);
      }
    }
    this.sync();
    for (const id of r.merged) {
      const el = this.tiles.get(id);
      if (el) {
        el.style.zIndex = '2';
        el.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], {
          duration: 200,
          delay: 100,
        });
      }
    }
    r.merges ? this.host.audio.match?.() : this.host.audio.flip?.();

    const max = this.logic.maxTile();
    const lvl = Math.round(Math.log2(max));
    if (lvl > this.reported) {
      this.reported = lvl;
      this.host.session.reportScore(lvl);
    }
    if (max >= this.target && !this.won) {
      this.won = true;
      this.host.session.reportWin(`You made ${this.target}!`);
      this.later(() => this.showOverlay(true), 450);
    } else if (!this.logic.canMove()) {
      this.later(() => this.showOverlay(false), 500);
    }
  }

  showOverlay(win) {
    const o = this.overlay;
    o.innerHTML = '';
    o.style.display = 'flex';
    this.locked = true;
    const t = document.createElement('div');
    t.style.cssText = 'font-size:clamp(1.4rem,6vmin,2.2rem);font-weight:bold;color:#a368f0;';
    t.textContent = win ? `🎉 You made ${this.target}! 🎉` : 'No more moves! Good try! 💪';
    o.appendChild(t);
    const btn = (label, color, fn) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `font-family:inherit;font-weight:bold;border:none;border-radius:20px;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,0.18);padding:0 26px;min-height:58px;font-size:1.3rem;background:${color};touch-action:manipulation;`;
      b.addEventListener('click', fn);
      o.appendChild(b);
    };
    if (win && this.size === 4)
      btn('Keep going', '#51cf66', () => {
        this.locked = false;
        o.style.display = 'none';
        if (!this.logic.canMove()) this.showOverlay(false);
      });
    btn(win ? 'Play again' : 'Try again', '#4dabf7', () => this.newGame());
  }

  hint() {
    if (this.locked) return;
    const d = this.logic.bestMove();
    if (d) flash(this.arrowBtns[d]);
  }

  onKey = (e) => {
    const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
    const d = map[e.key];
    if (!d) return;
    e.preventDefault?.();
    this.doMove(d);
  };

  onDown = (e) => {
    this.start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    try {
      this.boardEl.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };
  onCancel = () => {
    this.start = null;
  };
  onUp = (e) => {
    const s = this.start;
    this.start = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    this.doMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };

  destroy() {
    this.cleanup();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
