// Pure bubble-shooter logic (no DOM). Units: bubble diameter = 1, rows are sqrt(3)/2 apart.
export const ROW_H = Math.sqrt(3) / 2;
export const PALS = ['🐶', '🐱', '🐰', '🐼', '🐸', '🦊', '🐵', '🐥'];

export function configFor(age) {
  if (age <= 4) return { cols: 6, colors: 3, rows: 3, maxRows: 11, period: 8, palEvery: 4 };
  if (age <= 8) return { cols: 8, colors: 4, rows: 4, maxRows: 12, period: 5, palEvery: 5 };
  return { cols: 9, colors: 5, rows: 5, maxRows: 12, period: 4, palEvery: 6 };
}

export class BubbleLogic {
  constructor(random, age = 6) {
    this.random = random;
    this.age = age;
    this.cfg = configFor(age);
    this.cols = this.cfg.cols;
    this.maxRows = this.cfg.maxRows;
    this.W = this.cols;
    this.par = 0;
    this.grid = [];
    this.level = 1;
    this.score = 0;
    this.rescued = 0;
    this.misses = 0;
    this.shots = 0;
    this.shooter = { x: this.W / 2, y: 0.5 + this.maxRows * ROW_H + 0.4 };
    this.fillLevel();
    this.current = this.randomColor();
    this.next = this.randomColor();
  }

  // ---- geometry ----
  rowLen(r) { return (r + this.par) % 2 === 0 ? this.cols : this.cols - 1; }
  pos(r, c) { return { x: c + 0.5 + ((r + this.par) % 2 ? 0.5 : 0), y: 0.5 + r * ROW_H }; }
  valid(r, c) { return r >= 0 && r <= this.maxRows && c >= 0 && c < this.rowLen(r); }
  get(r, c) { return this.valid(r, c) ? this.grid[r]?.[c] ?? null : null; }
  ensureRow(r) { while (this.grid.length <= r) this.grid.push(new Array(this.rowLen(this.grid.length)).fill(null)); }
  neighbors(r, c) {
    const odd = (r + this.par) % 2 === 1;
    const out = [[r, c - 1], [r, c + 1]];
    for (const dr of [-1, 1]) {
      if (odd) out.push([r + dr, c], [r + dr, c + 1]);
      else out.push([r + dr, c - 1], [r + dr, c]);
    }
    return out.filter(([a, b]) => this.valid(a, b));
  }
  get count() { let n = 0; for (const row of this.grid) for (const b of row) if (b) n++; return n; }
  get lowestRow() { for (let r = this.grid.length - 1; r >= 0; r--) if (this.grid[r].some(Boolean)) return r; return -1; }

  // ---- filling ----
  fillLevel() {
    const { rows, colors, palEvery } = this.cfg;
    const n = Math.min(colors, 3 + Math.floor((this.level - 1) / 2) + (this.age <= 4 ? 0 : 0));
    this.nColors = Math.max(3, Math.min(colors, n));
    this.grid = [];
    this.par = 0;
    const nr = Math.min(rows + Math.floor((this.level - 1) / 2), rows + 3);
    for (let r = 0; r < nr; r++) this.grid.push(this.makeRow(r, palEvery));
    this.ensurePals();
  }
  makeRow(r, palEvery = this.cfg.palEvery) {
    const row = [];
    for (let c = 0; c < this.rowLen(r); c++) row.push(this.makeBubble(palEvery));
    return row;
  }
  makeBubble(palEvery = this.cfg.palEvery) {
    const color = Math.floor(this.random() * this.nColors);
    const pal = this.random() < 1 / palEvery ? Math.floor(this.random() * PALS.length) : -1;
    return { color, pal };
  }
  ensurePals() {
    let n = 0;
    for (const row of this.grid) for (const b of row) if (b.pal >= 0) n++;
    for (let tries = 0; n < 2 && tries < 20; tries++) {
      const r = Math.floor(this.random() * this.grid.length);
      const c = Math.floor(this.random() * this.grid[r].length);
      if (this.grid[r][c] && this.grid[r][c].pal < 0) { this.grid[r][c].pal = Math.floor(this.random() * PALS.length); n++; }
    }
  }
  colorsInPlay() {
    const s = new Set();
    for (const row of this.grid) for (const b of row) if (b) s.add(b.color);
    return [...s];
  }
  randomColor() {
    const cs = this.colorsInPlay();
    if (!cs.length) return Math.floor(this.random() * this.nColors);
    return cs[Math.floor(this.random() * cs.length)];
  }
  swap() { [this.current, this.next] = [this.next, this.current]; }

