// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = [`🍎`, `🐶`, `⭐`, `🎈`, `🐠`, `🌸`, `🚗`, `🍓`, `🦋`, `🍪`];
function n(e, t) {
  for (let n = e.length - 1; n > 0; n--) {
    let r = Math.floor(t() * (n + 1));
    [e[n], e[r]] = [e[r], e[n]];
  }
  return e;
}
var r = class {
    random;
    maxCount;
    things;
    score = 0;
    constructor(e, n, r = t) {
      ((this.random = e), (this.maxCount = n), (this.things = r));
    }
    nextRound() {
      let e = Math.floor(this.random() * this.maxCount) + 1,
        t = this.things[Math.floor(this.random() * this.things.length)],
        r = [];
      for (let e = 1; e <= this.maxCount; e++) r.push(e);
      return (n(r, this.random), { count: e, thing: t, choices: r });
    }
    correct() {
      return ((this.score += 1), this.score);
    }
    get currentScore() {
      return this.score;
    }
  },
  i = class {
    manifest = manifest;
    host;
    container;
    logic;
    stageEl;
    promptEl;
    choicesEl;
    current = 0;
    locked = !1;
    buttons = new Map();
    correctBtn = null;
    timers = [];
    init(e) {
      ((this.host = e.host), (this.container = e.container));
      let n = this.host.profile.age,
        i = n <= 4 ? 3 : n >= 6 ? 9 : 5;
      this.logic = new r(() => this.host.session.random(), i, t);
    }
    mount() {
      this.container.innerHTML = ``;
      let e = document.createElement(`div`);
      ((e.style.cssText = `display:flex;flex-direction:column;align-items:center;gap:18px;padding:24px;height:100%;justify-content:center;`),
        (this.stageEl = document.createElement(`div`)),
        (this.stageEl.style.cssText = `min-height:160px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;`),
        (this.promptEl = document.createElement(`div`)),
        (this.promptEl.style.cssText = `font-size:1.5rem;font-weight:bold;color:#444;`),
        (this.choicesEl = document.createElement(`div`)),
        (this.choicesEl.style.cssText = `display:flex;gap:14px;flex-wrap:wrap;justify-content:center;`),
        e.append(this.stageEl, this.promptEl, this.choicesEl),
        this.container.appendChild(e),
        document.addEventListener(`keydown`, this.onKeyDown),
        this.host.session.setHint(() => {
          this.correctBtn && this.flash(this.correctBtn);
        }),
        this.host.session.registerDisposer(() => {
          (this.timers.forEach(clearTimeout), document.removeEventListener(`keydown`, this.onKeyDown));
        }),
        this.newRound());
    }
    flash(e) {
      e.animate(
        [
          { boxShadow: `0 5px 0 rgba(0,0,0,0.18)` },
          { boxShadow: `0 0 0 8px rgba(255,212,59,0.9)` },
          { boxShadow: `0 5px 0 rgba(0,0,0,0.18)` },
        ],
        { duration: 700, iterations: 3 },
      );
    }
    newRound() {
      let e = this.logic.nextRound();
      ((this.current = e.count), (this.locked = !1), (this.stageEl.innerHTML = ``));
      for (let t = 0; t < e.count; t++) {
        let n = document.createElement(`span`);
        ((n.textContent = e.thing),
          (n.style.cssText = `font-size:3.2rem;margin:6px;display:inline-block;`),
          n.animate([{ transform: `scale(0)` }, { transform: `scale(1)` }], {
            duration: 250,
            delay: t * 80,
            fill: `backwards`,
          }),
          this.stageEl.appendChild(n));
      }
      ((this.promptEl.textContent = `How many do you see?`),
        (this.choicesEl.innerHTML = ``),
        this.buttons.clear(),
        (this.correctBtn = null));
      for (let t of e.choices) {
        let n = document.createElement(`button`);
        ((n.textContent = String(t)),
          (n.style.cssText = `font-family:inherit;font-size:2.4rem;font-weight:bold;width:80px;height:80px;border:none;border-radius:20px;background:#ffa94d;color:#fff;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,0.18);`),
          n.addEventListener(`click`, () => this.answer(t, n)),
          this.buttons.set(t, n),
          t === e.count && (this.correctBtn = n),
          this.choicesEl.appendChild(n));
      }
    }
    answer(e, t) {
      this.locked ||
        (e === this.current
          ? ((this.locked = !0),
            this.host.session.cheer(),
            this.host.session.reportScore(this.logic.correct()),
            (t.style.background = `#51cf66`),
            this.timers.push(setTimeout(() => this.newRound(), 650)))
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
    onKeyDown = (e) => {
      if (e.repeat || this.locked) return;
      let t = parseInt(e.key, 10);
      !Number.isNaN(t) && this.buttons.has(t) && this.answer(t, this.buttons.get(t));
    };
    destroy() {
      (this.timers.forEach(clearTimeout),
        (this.timers = []),
        document.removeEventListener(`keydown`, this.onKeyDown),
        (this.container.innerHTML = ``));
    }
  },
  a = { manifest, create: () => new i() };
export { a as default };
