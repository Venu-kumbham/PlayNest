// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = [
    { animal: `🐶`, food: `🦴`, name: `dog` },
    { animal: `🐱`, food: `🐟`, name: `cat` },
    { animal: `🐰`, food: `🥕`, name: `rabbit` },
    { animal: `🐵`, food: `🍌`, name: `monkey` },
    { animal: `🐭`, food: `🧀`, name: `mouse` },
    { animal: `🐻`, food: `🍯`, name: `bear` },
    { animal: `🐔`, food: `🌽`, name: `chicken` },
    { animal: `🐷`, food: `🍎`, name: `pig` },
  ],
  n = class {
    random;
    optionCount;
    score = 0;
    constructor(e, t = 3) {
      ((this.random = e), (this.optionCount = t));
    }
    pick(e) {
      return e[Math.floor(this.random() * e.length)];
    }
    shuffle(e) {
      let t = e.slice();
      for (let e = t.length - 1; e > 0; e--) {
        let n = Math.floor(this.random() * (e + 1));
        [t[e], t[n]] = [t[n], t[e]];
      }
      return t;
    }
    newRound() {
      let e = this.pick(t),
        n = this.shuffle(t.filter((t) => t.food !== e.food).map((e) => e.food)).slice(
          0,
          this.optionCount - 1,
        );
      return { target: e, options: this.shuffle([e.food, ...n]) };
    }
    feed(e, t) {
      return e === t.food ? ((this.score += 1), !0) : !1;
    }
  };
function r(e) {
  e.animate(
    [
      { boxShadow: `0 0 0 0 rgba(255,212,59,0)` },
      { boxShadow: `0 0 0 8px rgba(255,212,59,0.9)` },
      { boxShadow: `0 0 0 0 rgba(255,212,59,0)` },
    ],
    { duration: 700, iterations: 3 },
  );
}
function i(e) {
  try {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
      let t = new SpeechSynthesisUtterance(e);
      ((t.rate = 0.95), (t.pitch = 1.2), window.speechSynthesis.speak(t));
    }
  } catch {}
}
var a = class {
    manifest = manifest;
    host;
    container;
    logic;
    animalEl;
    foodsEl;
    promptEl;
    target;
    locked = !1;
    timers = [];
    foodEls = [];
    correctFoodEl = null;
    keyHandler = (e) => {
      if (e.repeat || this.locked) return;
      let t = parseInt(e.key, 10);
      if (!Number.isNaN(t) && t >= 1 && t <= this.foodEls.length) {
        e.preventDefault();
        let { el: n, food: r } = this.foodEls[t - 1];
        r === this.target.food ? this.success(n) : this.wrongFeed(n);
      }
    };
    init(e) {
      ((this.host = e.host), (this.container = e.container));
      let t = this.host.profile.age <= 4 ? 2 : 3;
      this.logic = new n(() => this.host.session.random(), t);
    }
    mount() {
      ((this.container.innerHTML = ``),
        (this.container.style.position = `relative`),
        (this.promptEl = document.createElement(`div`)),
        (this.promptEl.style.cssText = `position:absolute;top:18px;left:0;right:0;text-align:center;font-size:1.3rem;font-weight:bold;color:#555;`),
        (this.animalEl = document.createElement(`div`)),
        (this.animalEl.style.cssText = `position:absolute;top:70px;left:0;right:0;text-align:center;font-size:7rem;`),
        (this.foodsEl = document.createElement(`div`)),
        (this.foodsEl.style.cssText = `position:absolute;bottom:24px;left:0;right:0;display:flex;gap:22px;justify-content:center;flex-wrap:wrap;`),
        this.container.append(this.promptEl, this.animalEl, this.foodsEl),
        document.addEventListener(`keydown`, this.keyHandler),
        this.host.session.setHint(() => {
          this.correctFoodEl && (r(this.correctFoodEl), i(`The ${this.target.name} wants this one!`));
        }),
        this.host.session.registerDisposer(() => {
          (this.clearTimers(), document.removeEventListener(`keydown`, this.keyHandler));
        }),
        this.newRound());
    }
    newRound() {
      this.locked = !1;
      let e = this.logic.newRound();
      ((this.target = e.target),
        (this.animalEl.textContent = e.target.animal),
        (this.promptEl.innerHTML = `The ${e.target.name} wants <span style="font-size:1.6rem">${e.target.food}</span> — drag it over!`),
        (this.foodsEl.innerHTML = ``),
        (this.foodEls = []),
        (this.correctFoodEl = null));
      for (let t of e.options) {
        let n = document.createElement(`div`);
        ((n.textContent = t),
          (n.style.cssText = `font-size:3.4rem;line-height:1;cursor:grab;touch-action:none;user-select:none;background:#fff;border-radius:20px;padding:10px 14px;box-shadow:0 5px 0 rgba(0,0,0,0.15);`),
          this.makeDraggable(n, t),
          this.foodsEl.appendChild(n),
          this.foodEls.push({ el: n, food: t }),
          t === e.target.food && (this.correctFoodEl = n));
      }
    }
    makeDraggable(e, t) {
      let n = 0,
        r = 0,
        i = !1;
      (e.addEventListener(`pointerdown`, (t) => {
        this.locked ||
          ((i = !0),
          (n = t.clientX),
          (r = t.clientY),
          e.setPointerCapture(t.pointerId),
          (e.style.transition = `none`),
          (e.style.zIndex = `50`),
          (e.style.cursor = `grabbing`));
      }),
        e.addEventListener(`pointermove`, (t) => {
          i && (e.style.transform = `translate(${t.clientX - n}px,${t.clientY - r}px)`);
        }),
        e.addEventListener(`pointerup`, () => {
          if (!i) return;
          ((i = !1), (e.style.cursor = `grab`));
          let n = this.animalEl.getBoundingClientRect(),
            r = e.getBoundingClientRect(),
            a = r.left + r.width / 2,
            o = r.top + r.height / 2,
            s = a >= n.left - 25 && a <= n.right + 25 && o >= n.top - 25 && o <= n.bottom + 25;
          s && t === this.target.food ? this.success(e) : s ? this.wrongFeed(e) : this.snapBack(e);
        }));
    }
    snapBack(e) {
      ((e.style.transition = `transform 0.25s ease`), (e.style.transform = ``), (e.style.zIndex = ``));
    }
    wrongFeed(e) {
      (this.host.audio.wrong(),
        this.animalEl.animate(
          [
            { transform: `translateX(-8px)` },
            { transform: `translateX(8px)` },
            { transform: `translateX(0)` },
          ],
          { duration: 250 },
        ),
        this.snapBack(e));
    }
    success(e) {
      this.locked ||
        ((this.locked = !0),
        this.logic.feed(this.target.food, this.target),
        this.host.session.cheer(),
        this.host.session.reportScore(this.logic.score),
        (e.style.transition = `transform 0.2s ease, opacity 0.2s ease`),
        (e.style.opacity = `0`),
        this.animalEl.animate(
          [{ transform: `scale(1)` }, { transform: `scale(1.3)` }, { transform: `scale(1)` }],
          { duration: 500 },
        ),
        this.timers.push(setTimeout(() => this.newRound(), 700)));
    }
    clearTimers() {
      (this.timers.forEach(clearTimeout), (this.timers = []));
    }
    destroy() {
      ((this.locked = !0),
        this.clearTimers(),
        document.removeEventListener(`keydown`, this.keyHandler),
        (this.container.innerHTML = ``));
    }
  },
  o = { manifest, create: () => new a() };
export { o as default };
