// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
function t(e, t) {
  for (let n = e.length - 1; n > 0; n--) {
    let r = Math.floor(t() * (n + 1));
    [e[n], e[r]] = [e[r], e[n]];
  }
  return e;
}
var n = class {
    deck;
    matched;
    pairsFound = 0;
    firstIndex = null;
    constructor(e, n, r) {
      let i = t(n.slice(), e).slice(0, r);
      ((this.deck = t(i.concat(i), e)), (this.matched = this.deck.map(() => !1)));
    }
    get totalPairs() {
      return this.deck.length / 2;
    }
    get isComplete() {
      return this.pairsFound === this.totalPairs;
    }
    flip(e) {
      if (this.matched[e] || e === this.firstIndex) return { kind: `ignore`, index: e };
      if (this.firstIndex === null) return ((this.firstIndex = e), { kind: `first`, index: e });
      let t = this.firstIndex;
      return (
        (this.firstIndex = null),
        this.deck[e] === this.deck[t]
          ? ((this.matched[e] = !0),
            (this.matched[t] = !0),
            (this.pairsFound += 1),
            { kind: `match`, index: e, partner: t })
          : { kind: `mismatch`, index: e, partner: t }
      );
    }
  },
  r = [`🐶`, `🐱`, `🐰`, `🦊`, `🐻`, `🐼`, `🐸`, `🦁`],
  i = class {
    manifest = manifest;
    host;
    container;
    logic;
    cardEls = [];
    locked = !1;
    firstShown = null;
    timers = [];
    init(e) {
      ((this.host = e.host),
        (this.container = e.container),
        (this.logic = new n(() => this.host.session.random(), r, 6)));
    }
    mount() {
      this.container.innerHTML = ``;
      let e = document.createElement(`div`);
      ((e.style.cssText = `display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:18px;max-width:520px;margin:0 auto;`),
        (this.cardEls = this.logic.deck.map((t, n) => {
          let r = document.createElement(`button`);
          return (
            (r.textContent = `❓`),
            (r.style.cssText = `aspect-ratio:1;font-size:2.4rem;border:none;border-radius:16px;background:#a368f0;color:#fff;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,0.18);`),
            r.addEventListener(`click`, () => this.onFlip(n)),
            e.appendChild(r),
            r
          );
        })),
        this.container.appendChild(e),
        this.host.session.setHint(() => this.showHint()),
        this.host.session.registerDisposer(() => this.timers.forEach(clearTimeout)));
    }
    show(e, t) {
      let n = this.cardEls[e];
      ((n.textContent = t ? this.logic.deck[e] : `❓`), (n.style.background = t ? `#fff` : `#a368f0`));
    }
    showHint() {
      if (this.locked) return;
      this.locked = !0;
      let e = [];
      (this.cardEls.forEach((t, n) => {
        !this.logic.matched[n] && n !== this.firstShown && (this.show(n, !0), e.push(n));
      }),
        this.timers.push(
          setTimeout(() => {
            (e.forEach((e) => this.show(e, !1)), (this.locked = !1));
          }, 1200),
        ));
    }
    onFlip(e) {
      if (this.locked) return;
      let t = this.logic.flip(e);
      if (t.kind !== `ignore`) {
        if ((this.host.audio.tone(420, 80), this.show(e, !0), t.kind === `first`)) this.firstShown = e;
        else if (t.kind === `match`)
          ((this.firstShown = null),
            (this.cardEls[e].style.background = `#51cf66`),
            (this.cardEls[t.partner].style.background = `#51cf66`),
            this.host.session.cheer(),
            this.host.session.reportScore(this.logic.pairsFound),
            this.logic.isComplete &&
              this.timers.push(setTimeout(() => this.host.session.reportWin(`You found them all!`), 400)));
        else if (t.kind === `mismatch`) {
          ((this.firstShown = null), (this.locked = !0));
          let n = e,
            r = t.partner;
          this.timers.push(
            setTimeout(() => {
              (this.show(n, !1), this.show(r, !1), (this.locked = !1));
            }, 800),
          );
        }
      }
    }
    destroy() {
      (this.timers.forEach(clearTimeout), (this.timers = []), (this.container.innerHTML = ``));
    }
  },
  a = { manifest, create: () => new i() };
export { a as default };
