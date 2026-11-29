// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = [
    `#ff6b9d`,
    `#ff8787`,
    `#ffa94d`,
    `#ffd43b`,
    `#51cf66`,
    `#4dabf7`,
    `#a368f0`,
    `#f783ac`,
    `#000000`,
    `#8d5524`,
    `#ffffff`,
  ],
  n = `#ffffff`,
  r = class {
    cols;
    rows;
    cells;
    current = t[0];
    constructor(e = 16, t = 12) {
      ((this.cols = e), (this.rows = t), (this.cells = Array(e * t).fill(n)));
    }
    setColor(e) {
      this.current = e;
    }
    paint(e) {
      e >= 0 && e < this.cells.length && (this.cells[e] = this.current);
    }
    clear() {
      this.cells.fill(n);
    }
  },
  i = 16,
  a = 12,
  o = class {
    manifest = manifest;
    host;
    container;
    logic;
    gridEl;
    cellEls = [];
    swatches = [];
    painting = !1;
    upHandler = () => {
      this.painting = !1;
    };
    keyHandler = (e) => {
      if (e.repeat) return;
      let n = parseInt(e.key, 10);
      !Number.isNaN(n) && n >= 1 && n <= t.length && this.selectSwatch(n - 1);
    };
    selectSwatch(e) {
      let n = t[e];
      (this.logic.setColor(n), this.swatches.forEach((e) => (e.style.transform = `scale(1)`)));
      let r = this.swatches[e];
      (r && (r.style.transform = `scale(1.25)`), this.host.audio.flip());
    }
    init(e) {
      ((this.host = e.host), (this.container = e.container), (this.logic = new r(i, a)));
    }
    mount() {
      ((this.container.innerHTML = ``), (this.container.style.position = `relative`));
      let e = document.createElement(`div`);
      ((e.style.cssText = `position:absolute;top:14px;left:0;right:0;display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;padding:0 12px;z-index:10;`),
        (this.swatches = t.map((t, n) => {
          let r = t === `#ffffff` ? `#ccc` : t,
            i = document.createElement(`button`);
          return (
            (i.title = `Color ${n + 1}`),
            (i.style.cssText = `width:42px;height:42px;border-radius:50%;border:3px solid ${r};background:${t};cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,0.15);`),
            i.addEventListener(`click`, () => this.selectSwatch(n)),
            e.appendChild(i),
            i
          );
        })),
        (this.swatches[0].style.transform = `scale(1.25)`));
      let n = document.createElement(`button`);
      ((n.textContent = `🧽 Clear`),
        (n.style.cssText = `font-size:1rem;padding:10px 18px;border:none;border-radius:999px;background:#fff;cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,0.15);`),
        n.addEventListener(`click`, () => {
          (this.logic.clear(),
            this.cellEls.forEach((e) => (e.style.background = `#ffffff`)),
            this.host.audio.pop());
        }),
        e.appendChild(n),
        (this.gridEl = document.createElement(`div`)),
        (this.gridEl.style.cssText = `position:absolute;top:80px;bottom:14px;left:14px;right:14px;display:grid;gap:2px;background:#fff;border-radius:14px;padding:6px;grid-template-columns:repeat(${i},1fr);grid-template-rows:repeat(${a},1fr);`),
        (this.cellEls = []));
      for (let e = 0; e < i * a; e++) {
        let t = document.createElement(`div`);
        t.style.cssText = `background:#ffffff;border-radius:3px;cursor:pointer;`;
        let n = e;
        (t.addEventListener(`mousedown`, () => {
          ((this.painting = !0), this.paint(n, t), this.host.audio.tone(520, 50));
        }),
          t.addEventListener(`mouseenter`, () => {
            this.painting && this.paint(n, t);
          }),
          t.addEventListener(
            `touchstart`,
            (e) => {
              (e.preventDefault(), this.paint(n, t));
            },
            { passive: !1 },
          ),
          this.gridEl.appendChild(t),
          this.cellEls.push(t));
      }
      (this.gridEl.addEventListener(
        `touchmove`,
        (e) => {
          e.preventDefault();
          let t = e.touches[0],
            n = document.elementFromPoint(t.clientX, t.clientY),
            r = n ? this.cellEls.indexOf(n) : -1;
          r >= 0 && this.paint(r, this.cellEls[r]);
        },
        { passive: !1 },
      ),
        document.addEventListener(`mouseup`, this.upHandler),
        document.addEventListener(`keydown`, this.keyHandler),
        this.host.session.registerDisposer(() => {
          (document.removeEventListener(`mouseup`, this.upHandler),
            document.removeEventListener(`keydown`, this.keyHandler));
        }),
        this.container.append(e, this.gridEl));
    }
    paint(e, t) {
      (this.logic.paint(e), (t.style.background = this.logic.current));
    }
    destroy() {
      (document.removeEventListener(`mouseup`, this.upHandler),
        document.removeEventListener(`keydown`, this.keyHandler),
        (this.painting = !1),
        (this.container.innerHTML = ``));
    }
  },
  s = { manifest, create: () => new o() };
export { s as default };
