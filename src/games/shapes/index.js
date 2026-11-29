// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = [
    { name: `Red`, hex: `#ff5252` },
    { name: `Blue`, hex: `#4dabf7` },
    { name: `Green`, hex: `#51cf66` },
    { name: `Yellow`, hex: `#ffd43b` },
    { name: `Purple`, hex: `#a368f0` },
    { name: `Orange`, hex: `#ffa94d` },
  ],
  n = [`circle`, `square`, `triangle`, `star`, `heart`],
  r = class {
    random;
    optionCount;
    score = 0;
    constructor(e, t) {
      ((this.random = e), (this.optionCount = t));
    }
    pick(e) {
      return Math.floor(this.random() * e);
    }
    nextRound() {
      let e = this.pick(t.length),
        r = this.pick(n.length),
        i = [{ colorIndex: e, shapeIndex: r, correct: !0 }],
        a = 0;
      for (; i.length < this.optionCount && a < 80;) {
        a++;
        let e = this.pick(t.length),
          r = this.pick(n.length);
        i.some((t) => t.colorIndex === e && t.shapeIndex === r) ||
          i.push({ colorIndex: e, shapeIndex: r, correct: !1 });
      }
      for (let e = i.length - 1; e > 0; e--) {
        let t = Math.floor(this.random() * (e + 1));
        [i[e], i[t]] = [i[t], i[e]];
      }
      return { colorIndex: e, shapeIndex: r, options: i };
    }
    correct() {
      return ((this.score += 1), this.score);
    }
    get currentScore() {
      return this.score;
    }
  };
function i(e, t) {
  let n = ``;
  return (
    e === `circle`
      ? (n = `<circle cx="50" cy="50" r="42" fill="${t}"/>`)
      : e === `square`
        ? (n = `<rect x="12" y="12" width="76" height="76" rx="10" fill="${t}"/>`)
        : e === `triangle`
          ? (n = `<polygon points="50,10 92,88 8,88" fill="${t}"/>`)
          : e === `star`
            ? (n = `<polygon points="50,6 61,38 95,38 67,58 78,90 50,70 22,90 33,58 5,38 39,38" fill="${t}"/>`)
            : e === `heart` && (n = `<path d="M50 86 C-10 40 25 8 50 38 C75 8 110 40 50 86 Z" fill="${t}"/>`),
    `<svg viewBox="0 0 100 100" width="100%" height="100%">${n}</svg>`
  );
}
function a(e) {
  e.animate(
    [
      { boxShadow: `0 0 0 0 rgba(255,212,59,0)` },
      { boxShadow: `0 0 0 8px rgba(255,212,59,0.9)` },
      { boxShadow: `0 0 0 0 rgba(255,212,59,0)` },
    ],
    { duration: 700, iterations: 3 },
  );
}
var o = class {
    manifest = manifest;
    host;
    container;
    logic;
    board;
    promptEl;
    timers = [];
    options = [];
    correctTile = null;
    locked = !1;
    keyHandler = (e) => {
      if (e.repeat || this.locked) return;
      let t = parseInt(e.key, 10);
      if (!Number.isNaN(t) && t >= 1 && t <= this.options.length) {
        e.preventDefault();
        let { opt: n, tile: r } = this.options[t - 1];
        this.onPick(n, r);
      }
    };
    init(e) {
      ((this.host = e.host), (this.container = e.container));
      let t = this.host.profile.age,
        n = t <= 4 ? 2 : t >= 7 ? 6 : 4;
      this.logic = new r(() => this.host.session.random(), n);
    }
    mount() {
      ((this.container.innerHTML = ``),
        (this.promptEl = document.createElement(`div`)),
        (this.promptEl.style.cssText = `position:absolute;top:16px;left:0;right:0;text-align:center;font-size:1.8rem;color:#444;font-weight:bold;`),
        (this.board = document.createElement(`div`)),
        (this.board.style.cssText = `position:absolute;inset:80px 20px 20px;display:grid;grid-template-columns:repeat(2,1fr);gap:18px;align-content:center;justify-items:center;`),
        this.container.append(this.promptEl, this.board),
        document.addEventListener(`keydown`, this.keyHandler),
        this.host.session.setHint(() => {
          this.correctTile && a(this.correctTile);
        }),
        this.host.session.registerDisposer(() => {
          (this.timers.forEach(clearTimeout), document.removeEventListener(`keydown`, this.keyHandler));
        }),
        this.newRound());
    }
    later(e, t) {
      this.timers.push(setTimeout(e, t));
    }
    newRound() {
      this.locked = !1;
      let e = this.logic.nextRound(),
        r = t[e.colorIndex];
      ((this.promptEl.innerHTML = `Tap the <b style="color:${r.hex}">${r.name}</b> ${n[e.shapeIndex]}!`),
        (this.board.innerHTML = ``),
        (this.options = []),
        (this.correctTile = null));
      for (let r of e.options) {
        let e = document.createElement(`div`);
        ((e.style.cssText = `width:100%;max-width:160px;aspect-ratio:1;background:#fff;border-radius:22px;padding:18px;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,0.15);transition:transform 0.1s ease;`),
          (e.innerHTML = i(n[r.shapeIndex], t[r.colorIndex].hex)),
          e.addEventListener(`click`, () => this.onPick(r, e)),
          this.board.appendChild(e),
          this.options.push({ opt: r, tile: e }),
          r.correct && (this.correctTile = e));
      }
    }
    onPick(e, t) {
      this.locked ||
        (e.correct
          ? ((this.locked = !0),
            this.host.session.cheer(),
            this.host.session.reportScore(this.logic.correct()),
            (t.style.transform = `scale(1.1)`),
            this.later(() => this.newRound(), 650))
          : (this.host.audio.wrong(),
            t.animate(
              [
                { transform: `translateX(-6px)` },
                { transform: `translateX(6px)` },
                { transform: `translateX(0)` },
              ],
              { duration: 250 },
            )));
    }
    destroy() {
      (this.timers.forEach(clearTimeout),
        (this.timers = []),
        document.removeEventListener(`keydown`, this.keyHandler),
        (this.container.innerHTML = ``));
    }
  },
  s = { manifest, create: () => new o() };
export { s as default };
