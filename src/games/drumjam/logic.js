// Drum Jam pure logic: pad definitions + loop recorder/sequencer. No DOM, no audio.
export const PADS = [
  { id: 0, emoji: '🐘', name: 'kick', color: '#ff6b9d', key: 'a', inst: 'kick', freq: 0, gain: 0.5 },
  { id: 1, emoji: '🐸', name: 'snare', color: '#51cf66', key: 's', inst: 'snare', freq: 0, gain: 0.45 },
  { id: 2, emoji: '🐝', name: 'hat', color: '#ffd43b', key: 'd', inst: 'hat', freq: 0, gain: 0.5 },
  { id: 3, emoji: '🦀', name: 'clap', color: '#ff8787', key: 'f', inst: 'pop', freq: 330, gain: 0.5 },
  { id: 4, emoji: '🐻', name: 'bass', color: '#a368f0', key: 'j', inst: 'pad', freq: 65.41, gain: 0.7, dur: 0.5 },
  { id: 5, emoji: '🐦', name: 'chime', color: '#4dabf7', key: 'k', inst: 'bell', freq: 784, gain: 0.45 },
  { id: 6, emoji: '🐱', name: 'pluck', color: '#ffa94d', key: 'l', inst: 'pluck', freq: 392, gain: 0.5 },
  { id: 7, emoji: '🦄', name: 'sparkle', color: '#845ef7', key: ';', inst: 'sparkle', freq: 523, gain: 0.5 },
];
export const KEY_TO_PAD = Object.fromEntries(PADS.flatMap((p, i) => [[p.key, i], [String(i + 1), i]]));

/** Pads shown by age: <=4 get 4 big pads (kick, snare, chime, sparkle). */
export const padsForAge = (age) => (age <= 4 ? [0, 1, 5, 7] : [0, 1, 2, 3, 4, 5, 6, 7]);
export const BARS = 4;
export const STEPS_PER_BAR = 16;

export class DrumLogic {
  constructor({ age = 6, bpm = 100 } = {}) {
    this.age = age;
    this.bpm = bpm;
    this.bars = BARS;
    this.length = BARS * STEPS_PER_BAR; // 64 steps (16ths)
    this.snap = age <= 4 ? 4 : 1; // coarse auto-quantize for little ones (quarter notes)
    this.events = []; // { step, pad }
    this.pos = 0; // fractional step position
    this.running = false;
    this.recording = false;
    this.loops = 0; // completed recording passes
    this.used = new Set();
    this.firstLoopDone = false;
  }
  get stepMs() { return 60000 / this.bpm / 4; }
  get hasLoop() { return this.events.length > 0; }
  get step() { return Math.floor(this.pos) % this.length; }
  get fraction() { return (this.pos % this.length) / this.length; }
  setBpm(b) { this.bpm = Math.max(60, Math.min(160, Math.round(b))); }

  /** Register a live pad hit; returns true when it was captured into the loop. */
  hit(pad) {
    this.used.add(pad);
    if (!this.recording) return false;
    const s = Math.round(this.pos / this.snap) * this.snap;
    const step = ((s % this.length) + this.length) % this.length;
    if (this.events.some((e) => e.step === step && e.pad === pad)) return false;
    this.events.push({ step, pad });
    return true;
  }
  startRecord() {
    this.recording = true;
    if (!this.running || !this.hasLoop) this.pos = 0;
    this.running = true;
  }
  stopRecord() {
    if (!this.recording) return false;
    this.recording = false;
    const captured = this.events.length > 0;
    if (captured) {
      this.loops++;
      this.running = true;
    } else this.running = false;
    return captured;
  }
  toggleRecord() { return this.recording ? this.stopRecord() : this.startRecord(); }
  clear() {
    this.events = [];
    this.recording = false;
    this.running = false;
    this.pos = 0;
  }
  /** Advance the loop clock. Returns { play: pad[], wrapped, finished } (finished = recording pass completed). */
  update(dtMs) {
    const out = { play: [], wrapped: false, finished: false };
    if (!this.running) return out;
    const before = Math.floor(this.pos);
    this.pos += Math.min(dtMs, 250) / this.stepMs;
    const after = Math.floor(this.pos);
    for (let s = before + 1; s <= after; s++) {
      const st = s % this.length;
      if (st === 0) out.wrapped = true;
      for (const e of this.events) if (e.step === st) out.play.push(e.pad);
    }
    if (this.pos >= this.length) this.pos -= this.length;
    if (this.recording && out.wrapped) {
      // one full pass recorded -> auto-stop (soft: loop keeps playing)
      const had = this.events.length > 0;
      this.recording = false;
      if (had) {
        this.loops++;
        out.finished = true;
      } else this.running = false;
    }
    return out;
  }
  get score() { return this.loops + this.used.size; }
}
