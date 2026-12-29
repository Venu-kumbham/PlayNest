// Lantern Match pure logic (swap-adjacent match-3). No DOM. Random is injected.
export const COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
export const HEX = { red: '#ff5d73', orange: '#ffa94d', yellow: '#ffd43b', green: '#51cf66', blue: '#4dabf7', purple: '#a368f0' };

export const sizeForAge = (age) => (age <= 5 ? 5 : age <= 7 ? 6 : age <= 9 ? 7 : 8);
export const colorsForAge = (age) => (age <= 5 ? 4 : age <= 7 ? 5 : 6);

export class LanternLogic {
  constructor(random = Math.random, age = 6) {
    this.random = random;
    this.age = age;
    this.size = sizeForAge(age);
    this.colorCount = colorsForAge(age);
    this.level = 1;
    this.score = 0;
    this.collected = 0;
    this.moves = 0;
    this.nextId = 1;
    this.fillInitial();
    this.newGoal();
  }

  /** Score used for stars: small boards cascade more, so they are scaled down. */
  get starScore() { return Math.round(this.score * (this.size <= 5 ? 0.55 : 1)); }

  cell(color, special = null) { return { id: this.nextId++, color, special }; }
  rndColor() { return Math.min(this.colorCount - 1, Math.floor(this.random() * this.colorCount)); }
  newGoal() {
    const base = this.age <= 5 ? 6 : 8;
    this.goal = { color: this.rndColor(), need: Math.min(20, base + this.level * 2) };
    this.collected = 0;
  }

