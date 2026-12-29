// Pure logic for Tower Stack Bounce. World is 100 units wide; blocks are centred at x with width w.
export const WORLD = 100;

export function configFor(age) {
  const a = Number.isFinite(age) ? age : 6;
  if (a <= 4) return { baseW: 44, tol: 4, periodMs: 3600, minW: 5 };
  if (a <= 7) return { baseW: 34, tol: 2.8, periodMs: 2800, minW: 4 };
  return { baseW: 28, tol: 2, periodMs: 2300, minW: 3 };
}

const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

export class TowerLogic {
  constructor(random = Math.random, age = 6) {
    this.random = random;
    this.age = age;
    this.cfg = configFor(age);
    this.best = 0;          // best tower score
    this.bestHeight = 0;    // best tower height (blocks above base)
    this.towers = 0;        // towers finished (missed)
    this.totalPerfects = 0;
    this.phase = 0;
    this.restart();
  }

  restart() {
    this.blocks = [{ x: WORLD / 2, w: this.cfg.baseW }];
    this.score = 0;
    this.combo = 0;
    this.bestCombo = this.bestCombo || 0;
    this.phase = this.random() * Math.PI * 2;
  }

  get height() { return this.blocks.length - 1; }
  get top() { return this.blocks[this.blocks.length - 1]; }
  get width() { return this.top.w; }
  get periodMs() { return this.cfg.periodMs * Math.max(0.55, 1 - 0.012 * this.height); }
  get amp() { return Math.max(0, WORLD / 2 - this.width / 2); }
  /** Centre x of the swinging block. */
  get x() { return WORLD / 2 + this.amp * Math.sin(this.phase); }

  update(dtMs) {
    const dt = Math.min(50, Math.max(0, num(dtMs)));
    this.phase = (this.phase + (dt / this.periodMs) * Math.PI * 2) % (Math.PI * 2);
  }

  drop() { return this.dropAt(this.x); }

  /** Resolve a drop with the block centred at x (separate so a bot can aim). */
  dropAt(xIn) {
    const x = Math.min(WORLD, Math.max(0, num(xIn, WORLD / 2)));
    const top = this.top;
    const w = top.w;
    const dx = x - top.x;
    const adx = Math.abs(dx);
    const overlap = w - adx;
    if (adx <= this.cfg.tol) {
      this.combo++;
      this.totalPerfects++;
      if (this.combo > this.bestCombo) this.bestCombo = this.combo;
      const nw = this.combo >= 3 ? Math.min(this.cfg.baseW, w + 1.5) : w;
      const block = { x: top.x, w: nw };
      this.blocks.push(block);
      const points = 2 + Math.min(this.combo - 1, 4);
      this.score += points;
      this.noteBest();
      return { type: 'perfect', block, points, combo: this.combo, cut: null };
    }
    if (overlap < 1.5) {
      const ev = { type: 'miss', finalHeight: this.height, finalScore: this.score, x, w, topX: top.x };
      this.towers++;
      this.noteBest();
      this.restart();
      return ev;
    }
    this.combo = 0;
    const left = Math.max(x - w / 2, top.x - w / 2);
    const right = Math.min(x + w / 2, top.x + w / 2);
    let nw = right - left;
    const cx = (left + right) / 2;
    nw = Math.max(this.cfg.minW, nw);
    const block = { x: cx, w: nw };
    // trimmed piece: lies outside the overlap on the side we overhang
    const side = dx > 0 ? 1 : -1;
    const cutW = Math.max(0, w - overlap);
    const cutX = dx > 0 ? right + cutW / 2 : left - cutW / 2;
    this.blocks.push(block);
    this.score += 1;
    this.noteBest();
    return { type: 'good', block, points: 1, combo: 0, cut: { x: cutX, w: cutW, side } };
  }

  noteBest() {
    if (this.score > this.best) this.best = this.score;
    if (this.height > this.bestHeight) this.bestHeight = this.height;
  }
}