  // ---- aiming ----
  clampAngle(a) { // radians from +x, upward is -PI/2; keep between ~12deg and 168deg above horizontal
    const lo = -Math.PI + 0.2, hi = -0.2;
    if (!Number.isFinite(a)) return -Math.PI / 2;
    return Math.max(lo, Math.min(hi, a));
  }
  /** Non-mutating ray trace. Returns polyline pts, resting position and the target cell. */
  trace(angle) {
    const a = this.clampAngle(angle);
    let x = this.shooter.x, y = this.shooter.y;
    let dx = Math.cos(a), dy = Math.sin(a);
    const step = 0.12;
    const pts = [[x, y]];
    const lastRow = Math.min(this.grid.length - 1, this.maxRows);
    for (let i = 0; i < 1400; i++) {
      x += dx * step; y += dy * step;
      if (x < 0.5) { x = 0.5 + (0.5 - x); dx = -dx; pts.push([x, y]); }
      else if (x > this.W - 0.5) { x = this.W - 0.5 - (x - (this.W - 0.5)); dx = -dx; pts.push([x, y]); }
      if (y <= 0.5) { y = 0.5; break; }
      if (this.hits(x, y, lastRow)) break;
    }
    pts.push([x, y]);
    const cell = this.snap(x, y);
    return { pts, x, y, cell };
  }
  hits(x, y, lastRow) {
    const r0 = Math.max(0, Math.floor((y - 0.5) / ROW_H) - 1);
    for (let r = r0; r <= Math.min(lastRow, r0 + 3); r++) {
      const row = this.grid[r];
      if (!row) continue;
      for (let c = 0; c < row.length; c++) {
        if (!row[c]) continue;
        const p = this.pos(r, c);
        const ddx = p.x - x, ddy = p.y - y;
        if (ddx * ddx + ddy * ddy < 0.86) return true;
      }
    }
    return false;
  }
  snap(x, y) {
    let best = null, bd = Infinity;
    const r0 = Math.max(0, Math.round((y - 0.5) / ROW_H));
    for (let r = Math.max(0, r0 - 2); r <= Math.min(this.maxRows, r0 + 2); r++) {
      for (let c = 0; c < this.rowLen(r); c++) {
        if (this.get(r, c)) continue;
        const p = this.pos(r, c);
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < bd) { bd = d; best = { r, c }; }
      }
    }
    if (!best) { // fallback: any empty cell
      for (let r = 0; r <= this.maxRows && !best; r++) for (let c = 0; c < this.rowLen(r); c++) if (!this.get(r, c)) { best = { r, c }; break; }
    }
    return best;
  }

  // ---- shooting ----
  /** Fire the current bubble. Returns { path, cell, color, events[] }. */
  shoot(angle) {
    const t = this.trace(angle);
    const color = this.current;
    const { r, c } = t.cell;
    this.ensureRow(r);
    this.grid[r][c] = { color, pal: -1 };
    this.shots++;
    const events = [];
    const group = this.flood(r, c);
    let popped = 0;
    if (group.length >= 3) {
      popped = group.length;
      this.removeCells(group, events, 'pop');
      const loose = this.floating();
      if (loose.length) this.removeCells(loose, events, 'drop');
      this.misses = 0;
    } else {
      this.misses++;
    }
    this.trim();
    if (this.count === 0) {
      events.push({ type: 'level', level: this.level });
      this.level++;
      this.misses = 0;
      this.fillLevel();
    } else if (popped === 0 && this.misses >= this.cfg.period) {
      this.misses = 0;
      this.addRow();
      events.push({ type: 'row' });
    }
    if (this.lowestRow >= this.maxRows - 1) this.tidy(events);
    this.current = this.next;
    this.next = this.randomColor();
    if (!this.colorsInPlay().includes(this.current)) this.current = this.randomColor();
    return { path: t.pts, cell: t.cell, color, events };
  }
  flood(r, c) {
    const col = this.get(r, c)?.color;
    const seen = new Set([r * 100 + c]);
    const out = [];
    const stack = [[r, c]];
    while (stack.length) {
      const [a, b] = stack.pop();
      out.push([a, b]);
      for (const [na, nb] of this.neighbors(a, b)) {
        const k = na * 100 + nb;
        if (seen.has(k)) continue;
        const nbub = this.get(na, nb);
        if (nbub && nbub.color === col) { seen.add(k); stack.push([na, nb]); }
      }
    }
    return out;
  }
  floating() {
    const seen = new Set();
    const stack = [];
    for (let c = 0; c < (this.grid[0]?.length || 0); c++) if (this.grid[0][c]) { seen.add(c); stack.push([0, c]); }
    while (stack.length) {
      const [a, b] = stack.pop();
      for (const [na, nb] of this.neighbors(a, b)) {
        const k = na * 100 + nb;
        if (!seen.has(k) && this.get(na, nb)) { seen.add(k); stack.push([na, nb]); }
      }
    }
    const out = [];
    for (let r = 0; r < this.grid.length; r++) for (let c = 0; c < this.grid[r].length; c++) if (this.grid[r][c] && !seen.has(r * 100 + c)) out.push([r, c]);
    return out;
  }
  removeCells(cells, events, kind) {
    const mult = Math.min(5, 1 + Math.floor(events.filter((e) => e.type === 'pop' || e.type === 'drop').length / 3));
    cells.forEach(([r, c], i) => {
      const b = this.grid[r][c];
      if (!b) return;
      this.grid[r][c] = null;
      const pts = (kind === 'pop' ? 10 : 20) * mult;
      this.score += pts;
      const p = this.pos(r, c);
      events.push({ type: kind, r, c, x: p.x, y: p.y, color: b.color, pal: b.pal, points: pts, index: i });
      if (b.pal >= 0) {
        this.rescued++;
        this.score += 50;
        events.push({ type: 'rescue', x: p.x, y: p.y, pal: b.pal, points: 50 });
      }
    });
  }
  trim() { while (this.grid.length && !this.grid[this.grid.length - 1].some(Boolean)) this.grid.pop(); }
  addRow() {
    this.par ^= 1;
    this.grid.unshift(this.makeRow(0));
    // lengths of existing rows must match new parity (row index shifted by one, parity flipped: unchanged)
  }
  /** Gentle reset when the stack gets too low: everyone is rescued, nothing is lost. */
  tidy(events) {
    const all = [];
    for (let r = 0; r < this.grid.length; r++) for (let c = 0; c < this.grid[r].length; c++) if (this.grid[r][c]) all.push([r, c]);
    const before = this.score;
    this.removeCells(all, events, 'drop');
    this.score = before + all.length * 5 + events.filter((e) => e.type === 'rescue').length * 50; // modest: tidy is not a score exploit
    events.push({ type: 'tidy' });
    this.grid = [];
    this.par = 0;
    this.fillLevel();
  }
}

/** Test/bot helper: pick the angle (scan) that pops the most; fallback random. */
export function botAngle(game, random) {
  let best = null, bestScore = -1;
  for (let i = 0; i < 40; i++) {
    const a = game.clampAngle(-Math.PI + 0.2 + (i / 39) * (Math.PI - 0.4));
    const t = game.trace(a);
    const col = game.current;
    // score = same-colour neighbours at the landing cell
    let n = 0;
    for (const [nr, nc] of game.neighbors(t.cell.r, t.cell.c)) if (game.get(nr, nc)?.color === col) n++;
    if (n > bestScore) { bestScore = n; best = a; }
  }
  return best ?? game.clampAngle(-Math.PI + 0.2 + random() * (Math.PI - 0.4));
}
