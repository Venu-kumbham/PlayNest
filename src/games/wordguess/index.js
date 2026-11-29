import manifest from './manifest.js';
import { shake, flash, speak, stopSpeaking } from '../../lib/ui.js';

const toObjs = (pairs) => pairs.map(([w, e]) => ({ w, e }));

// 3-4 letter words (ages up to 7)
export const YOUNG = toObjs([
  ['CAT', '🐱'], ['DOG', '🐶'], ['PIG', '🐷'], ['COW', '🐮'], ['HEN', '🐔'], ['BEE', '🐝'], ['BAT', '🦇'],
  ['RAT', '🐀'], ['FOX', '🦊'], ['OWL', '🦉'], ['APE', '🦍'], ['EGG', '🥚'], ['PIE', '🥧'], ['NUT', '🥜'],
  ['SUN', '☀️'], ['CAR', '🚗'], ['BUS', '🚌'], ['BED', '🛏️'], ['HAT', '🎩'], ['KEY', '🔑'], ['MAP', '🗺️'],
  ['EYE', '👁️'], ['EAR', '👂'], ['LEG', '🦵'], ['TEA', '🍵'], ['RED', '🔴'],
  ['FISH', '🐟'], ['BIRD', '🐦'], ['DUCK', '🦆'], ['FROG', '🐸'], ['BEAR', '🐻'], ['LION', '🦁'], ['GOAT', '🐐'],
  ['CRAB', '🦀'], ['SEAL', '🦭'], ['DEER', '🦌'], ['WOLF', '🐺'], ['CORN', '🌽'], ['CAKE', '🍰'], ['RICE', '🍚'],
  ['MILK', '🥛'], ['PEAR', '🍐'], ['KIWI', '🥝'], ['BLUE', '🔵'], ['STAR', '⭐'], ['SOCK', '🧦'], ['TREE', '🌳'],
  ['DRUM', '🥁'], ['BELL', '🔔'], ['KITE', '🪁'], ['GIFT', '🎁'], ['HAND', '✋'], ['NOSE', '👃'], ['FIRE', '🔥'],
  ['SNOW', '❄️'], ['RAIN', '🌧️'], ['ROSE', '🌹'], ['LEAF', '🍃'], ['BOAT', '⛵'], ['SHIP', '🚢'], ['BIKE', '🚲'],
  ['TENT', '⛺'], ['HOME', '🏠'], ['MOON', '🌙'],
]);

// 5-6 letter words (ages 8-11)
export const MID = toObjs([
  ['HORSE', '🐴'], ['SHEEP', '🐑'], ['MOUSE', '🐭'], ['TIGER', '🐯'], ['ZEBRA', '🦓'], ['SNAKE', '🐍'],
  ['SNAIL', '🐌'], ['WHALE', '🐳'], ['SHARK', '🦈'], ['EAGLE', '🦅'], ['PANDA', '🐼'], ['KOALA', '🐨'],
  ['APPLE', '🍎'], ['GRAPE', '🍇'], ['LEMON', '🍋'], ['MANGO', '🥭'], ['PEACH', '🍑'], ['BREAD', '🍞'],
  ['PIZZA', '🍕'], ['ROBOT', '🤖'], ['CLOCK', '⏰'], ['PLANE', '✈️'], ['TRAIN', '🚆'], ['CLOUD', '☁️'],
  ['EARTH', '🌍'], ['PIANO', '🎹'], ['TRUCK', '🚚'], ['BEACH', '🏖️'],
  ['MONKEY', '🐒'], ['RABBIT', '🐰'], ['TURTLE', '🐢'], ['BANANA', '🍌'], ['ORANGE', '🍊'], ['CHEESE', '🧀'],
  ['BURGER', '🍔'], ['COOKIE', '🍪'], ['CARROT', '🥕'], ['TOMATO', '🍅'], ['FLOWER', '🌸'], ['ROCKET', '🚀'],
  ['GUITAR', '🎸'], ['CANDLE', '🕯️'], ['SPIDER', '🕷️'], ['PARROT', '🦜'], ['CAMERA', '📷'], ['TROPHY', '🏆'],
  ['CASTLE', '🏰'], ['PLANET', '🪐'], ['DRAGON', '🐉'],
]);

