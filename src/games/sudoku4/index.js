import manifest from './manifest.js';
import { shake, flash } from '../../lib/ui.js';

/** Pure Sudoku logic for 4x4 (2x2 boxes) and 6x6 (2 rows x 3 cols boxes). */
export class SudokuLogic {
  constructor(random, size = 4) {
    this.random = random;
    this.size = size;
    this.br = 2; // box rows
    this.bc = size / 2; // box cols
    this.peers = [];
    for (let i = 0; i < size * size; i++) {
      const r = Math.floor(i / size);
      const c = i % size;
      const set = new Set();
      for (let k = 0; k < size; k++) {
        set.add(r * size + k);
        set.add(k * size + c);
      }
      const r0 = r - (r % this.br);
      const c0 = c - (c % this.bc);
      for (let rr = 0; rr < this.br; rr++) for (let cc = 0; cc < this.bc; cc++) set.add((r0 + rr) * size + c0 + cc);
      set.delete(i);
      this.peers.push([...set]);
    }
  }

  shuffled(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  candidates(grid, i) {
    const used = new Set(this.peers[i].map((p) => grid[p]));
    const out = [];
    for (let v = 1; v <= this.size; v++) if (!used.has(v)) out.push(v);
    return out;
  }

  /** Random complete valid grid via randomized backtracking. */
  generateSolution() {
    const grid = new Array(this.size * this.size).fill(0);
    const fill = (i) => {
      if (i === grid.length) return true;
      for (const v of this.shuffled(this.candidates(grid, i))) {
        grid[i] = v;
        if (fill(i + 1)) return true;
      }
      grid[i] = 0;
      return false;
    };
    fill(0);
    return grid;
  }

  /** Count solutions of a (partial) grid, stopping at `limit`. */
  countSolutions(input, limit = 2) {
    const grid = input.slice();
    let count = 0;
    const solve = () => {
      if (count >= limit) return;
      let best = -1;
      let bestC = null;
      for (let i = 0; i < grid.length; i++) {
        if (grid[i] !== 0) continue;
        const c = this.candidates(grid, i);
        if (bestC === null || c.length < bestC.length) {
          best = i;
          bestC = c;
          if (c.length === 0) return;
        }
      }
      if (best === -1) {
        count++;
        return;
      }
      for (const v of bestC) {
        grid[best] = v;
        solve();
        if (count >= limit) break;
      }
      grid[best] = 0;
    };
    solve();
    return count;
  }

  /** Make a puzzle with a unique solution and (about) `blanks` empty cells. */
  generate(blanks) {
    let best = null;
    for (let attempt = 0; attempt < 40; attempt++) {
      const solution = this.generateSolution();
      const puzzle = solution.slice();
      let removed = 0;
      for (const i of this.shuffled([...puzzle.keys()])) {
        if (removed >= blanks) break;
        const v = puzzle[i];
        puzzle[i] = 0;
        if (this.countSolutions(puzzle, 2) === 1) removed++;
        else puzzle[i] = v;
      }
      if (!best || removed > best.blanks) best = { puzzle, solution, blanks: removed };
      if (removed >= blanks) break;
    }
    return best;
  }

  /** Indices of cells that clash with a peer. */
  conflicts(grid) {
    const bad = new Set();
    for (let i = 0; i < grid.length; i++) {
      if (!grid[i]) continue;
      for (const p of this.peers[i]) if (grid[p] === grid[i]) bad.add(i);
    }
    return bad;
  }

  isComplete(grid) {
    return grid.every((v) => v > 0) && this.conflicts(grid).size === 0;
  }
}

const COLORS = ['#ff6b9d', '#4dabf7', '#51cf66', '#ffa94d', '#a368f0', '#ffd43b'];

class Game {
  manifest = manifest;
  timers = [];
  solved = 0;
  size = 4;
  selected = -1;
  locked = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.age = host.profile.age;
  }

