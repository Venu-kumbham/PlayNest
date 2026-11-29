import manifest from './manifest.js';
import { flash, shake } from '../../lib/ui.js';

export const MAX_DISCS = 6;
export const optimalMoves = (n) => 2 ** n - 1;

export function discsForAge(age) {
  return age <= 8 ? 3 : age <= 12 ? 4 : 5;
}

export class HanoiLogic {
  /** where[d] = peg index (0..2) of disc d; d=0 is the smallest. Goal: every disc on peg 2. */
  constructor(n, target = 2) {
    this.n = n;
    this.target = target;
    this.reset();
  }
  reset() {
    this.where = Array(this.n).fill(0);
    this.moves = 0;
  }
  top(peg, where = this.where) {
    for (let d = 0; d < where.length; d++) if (where[d] === peg) return d;
    return -1;
  }
  /** discs on a peg, bottom first (largest first) */
  stack(peg) {
    const s = [];
    for (let d = this.n - 1; d >= 0; d--) if (this.where[d] === peg) s.push(d);
    return s;
  }
  canMove(from, to) {
    if (from === to) return false;
    const d = this.top(from);
    if (d < 0) return false;
    const t = this.top(to);
    return t < 0 || t > d;
  }
  move(from, to) {
    if (!this.canMove(from, to)) return false;
    this.where[this.top(from)] = to;
    this.moves++;
    return true;
  }
  isSolved() {
    return this.where.every((p) => p === this.target);
  }
  /** BFS shortest solution from the current state: array of [from,to]. */
  solve() {
    const n = this.n;
    const key = (w) => w.join('');
    const goal = key(Array(n).fill(this.target));
    const start = key(this.where);
    if (start === goal) return [];
    const prev = new Map([[start, null]]);
    let frontier = [this.where.slice()];
    while (frontier.length) {
      const next = [];
      for (const w of frontier) {
        const wk = key(w);
        for (let f = 0; f < 3; f++) {
          const d = this.top(f, w);
          if (d < 0) continue;
          for (let t = 0; t < 3; t++) {
            if (t === f) continue;
            const tt = this.top(t, w);
            if (tt >= 0 && tt < d) continue;
            const nw = w.slice();
            nw[d] = t;
            const nk = key(nw);
            if (prev.has(nk)) continue;
            prev.set(nk, { from: wk, move: [f, t] });
            if (nk === goal) {
              const path = [];
              let k = nk;
              while (prev.get(k)) {
                const p = prev.get(k);
                path.push(p.move);
                k = p.from;
              }
              return path.reverse();
            }
            next.push(nw);
          }
        }
      }
      frontier = next;
    }
    return [];
  }
}

const DISC_COLORS = ['#ff6b9d', '#ffa94d', '#ffd43b', '#51cf66', '#4dabf7', '#a368f0'];

