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
    keyHandler = (e) => {
      let t = { ArrowUp: `N`, ArrowDown: `S`, ArrowLeft: `W`, ArrowRight: `E` }[e.key];
      t && (e.preventDefault(), this.tryMove(t));
    };
    init(e) {
      ((this.host = e.host), (this.container = e.container));
    }
    mount() {
      (this.newMaze(),
        document.addEventListener(`keydown`, this.keyHandler),
        this.host.session.setHint(() => this.showHint()),
        this.host.session.registerDisposer(() => document.removeEventListener(`keydown`, this.keyHandler)));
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
      ((this.logic = new n(() => this.host.session.random(), r)), (this.container.innerHTML = ``));
      let e = document.createElement(`div`);
      ((e.style.cssText = `display:flex;flex-direction:column;align-items:center;gap:14px;padding:14px;`),
        (this.grid = document.createElement(`div`)),
        (this.grid.style.cssText = `display:grid;grid-template-columns:repeat(${r},1fr);width:min(70vh,90vw);aspect-ratio:1;`),
        (this.cellEls = []));
      for (let e = 0; e < r; e++)
        for (let t = 0; t < r; t++) {
          let n = this.logic.cells[e * r + t],
            i = document.createElement(`div`);
          ((i.style.cssText = `display:flex;align-items:center;justify-content:center;font-size:1.3rem;border-top:${n.N ? `4px solid #5c4b8a` : `4px solid transparent`};border-right:${n.E ? `4px solid #5c4b8a` : `4px solid transparent`};border-bottom:${n.S ? `4px solid #5c4b8a` : `4px solid transparent`};border-left:${n.W ? `4px solid #5c4b8a` : `4px solid transparent`};`),
            this.grid.appendChild(i),
            this.cellEls.push(i));
        }
      let t = document.createElement(`div`);
      t.style.cssText = `display:grid;grid-template-columns:repeat(3,60px);grid-template-rows:repeat(2,60px);gap:8px;`;
      for (let e of [
        null,
        { label: `⬆`, dir: `N` },
        null,
        { label: `⬅`, dir: `W` },
        { label: `⬇`, dir: `S` },
        { label: `➡`, dir: `E` },
      ]) {
        let n = document.createElement(`div`);
        if (e) {
          let t = document.createElement(`button`);
          ((t.textContent = e.label),
            (t.style.cssText = `width:100%;height:100%;font-size:1.6rem;border:none;border-radius:14px;background:#4dabf7;color:#fff;cursor:pointer;box-shadow:0 4px 0 rgba(0,0,0,0.18);`),
            t.addEventListener(`click`, () => this.tryMove(e.dir)),
            n.appendChild(t));
        }
        t.appendChild(n);
      }
      (e.append(this.grid, t), this.container.appendChild(e), this.paint());
    }
    paint() {
      for (let e of this.cellEls) e.textContent = ``;
      ((this.cellEls[this.logic.gr * r + this.logic.gc].textContent = `🏁`),
        (this.cellEls[this.logic.pr * r + this.logic.pc].textContent = `🧒`));
    }
    tryMove(e) {
      let t = this.logic.move(e);
      if (!t.moved) {
        this.host.audio.tone(160, 120);
        return;
      }
      (this.host.audio.tone(440, 70),
        this.paint(),
        t.win &&
          ((this.solved += 1),
          this.host.session.reportScore(this.solved),
          this.host.session.reportWin(`You found the way out!`),
          setTimeout(() => this.newMaze(), 1500)));
    }
    destroy() {
      (document.removeEventListener(`keydown`, this.keyHandler), (this.container.innerHTML = ``));
    }
  },
  a = { manifest, create: () => new i() };
export { a as default };
