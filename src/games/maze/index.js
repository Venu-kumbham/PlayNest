// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = [
    { dir: `N`, dr: -1, dc: 0, opp: `S` },
    { dir: `E`, dr: 0, dc: 1, opp: `W` },
    { dir: `S`, dr: 1, dc: 0, opp: `N` },
    { dir: `W`, dr: 0, dc: -1, opp: `E` },
  ],
  n = class {
    random;
    rows;
    cols;
    cells;
    pr = 0;
    pc = 0;
    gr;
    gc;
    constructor(e, t) {
      ((this.random = e),
        (this.rows = t),
        (this.cols = t),
        (this.cells = this.generate()),
        (this.gr = t - 1),
        (this.gc = t - 1));
    }
    idx(e, t) {
      return e * this.cols + t;
    }
    inBounds(e, t) {
      return e >= 0 && e < this.rows && t >= 0 && t < this.cols;
    }
    generate() {
      let e = [];
      for (let t = 0; t < this.rows * this.cols; t++) e.push({ N: !0, E: !0, S: !0, W: !0 });
      let n = new Set(),
        r = [[0, 0]];
      for (n.add(0); r.length;) {
        let [i, a] = r[r.length - 1],
          o = t.filter((e) => this.inBounds(i + e.dr, a + e.dc) && !n.has(this.idx(i + e.dr, a + e.dc)));
        if (o.length === 0) {
          r.pop();
          continue;
        }
        let s = o[Math.floor(this.random() * o.length)],
          c = i + s.dr,
          l = a + s.dc;
        ((e[this.idx(i, a)][s.dir] = !1),
          (e[this.idx(c, l)][s.opp] = !1),
          n.add(this.idx(c, l)),
          r.push([c, l]));
      }
      return e;
    }
    move(e) {
      if (this.cells[this.idx(this.pr, this.pc)][e]) return { moved: !1, win: !1 };
      let n = t.find((t) => t.dir === e);
      return (
        (this.pr += n.dr),
        (this.pc += n.dc),
        { moved: !0, win: this.pr === this.gr && this.pc === this.gc }
      );
    }
    nextStep() {
      let e = this.idx(this.pr, this.pc),
        n = this.idx(this.gr, this.gc);
      if (e === n) return null;
      let r = new Map(),
        i = new Set([e]),
        a = [[this.pr, this.pc]];
      for (; a.length;) {
        let [e, n] = a.shift();
        if (e === this.gr && n === this.gc) break;
        let o = this.cells[this.idx(e, n)];
        for (let s of t) {
          if (o[s.dir]) continue;
          let t = e + s.dr,
            c = n + s.dc,
            l = this.idx(t, c);
          this.inBounds(t, c) && !i.has(l) && (i.add(l), r.set(l, this.idx(e, n)), a.push([t, c]));
        }
      }
      let o = n;
      if (!r.has(o)) return null;
      for (; r.get(o) !== e;) o = r.get(o);
      return o;
    }
    cellRowCol(e) {
      return { r: Math.floor(e / this.cols), c: e % this.cols };
    }
  },
  r = 8,
  i = class {
    manifest = manifest;
    host;
    container;
    logic;
    grid;
    cellEls = [];
    solved = 0;
    queue = [];
    walker = null;
    drawing = false;
    pts = [];
    lastCell = -1;
    won = false;
    keyHandler = (e) => {
      let t = { ArrowUp: `N`, ArrowDown: `S`, ArrowLeft: `W`, ArrowRight: `E` }[e.key];
      t && (e.preventDefault(), this.tryMove(t));
    };
    init(e) {
      ((this.host = e.host), (this.container = e.container));
    }
    mount() {
      (this.newMaze(),
        this.host.session.setHint(() => this.showHint()),
        this.host.session.registerDisposer(() => this.stopAll()));
    }
    stopAll() {
      document.removeEventListener(`keydown`, this.keyHandler);
      clearInterval(this.walker);
      this.walker = null;
    }
    showHint() {
      let e = this.logic.nextStep();
      if (e == null) return;
      let t = this.cellEls[e];
      t &&
        t.animate(
          [
            { backgroundColor: `rgba(255,212,59,0)` },
            { backgroundColor: `rgba(255,212,59,0.9)` },
            { backgroundColor: `rgba(255,212,59,0)` },
          ],
          { duration: 700, iterations: 3 },
        );
    }
    newMaze() {
      this.stopAll();
      document.addEventListener(`keydown`, this.keyHandler);
      this.queue = [];
      this.won = false;
      this.pts = [];
      this.lastCell = -1;
      this.logic = new n(() => this.host.session.random(), r);
      this.container.innerHTML = ``;
      let wrap = document.createElement(`div`);
      wrap.style.cssText = `position:absolute;inset:0;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:14px;padding:10px;overflow:auto;`;
      // The maze board: draw a path on it with a finger / mouse.
      let board = document.createElement(`div`);
      board.style.cssText = `position:relative;width:min(70vh,92vw,640px);aspect-ratio:1;touch-action:none;flex:none;`;
      this.board = board;
      this.grid = document.createElement(`div`);
      this.grid.style.cssText = `position:absolute;inset:0;display:grid;grid-template-columns:repeat(${r},1fr);background:#fff8;border-radius:10px;`;
      this.cellEls = [];
      for (let e = 0; e < r; e++)
        for (let t = 0; t < r; t++) {
          let n = this.logic.cells[e * r + t],
            i = document.createElement(`div`);
          ((i.style.cssText = `display:flex;align-items:center;justify-content:center;font-size:clamp(1.2rem,4.5vh,2.2rem);border-top:${n.N ? `4px solid #5c4b8a` : `4px solid transparent`};border-right:${n.E ? `4px solid #5c4b8a` : `4px solid transparent`};border-bottom:${n.S ? `4px solid #5c4b8a` : `4px solid transparent`};border-left:${n.W ? `4px solid #5c4b8a` : `4px solid transparent`};transition:background .2s;`),
            this.grid.appendChild(i),
            this.cellEls.push(i));
        }
      let svg = document.createElementNS(`http://www.w3.org/2000/svg`, `svg`);
      svg.setAttribute(`viewBox`, `0 0 100 100`);
      svg.setAttribute(`preserveAspectRatio`, `none`);
      svg.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;`;
      this.line = document.createElementNS(`http://www.w3.org/2000/svg`, `polyline`);
      this.line.setAttribute(`fill`, `none`);
      this.line.setAttribute(`stroke`, `#ff6b9d`);
      this.line.setAttribute(`stroke-width`, `2.4`);
      this.line.setAttribute(`stroke-linecap`, `round`);
      this.line.setAttribute(`stroke-linejoin`, `round`);
      this.line.setAttribute(`opacity`, `0.8`);
      svg.appendChild(this.line);
      board.append(this.grid, svg);
      board.addEventListener(`pointerdown`, (e) => this.penDown(e));
      board.addEventListener(`pointermove`, (e) => this.penMove(e));
      for (let ev of [`pointerup`, `pointercancel`]) board.addEventListener(ev, () => this.penUp());
      // Arrow pad (still available, handy with a keyboard or for tiny moves).
      let pad = document.createElement(`div`);
      pad.style.cssText = `display:grid;grid-template-columns:repeat(3,56px);grid-template-rows:repeat(2,56px);gap:8px;flex:none;`;
      for (let e of [null, { label: `⬆`, dir: `N` }, null, { label: `⬅`, dir: `W` }, { label: `⬇`, dir: `S` }, { label: `➡`, dir: `E` }]) {
        let n = document.createElement(`div`);
        if (e) {
          let t = document.createElement(`button`);
          ((t.textContent = e.label),
            (t.style.cssText = `width:100%;height:100%;font-size:1.5rem;border:none;border-radius:14px;background:#4dabf7;color:#fff;cursor:pointer;box-shadow:0 4px 0 rgba(0,0,0,0.18);`),
            t.addEventListener(`click`, () => this.tryMove(e.dir)),
            n.appendChild(t));
        }
        pad.appendChild(n);
      }
      let tip = document.createElement(`div`);
      tip.style.cssText = `width:100%;text-align:center;font-weight:bold;color:#5c4b8a;order:-1;`;
      tip.textContent = `✏️ Draw a path with your finger from 🧒 to 🏁`;
      wrap.append(tip, board, pad);
      this.container.appendChild(wrap);
      this.paint();
    }
    paint() {
      for (let e of this.cellEls) e.textContent = ``;
      ((this.cellEls[this.logic.gr * r + this.logic.gc].textContent = `🏁`),
        (this.cellEls[this.logic.pr * r + this.logic.pc].textContent = `🧒`));
    }
    cellAt(e) {
      let b = this.board.getBoundingClientRect();
      let x = (e.clientX - b.left) / b.width,
        y = (e.clientY - b.top) / b.height;
      if (x < 0 || y < 0 || x >= 1 || y >= 1) return -1;
      return Math.floor(y * r) * r + Math.floor(x * r);
    }
    penDown(e) {
      e.preventDefault();
      this.drawing = true;
      this.pts = [];
      try { this.board.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      this.penMove(e);
    }
    penMove(e) {
      if (!this.drawing || this.won) return;
      let b = this.board.getBoundingClientRect();
      this.pts.push(`${(((e.clientX - b.left) / b.width) * 100).toFixed(1)},${(((e.clientY - b.top) / b.height) * 100).toFixed(1)}`);
      this.line.setAttribute(`points`, this.pts.join(` `));
      let c = this.cellAt(e);
      if (c < 0 || c === this.lastCell) return;
      this.lastCell = c;
      this.routeTo(c);
    }
    penUp() {
      this.drawing = false;
      this.lastCell = -1;
      setTimeout(() => {
        if (!this.drawing) {
          this.pts = [];
          this.line?.setAttribute(`points`, ``);
        }
      }, 700);
    }
    // Walls can't be crossed: the walker follows the shortest open route to wherever you draw.
    routeTo(target) {
      let from = this.queue.length ? this.queue[this.queue.length - 1] : this.logic.pr * r + this.logic.pc;
      if (from === target) return;
      let path = this.pathBetween(from, target);
      if (!path || path.length > 6) return; // ignore wild jumps
      this.queue.push(...path);
      this.startWalker();
    }
    pathBetween(a, b) {
      let prev = new Map([[a, -1]]),
        q = [a];
      for (let h = 0; h < q.length; h++) {
        let cur = q[h];
        if (cur === b) break;
        let cr = Math.floor(cur / r),
          cc = cur % r,
          cell = this.logic.cells[cur];
        for (let d of t) {
          if (cell[d.dir]) continue;
          let nr = cr + d.dr,
            nc = cc + d.dc,
            ni = nr * r + nc;
          if (this.logic.inBounds(nr, nc) && !prev.has(ni)) (prev.set(ni, cur), q.push(ni));
        }
      }
      if (!prev.has(b)) return null;
      let out = [];
      for (let c = b; c !== a; c = prev.get(c)) out.unshift(c);
      return out;
    }
    startWalker() {
      if (this.walker) return;
      this.walker = setInterval(() => {
        if (!this.queue.length) {
          clearInterval(this.walker);
          this.walker = null;
          return;
        }
        let next = this.queue.shift(),
          dr = Math.floor(next / r) - this.logic.pr,
          dc = (next % r) - this.logic.pc,
          dir = t.find((x) => x.dr === dr && x.dc === dc)?.dir;
        dir ? this.tryMove(dir) : (this.queue = []);
      }, 120);
    }
    tryMove(e) {
      if (this.won) return;
      let m = this.logic.move(e);
      if (!m.moved) {
        this.host.audio.tone(160, 120);
        return;
      }
      this.host.audio.tone(440 + Math.random() * 120, 70);
      this.cellEls[this.logic.pr * r + this.logic.pc].style.background = `rgba(255,107,157,0.22)`;
      this.paint();
      if (m.win) {
        this.won = true;
        this.queue = [];
        this.solved += 1;
        this.host.session.reportScore(this.solved);
        this.host.session.reportWin(`You found the way out!`);
        setTimeout(() => !this.dead && this.newMaze(), 1500);
      }
    }
    destroy() {
      ((this.dead = true), this.stopAll(), (this.container.innerHTML = ``));
    }
  },
  a = { manifest, create: () => new i() };
export { a as default };
