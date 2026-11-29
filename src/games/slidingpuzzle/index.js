// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = class {
    random;
    n;
    tiles;
    constructor(e, t) {
      ((this.random = e), (this.n = t), (this.tiles = this.makeSolved()), this.shuffle());
    }
    makeSolved() {
      let e = [];
      for (let t = 1; t < this.n * this.n; t++) e.push(t);
      return (e.push(0), e);
    }
    reset() {
      this.tiles = this.makeSolved();
    }
    isSolved() {
      for (let e = 0; e < this.n * this.n - 1; e++) if (this.tiles[e] !== e + 1) return !1;
      return this.tiles[this.n * this.n - 1] === 0;
    }
    neighborsOf(e) {
      let t = Math.floor(e / this.n),
        n = e % this.n,
        r = [];
      return (
        t > 0 && r.push(e - this.n),
        t < this.n - 1 && r.push(e + this.n),
        n > 0 && r.push(e - 1),
        n < this.n - 1 && r.push(e + 1),
        r
      );
    }
    canMove(e) {
      return this.neighborsOf(e).includes(this.tiles.indexOf(0));
    }
    move(e) {
      let t = this.tiles.indexOf(0);
      return this.neighborsOf(e).includes(t)
        ? ((this.tiles[t] = this.tiles[e]), (this.tiles[e] = 0), !0)
        : !1;
    }
    shuffle() {
      this.tiles = this.makeSolved();
      let e = this.n * this.n - 1,
        t = this.n * this.n * 20,
        n = -1;
      for (let r = 0; r < t; r++) {
        let t = this.neighborsOf(e).filter((e) => e !== n),
          r = t[Math.floor(this.random() * t.length)];
        ((this.tiles[e] = this.tiles[r]), (this.tiles[r] = 0), (n = e), (e = r));
      }
      this.isSolved() && this.shuffle();
    }
  },
  n = class {
    manifest = manifest;
    host;
    container;
    logic;
    boardEl;
    boardWrapEl;
    solved = 0;
    busy = !1;
    nextTimer;
    hintTimer;
    keyHandler = (e) => {
      if (e.repeat || this.busy) return;
      let t = this.logic.tiles.indexOf(0),
        n = this.logic.n,
        r = Math.floor(t / n),
        i = t % n,
        a = -1;
      (e.key === `ArrowUp` && r < n - 1
        ? (a = t + n)
        : e.key === `ArrowDown` && r > 0
          ? (a = t - n)
          : e.key === `ArrowLeft` && i < n - 1
            ? (a = t + 1)
            : e.key === `ArrowRight` && i > 0 && (a = t - 1),
        a >= 0 && (e.preventDefault(), this.tryMove(a)));
    };
    init(e) {
      ((this.host = e.host), (this.container = e.container));
      let n = this.host.profile.age <= 10 ? 3 : 4;
      this.logic = new t(() => this.host.session.random(), n);
    }
    mount() {
      this.container.innerHTML = ``;
      let e = document.createElement(`div`);
      e.style.cssText = `position:absolute;inset:0;display:flex;justify-content:center;align-items:center;padding:14px;`;
      let t = document.createElement(`div`);
      t.style.cssText = `position:relative;width:min(70vh,92vw);aspect-ratio:1;`;
      let n = document.createElement(`div`);
      ((n.style.cssText = `display:grid;gap:8px;width:100%;height:100%;grid-template-columns:repeat(${this.logic.n},1fr);`),
        (this.boardEl = n),
        (this.boardWrapEl = t),
        t.appendChild(n),
        e.appendChild(t),
        this.container.appendChild(e),
        document.addEventListener(`keydown`, this.keyHandler),
        this.host.session.setHint(() => this.showSolvedHint()),
        this.host.session.registerDisposer(() => {
          (this.nextTimer && clearTimeout(this.nextTimer),
            this.hintTimer && clearTimeout(this.hintTimer),
            document.removeEventListener(`keydown`, this.keyHandler));
        }),
        this.render());
    }
    showSolvedHint() {
      if (!this.boardWrapEl) return;
      let e = this.logic.n,
        t = document.createElement(`div`);
      t.style.cssText = `position:absolute;inset:0;display:grid;gap:8px;border-radius:14px;background:rgba(255,255,255,0.92);grid-template-columns:repeat(${e},1fr);z-index:5;`;
      for (let n = 1; n < e * e; n++) {
        let e = document.createElement(`div`);
        ((e.textContent = String(n)),
          (e.style.cssText = `display:flex;align-items:center;justify-content:center;font-size:1.4rem;font-weight:bold;color:#fff;background:#51cf66;border-radius:10px;`),
          t.appendChild(e));
      }
      (t.appendChild(document.createElement(`div`)),
        this.boardWrapEl.appendChild(t),
        this.hintTimer && clearTimeout(this.hintTimer),
        (this.hintTimer = setTimeout(() => t.remove(), 1800)));
    }
    render() {
      ((this.boardEl.innerHTML = ``),
        this.logic.tiles.forEach((e, t) => {
          let n = document.createElement(`div`);
          (e === 0
            ? (n.style.cssText = `aspect-ratio:1;border-radius:14px;background:transparent;`)
            : ((n.textContent = String(e)),
              (n.style.cssText = `aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:2rem;font-weight:bold;color:#fff;background:#9775fa;border-radius:14px;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,0.18);`),
              n.addEventListener(`click`, () => this.tryMove(t))),
            this.boardEl.appendChild(n));
        }));
    }
    tryMove(e) {
      if (!this.busy) {
        if (!this.logic.move(e)) {
          this.host.audio.wrong();
          return;
        }
        (this.host.audio.flip(),
          this.render(),
          this.logic.isSolved() &&
            ((this.busy = !0),
            (this.solved += 1),
            this.host.session.reportScore(this.solved),
            this.host.session.reportWin(`Puzzle solved!`),
            (this.nextTimer = setTimeout(() => {
              ((this.busy = !1), this.logic.shuffle(), this.render());
            }, 2600))));
      }
    }
    destroy() {
      ((this.nextTimer &&= (clearTimeout(this.nextTimer), void 0)),
        (this.hintTimer &&= (clearTimeout(this.hintTimer), void 0)),
        document.removeEventListener(`keydown`, this.keyHandler),
        (this.busy = !1),
        (this.container.innerHTML = ``));
    }
  },
  r = { manifest, create: () => new n() };
export { r as default };
