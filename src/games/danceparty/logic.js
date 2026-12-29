// Dance Party Mix: pure logic (no DOM, no timers).
// Mode 1 "Copy the Move": DJ sequence grows; mistakes only replay (no fail wall).
// Mode 2 "Mix": toggle instrument layers; floor tiles light from active layers.

export const MOVES = [
  { id: 'clap', emoji: '👏', color: '#ff6b9d', inst: 'pop', deg: 0, root: 67, key: 'ArrowLeft' },
  { id: 'jump', emoji: '🦘', color: '#51cf66', inst: 'bell', deg: 2, root: 64, key: 'ArrowUp' },
  { id: 'spin', emoji: '🌀', color: '#4dabf7', inst: 'bell', deg: 4, root: 64, key: 'ArrowRight' },
  { id: 'wiggle', emoji: '🐛', color: '#ffa94d', inst: 'pluck', deg: 5, root: 60, key: 'ArrowDown' },
  { id: 'wave', emoji: '👋', color: '#a368f0', inst: 'sparkle', deg: 7, root: 72 },
  { id: 'flip', emoji: '🤸', color: '#ffd43b', inst: 'pad', deg: 9, root: 60 },
];

export const DANCERS = ['🐻', '🐰', '🐸', '🐥', '🐱', '🐼'];

export function configForAge(age) {
  const a = Number.isFinite(age) ? age : 6;
  if (a <= 4) return { moves: 3, startLen: 2, maxLen: 4, dancers: 4 };
  if (a <= 6) return { moves: 4, startLen: 2, maxLen: 6, dancers: 5 };
  if (a <= 9) return { moves: 4, startLen: 3, maxLen: 8, dancers: 6 };
  return { moves: 6, startLen: 3, maxLen: 10, dancers: 6 };
}

export class DanceLogic {
  constructor(random, age) {
    this.random = random;
    const c = configForAge(age);
    this.moves = c.moves;
    this.startLen = c.startLen;
    this.maxLen = c.maxLen;
    this.dancers = c.dancers;
    this.round = 0;
    this.score = 0;
    this.seq = [];
    this.pos = 0;
    this.wrongs = 0;
    this.newRound();
  }

  get length() { return Math.min(this.maxLen, this.startLen + this.round); }

  pick(prev) {
    let m = Math.floor(this.random() * this.moves) % this.moves;
    if (prev.length >= 2 && prev[prev.length - 1] === m && prev[prev.length - 2] === m) m = (m + 1) % this.moves;
    return m;
  }

  newRound() {
    const len = this.length;
    if (this.seq.length > 0 && this.seq.length < len) {
      while (this.seq.length < len) this.seq.push(this.pick(this.seq));
    } else {
      this.seq = [];
      while (this.seq.length < len) this.seq.push(this.pick(this.seq));
    }
    this.pos = 0;
    this.wrongs = 0;
    return this.seq;
  }

  expected() { return this.seq[this.pos]; }

  /** type: 'ok' | 'complete' | 'wrong' | 'invalid' */
  input(m) {
    if (!Number.isInteger(m) || m < 0 || m >= this.moves) return { type: 'invalid' };
    if (m !== this.seq[this.pos]) {
      this.wrongs++;
      this.pos = 0; // gentle: the DJ simply calls it again
      return { type: 'wrong' };
    }
    this.pos++;
    if (this.pos >= this.seq.length) {
      const perfect = this.wrongs === 0;
      this.round++;
      this.score += perfect ? 2 : 1;
      return { type: 'complete', perfect };
    }
    return { type: 'ok' };
  }
}

// ---- Mix mode ----
export const STEPS = 16; // two bars of eighth notes
export const LAYERS = [
  { id: 'drums', emoji: '🥁', color: '#ff6b9d', inst: 'kick', pattern: [0, 4, 8, 12], alt: { inst: 'hat', pattern: [2, 6, 10, 14] } },
  { id: 'bass', emoji: '🎸', color: '#4dabf7', inst: 'pluck', pattern: [0, 3, 6, 8, 11, 14], degs: [0, 0, 2, 3, 3, 2], root: 48 },
  { id: 'melody', emoji: '🎹', color: '#51cf66', inst: 'bell', pattern: [0, 2, 4, 7, 8, 10, 12, 15], degs: [4, 5, 7, 5, 4, 2, 4, 7], root: 60 },
  { id: 'sparkle', emoji: '✨', color: '#ffd43b', inst: 'sparkle', pattern: [1, 5, 9, 13], degs: [9, 11, 9, 12], root: 72 },
];

export class MixLogic {
  constructor(layers = LAYERS) {
    this.layers = layers;
    this.on = layers.map(() => false);
  }

  toggle(i) {
    if (i < 0 || i >= this.on.length) return false;
    this.on[i] = !this.on[i];
    return this.on[i];
  }

  get activeCount() { return this.on.filter(Boolean).length; }

  /** Notes to trigger on a step: [{layer, inst, deg?, root?}] */
  notesAt(step) {
    const s = ((step % STEPS) + STEPS) % STEPS;
    const out = [];
    this.layers.forEach((L, i) => {
      if (!this.on[i]) return;
      const k = L.pattern.indexOf(s);
      if (k >= 0) out.push({ layer: i, inst: L.inst, deg: L.degs ? L.degs[k] : 0, root: L.root, plain: !L.degs });
      if (L.alt) {
        if (L.alt.pattern.includes(s)) out.push({ layer: i, inst: L.alt.inst, deg: 0, plain: true });
      }
    });
    return out;
  }

  /** Floor tile brightness 0..1 for a cols*rows grid at the given step. */
  tiles(cols, rows, step) {
    const n = cols * rows;
    const res = new Array(n).fill(0);
    const act = this.activeCount;
    if (!act) return res;
    for (let i = 0; i < n; i++) {
      const x = i % cols, y = Math.floor(i / cols);
      const wave = ((x + y + step) % 4 === 0) ? 1 : ((x * 2 + step) % 5 === 0 ? 0.5 : 0.18);
      res[i] = Math.min(1, wave * (0.4 + 0.2 * act));
    }
    return res;
  }
}