  mount() {
    this.container.innerHTML = '';
    const root = document.createElement('div');
    root.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.2vmin;padding:12px;box-sizing:border-box;overflow:hidden;';
    this.status = document.createElement('div');
    this.status.style.cssText = 'font-size:clamp(1rem,3.4vmin,1.5rem);font-weight:bold;color:#444;text-align:center;';
    this.gridEl = document.createElement('div');
    this.padEl = document.createElement('div');
    this.padEl.style.cssText = 'display:flex;gap:1.6vmin;justify-content:center;flex-wrap:wrap;width:min(92vw,520px);';
    this.overlay = document.createElement('div');
    this.overlay.style.cssText =
      'position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:rgba(255,255,255,0.88);z-index:5;text-align:center;padding:20px;';
    root.append(this.status, this.gridEl, this.padEl, this.overlay);
    this.container.appendChild(root);
    document.addEventListener('keydown', this.onKey);
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.cleanup());
    this.newPuzzle();
  }

  cleanup() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    document.removeEventListener('keydown', this.onKey);
  }

  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  newPuzzle() {
    this.locked = false;
    this.overlay.style.display = 'none';
    this.logic = new SudokuLogic(() => this.host.session.random(), this.size);
    const blanks = this.size === 6 ? 16 : this.age <= 8 ? 6 : 10;
    const { puzzle, solution } = this.logic.generate(blanks);
    this.solution = solution;
    this.grid = puzzle.slice();
    this.given = puzzle.map((v) => v !== 0);
    this.selected = this.grid.findIndex((v) => v === 0);
    this.buildBoard();
    this.buildPad();
    this.render();
  }

  buildBoard() {
    const n = this.size;
    this.gridEl.innerHTML = '';
    this.gridEl.style.cssText = `display:grid;grid-template-columns:repeat(${n},1fr);grid-template-rows:repeat(${n},1fr);width:min(92vw,46vh,440px);aspect-ratio:1;background:#4c4f69;border:4px solid #4c4f69;border-radius:18px;overflow:hidden;gap:2px;touch-action:manipulation;box-shadow:0 6px 0 rgba(0,0,0,0.18);`;
    this.cells = [];
    for (let i = 0; i < n * n; i++) {
      const r = Math.floor(i / n);
      const c = i % n;
      const el = document.createElement('div');
      el.setAttribute('role', 'button');
      const bR = (c + 1) % this.logic.bc === 0 && c < n - 1 ? 'margin-right:2px;' : '';
      const bB = (r + 1) % this.logic.br === 0 && r < n - 1 ? 'margin-bottom:2px;' : '';
      el.style.cssText = `display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:min(9vw,7.5vh,3rem);cursor:pointer;user-select:none;transition:background .15s;${bR}${bB}`;
      el.addEventListener('click', () => this.select(i));
      this.gridEl.appendChild(el);
      this.cells.push(el);
    }
  }

  buildPad() {
    this.padEl.innerHTML = '';
    this.padBtns = [];
    const mk = (label, color, fn) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `font-family:inherit;font-weight:bold;border:none;border-radius:18px;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,0.18);touch-action:manipulation;background:${color};flex:1 1 0;min-width:56px;max-width:84px;height:max(56px,9vh);font-size:min(7vw,5vh,2rem);`;
      b.addEventListener('click', fn);
      this.padEl.appendChild(b);
      return b;
    };
    for (let v = 1; v <= this.size; v++) this.padBtns.push(mk(String(v), COLORS[v - 1], () => this.place(v)));
    mk('⌫', '#868e96', () => this.place(0));
    if (this.size === 6) this.padEl.style.gap = '1vmin';
  }

  select(i) {
    if (this.locked) return;
    this.selected = i;
    this.host.audio.pop?.();
    this.render();
  }

  place(v) {
    if (this.locked || this.selected < 0 || this.given[this.selected]) {
      if (!this.locked && this.selected >= 0 && this.given[this.selected]) {
        this.host.audio.wrong?.();
        shake(this.cells[this.selected]);
      }
      return;
    }
    this.grid[this.selected] = v;
    const bad = this.logic.conflicts(this.grid);
    if (v && bad.has(this.selected)) {
      this.host.audio.wrong?.();
      shake(this.cells[this.selected]);
    } else if (v) {
      this.host.audio.pop?.();
    }
    this.render();
    this.checkWin();
  }

  checkWin() {
    if (this.locked || !this.logic.isComplete(this.grid)) return;
    this.locked = true;
    this.solved++;
    this.host.session.reportWin('Puzzle solved!');
    this.host.session.reportScore(this.solved);
    this.later(() => this.showOverlay(), 900);
  }

  showOverlay() {
    const o = this.overlay;
    o.innerHTML = '';
    o.style.display = 'flex';
    const t = document.createElement('div');
    t.textContent = '🎉 Solved! 🎉';
    t.style.cssText = 'font-size:2.2rem;font-weight:bold;color:#a368f0;';
    o.appendChild(t);
    const btn = (label, color, fn) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `font-family:inherit;font-weight:bold;border:none;border-radius:20px;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,0.18);padding:0 28px;min-height:60px;font-size:1.4rem;background:${color};touch-action:manipulation;`;
      b.addEventListener('click', fn);
      o.appendChild(b);
    };
    btn('Next puzzle ➜', '#51cf66', () => this.newPuzzle());
    if (this.age >= 12 && this.solved >= 3) {
      const to = this.size === 4 ? 6 : 4;
      btn(`Try ${to}×${to} grid`, '#4dabf7', () => {
        this.size = to;
        this.newPuzzle();
      });
    }
  }

  hint() {
    if (this.locked) return;
    let i = this.selected;
    if (i < 0 || this.given[i] || this.grid[i] === this.solution[i]) {
      i = this.grid.findIndex((v, k) => !this.given[k] && v !== this.solution[k]);
    }
    if (i < 0) return;
    this.grid[i] = this.solution[i];
    this.given[i] = true;
    this.selected = i;
    this.render();
    flash(this.cells[i]);
    this.checkWin();
  }

  render() {
    const sel = this.selected;
    const bad = this.logic.conflicts(this.grid);
    const empties = this.grid.filter((v) => v === 0).length;
    this.status.textContent = `Solved: ${this.solved} • ${empties} empty`;
    this.cells.forEach((el, i) => {
      const v = this.grid[i];
      el.textContent = v ? String(v) : '';
      const peer = sel >= 0 && (i === sel || this.logic.peers[sel].includes(i));
      let bg = this.given[i] ? '#e7f5ff' : '#fff';
      if (peer) bg = this.given[i] ? '#d0ebff' : '#fff9db';
      if (i === sel) bg = '#ffe066';
      if (bad.has(i)) bg = '#ffe3e3';
      el.style.background = bg;
      el.style.color = bad.has(i) ? '#e03131' : this.given[i] ? '#364fc7' : '#2f9e44';
    });
  }

  onKey = (e) => {
    if (this.locked) return;
    const n = this.size;
    const k = e.key;
    if (/^[1-9]$/.test(k)) {
      if (+k <= n) this.place(+k);
      return;
    }
    if (k === 'Backspace' || k === 'Delete' || k === '0') return this.place(0);
    const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[k];
    if (!d) return;
    e.preventDefault?.();
    const cur = this.selected < 0 ? 0 : this.selected;
    const r = Math.min(n - 1, Math.max(0, Math.floor(cur / n) + d[0]));
    const c = Math.min(n - 1, Math.max(0, (cur % n) + d[1]));
    this.selected = r * n + c;
    this.render();
  };

  destroy() {
    this.cleanup();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
