import manifest from './manifest.js';
import { shuffle, flash, shake, bounce, speak, stopSpeaking, h, BTN } from '../../lib/ui.js';

export const THINGS = ['🍎', '🐶', '⭐', '🎈', '🐠', '🌸', '🚗', '🍓', '🦋', '🍪', '🐥', '🍩'];

/** Pure logic. Counts are always different. */
export class Logic {
  constructor(random, maxCount = 5, allowNumbers = false, things = THINGS) {
    this.random = random;
    this.maxCount = Math.max(2, maxCount);
    this.allowNumbers = allowNumbers;
    this.things = things;
    this.score = 0;
    this.rounds = 0;
  }
  int(lo, hi) {
    return Math.floor(this.random() * (hi - lo + 1)) + lo;
  }
  nextRound() {
    const a = this.int(1, this.maxCount);
    let b;
    do b = this.int(1, this.maxCount);
    while (b === a);
    const numbers = this.allowNumbers && this.random() < 0.3;
    const ask = numbers ? 'bigger' : this.rounds % 2 === 0 ? 'more' : 'fewer';
    this.rounds++;
    const wantMax = ask !== 'fewer';
    const side = (a > b) === wantMax ? 'left' : 'right';
    const t1 = this.things[Math.floor(this.random() * this.things.length)];
    let t2 = this.things[Math.floor(this.random() * this.things.length)];
    if (t2 === t1) t2 = this.things[(this.things.indexOf(t1) + 1) % this.things.length];
    return { left: a, right: b, ask, mode: numbers ? 'numbers' : 'groups', side, things: [t1, t2] };
  }
  correct() {
    this.score += 1;
    return this.score;
  }
}

const PROMPTS = { more: 'Which side has MORE?', fewer: 'Which side has FEWER?', bigger: 'Which number is bigger?' };
const SIDE_BG = ['#ffe3ec', '#d0ebff'];

class Game {
  manifest = manifest;
  timers = [];
  locked = false;
  panels = {};

  init({ host, container }) {
    this.host = host;
    this.container = container;
    const age = host.profile.age;
    const max = age <= 5 ? 5 : age <= 6 ? 7 : 10;
    this.logic = new Logic(() => host.session.random(), max, age >= 7);
  }

  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  mount() {
    this.container.innerHTML = '';
    this.root = h(
      'div',
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3vmin;padding:12px;box-sizing:border-box;overflow:hidden;'
    );
    this.prompt = h(
      'div',
      'font-size:clamp(1.4rem,6vmin,2.4rem);font-weight:bold;color:#444;text-align:center;cursor:pointer;'
    );
    this.prompt.addEventListener('click', () => this.say());
    this.row = h('div', 'display:flex;gap:3vmin;width:min(98%,720px);height:min(60vh,60vmin,420px);min-height:180px;');
    this.root.append(this.prompt, this.row);
    this.container.appendChild(this.root);
    document.addEventListener('keydown', this.onKey);
    this.host.session.setHint(() => {
      const p = this.panels[this.round?.side];
      if (p) flash(p);
    });
    this.host.session.registerDisposer(() => this.cleanup());
    this.newRound();
  }

  say() {
    if (this.round) speak(PROMPTS[this.round.ask].replace('MORE', 'more').replace('FEWER', 'fewer'));
  }

  newRound() {
    const r = (this.round = this.logic.nextRound());
    this.locked = false;
    this.panels = {};
    this.row.innerHTML = '';
    this.prompt.textContent = PROMPTS[r.ask];
    ['left', 'right'].forEach((side, i) => {
      const count = r[side];
      const el = h(
        'button',
        `${BTN}flex:1;min-width:0;background:${SIDE_BG[i]};border-radius:28px;padding:2vmin;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:1vmin;color:#444;overflow:hidden;`,
        { type: 'button', 'aria-label': `${side} side` }
      );
      if (r.mode === 'numbers') {
        el.appendChild(h('span', 'font-size:clamp(4rem,22vmin,9rem);font-weight:bold;line-height:1;', { text: String(count) }));
      } else {
        for (let k = 0; k < count; k++) {
          const s = h('span', 'font-size:clamp(1.7rem,8vmin,3.4rem);line-height:1;display:inline-block;', { text: r.things[i] });
          s.animate?.([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 240, delay: k * 50, fill: 'backwards' });
          el.appendChild(s);
        }
      }
      el.addEventListener('click', () => this.answer(side, el));
      this.panels[side] = el;
      this.row.appendChild(el);
    });
    this.later(() => this.say(), 300);
  }

  answer(side, el) {
    if (this.locked || !this.round) return;
    if (side === this.round.side) {
      this.locked = true;
      this.host.session.cheer();
      this.host.session.reportScore(this.logic.correct());
      el.style.background = '#d3f9d8';
      bounce(el);
      this.later(() => this.newRound(), 1100);
    } else {
      this.host.audio.wrong();
      shake(el);
    }
  }

  onKey = (e) => {
    if (e.repeat || this.locked) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === '1') this.answer('left', this.panels.left);
    else if (k === 'ArrowRight' || k === '2') this.answer('right', this.panels.right);
  };

  cleanup() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    document.removeEventListener('keydown', this.onKey);
    stopSpeaking();
  }

  destroy() {
    this.cleanup();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
