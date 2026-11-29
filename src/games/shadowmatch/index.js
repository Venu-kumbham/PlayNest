import manifest from './manifest.js';
import { shuffle, flash, shake, bounce, speak, stopSpeaking, h, BTN } from '../../lib/ui.js';

export const THINGS = [
  '🐘', '🦒', '🐢', '🐟', '🦆', '🦋', '🐌', '🐙', '🚗', '✈️', '🚀', '🏠',
  '🌳', '🎸', '🍎', '🐱', '🦕', '🐧', '🦀', '🎈', '🐘', '🚲', '🌵', '🐇',
].filter((v, i, a) => a.indexOf(v) === i);

/** Pure logic: a target emoji plus distinct distractors. */
export class Logic {
  constructor(random, choiceCount = 3, things = THINGS) {
    this.random = random;
    this.choiceCount = Math.max(2, Math.min(choiceCount, things.length));
    this.things = things;
    this.score = 0;
    this.last = -1;
  }
  nextRound() {
    let idx;
    do idx = Math.floor(this.random() * this.things.length);
    while (idx === this.last && this.things.length > 1);
    this.last = idx;
    const answer = this.things[idx];
    const others = shuffle(this.things.filter((_, i) => i !== idx), this.random).slice(0, this.choiceCount - 1);
    return { answer, choices: shuffle([answer, ...others], this.random) };
  }
  correct() {
    this.score += 1;
    return this.score;
  }
}

const BG = ['#ffe3ec', '#e5dbff', '#d0ebff', '#d3f9d8', '#ffe8cc', '#fff3bf'];

class Game {
  manifest = manifest;
  timers = [];
  cells = [];
  locked = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    const age = host.profile.age;
    const n = age <= 4 ? 2 : age <= 6 ? 3 : 4;
    this.logic = new Logic(() => host.session.random(), n);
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
    this.prompt = h('div', 'font-size:clamp(1.2rem,5vmin,2rem);font-weight:bold;color:#444;text-align:center;', {
      text: 'Which shadow matches?',
    });
    this.pic = h(
      'div',
      'font-size:clamp(4.5rem,22vmin,9rem);line-height:1.1;background:#fff;border-radius:28px;box-shadow:0 8px 0 rgba(0,0,0,.15);padding:1vmin 4vmin;'
    );
    this.choicesEl = h(
      'div',
      'display:flex;flex-wrap:wrap;gap:2.5vmin;justify-content:center;width:min(96%,640px);'
    );
    this.root.append(this.prompt, this.pic, this.choicesEl);
    this.container.appendChild(this.root);
    document.addEventListener('keydown', this.onKey);
    this.host.session.setHint(() => {
      const c = this.cells.find((x) => x.thing === this.round?.answer);
      if (c) flash(c.el);
    });
    this.host.session.registerDisposer(() => this.cleanup());
    this.newRound();
  }

  newRound() {
    const r = (this.round = this.logic.nextRound());
    this.locked = false;
    this.cells = [];
    this.choicesEl.innerHTML = '';
    this.pic.textContent = r.answer;
    bounce(this.pic);
    const size = r.choices.length > 3 ? 'clamp(56px,20vmin,150px)' : 'clamp(64px,24vmin,180px)';
    r.choices.forEach((thing, i) => {
      const el = h(
        'button',
        `${BTN}background:${BG[(i + this.logic.score) % BG.length]};width:${size};height:${size};padding:0;display:flex;align-items:center;justify-content:center;font-size:clamp(2.4rem,11vmin,5rem);line-height:1;`,
        { type: 'button', 'aria-label': 'shadow' }
      );
      const sh = h('span', 'display:block;filter:brightness(0);opacity:.88;transition:filter .3s,opacity .3s;', { text: thing });
      el.appendChild(sh);
      el.addEventListener('click', () => this.answer(thing, el, sh));
      el.animate?.([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 260, delay: i * 70, fill: 'backwards' });
      this.cells.push({ thing, el, sh });
      this.choicesEl.appendChild(el);
    });
  }

  answer(thing, el, sh) {
    if (this.locked || !this.round) return;
    if (thing === this.round.answer) {
      this.locked = true;
      this.host.session.cheer();
      this.host.session.reportScore(this.logic.correct());
      sh.style.filter = 'none';
      sh.style.opacity = '1';
      bounce(el);
      speak('Yes!');
      this.later(() => this.newRound(), 1100);
    } else {
      this.host.audio.wrong();
      shake(el);
    }
  }

  onKey = (e) => {
    if (e.repeat || this.locked) return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= this.cells.length) {
      const c = this.cells[n - 1];
      this.answer(c.thing, c.el, c.sh);
    }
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
