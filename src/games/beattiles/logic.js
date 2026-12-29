// Pure Beat Tiles logic: no DOM, time advances only through update(dtMs).

// melody = [scaleDegree, beats]
export const SONGS = {
  twinkle: {
    id: 'twinkle', title: 'Twinkle Twinkle', icon: '⭐', scale: 'major', root: 60,
    melody: [[0, 1], [0, 1], [4, 1], [4, 1], [5, 1], [5, 1], [4, 2], [3, 1], [3, 1], [2, 1], [2, 1], [1, 1], [1, 1], [0, 2]],
  },
  ode: {
    id: 'ode', title: 'Ode to Joy', icon: '🎻', scale: 'major', root: 60,
    melody: [[2, 1], [2, 1], [3, 1], [4, 1], [4, 1], [3, 1], [2, 1], [1, 1], [0, 1], [0, 1], [1, 1], [2, 1], [2, 1.5], [1, 0.5], [1, 2]],
  },
  nest: {
    id: 'nest', title: 'Nest Beat', icon: '🪺', scale: 'pentatonic', root: 60,
    melody: [[0, 1], [2, 1], [4, 1], [7, 1], [4, 1], [2, 1], [5, 1], [4, 1], [2, 1], [0, 1], [2, 1], [4, 1], [5, 1], [7, 1], [9, 1], [7, 2]],
  },
};
export const SONG_IDS = Object.keys(SONGS);
export const REF_NOTES = 32; // star thresholds in the manifest are for a 32-note song

export const laneCountFor = (age) => (age <= 4 ? 2 : age <= 7 ? 3 : 4);
export const bpmFor = (age) => (age <= 4 ? 60 : age <= 7 ? 80 : 110);

export class BeatLogic {
  constructor(random, age = 6, songId = 'nest') {
    this.random = random;
    this.age = age;
    this.song = SONGS[songId] || SONGS.nest;
    this.lanes = laneCountFor(age);
    this.bpm = bpmFor(age);
    this.beatMs = 60000 / this.bpm;
    this.leadIn = 2200;
    this.fallMs = age <= 4 ? 2200 : 1700;
    const wide = age <= 4 ? 1.6 : age <= 7 ? 1.25 : 1;
    this.perfectMs = 85 * wide;
    this.goodMs = 190 * wide;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.perfects = 0;
    this.goods = 0;
    this.misses = 0;
    this.notes = [];
    let t = this.leadIn;
    let lastLane = -1;
    const twins = this.age >= 8;
    this.song.melody.forEach(([deg, beats], i) => {
      let lane = Math.floor(this.random() * this.lanes);
      if (lane === lastLane && this.lanes > 1 && this.random() < 0.6) lane = (lane + 1) % this.lanes;
      lastLane = lane;
      this.notes.push({ id: this.notes.length, t, lane, deg, state: 'falling', judge: null, silent: false });
      if (twins && i % 4 === 3 && i < this.song.melody.length - 1 && this.random() < 0.6) {
        const l2 = (lane + 1 + Math.floor(this.random() * (this.lanes - 1))) % this.lanes;
        this.notes.push({ id: this.notes.length, t, lane: l2, deg, state: 'falling', judge: null, silent: true });
      }
      t += beats * this.beatMs;
    });
    this.endTime = t;
  }

  get total() { return this.notes.length; }
  get multiplier() { return Math.min(4, 1 + Math.floor(this.combo / 8)); }
  get resolved() { return this.notes.every((n) => n.state !== 'falling'); }
  get done() { return this.resolved; }
  get progress() { return this.notes.length ? this.notes.filter((n) => n.state !== 'falling').length / this.notes.length : 1; }
  nextNote(lane = -1) {
    return this.notes.find((n) => n.state === 'falling' && (lane < 0 || n.lane === lane)) || null;
  }
  /** star thresholds scaled by note count */
  starThresholds(stars = [300, 900, 1800]) {
    const k = this.total / REF_NOTES;
    return stars.map((s) => Math.max(1, Math.round(s * k)));
  }
  starsEarned(stars) {
    return this.starThresholds(stars).filter((s) => this.score >= s).length;
  }

  /** Advance the clock. Returns [{type:'miss', note}]. */
  update(dtMs) {
    const ev = [];
    this.time += dtMs;
    for (const n of this.notes) {
      if (n.state === 'falling' && this.time > n.t + this.goodMs) {
        n.state = 'missed';
        n.judge = 'miss';
        this.misses++;
        this.combo = 0;
        ev.push({ type: 'miss', note: n });
      }
    }
    return ev;
  }

  /** Player taps a lane. Returns { judge, note, points } or null if nothing was in the window (no penalty). */
  tap(lane) {
    let best = null;
    let bestD = Infinity;
    for (const n of this.notes) {
      if (n.state !== 'falling' || n.lane !== lane) continue;
      const d = Math.abs(n.t - this.time);
      if (d <= this.goodMs && d < bestD) { best = n; bestD = d; }
    }
    if (!best) return null;
    const perfect = bestD <= this.perfectMs;
    best.state = 'hit';
    best.judge = perfect ? 'perfect' : 'good';
    if (perfect) this.perfects++; else this.goods++;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const points = (perfect ? 100 : 60) * this.multiplier;
    this.score += points;
    return { judge: best.judge, note: best, points };
  }
}
