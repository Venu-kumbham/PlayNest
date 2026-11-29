import manifest from './manifest.js';
import { flash, shake, bounce } from '../../lib/ui.js';

/** Families of look-alike emoji: [base, odd]. */
export const LOOKALIKES = [
  ['🍎', '🍏'], ['🌞', '🌝'], ['😀', '😃'], ['🐱', '🐈'], ['⭐', '🌟'], ['🔴', '🟠'],
  ['🐶', '🐕'], ['🐰', '🐇'], ['🌸', '🌺'], ['🍓', '🍒'], ['🚗', '🚙'], ['🌙', '🌛'],
  ['😊', '🙂'], ['🐟', '🐠'], ['🔵', '🟣'], ['🟢', '🟡'], ['🐻', '🐼'], ['🦆', '🐤'],
  ['🍊', '🍋'], ['🌷', '🌹'], ['🐭', '🐹'], ['🍉', '🍈'], ['🐸', '🐢'], ['🐷', '🐮'],
];

export const CATEGORIES = {
  animals: ['🐶', '🐱', '🐰', '🐸', '🐵', '🐼', '🦁', '🐷'],
  fruit: ['🍎', '🍌', '🍇', '🍓', '🍊', '🍉', '🍒', '🍐'],
  vehicles: ['🚗', '🚌', '🚂', '✈️', '🚲', '🚀', '⛵', '🚜'],
  nature: ['🌳', '🌻', '🌈', '☁️', '🌙', '⭐', '🍄', '🌵'],
  food: ['🍕', '🍔', '🍦', '🍪', '🍩', '🥕', '🧀', '🍞'],
};

/** Number of items by age. */
export function countForAge(age) {
  if (age <= 4) return 3;
  if (age <= 5) return 4;
  if (age <= 7) return 6;
  if (age <= 9) return 9;
  return 12;
}

export function colsFor(count) {
  return count <= 3 ? 3 : count === 4 ? 2 : count === 6 ? 3 : count === 9 ? 3 : 4;
}

export class OddLogic {
  constructor(random) {
    this.random = random;
  }
  _pick(arr) {
    return arr[Math.floor(this.random() * arr.length)];
  }
  /** returns { items, oddIndex, mode } — exactly one item differs from all the others. */
  makeRound(count) {
    const category = count <= 3 || (count === 4 ? this.random() < 0.5 : this.random() < 0.15);
    let base, odd;
    if (category) {
      const names = Object.keys(CATEGORIES);
      const a = this._pick(names);
      let b = this._pick(names);
      while (b === a) b = this._pick(names);
      base = this._pick(CATEGORIES[a]);
      odd = this._pick(CATEGORIES[b]);
    } else {
      [base, odd] = this._pick(LOOKALIKES);
      if (this.random() < 0.5) [base, odd] = [odd, base];
    }
    const oddIndex = Math.floor(this.random() * count);
    const items = Array.from({ length: count }, (_, i) => (i === oddIndex ? odd : base));
    return { items, oddIndex, mode: category ? 'category' : 'lookalike' };
  }
}

class Game {
  manifest = manifest;
  timers = [];
  score = 0;
  locked = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.logic = new OddLogic(() => host.session.random());
    this.count = countForAge(host.profile?.age ?? 6);
  }

  mount() {
    const c = this.container;
    c.innerHTML = '';
    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:relative;width:100%;height:100%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:12px;overflow:auto;';
    this.badge = document.createElement('div');
    this.badge.style.cssText =
      'font-size:1.6rem;font-weight:bold;color:#444;background:#fff;border-radius:20px;padding:6px 18px;box-shadow:0 4px 0 rgba(0,0,0,.12);';
    this.grid = document.createElement('div');
    this.root.append(this.badge, this.grid);
    c.appendChild(this.root);
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.clearTimers());
    this.newRound();
  }

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  newRound() {
    this.locked = false;
    this.round = this.logic.makeRound(this.count);
    const cols = colsFor(this.count);
    const fs = cols >= 4 ? 'min(11vmin,3.6rem)' : cols === 2 ? 'min(22vmin,6rem)' : 'min(15vmin,4.6rem)';
    this.badge.textContent = `🔍 ${this.score}`;
    this.grid.style.cssText = `display:grid;grid-template-columns:repeat(${cols},1fr);gap:clamp(8px,2vmin,16px);width:min(94%,72vh,520px);`;
    this.grid.innerHTML = '';
    const palette = ['#ffe3ec', '#e5dbff', '#d0ebff', '#d3f9d8', '#fff3bf', '#ffe8cc'];
    this.cells = this.round.items.map((emoji, i) => {
      const b = document.createElement('button');
      b.textContent = emoji;
      b.setAttribute('aria-label', 'picture');
      b.style.cssText = `aspect-ratio:1;min-width:56px;min-height:56px;font-size:${fs};line-height:1;border:none;border-radius:22px;background:${palette[i % palette.length]};cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;font-family:inherit;padding:0;`;
      b.addEventListener('click', () => this.onTap(i));
      this.grid.appendChild(b);
      return b;
    });
    this.cells.forEach((b, i) =>
      b.animate?.([{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], {
        duration: 260,
        delay: i * 25,
        fill: 'backwards',
        easing: 'ease-out',
      }),
    );
  }

  onTap(i) {
    if (this.locked) return;
    const el = this.cells[i];
    if (i === this.round.oddIndex) {
      this.locked = true;
      this.score += 1;
      el.style.background = '#51cf66';
      bounce(el);
      this.host.audio.match?.();
      this.host.session.cheer();
      this.host.session.reportScore(this.score);
      this.badge.textContent = `🔍 ${this.score}`;
      this.later(() => this.newRound(), 900);
    } else {
      this.host.audio.wrong?.();
      shake(el);
    }
  }

  hint() {
    if (this.locked) return;
    const el = this.cells[this.round.oddIndex];
    flash(el);
    el.style.outline = '5px solid #ffd43b';
    this.later(() => (el.style.outline = ''), 2200);
  }

  destroy() {
    this.clearTimers();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
