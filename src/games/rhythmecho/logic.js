// Rhythm Echo: pure logic (no DOM, no timers). Phrases grow with success; mistakes only replay.

export const VOICES = [
  { face: '🐻', badge: '🥁', inst: 'pluck', deg: 0, root: 48, kick: true, color: '#ff8787' },
  { face: '🐰', badge: '🔔', inst: 'bell', deg: 2, root: 60, color: '#ffa94d' },
  { face: '🐸', badge: '🎹', inst: 'pop', deg: 4, root: 66, color: '#51cf66' },
  { face: '🐥', badge: '🎺', inst: 'pad', deg: 5, root: 60, color: '#ffd43b' },
  { face: '🐱', badge: '✨', inst: 'sparkle', deg: 7, root: 72, color: '#4dabf7' },
  { face: '🐼', badge: '🎻', inst: 'bell', deg: 9, root: 72, color: '#a368f0' },
];

/** Age scaling: members, first phrase length, longest phrase. */
export function configForAge(age) {
  const a = Number.isFinite(age) ? age : 6;
  if (a <= 4) return { members: 3, startLen: 2, maxLen: 4, rhythm: false };
  if (a <= 6) return { members: 4, startLen: 2, maxLen: 6, rhythm: false };
  if (a <= 9) return { members: 5, startLen: 3, maxLen: 8, rhythm: true };
  return { members: 6, startLen: 3, maxLen: 10, rhythm: true };
}

export class EchoLogic {
  constructor(random, age) {
    this.random = random;
    this.age = age;
    const c = configForAge(age);
    this.members = c.members;
    this.startLen = c.startLen;
    this.maxLen = c.maxLen;
    this.useRhythm = c.rhythm;
    this.round = 0; // rounds cleared
    this.score = 0;
    this.phrase = [];
    this.rhythm = []; // beats each note lasts before the next (1 or 0.5)
    this.pos = 0;
    this.wrongs = 0; // wrong taps this round
    this.totalWrongs = 0;
    this.newRound();
  }

  get length() { return Math.min(this.maxLen, this.startLen + this.round); }

  pickMember(prev) {
    let m = Math.floor(this.random() * this.members) % this.members;
    // avoid more than two identical notes in a row
    if (prev.length >= 2 && prev[prev.length - 1] === m && prev[prev.length - 2] === m) m = (m + 1) % this.members;
    return m;
  }

  newRound() {
    const len = this.length;
    if (this.phrase.length < len && this.phrase.length > 0) {
      while (this.phrase.length < len) this.addNote();
    } else if (this.phrase.length !== len) {
      this.phrase = [];
      this.rhythm = [];
      while (this.phrase.length < len) this.addNote();
    } else {
      // capped: fresh phrase of the same length so it is never the same tune forever
      this.phrase = [];
      this.rhythm = [];
      while (this.phrase.length < len) this.addNote();
    }
    this.pos = 0;
    this.wrongs = 0;
    return this.phrase;
  }

  addNote() {
    this.phrase.push(this.pickMember(this.phrase));
    const slow = !this.useRhythm || this.phrase.length === 1 || this.random() < 0.6;
    this.rhythm.push(slow ? 1 : 0.5);
  }

  /** The member the child should tap next (for hints). */
  expected() { return this.phrase[this.pos]; }

  /** Child taps member m. Returns { type: 'correct'|'wrong'|'complete', ... }. Never ends the game. */
  input(m) {
    if (this.pos >= this.phrase.length) return { type: 'ignored' };
    const want = this.phrase[this.pos];
    if (m !== want) {
      this.wrongs++;
      this.totalWrongs++;
      this.pos = 0; // gentle: the phrase is replayed, progress is kept
      return { type: 'wrong', expected: want };
    }
    this.pos++;
    if (this.pos >= this.phrase.length) {
      const perfect = this.wrongs === 0;
      const points = perfect ? 2 : 1;
      this.score += points;
      this.round++;
      const done = { type: 'complete', perfect, points, round: this.round, length: this.phrase.length };
      return done;
    }
    return { type: 'correct', index: this.pos - 1 };
  }
}
