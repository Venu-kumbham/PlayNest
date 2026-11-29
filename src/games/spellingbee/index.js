import manifest from './manifest.js';
import { shuffle, flash, shake, bounce, speak, stopSpeaking, h, BTN } from '../../lib/ui.js';

export const WORDS = [
  ['cat', '🐱'], ['dog', '🐶'], ['sun', '☀️'], ['bus', '🚌'], ['pig', '🐷'], ['hat', '🎩'],
  ['cup', '☕'], ['bee', '🐝'], ['cow', '🐮'], ['hen', '🐔'], ['fox', '🦊'], ['bat', '🦇'],
  ['car', '🚗'], ['bed', '🛏️'], ['egg', '🥚'], ['owl', '🦉'], ['ant', '🐜'], ['key', '🔑'],
  ['fish', '🐟'], ['star', '⭐'], ['tree', '🌳'], ['duck', '🦆'], ['frog', '🐸'], ['bear', '🐻'],
  ['cake', '🍰'], ['moon', '🌙'], ['ball', '⚽'], ['boat', '⛵'], ['lion', '🦁'], ['kite', '🪁'],
  ['milk', '🥛'], ['bell', '🔔'],
  ['apple', '🍎'], ['horse', '🐴'], ['house', '🏠'], ['train', '🚂'], ['plane', '✈️'], ['snake', '🐍'],
  ['whale', '🐳'], ['clock', '🕐'], ['pizza', '🍕'], ['mouse', '🐭'], ['tiger', '🐯'], ['bread', '🍞'],
].map(([word, emoji]) => ({ word, emoji }));

/** Pure logic: choose words by length range, scramble letters into tiles. */
export class Logic {
  constructor(random, minLen = 3, maxLen = 4, words = WORDS) {
    this.random = random;
    this.pool = words.filter((w) => w.word.length >= minLen && w.word.length <= maxLen);
    if (!this.pool.length) this.pool = words;
    this.score = 0;
    this.last = null;
  }
  scramble(word) {
    const letters = word.split('');
    if (new Set(letters).size < 2) return letters;
    let out;
    let tries = 0;
    do out = shuffle(letters.slice(), this.random);
    while (out.join('') === word && ++tries < 30);
    if (out.join('') === word) out.reverse();
    return out;
  }
  nextRound() {
    let w;
    let tries = 0;
    do w = this.pool[Math.floor(this.random() * this.pool.length)];
    while (w === this.last && this.pool.length > 1 && ++tries < 30);
    this.last = w;
    const tiles = this.scramble(w.word).map((ch, id) => ({ id, ch }));
    return { word: w.word, emoji: w.emoji, tiles };
  }
  check(word, pos, ch) {
    return word[pos] === ch;
  }
  correct() {
    this.score += 1;
    return this.score;
  }
}

const TILE_COLORS = ['#ff6b9d', '#a368f0', '#4dabf7', '#51cf66', '#ffa94d', '#845ef7', '#ff8787'];

class Game {
  manifest = manifest;
  timers = [];
  locked = false;
  pos = 0;
  tiles = [];
  slots = [];

  init({ host, container }) {
    this.host = host;
    this.container = container;
    const age = host.profile.age;
    const [lo, hi] = age <= 5 ? [3, 3] : age <= 7 ? [3, 4] : [3, 5];
    this.logic = new Logic(() => host.session.random(), lo, hi);
  }

  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  mount() {
    this.container.innerHTML = '';
    this.root = h(
      'div',
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3.5vmin;padding:12px;box-sizing:border-box;overflow:hidden;'
    );
    this.pic = h(
      'div',
      'font-size:clamp(4rem,20vmin,8rem);line-height:1.1;background:#fff;border-radius:28px;box-shadow:0 8px 0 rgba(0,0,0,.15);padding:1vmin 4vmin;cursor:pointer;'
    );
    this.pic.addEventListener('click', () => this.round && speak(this.round.word));
    this.slotsEl = h('div', 'display:flex;gap:2vmin;justify-content:center;flex-wrap:wrap;');
    this.tilesEl = h('div', 'display:flex;gap:2.2vmin;justify-content:center;flex-wrap:wrap;width:min(96%,520px);');
    this.root.append(this.pic, this.slotsEl, this.tilesEl);
    this.container.appendChild(this.root);
    document.addEventListener('keydown', this.onKey);
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.cleanup());
    this.newRound();
  }

  newRound() {
    const r = (this.round = this.logic.nextRound());
    this.locked = false;
    this.pos = 0;
    this.pic.textContent = r.emoji;
    bounce(this.pic);
    this.slotsEl.innerHTML = '';
    this.tilesEl.innerHTML = '';
    this.slots = [];
    this.tiles = [];
    const sz = 'clamp(52px,14vmin,88px)';
    for (let i = 0; i < r.word.length; i++) {
      const s = h(
        'div',
        `width:${sz};height:${sz};border-radius:18px;background:rgba(255,255,255,.7);border:4px dashed #bbb;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:clamp(1.8rem,8vmin,3.2rem);font-weight:bold;color:#444;`
      );
      this.slots.push(s);
      this.slotsEl.appendChild(s);
    }
    r.tiles.forEach((t, i) => {
      const el = h(
        'button',
        `${BTN}background:${TILE_COLORS[i % TILE_COLORS.length]};width:${sz};height:${sz};font-size:clamp(1.8rem,8vmin,3.2rem);text-transform:uppercase;padding:0;`,
        { type: 'button', text: t.ch, 'aria-label': `letter ${t.ch}` }
      );
      el.addEventListener('click', () => this.tapTile(t));
      el.animate?.([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 260, delay: i * 70, fill: 'backwards' });
      this.tiles.push({ tile: t, el, used: false });
      this.tilesEl.appendChild(el);
    });
    this.later(() => this.round && speak(this.round.word), 350);
  }

  place(entry) {
    entry.used = true;
    entry.el.style.visibility = 'hidden';
    const slot = this.slots[this.pos];
    slot.textContent = entry.tile.ch.toUpperCase();
    slot.style.border = '4px solid #51cf66';
    slot.style.background = '#d3f9d8';
    bounce(slot);
    this.host.audio.pop?.();
    this.pos++;
    if (this.pos >= this.round.word.length) this.complete();
  }

  tapTile(t) {
    if (this.locked) return;
    const entry = this.tiles.find((x) => x.tile === t);
    if (!entry || entry.used) return;
    if (this.logic.check(this.round.word, this.pos, t.ch)) this.place(entry);
    else {
      this.host.audio.wrong();
      shake(entry.el);
    }
  }

  complete() {
    this.locked = true;
    this.host.session.cheer();
    this.host.session.reportScore(this.logic.correct());
    speak(this.round.word);
    bounce(this.pic);
    this.later(() => this.newRound(), 1600);
  }

  hint() {
    if (this.locked || !this.round) return;
    const want = this.round.word[this.pos];
    const entry = this.tiles.find((x) => !x.used && x.tile.ch === want);
    if (!entry) return;
    flash(entry.el);
    this.later(() => {
      if (!this.locked && !entry.used && this.round?.word[this.pos] === want) this.place(entry);
    }, 600);
  }

  onKey = (e) => {
    if (e.repeat || this.locked || !this.round || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = (e.key || '').toLowerCase();
    if (k.length !== 1 || k < 'a' || k > 'z') return;
    const want = this.round.word[this.pos];
    const entry = this.tiles.find((x) => !x.used && x.tile.ch === k);
    if (!entry) return;
    if (k === want) this.place(entry);
    else {
      this.host.audio.wrong();
      shake(entry.el);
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
