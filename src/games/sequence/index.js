// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = class {
    random;
    pads;
    seq = [];
    inputIndex = 0;
    constructor(e, t = 4) {
      ((this.random = e), (this.pads = t));
    }
    append() {
      (this.seq.push(Math.floor(this.random() * this.pads)), (this.inputIndex = 0));
    }
    reset() {
      ((this.seq.length = 0), (this.inputIndex = 0));
    }
    input(e) {
      return e === this.seq[this.inputIndex]
        ? ((this.inputIndex += 1), this.inputIndex === this.seq.length ? `complete` : `progress`)
        : `wrong`;
    }
    get length() {
      return this.seq.length;
    }
  },
  n = [
    { color: `#51cf66`, lit: `#b2f2bb`, freq: 392 },
    { color: `#ff6b6b`, lit: `#ffc9c9`, freq: 329.63 },
    { color: `#4dabf7`, lit: `#a5d8ff`, freq: 261.63 },
    { color: `#ffd43b`, lit: `#ffec99`, freq: 493.88 },
  ],
  r = class {
    manifest = manifest;
    host;
    container;
    logic;
    padEls = [];
    statusEl;
    accepting = !1;
    wonOnce = !1;
    timers = [];
    keyHandler = (e) => {
      if (e.repeat) return;
      let t = [`1`, `2`, `3`, `4`].indexOf(e.key);
      t >= 0 && this.accepting && (e.preventDefault(), this.handlePad(t));
    };
    init(e) {
      ((this.host = e.host),
        (this.container = e.container),
        (this.logic = new t(() => this.host.session.random())));
    }
    mount() {
      this.container.innerHTML = ``;
      let e = document.createElement(`div`);
      ((e.style.cssText = `position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;gap:14px;padding:14px;`),
        (this.statusEl = document.createElement(`div`)),
        (this.statusEl.style.cssText = `font-size:1.5rem;font-weight:bold;color:#555;min-height:1.6em;`));
      let t = document.createElement(`div`);
      ((t.style.cssText = `display:grid;grid-template-columns:repeat(2,1fr);grid-template-rows:repeat(2,1fr);gap:16px;width:min(70vh,92vw);aspect-ratio:1;`),
        (this.padEls = n.map((e, n) => {
          let r = document.createElement(`button`);
          return (
            (r.style.cssText = `border:none;border-radius:20px;background:${e.color};cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,0.18);transition:background 0.1s ease;`),
            r.addEventListener(`click`, () => this.handlePad(n)),
            t.appendChild(r),
            r
          );
        })),
        e.append(this.statusEl, t),
        this.container.appendChild(e),
        document.addEventListener(`keydown`, this.keyHandler),
        this.host.session.registerDisposer(() => {
          (this.clearTimers(), document.removeEventListener(`keydown`, this.keyHandler));
        }),
        this.host.session.setHint(() => {
          this.accepting && this.playSequence();
        }),
        this.resetGame());
    }
    later(e, t) {
      this.timers.push(setTimeout(e, t));
    }
    clearTimers() {
      (this.timers.forEach(clearTimeout), (this.timers = []));
    }
    flashPad(e, t) {
      let r = this.padEls[e];
      ((r.style.background = n[e].lit),
        this.host.audio.tone(n[e].freq, t),
        this.later(() => (r.style.background = n[e].color), t));
    }
    playSequence() {
      ((this.accepting = !1), (this.statusEl.textContent = `Watch... 👀`));
      let e = 0;
      for (let t of this.logic.seq) (this.later(() => this.flashPad(t, 450), e), (e += 650));
      this.later(() => {
        ((this.accepting = !0), (this.statusEl.textContent = `Your turn! 👆`));
      }, e);
    }
    nextRound() {
      (this.logic.append(), this.later(() => this.playSequence(), 700));
    }
    resetGame() {
      (this.logic.reset(), (this.wonOnce = !1), this.nextRound());
    }
    handlePad(e) {
      if (!this.accepting) return;
      this.flashPad(e, 250);
      let t = this.logic.input(e);
      if (t === `wrong`) {
        ((this.accepting = !1),
          this.host.audio.wrong(),
          (this.statusEl.textContent = `Oops! You reached ${this.logic.length}. Try again!`),
          this.later(() => this.resetGame(), 1800));
        return;
      }
      t === `complete` &&
        ((this.accepting = !1),
        this.host.session.reportScore(this.logic.length),
        (this.statusEl.textContent = `Great! 🎉`),
        this.logic.length >= 8 &&
          !this.wonOnce &&
          ((this.wonOnce = !0), this.host.session.reportWin(`Amazing memory!`)),
        this.nextRound());
    }
    destroy() {
      (this.clearTimers(),
        document.removeEventListener(`keydown`, this.keyHandler),
        (this.accepting = !1),
        (this.container.innerHTML = ``));
    }
  },
  i = { manifest, create: () => new r() };
export { i as default };
