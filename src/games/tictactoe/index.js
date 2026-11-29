import manifest from './manifest.js';
import { flash, shake, bounce } from '../../lib/ui.js';

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export const other = (p) => (p === 'X' ? 'O' : 'X');

/** Returns 'X' | 'O' | null */
export function winner(b) {
  for (const [x, y, z] of LINES) if (b[x] && b[x] === b[y] && b[x] === b[z]) return b[x];
  return null;
}
export function winLine(b) {
  for (const l of LINES) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return l;
  return null;
}
export const emptyCells = (b) => b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
export const isFull = (b) => b.every(Boolean);

/** Negamax value of the position for `player` to move (higher is better). */
export function minimax(b, player, depth = 0) {
  const w = winner(b);
  if (w) return w === player ? 10 - depth : depth - 10;
  if (isFull(b)) return 0;
  let best = -Infinity;
  for (const i of emptyCells(b)) {
    b[i] = player;
    best = Math.max(best, 0 - minimax(b, other(player), depth + 1));
    b[i] = null;
  }
  return best + 0;
}

/** All optimal moves for `player`. */
export function bestMoves(b, player) {
  let best = -Infinity;
  let moves = [];
  for (const i of emptyCells(b)) {
    b[i] = player;
    const v = -minimax(b, other(player), 1);
    b[i] = null;
    if (v > best) {
      best = v;
      moves = [i];
    } else if (v === best) moves.push(i);
  }
  return moves;
}

/** A cell that completes a line for `player`, or -1. */
export function findWinningMove(b, player) {
  for (const i of emptyCells(b)) {
    b[i] = player;
    const w = winner(b) === player;
    b[i] = null;
    if (w) return i;
  }
  return -1;
}

export class TicTacLogic {
  /** slip: chance (0..1) per move for the perfect computer to play a random move (default 0 = never). */
  constructor(random, age = 8, slip = 0) {
    this.random = random;
    this.age = age;
    this.slip = slip;
  }
  _pick(arr) {
    return arr[Math.floor(this.random() * arr.length)];
  }
  /** computer ('O' by default) chooses a move */
  computerMove(b, me = 'O') {
    const free = emptyCells(b);
    if (!free.length) return -1;
    const foe = other(me);
    if (this.age <= 6) {
      const block = findWinningMove(b, foe);
      if (block >= 0 && this.random() < 0.4) return block;
      return this._pick(free);
    }
    if (this.age <= 9) {
      const win = findWinningMove(b, me);
      if (win >= 0) return win;
      const block = findWinningMove(b, foe);
      if (block >= 0) return block;
      return this._pick(free);
    }
    if (this.slip > 0 && this.random() < this.slip) return this._pick(free);
    return this._pick(bestMoves(b, me));
  }
  hint(b, me = 'X') {
    const m = bestMoves(b, me);
    return m.length ? m[0] : -1;
  }
}

class Game {
  manifest = manifest;
  timers = [];
  wins = 0;
  draws = 0;
  losses = 0;
  round = 0;
  locked = true;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    const age = host.profile?.age ?? 8;
    // Older players face perfect play, with a rare "oops" so 3 stars stay reachable.
    this.logic = new TicTacLogic(() => host.session.random(), age, age >= 10 ? 0.12 : 0);
  }

  mount() {
    const c = this.container;
    c.innerHTML = '';
    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:relative;width:100%;height:100%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:12px;overflow:auto;';
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText =
      'display:flex;gap:10px;font-size:1.4rem;font-weight:bold;color:#444;';
    this.statusEl = document.createElement('div');
    this.statusEl.style.cssText = 'font-size:2rem;min-height:2.4rem;';
    this.grid = document.createElement('div');
    this.grid.style.cssText =
      'display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(8px,2vmin,14px);width:min(92%,62vh,460px);aspect-ratio:1;';
    this.cells = [];
    for (let i = 0; i < 9; i++) {
      const b = document.createElement('button');
      b.setAttribute('aria-label', 'square');
      b.style.cssText =
        'min-width:56px;min-height:56px;border:none;border-radius:22px;background:#fff;cursor:pointer;font-size:min(16vmin,5rem);line-height:1;padding:0;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;font-family:inherit;transition:background .2s;';
      b.addEventListener('click', () => this.onTap(i));
      this.grid.appendChild(b);
      this.cells.push(b);
    }
    this.root.append(this.scoreEl, this.statusEl, this.grid);
    c.appendChild(this.root);
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.clearTimers());
    this.newGame();
  }

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  updateScore() {
    this.scoreEl.textContent = `❌ ${this.wins}   🤝 ${this.draws}   ⭕ ${this.losses}`;
  }

  newGame() {
    this.board = Array(9).fill(null);
    this.over = false;
    this.cells.forEach((b) => {
      b.textContent = '';
      b.style.background = '#fff';
    });
    this.updateScore();
    const computerStarts = this.round % 2 === 1;
    this.round += 1;
    if (computerStarts) {
      this.locked = true;
      this.statusEl.textContent = '⭕ …';
      this.later(() => this.computerPlay(), 600);
    } else {
      this.locked = false;
      this.statusEl.textContent = '❌ 👈';
    }
  }

  place(i, p) {
    this.board[i] = p;
    const el = this.cells[i];
    el.textContent = p === 'X' ? '❌' : '⭕';
    bounce(el);
  }

  onTap(i) {
    if (this.locked || this.over) return;
    if (this.board[i]) {
      this.host.audio.wrong?.();
      shake(this.cells[i]);
      return;
    }
    this.host.audio.pop?.();
    this.place(i, 'X');
    if (this.checkEnd()) return;
    this.locked = true;
    this.statusEl.textContent = '⭕ …';
    this.later(() => this.computerPlay(), 550);
  }

  computerPlay() {
    if (this.over) return;
    const m = this.logic.computerMove(this.board, 'O');
    if (m >= 0) {
      this.host.audio.tone?.(300, 90);
      this.place(m, 'O');
    }
    if (this.checkEnd()) return;
    this.locked = false;
    this.statusEl.textContent = '❌ 👈';
  }

  checkEnd() {
    const w = winner(this.board);
    if (!w && !isFull(this.board)) return false;
    this.over = true;
    this.locked = true;
    if (w) {
      const line = winLine(this.board);
      line.forEach((i) => (this.cells[i].style.background = w === 'X' ? '#b2f2bb' : '#ffd8a8'));
    }
    if (w === 'X') {
      this.wins += 1;
      this.statusEl.textContent = '🎉';
      this.host.session.cheer();
      this.host.session.reportScore(this.wins);
      this.host.session.reportWin('You got three in a row!');
    } else if (w === 'O') {
      this.losses += 1;
      this.statusEl.textContent = '😊';
      this.host.audio.wrong?.();
    } else {
      this.draws += 1;
      this.statusEl.textContent = '🤝';
    }
    this.updateScore();
    this.later(() => this.newGame(), 2000);
    return true;
  }

  hint() {
    if (this.locked || this.over) return;
    const m = this.logic.hint(this.board, 'X');
    if (m < 0) return;
    flash(this.cells[m]);
    this.cells[m].style.background = '#fff3bf';
    this.later(() => {
      if (!this.board[m]) this.cells[m].style.background = '#fff';
    }, 2200);
  }

  destroy() {
    this.clearTimers();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