// 6-8 letter words (ages 12+)
export const OLD = toObjs([
  ['ELEPHANT', '🐘'], ['GIRAFFE', '🦒'], ['DOLPHIN', '🐬'], ['PENGUIN', '🐧'], ['OCTOPUS', '🐙'],
  ['KANGAROO', '🦘'], ['HAMSTER', '🐹'], ['CHICKEN', '🐔'], ['PUMPKIN', '🎃'], ['BROCCOLI', '🥦'],
  ['AVOCADO', '🥑'], ['COCONUT', '🥥'], ['CUCUMBER', '🥒'], ['SANDWICH', '🥪'], ['PANCAKES', '🥞'],
  ['UMBRELLA', '☂️'], ['RAINBOW', '🌈'], ['VOLCANO', '🌋'], ['DINOSAUR', '🦖'], ['BICYCLE', '🚲'],
  ['TRACTOR', '🚜'], ['SNOWMAN', '⛄'], ['FLAMINGO', '🦩'], ['BALLOON', '🎈'], ['DIAMOND', '💎'],
  ['UNICORN', '🦄'], ['LANTERN', '🏮'], ['TORNADO', '🌪️'],
]);

// a few trickier ones, mixed into the 12+ list
export const HARD = toObjs([
  ['SCISSORS', '✂️'], ['JIGSAW', '🧩'], ['JAGUAR', '🐆'], ['ZIGZAG', '⚡'], ['BLIZZARD', '🌨️'],
  ['MYSTERY', '🕵️'], ['OXYGEN', '🫧'], ['GALAXY', '🌌'], ['MAGNET', '🧲'],
]);

export class WordLogic {
  constructor(random, age = 6, maxLives = 6) {
    this.random = random;
    this.age = age;
    this.maxLives = maxLives;
    this.pool = age <= 7 ? YOUNG : age <= 11 ? MID : [...OLD, ...HARD];
    this.deck = [];
    this.current = null;
  }

