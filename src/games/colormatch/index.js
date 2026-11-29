import manifest from './manifest.js';
import { shuffle, flash, shake, bounce, speak, stopSpeaking, h, BTN } from '../../lib/ui.js';

export const COLORS = [
  { name: 'red', hex: '#ff4d4d', emoji: ['🍎', '🍓', '🌹', '🚒'] },
  { name: 'yellow', hex: '#ffd43b', emoji: ['🍌', '⭐', '🐥', '🌻'] },
  { name: 'green', hex: '#40c057', emoji: ['🐸', '🥦', '🐢', '🌲'] },
  { name: 'blue', hex: '#339af0', emoji: ['🫐', '🐳', '🌀', '🧢'] },
  { name: 'orange', hex: '#ff922b', emoji: ['🍊', '🥕', '🎃', '🦊'] },
  { name: 'purple', hex: '#9c5de8', emoji: ['🍇', '🍆', '🔮', '👾'] },
];

/** Pure logic: one target color, exactly one item of it, the rest are other colors. */
export class Logic {
  constructor(random, itemCount = 6, colorCount = 6, colors = COLORS) {
    this.random = random;
    this.itemCount = itemCount;
    this.colors = colors.slice(0, Math.max(3, Math.min(colorCount, colors.length)));
    this.score = 0;
    this.last = -1;
  }
  makeItem(color) {
    const useDot = this.random() < 0.4;
    const glyph = useDot ? null : color.emoji[Math.floor(this.random() * color.emoji.length)];
    return { color: color.name, hex: color.hex, glyph, dot: useDot };
  }
  nextRound() {
    let ti;
    do ti = Math.floor(this.random() * this.colors.length);
    while (ti === this.last && this.colors.length > 1);
    this.last = ti;
    const target = this.colors[ti];
    const others = this.colors.filter((_, i) => i !== ti);
    const items = [{ ...this.makeItem(target), correct: true }];
    const pool = shuffle(others.slice(), this.random);
    for (let i = 0; items.length < this.itemCount; i++) {
      // use every other color once before repeating, avoid exact duplicates when possible
      const c = pool[i % pool.length];
      let it = this.makeItem(c);
      for (let t = 0; t < 6 && items.some((x) => x.glyph === it.glyph && x.color === it.color); t++) it = this.makeItem(c);
      items.push({ ...it, correct: false });
    }
    return { target, items: shuffle(items, this.random) };
  }
  correct() {
    this.score += 1;
    return this.score;
  }
}

class Game {
  manifest = manifest;
  timers = [];
  cells = [];
  locked = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    const age = host.profile.age;
    const items = age <= 4 ? 4 : age <= 6 ? 6 : 9;
    this.cols = items === 9 ? 3 : 2;
    this.logic = new Logic(() => host.session.random(), items, age <= 4 ? 4 : 6);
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
    this.grid = h(
      'div',
      `display:grid;grid-template-columns:repeat(${this.cols},minmax(0,1fr));gap:2.5vmin;width:min(94%,${
        this.cols === 3 ? 'min(520px,64vh)' : 'min(420px,60vh)'
      });`
    );
    this.root.append(this.prompt, this.grid);
    this.container.appendChild(this.root);
    document.addEventListener('keydown', this.onKey);
    this.host.session.setHint(() => {
      const c = this.cells.find((x) => x.item.correct);
      if (c) flash(c.el);
    });
    this.host.session.registerDisposer(() => this.cleanup());
    this.newRound();
  }

  say() {
    if (this.round) speak(`Tap something ${this.round.target.name}!`);
  }

  newRound() {
    const r = (this.round = this.logic.nextRound());
    this.locked = false;
    this.cells = [];
    this.grid.innerHTML = '';
    this.prompt.innerHTML = `Tap something <span style="color:${r.target.hex};text-shadow:0 2px 0 rgba(0,0,0,.18);text-transform:uppercase;">${r.target.name}</span>!`;
    r.items.forEach((item, i) => {
      const el = h(
        'button',
        `${BTN}background:#fff;aspect-ratio:1;width:100%;min-height:56px;padding:8%;display:flex;align-items:center;justify-content:center;font-size:clamp(2.2rem,11vmin,4.6rem);line-height:1;`,
        { type: 'button', 'aria-label': item.glyph ? 'picture' : 'circle' }
      );
      if (item.dot) {
        el.innerHTML = `<svg viewBox="0 0 100 100" style="width:100%;height:100%"><circle cx="50" cy="50" r="44" fill="${item.hex}"/><ellipse cx="34" cy="32" rx="12" ry="8" fill="#fff" opacity=".35"/></svg>`;
      } else {
        el.textContent = item.glyph;
      }
      el.addEventListener('click', () => this.answer(item, el));
      el.animate?.([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 260, delay: i * 60, fill: 'backwards' });
      this.cells.push({ item, el });
      this.grid.appendChild(el);
    });
    this.later(() => this.say(), 300);
  }

  answer(item, el) {
    if (this.locked) return;
    if (item.correct) {
      this.locked = true;
      this.host.session.cheer();
      this.host.session.reportScore(this.logic.correct());
      el.style.background = '#d3f9d8';
      bounce(el);
      this.later(() => this.newRound(), 1000);
    } else {
      this.host.audio.wrong();
      shake(el);
    }
  }

  onKey = (e) => {
    if (e.repeat || this.locked) return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= this.cells.length) this.answer(this.cells[n - 1].item, this.cells[n - 1].el);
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
