// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = `ABCDEFGHIJKLMNOPQRSTUVWXYZ`.split(``);
function n(e, t) {
  for (let n = e.length - 1; n > 0; n--) {
    let r = Math.floor(t() * (n + 1));
    [e[n], e[r]] = [e[r], e[n]];
  }
  return e;
}
var r = class {
    random;
    choiceCount;
    letters;
    score = 0;
    constructor(e, n, r = t) {
      ((this.random = e), (this.choiceCount = n), (this.letters = r));
    }
    nextRound() {
      let e = this.letters[Math.floor(this.random() * this.letters.length)];
      return {
        target: e,
        choices: n(
          n(
            this.letters.filter((t) => t !== e),
            this.random,
          )
            .slice(0, this.choiceCount - 1)
            .concat(e),
          this.random,
        ),
      };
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
    promptEl;
    choicesEl;
    target = ``;
    locked = !1;
    buttons = new Map();
    correctBtn = null;
    timers = [];
    init(e) {
      ((this.host = e.host), (this.container = e.container));
      let t = this.host.profile.age,
        n = t <= 4 ? 3 : t >= 7 ? 6 : 4;
      this.logic = new r(() => this.host.session.random(), n);
    }
    say(e) {
      try {
        if (window.speechSynthesis) {
          let t = new SpeechSynthesisUtterance(e);
          ((t.rate = 0.85),
            (t.pitch = 1.3),
            window.speechSynthesis.cancel(),
            window.speechSynthesis.speak(t));
        }
      } catch {}
    }
    mount() {
      this.container.innerHTML = ``;
      let e = document.createElement(`div`);
      ((e.style.cssText = `display:flex;flex-direction:column;align-items:center;gap:22px;padding:24px;height:100%;justify-content:center;`),
        (this.promptEl = document.createElement(`div`)),
        (this.promptEl.style.cssText = `font-size:2rem;font-weight:bold;color:#444;`),
        (this.choicesEl = document.createElement(`div`)),
        (this.choicesEl.style.cssText = `display:flex;gap:18px;flex-wrap:wrap;align-items:center;justify-content:center;`),
        e.append(this.promptEl, this.choicesEl),
        this.container.appendChild(e),
        document.addEventListener(`keydown`, this.onKeyDown),
        this.host.session.setHint(() => {
          this.correctBtn && (this.flash(this.correctBtn), this.say(this.target));
        }),
        this.host.session.registerDisposer(() => {
          (this.timers.forEach(clearTimeout), document.removeEventListener(`keydown`, this.onKeyDown));
          try {
            window.speechSynthesis?.cancel();
          } catch {}
        }),
        this.newRound(!0));
    }
    flash(e) {
      e.animate(
        [
          { boxShadow: `0 6px 0 rgba(0,0,0,0.18)` },
          { boxShadow: `0 0 0 8px rgba(255,212,59,0.9)` },
          { boxShadow: `0 6px 0 rgba(0,0,0,0.18)` },
        ],
        { duration: 700, iterations: 3 },
      );
    }
    newRound(e = !1) {
      let t = this.logic.nextRound();
      ((this.target = t.target),
        (this.locked = !1),
        (this.promptEl.innerHTML = `Find the letter <b style="color:#a368f0">${t.target}</b>`),
        e || this.say(t.target),
        (this.choicesEl.innerHTML = ``),
        this.buttons.clear(),
        (this.correctBtn = null));
      for (let e of t.choices) {
        let n = document.createElement(`button`);
        ((n.textContent = e),
          (n.style.cssText = `font-family:inherit;font-size:3rem;font-weight:bold;width:110px;height:110px;border:none;border-radius:22px;background:#4dabf7;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,0.18);`),
          n.addEventListener(`click`, () => this.answer(e, n)),
          this.buttons.set(e, n),
          e === t.target && (this.correctBtn = n),
          this.choicesEl.appendChild(n));
      }
    }
    answer(e, t) {
      this.locked ||
        (e === this.target
          ? ((this.locked = !0),
            this.host.session.cheer(),
            this.host.session.reportScore(this.logic.correct()),
            (t.style.background = `#51cf66`),
            this.timers.push(setTimeout(() => this.newRound(), 1100)))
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
      let t = e.key.toUpperCase(),
        n = this.buttons.get(t);
      n && this.answer(t, n);
    };
    destroy() {
      (this.timers.forEach(clearTimeout),
        (this.timers = []),
        document.removeEventListener(`keydown`, this.onKeyDown));
      try {
        window.speechSynthesis?.cancel();
      } catch {}
      this.container.innerHTML = ``;
    }
  },
  a = { manifest, create: () => new i() };
export { a as default };
