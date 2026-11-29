import manifest from './manifest.js';
import { shuffle, pick, flash, shake, bounce, speak, stopSpeaking, h, BTN } from '../../lib/ui.js';

export const ANIMALS = [
  { emoji: '🐮', name: 'cow', sound: 'Moo!', say: 'Moo' },
  { emoji: '🐶', name: 'dog', sound: 'Woof!', say: 'Woof woof' },
  { emoji: '🐱', name: 'cat', sound: 'Meow!', say: 'Meow' },
  { emoji: '🦆', name: 'duck', sound: 'Quack!', say: 'Quack quack' },
  { emoji: '🐷', name: 'pig', sound: 'Oink!', say: 'Oink oink' },
  { emoji: '🐑', name: 'sheep', sound: 'Baa!', say: 'Baa' },
  { emoji: '🦁', name: 'lion', sound: 'Roar!', say: 'Roar' },
  { emoji: '🐸', name: 'frog', sound: 'Ribbit!', say: 'Ribbit' },
  { emoji: '🐴', name: 'horse', sound: 'Neigh!', say: 'Neigh' },
  { emoji: '🐓', name: 'rooster', sound: 'Cock-a-doodle-doo!', say: 'Cock a doodle doo' },
  { emoji: '🐝', name: 'bee', sound: 'Buzz!', say: 'Buzz' },
  { emoji: '🦉', name: 'owl', sound: 'Hoot!', say: 'Hoot hoot' },
];

/** Pure logic: builds rounds. mode 'hear' = sound -> pick animal; 'see' = animal -> pick sound. */
export class Logic {
  constructor(random, choiceCount = 3, allowSee = false, animals = ANIMALS) {
    this.random = random;
    this.choiceCount = Math.max(2, Math.min(choiceCount, animals.length));
    this.allowSee = allowSee;
    this.animals = animals;
    this.score = 0;
    this.last = -1;
    this.rounds = 0;
  }
  nextRound() {
    let idx;
    do idx = Math.floor(this.random() * this.animals.length);
    while (idx === this.last && this.animals.length > 1);
    this.last = idx;
    const answer = this.animals[idx];
    const others = shuffle(this.animals.filter((_, i) => i !== idx), this.random).slice(0, this.choiceCount - 1);
    const choices = shuffle([answer, ...others], this.random);
    const mode = this.allowSee && this.rounds % 2 === 1 ? 'see' : 'hear';
    this.rounds++;
    return { answer, choices, mode };
  }
  correct() {
    this.score += 1;
    return this.score;
  }
}

const COLORS = ['#ff6b9d', '#a368f0', '#4dabf7', '#51cf66', '#ffa94d', '#ff8787', '#845ef7', '#ffd43b'];

class Game {
  manifest = manifest;
  timers = [];
  buttons = [];
  locked = false;
  round = null;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    const age = host.profile.age;
    const n = age <= 4 ? 2 : age <= 6 ? 3 : 4;
    this.logic = new Logic(() => host.session.random(), n, age >= 5);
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
    this.card = h(
      'div',
      'min-width:min(70vw,320px);max-width:92%;min-height:30vmin;border-radius:28px;background:#fff;box-shadow:0 8px 0 rgba(0,0,0,.15);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2vmin 4vmin;cursor:pointer;touch-action:manipulation;text-align:center;'
    );
    this.card.addEventListener('click', () => this.replay());
    this.prompt = h('div', 'font-size:clamp(1.1rem,4.5vmin,1.8rem);font-weight:bold;color:#444;text-align:center;');
    this.choicesEl = h(
      'div',
      'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2.5vmin;width:min(94%,520px);'
    );
    this.root.append(this.prompt, this.card, this.choicesEl);
    this.container.appendChild(this.root);
    document.addEventListener('keydown', this.onKey);
    this.host.session.setHint(() => {
      const b = this.buttons.find((x) => x.animal === this.round?.answer);
      if (b) flash(b.el);
    });
    this.host.session.registerDisposer(() => this.cleanup());
    this.newRound();
  }

  newRound() {
    const r = (this.round = this.logic.nextRound());
    this.locked = false;
    this.buttons = [];
    this.choicesEl.innerHTML = '';
    this.card.innerHTML = '';
    if (r.mode === 'hear') {
      this.prompt.textContent = 'Who makes this sound?';
      this.card.append(
        h('div', 'font-size:clamp(2rem,9vmin,3.4rem);', { text: '🔊' }),
        h('div', 'font-size:clamp(1.6rem,8vmin,3rem);font-weight:bold;color:#a368f0;', { text: r.answer.sound })
      );
    } else {
      this.prompt.textContent = `What does the ${r.answer.name} say?`;
      this.card.append(h('div', 'font-size:clamp(4rem,20vmin,8rem);line-height:1.1;', { text: r.answer.emoji }));
    }
    bounce(this.card);
    r.choices.forEach((a, i) => {
      const el = h(
        'button',
        `${BTN}background:${COLORS[(i + this.logic.score) % COLORS.length]};min-height:max(56px,16vmin);font-size:${
          r.mode === 'hear' ? 'clamp(2.6rem,12vmin,4.5rem)' : 'clamp(1.1rem,4.6vmin,1.8rem)'
        };padding:6px;line-height:1.1;`,
        { type: 'button', 'aria-label': r.mode === 'hear' ? a.name : a.sound, text: r.mode === 'hear' ? a.emoji : a.sound }
      );
      el.addEventListener('click', () => this.answer(a, el));
      el.animate?.([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 260, delay: i * 70, fill: 'backwards' });
      this.buttons.push({ animal: a, el });
      this.choicesEl.appendChild(el);
    });
    this.later(() => this.replay(), 350);
  }

  replay() {
    if (this.round) speak(this.round.answer.say);
  }

  answer(a, el) {
    if (this.locked || !this.round) return;
    if (a === this.round.answer) {
      this.locked = true;
      this.host.session.cheer();
      this.host.session.reportScore(this.logic.correct());
      el.style.background = '#51cf66';
      bounce(el);
      if (this.round.mode === 'see') speak(this.round.answer.say);
      else this.card.replaceChildren(h('div', 'font-size:clamp(4rem,20vmin,8rem);line-height:1.1;', { text: a.emoji }));
      this.later(() => this.newRound(), 1300);
    } else {
      this.host.audio.wrong();
      shake(el);
    }
  }

  onKey = (e) => {
    if (e.repeat || this.locked) return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= this.buttons.length) {
      const b = this.buttons[n - 1];
      this.answer(b.animal, b.el);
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