  shuffleInto(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /** Never repeats a word until the whole list has been used. */
  next() {
    if (!this.deck.length) this.deck = this.shuffleInto(this.pool.slice());
    this.current = this.deck.pop();
    this.guessed = new Set();
    this.lives = this.maxLives;
    return this.current;
  }

  get word() {
    return this.current.w;
  }
  get solved() {
    return [...this.word].every((ch) => this.guessed.has(ch));
  }
  get lost() {
    return this.lives <= 0;
  }
  get over() {
    return this.solved || this.lost;
  }

  /** returns 'hit' | 'miss' | 'dup' | 'done' */
  guess(letter) {
    letter = letter.toUpperCase();
    if (this.over) return 'done';
    if (this.guessed.has(letter)) return 'dup';
    this.guessed.add(letter);
    if (this.word.includes(letter)) return 'hit';
    this.lives--;
    return 'miss';
  }

  /** Reveal one not-yet-guessed correct letter. */
  hint() {
    const left = [...new Set(this.word)].filter((ch) => !this.guessed.has(ch));
    if (!left.length) return null;
    const ch = left[Math.floor(this.random() * left.length)];
    this.guessed.add(ch);
    return ch;
  }
}

const ROWS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

class Game {
  manifest = manifest;
  timers = [];
  keys = new Map();
  solvedCount = 0;
  locked = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.logic = new WordLogic(() => host.session.random(), host.profile.age);
  }

  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  mount() {
    this.container.innerHTML = '';
    const root = document.createElement('div');
    root.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;gap:6px;padding:10px;box-sizing:border-box;overflow:hidden;';
    this.heartsEl = document.createElement('div');
    this.heartsEl.style.cssText = 'font-size:clamp(1.4rem,5.5vmin,2.4rem);letter-spacing:4px;';
    this.clueEl = document.createElement('div');
    this.clueEl.style.cssText = 'font-size:min(20vw,14vh);line-height:1.1;';
    this.wordEl = document.createElement('div');
    this.wordEl.style.cssText = 'display:flex;gap:1.2vmin;justify-content:center;flex-wrap:wrap;width:min(96vw,640px);';
    this.msgEl = document.createElement('div');
    this.msgEl.style.cssText = 'font-size:clamp(1rem,3.6vmin,1.5rem);font-weight:bold;color:#a368f0;min-height:1.4em;text-align:center;';
    this.kbEl = document.createElement('div');
    this.kbEl.style.cssText =
      'display:grid;grid-template-columns:repeat(7,1fr);gap:clamp(4px,1.2vmin,8px);width:min(96vw,520px);';
    for (const ch of ROWS) {
      const b = document.createElement('button');
      b.textContent = ch;
      b.style.cssText =
        'font-family:inherit;font-weight:bold;border:none;border-radius:14px;color:#fff;background:#5c7cfa;cursor:pointer;box-shadow:0 4px 0 rgba(0,0,0,0.18);touch-action:manipulation;min-height:max(44px,6.2vh);font-size:clamp(1.1rem,3.6vmin,1.6rem);';
      b.addEventListener('click', () => this.press(ch));
      this.kbEl.appendChild(b);
      this.keys.set(ch, b);
    }
    root.append(this.heartsEl, this.clueEl, this.wordEl, this.msgEl, this.kbEl);
    this.container.appendChild(root);
    document.addEventListener('keydown', this.onKey);
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.cleanup());
    this.newWord();
  }

  cleanup() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    document.removeEventListener('keydown', this.onKey);
    stopSpeaking();
  }

  newWord() {
    this.locked = false;
    const w = this.logic.next();
    this.clueEl.textContent = w.e;
    this.msgEl.textContent = `${w.w.length} letters`;
    this.slots = [...w.w].map(() => {
      const s = document.createElement('div');
      s.style.cssText =
        'width:clamp(26px,9vw,52px);height:clamp(36px,12vw,64px);border-bottom:4px solid #a368f0;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:clamp(1.4rem,6vw,2.6rem);color:#364fc7;';
      return s;
    });
    this.wordEl.replaceChildren(...this.slots);
    for (const b of this.keys.values()) {
      b.disabled = false;
      b.style.background = '#5c7cfa';
      b.style.opacity = '1';
    }
    this.render();
  }

  render(revealAll = false) {
    const L = this.logic;
    this.heartsEl.textContent = '❤️'.repeat(Math.max(0, L.lives)) + '🤍'.repeat(L.maxLives - Math.max(0, L.lives));
    [...L.word].forEach((ch, i) => {
      const show = L.guessed.has(ch) || revealAll;
      this.slots[i].textContent = show ? ch : '';
      if (revealAll && !L.guessed.has(ch)) this.slots[i].style.color = '#f76707';
    });
  }

  markKey(ch, kind) {
    const b = this.keys.get(ch);
    if (!b) return;
    b.disabled = true;
    b.style.background = kind === 'hit' ? '#51cf66' : '#adb5bd';
    b.style.opacity = kind === 'hit' ? '1' : '0.7';
  }

  press(ch, fromHint = false) {
    if (this.locked) return;
    const r = this.logic.guess(ch);
    if (r === 'dup' || r === 'done') return;
    this.markKey(ch, r);
    if (r === 'miss') {
      this.host.audio.wrong?.();
      shake(this.heartsEl);
      this.msgEl.textContent = 'Not that one, try again!';
    } else {
      this.host.audio.pop?.();
      this.msgEl.textContent = fromHint ? 'Here is a letter!' : 'Yes!';
    }
    this.render();
    if (this.logic.solved) this.win();
    else if (this.logic.lost) this.lose();
  }

  win() {
    this.locked = true;
    this.solvedCount++;
    this.msgEl.textContent = '🎉 You got it!';
    this.host.session.reportWin('Word solved!');
    this.host.session.reportScore(this.solvedCount);
    this.later(() => this.newWord(), 1700);
  }

  lose() {
    this.locked = true;
    this.render(true);
    this.msgEl.textContent = `It was ${this.logic.word}. Next one!`;
    speak(this.logic.word);
    this.later(() => this.newWord(), 3000);
  }

  hint() {
    if (this.locked) return;
    const ch = this.logic.hint();
    if (!ch) return;
    this.markKey(ch, 'hit');
    this.render();
    this.slots.forEach((s, i) => this.logic.word[i] === ch && flash(s));
    this.msgEl.textContent = 'Here is a letter!';
    if (this.logic.solved) this.win();
  }

  onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !e.key || e.key.length !== 1) return;
    const ch = e.key.toUpperCase();
    if (/^[A-Z]$/.test(ch)) this.press(ch);
  };

  destroy() {
    this.cleanup();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