class Game {
  manifest = manifest;
  timers = [];
  levelsSolved = 0;
  selected = -1;
  locked = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.baseDiscs = discsForAge(host.profile?.age ?? 8);
    this.keyHandler = (e) => {
      const k = Number(e.key);
      if (k >= 1 && k <= 3) this.onPeg(k - 1);
    };
  }

  get discs() {
    return Math.min(MAX_DISCS, this.baseDiscs + this.levelsSolved);
  }

  mount() {
    const c = this.container;
    c.innerHTML = '';
    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:relative;width:100%;height:100%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:12px;overflow:auto;';
    const top = document.createElement('div');
    top.style.cssText = 'display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:center;';
    const pill =
      'font-size:1.3rem;font-weight:bold;color:#444;background:#fff;border-radius:20px;padding:6px 16px;box-shadow:0 4px 0 rgba(0,0,0,.12);';
    this.levelEl = document.createElement('div');
    this.levelEl.style.cssText = pill;
    this.movesEl = document.createElement('div');
    this.movesEl.style.cssText = pill;
    this.resetBtn = document.createElement('button');
    this.resetBtn.textContent = '↻';
    this.resetBtn.setAttribute('aria-label', 'restart');
    this.resetBtn.style.cssText =
      'min-width:56px;min-height:48px;font-size:1.6rem;border:none;border-radius:20px;background:#a368f0;color:#fff;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,.18);touch-action:manipulation;';
    this.resetBtn.addEventListener('click', () => this.newLevel(false));
    top.append(this.levelEl, this.movesEl, this.resetBtn);
    this.pegsEl = document.createElement('div');
    this.pegsEl.style.cssText =
      'display:flex;gap:clamp(6px,2vmin,16px);width:min(98%,720px);align-items:flex-end;justify-content:center;';
    this.root.append(top, this.pegsEl);
    c.appendChild(this.root);
    document.addEventListener('keydown', this.keyHandler);
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.clearTimers());
    this.newLevel(false);
  }

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  newLevel() {
    this.locked = false;
    this.selected = -1;
    this.logic = new HanoiLogic(this.discs);
    this.pegsEl.innerHTML = '';
    this.pegs = [0, 1, 2].map((p) => {
      const b = document.createElement('button');
      b.setAttribute('aria-label', `peg ${p + 1}`);
      // Peg height scales with disc count, using vmin so no clientWidth dependence.
      b.style.cssText = `position:relative;flex:1;min-width:0;height:calc(clamp(24px,6.4vmin,44px) * ${this.logic.n + 1.6});display:flex;flex-direction:column-reverse;align-items:center;justify-content:flex-start;gap:2px;padding:0 0 6px;border:none;border-radius:20px;background:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;overflow:hidden;`;
      const pole = document.createElement('div');
      pole.style.cssText =
        'position:absolute;left:50%;bottom:0;top:8%;width:10px;margin-left:-5px;background:#c8a97e;border-radius:6px;pointer-events:none;';
      b.appendChild(pole);
      b.addEventListener('click', () => this.onPeg(p));
      this.pegsEl.appendChild(b);
      return b;
    });
    this.render();
  }

  render() {
    const n = this.logic.n;
    this.levelEl.textContent = `🗼 ${n}`;
    this.movesEl.textContent = `👣 ${this.logic.moves} / ${optimalMoves(n)}`;
    this.pegs.forEach((peg, p) => {
      peg.querySelectorAll('[data-disc]').forEach((el) => el.remove());
      const s = this.logic.stack(p);
      s.forEach((d, idx) => {
        const el = document.createElement('div');
        el.dataset.disc = String(d);
        const w = 34 + (66 * (d + 1)) / n;
        const lifted = this.selected === p && idx === s.length - 1;
        el.style.cssText = `position:relative;z-index:1;width:${w - 6}%;height:clamp(22px,6vmin,42px);border-radius:14px;background:${DISC_COLORS[d % DISC_COLORS.length]};box-shadow:inset 0 -4px 0 rgba(0,0,0,.15)${lifted ? ',0 0 0 5px rgba(255,212,59,.9)' : ''};transform:${lifted ? 'translateY(-14px)' : 'none'};transition:transform .15s;pointer-events:none;`;
        peg.appendChild(el);
      });
      peg.style.background = this.selected === p ? '#fff3bf' : '#fff';
    });
  }

  onPeg(p) {
    if (this.locked || !this.pegs) return;
    if (this.selected < 0) {
      if (this.logic.top(p) < 0) {
        this.host.audio.wrong?.();
        shake(this.pegs[p]);
        return;
      }
      this.selected = p;
      this.host.audio.pop?.();
      this.render();
      return;
    }
    const from = this.selected;
    this.selected = -1;
    if (from === p) return this.render();
    if (!this.logic.move(from, p)) {
      this.host.audio.wrong?.();
      this.render();
      shake(this.pegs[p]);
      return;
    }
    this.host.audio.flip?.();
    this.render();
    if (this.logic.isSolved()) this.win();
  }

  win() {
    this.locked = true;
    this.levelsSolved += 1;
    this.host.session.cheer();
    this.host.session.reportScore(this.levelsSolved);
    this.host.session.reportWin(
      this.logic.moves === optimalMoves(this.logic.n) ? 'Perfect! The fewest moves possible!' : 'You moved the tower!',
    );
    this.later(() => this.newLevel(), 2200);
  }

  hint() {
    if (this.locked || !this.logic) return;
    const path = this.logic.solve();
    if (!path.length) return;
    const [f, t] = path[0];
    this.selected = -1;
    this.render();
    flash(this.pegs[f]);
    this.later(() => flash(this.pegs[t]), 600);
  }

  destroy() {
    document.removeEventListener('keydown', this.keyHandler);
    this.clearTimers();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