  fillInitial() {
    const n = this.size;
    for (let attempt = 0; attempt < 60; attempt++) {
      const g = Array.from({ length: n }, () => Array(n).fill(null));
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          let col, guard = 0;
          do {
            col = this.rndColor();
            guard++;
          } while (guard < 20 && (
            (c >= 2 && g[r][c - 1].color === col && g[r][c - 2].color === col) ||
            (r >= 2 && g[r - 1][c].color === col && g[r - 2][c].color === col)));
          g[r][c] = this.cell(col);
        }
      }
      this.grid = g;
      if (this.findRuns().length === 0 && this.hasMove()) return;
    }
  }

  inb(r, c) { return r >= 0 && c >= 0 && r < this.size && c < this.size; }

  /** All runs (>=3) as {cells:[[r,c]..], horizontal}. */
  findRuns() {
    const g = this.grid, n = this.size, runs = [];
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        const col = g[r][c]?.color;
        let e = c + 1;
        while (col != null && e < n && g[r][e]?.color === col) e++;
        if (col != null && e - c >= 3) runs.push({ horizontal: true, cells: Array.from({ length: e - c }, (_, i) => [r, c + i]) });
        c = e;
      }
    }
    for (let c = 0; c < n; c++) {
      let r = 0;
      while (r < n) {
        const col = g[r][c]?.color;
        let e = r + 1;
        while (col != null && e < n && g[e][c]?.color === col) e++;
        if (col != null && e - r >= 3) runs.push({ horizontal: false, cells: Array.from({ length: e - r }, (_, i) => [r + i, c]) });
        r = e;
      }
    }
    return runs;
  }

  isRainbow(r, c) { return this.grid[r][c]?.special === 'rainbow'; }

  /** Would swapping these adjacent cells be accepted? */
  validSwap(r1, c1, r2, c2) {
    if (!this.inb(r1, c1) || !this.inb(r2, c2)) return false;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
    if (this.isRainbow(r1, c1) || this.isRainbow(r2, c2)) return true;
    const g = this.grid;
    [g[r1][c1], g[r2][c2]] = [g[r2][c2], g[r1][c1]];
    const ok = this.findRuns().length > 0;
    [g[r1][c1], g[r2][c2]] = [g[r2][c2], g[r1][c1]];
    return ok;
  }

  *swaps() {
    const n = this.size;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (c + 1 < n) yield [r, c, r, c + 1];
      if (r + 1 < n) yield [r, c, r + 1, c];
    }
  }
  hasMove() { for (const s of this.swaps()) if (this.validSwap(...s)) return true; return false; }
  /** A valid swap to highlight, or null. */
  hint() {
    let best = null, bestScore = -1;
    for (const s of this.swaps()) {
      const sc = this.swapValue(...s);
      if (sc > bestScore) { bestScore = sc; best = s; }
    }
    return bestScore > 0 ? { a: [best[0], best[1]], b: [best[2], best[3]] } : null;
  }
  /** Number of cells the swap would clear immediately (0 = invalid). */
  swapValue(r1, c1, r2, c2) {
    if (!this.validSwap(r1, c1, r2, c2)) return 0;
    if (this.isRainbow(r1, c1) || this.isRainbow(r2, c2)) return 30;
    const g = this.grid;
    [g[r1][c1], g[r2][c2]] = [g[r2][c2], g[r1][c1]];
    const set = new Set();
    for (const run of this.findRuns()) for (const [r, c] of run.cells) set.add(r * 100 + c);
    [g[r1][c1], g[r2][c2]] = [g[r2][c2], g[r1][c1]];
    return set.size;
  }

  snapshot() { return this.grid.map((row) => row.map((x) => ({ id: x.id, color: x.color, special: x.special }))); }

  /** Add the cross of line specials (chained) and return the expanded set. */
  expand(set) {
    const queue = [...set];
    const n = this.size;
    while (queue.length) {
      const k = queue.pop();
      const r = Math.floor(k / 100), c = k % 100;
      if (this.grid[r][c]?.special === 'line') {
        for (let i = 0; i < n; i++) {
          for (const kk of [r * 100 + i, i * 100 + c]) if (!set.has(kk)) { set.add(kk); queue.push(kk); }
        }
      }
    }
    return set;
  }

  /**
   * Try a swap. Returns {ok:false} or {ok:true, steps, gained, goalDone, shuffled, shuffleSnapshot}.
   * steps[i] = {depth, cleared:[{id,r,c,color,special}], created:[{id,r,c,special}], after: snapshot}
   */
  swap(r1, c1, r2, c2) {
    if (!this.validSwap(r1, c1, r2, c2)) return { ok: false };
    const g = this.grid;
    const rb1 = this.isRainbow(r1, c1), rb2 = this.isRainbow(r2, c2);
    let initial = null;
    const pref = new Set([r1 * 100 + c1, r2 * 100 + c2]);
    if (rb1 || rb2) {
      const set = new Set([r1 * 100 + c1, r2 * 100 + c2]);
      const other = rb1 ? g[r2][c2] : g[r1][c1];
      const bothRb = rb1 && rb2;
      for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
        if (bothRb || (other.color != null && g[r][c].color === other.color)) set.add(r * 100 + c);
      }
      initial = set;
    } else {
      [g[r1][c1], g[r2][c2]] = [g[r2][c2], g[r1][c1]];
    }
    this.moves++;
    const before = this.score;
    const steps = [];
    const tally = {};
    let depth = 0;
    for (;;) {
      let clear, created = [];
      if (initial) { clear = this.expand(initial); initial = null; }
      else {
        const runs = this.findRuns();
        if (!runs.length) break;
        clear = new Set();
        const specials = [];
        for (const run of runs) {
          for (const [r, c] of run.cells) clear.add(r * 100 + c);
          if (run.cells.length >= 4) {
            const at = run.cells.find(([r, c]) => depth === 0 && pref.has(r * 100 + c)) || run.cells[Math.floor(run.cells.length / 2)];
            specials.push({ r: at[0], c: at[1], kind: run.cells.length >= 5 ? 'rainbow' : 'line' });
          }
        }
        this.expand(clear);
        for (const s of specials) {
          clear.delete(s.r * 100 + s.c);
          const old = g[s.r][s.c];
          const nc = { id: old.id, color: s.kind === 'rainbow' ? null : old.color, special: s.kind };
          g[s.r][s.c] = nc;
          created.push({ id: nc.id, r: s.r, c: s.c, special: s.kind });
        }
      }
      depth++;
      const cleared = [];
      for (const k of clear) {
        const r = Math.floor(k / 100), c = k % 100;
        const x = g[r][c];
        cleared.push({ id: x.id, r, c, color: x.color, special: x.special });
        if (x.color != null) tally[x.color] = (tally[x.color] || 0) + 1;
        this.score += 10 * depth;
        g[r][c] = null;
      }
      // gravity + refill
      for (let c = 0; c < this.size; c++) {
        const col = [];
        for (let r = this.size - 1; r >= 0; r--) if (g[r][c]) col.push(g[r][c]);
        while (col.length < this.size) col.push(this.cell(this.rndColor()));
        for (let r = this.size - 1, i = 0; r >= 0; r--, i++) g[r][c] = col[i];
      }
      steps.push({ depth, cleared, created, after: this.snapshot() });
      if (depth > 40) break;
    }
    this.collected += tally[this.goal.color] || 0;
    let goalDone = false;
    if (this.collected >= this.goal.need) {
      goalDone = true;
      this.score += 100;
      this.level++;
      this.newGoal();
    }
    const res = { ok: true, steps, gained: this.score - before, goalDone, shuffled: false };
    if (!this.hasMove()) { this.shuffle(); res.shuffled = true; res.shuffleSnapshot = this.snapshot(); }
    return res;
  }

  /** Soft shuffle: rearrange existing lanterns so there are no matches and at least one move. */
  shuffle() {
    const n = this.size;
    const cells = this.grid.flat();
    for (let attempt = 0; attempt < 200; attempt++) {
      for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]];
      }
      this.grid = Array.from({ length: n }, (_, r) => cells.slice(r * n, r * n + n));
      if (this.findRuns().length === 0 && this.hasMove()) return true;
    }
    // fallback: brand-new colours (always terminates via fillInitial's retries)
    this.fillInitial();
    return false;
  }

  /** Greedy bot for tests: best immediate swap (goal colour preferred). Returns false if none. */
  botMove() {
    let best = null, bestV = 0;
    for (const s of this.swaps()) {
      let v = this.swapValue(...s);
      if (v && this.grid[s[0]][s[1]].color === this.goal.color) v += 2;
      if (v > bestV) { bestV = v; best = s; }
    }
    if (!best) return false;
    return this.swap(...best).ok;
  }
}
