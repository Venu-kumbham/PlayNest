import manifest from './manifest.js';
import { flash, bounce } from '../../lib/ui.js';

export function sizeForAge(age) {
  return age <= 9 ? 3 : age <= 13 ? 4 : 5;
}

export class LightsLogic {
  constructor(random, n) {
    this.random = random;
    this.n = n;
    this.cells = Array(n * n).fill(false); // true = light ON
    this.generate();
  }
  neighbors(i) {
    const n = this.n,
      r = Math.floor(i / n),
      c = i % n;
    const out = [i];
    if (r > 0) out.push(i - n);
    if (r < n - 1) out.push(i + n);
    if (c > 0) out.push(i - 1);
    if (c < n - 1) out.push(i + 1);
    return out;
  }
  press(i) {
    for (const j of this.neighbors(i)) this.cells[j] = !this.cells[j];
  }
  isSolved() {
    return this.cells.every((v) => !v);
  }
  /** Start from solved and apply random presses, so a solution always exists. */
  generate() {
    const size = this.n * this.n;
    do {
      this.cells = Array(size).fill(false);
      let presses = 0;
      for (let i = 0; i < size; i++) {
        if (this.random() < 0.5) {
          this.press(i);
          presses++;
        }
      }
      if (presses === 0) this.press(Math.floor(this.random() * size));
    } while (this.isSolved() || this.cells.filter(Boolean).length < 2);
  }
  /** Solve over GF(2). Returns array of 0/1 presses (length n*n) or null if unsolvable. */
  solve() {
    const N = this.n * this.n;
    // row i: bit j = pressing j toggles i ; bit N = current light state of i
    const rows = [];
    for (let i = 0; i < N; i++) {
      let r = 0;
      for (const j of this.neighbors(i)) r |= 1 << j;
      if (this.cells[i]) r |= 1 << N;
      rows.push(r);
    }
    const pivotOfCol = Array(N).fill(-1);
    let row = 0;
    for (let col = 0; col < N && row < N; col++) {
      let p = -1;
      for (let r = row; r < N; r++) if (rows[r] & (1 << col)) { p = r; break; }
      if (p < 0) continue;
      [rows[row], rows[p]] = [rows[p], rows[row]];
      for (let r = 0; r < N; r++) if (r !== row && rows[r] & (1 << col)) rows[r] ^= rows[row];
      pivotOfCol[col] = row;
      row++;
    }
    for (let r = row; r < N; r++) if (rows[r] === 1 << N) return null; // 0 = 1
    const x = Array(N).fill(0);
    for (let col = 0; col < N; col++) if (pivotOfCol[col] >= 0) x[col] = rows[pivotOfCol[col]] & (1 << N) ? 1 : 0;
    return x;
  }
  /** A cell that belongs to a valid solution from the current state, or -1. */
  hint() {
    const x = this.solve();
    if (!x) return -1;
    const lit = [];
    x.forEach((v, i) => v && lit.push(i));
    return lit.length ? lit[0] : -1;
  }
}

class Game {
  manifest = manifest;
  timers = [];
  solved = 0;
  locked = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.n = sizeForAge(host.profile?.age ?? 8);
  }

  mount() {
    const c = this.container;
    c.innerHTML = '';
    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:relative;width:100%;height:100%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:12px;overflow:auto;background:linear-gradient(#2b2d6e,#4c3d8f);';
    const top = document.createElement('div');
    top.style.cssText = 'display:flex;gap:12px;align-items:center;';
    const pill =
      'font-size:1.4rem;font-weight:bold;color:#444;background:#fff;border-radius:20px;padding:6px 16px;box-shadow:0 4px 0 rgba(0,0,0,.2);';
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = pill;
    this.movesEl = document.createElement('div');
    this.movesEl.style.cssText = pill;
    this.skipBtn = document.createElement('button');
    this.skipBtn.textContent = '🔀';
    this.skipBtn.setAttribute('aria-label', 'new puzzle');
    this.skipBtn.style.cssText =
      'min-width:56px;min-height:48px;font-size:1.5rem;border:none;border-radius:20px;background:#a368f0;color:#fff;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,.25);touch-action:manipulation;';
    this.skipBtn.addEventListener('click', () => !this.locked && this.newPuzzle());
    top.append(this.scoreEl, this.movesEl, this.skipBtn);
    this.grid = document.createElement('div');
    this.root.append(top, this.grid);
    c.appendChild(this.root);
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.clearTimers());
    this.newPuzzle();
  }

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  newPuzzle() {
    this.locked = false;
    this.moves = 0;
    this.logic = new LightsLogic(() => this.host.session.random(), this.n);
    const n = this.n;
    this.grid.style.cssText = `display:grid;grid-template-columns:repeat(${n},1fr);gap:clamp(4px,1.4vmin,12px);width:min(94%,64vh,520px);aspect-ratio:1;`;
    this.grid.innerHTML = '';
    this.bulbs = this.logic.cells.map((_, i) => {
      const b = document.createElement('button');
      b.setAttribute('aria-label', 'bulb');
      b.style.cssText =
        'min-width:0;min-height:0;aspect-ratio:1;border:none;border-radius:50%;cursor:pointer;touch-action:manipulation;padding:0;font-size:min(8vmin,2rem);transition:background .2s,box-shadow .2s,transform .15s;';
      b.addEventListener('click', () => this.onTap(i));
      this.grid.appendChild(b);
      return b;
    });
    this.render();
  }

  render() {
    this.scoreEl.textContent = `💡 ${this.solved}`;
    this.movesEl.textContent = `👣 ${this.moves}`;
    this.bulbs.forEach((b, i) => {
      const on = this.logic.cells[i];
      b.style.background = on ? 'radial-gradient(circle at 35% 30%,#fff9db,#ffd43b 55%,#ffa94d)' : '#3b3f6b';
      b.style.boxShadow = on
        ? '0 0 22px 6px rgba(255,212,59,.75),0 5px 0 rgba(0,0,0,.25)'
        : 'inset 0 4px 10px rgba(0,0,0,.45),0 4px 0 rgba(0,0,0,.25)';
    });
  }

  onTap(i) {
    if (this.locked) return;
    this.logic.press(i);
    this.moves++;
    this.host.audio.pop?.();
    this.render();
    this.logic.neighbors(i).forEach((j) => bounce(this.bulbs[j]));
    if (this.logic.isSolved()) this.win();
  }

  win() {
    this.locked = true;
    this.solved += 1;
    this.render();
    this.host.session.cheer();
    this.host.session.reportScore(this.solved);
    this.host.session.reportWin('All the lights are out!');
    this.later(() => this.newPuzzle(), 2000);
  }

  hint() {
    if (this.locked) return;
    const i = this.logic.hint();
    if (i < 0) return;
    flash(this.bulbs[i]);
    this.bulbs[i].style.outline = '5px solid #51cf66';
    this.later(() => this.bulbs[i] && (this.bulbs[i].style.outline = ''), 2200);
  }

  destroy() {
    this.clearTimers();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
