// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = class {
    random;
    age;
    constructor(e, t) {
      ((this.random = e), (this.age = t));
    }
    ri(e, t) {
      return Math.floor(this.random() * (t - e + 1)) + e;
    }
    shuffle(e) {
      for (let t = e.length - 1; t > 0; t--) {
        let n = Math.floor(this.random() * (t + 1));
        [e[t], e[n]] = [e[n], e[t]];
      }
      return e;
    }
    next() {
      let e, t, n;
      this.age <= 8
        ? ((e = [`+`, `-`]), (t = this.ri(1, 10)), (n = this.ri(1, 10)))
        : this.age <= 12
          ? ((e = [`+`, `-`, `×`]), (t = this.ri(2, 20)), (n = this.ri(2, 12)))
          : ((e = [`+`, `-`, `×`, `÷`]), (t = this.ri(5, 30)), (n = this.ri(2, 12)));
      let r = e[Math.floor(this.random() * e.length)],
        i,
        a;
      return (
        r === `+`
          ? ((a = t + n), (i = `${t} + ${n}`))
          : r === `-`
            ? (n > t && ([t, n] = [n, t]), (a = t - n), (i = `${t} − ${n}`))
            : r === `×`
              ? ((a = t * n), (i = `${t} × ${n}`))
              : ((a = t), (i = `${t * n} ÷ ${n}`)),
        { text: `${i} = ?`, answer: a, choices: this.buildChoices(a) }
      );
    }
    buildChoices(e) {
      let t = new Set([e]),
        n = [e],
        r = 0;
      for (; n.length < 4 && r < 80;) {
        r++;
        let i = this.ri(1, Math.max(3, Math.round(Math.abs(e) * 0.3) + 3)),
          a = e + (this.random() < 0.5 ? -i : i);
        a < 0 || t.has(a) || (t.add(a), n.push(a));
      }
      let i = e + 1;
      for (; n.length < 4;) (t.has(i) || (t.add(i), n.push(i)), i++);
      return this.shuffle(n);
    }
  },
  n = class {
    manifest = manifest;
    host;
    container;
    logic;
    problemEl;
    choicesEl;
    score = 0;
    timers = [];
    buttons = [];
    wrongButtons = [];
    locked = !1;
    keyHandler = (e) => {
      if (e.repeat || this.locked) return;
      let t = parseInt(e.key, 10);
      if (!Number.isNaN(t) && t >= 1 && t <= this.buttons.length) {
        let n = this.buttons[t - 1];
        n.disabled || (e.preventDefault(), n.click());
      }
    };
    init(e) {
      ((this.host = e.host),
        (this.container = e.container),
        (this.logic = new t(() => this.host.session.random(), this.host.profile.age)));
    }
    mount() {
      this.container.innerHTML = ``;
      let e = document.createElement(`div`);
      ((e.style.cssText = `position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;padding:20px;`),
        (this.problemEl = document.createElement(`div`)),
        (this.problemEl.style.cssText = `font-size:3rem;font-weight:bold;color:#333;text-align:center;`),
        (this.choicesEl = document.createElement(`div`)),
        (this.choicesEl.style.cssText = `display:flex;gap:18px;align-items:center;justify-content:center;flex-wrap:wrap;`),
        e.append(this.problemEl, this.choicesEl),
        this.container.appendChild(e),
        document.addEventListener(`keydown`, this.keyHandler),
        this.host.session.setHint(() => this.showHint()),
        this.host.session.registerDisposer(() => {
          (this.clearTimers(), document.removeEventListener(`keydown`, this.keyHandler));
        }),
        this.newRound());
    }
    clearTimers() {
      (this.timers.forEach(clearTimeout), (this.timers = []));
    }
    showHint() {
      let e = this.wrongButtons.filter((e) => !e.disabled);
      if (e.length <= 1) return;
      let t = e[Math.floor(this.host.session.random() * e.length)];
      ((t.disabled = !0), (t.style.opacity = `0.25`));
    }
    newRound() {
      this.locked = !1;
      let e = this.logic.next();
      ((this.problemEl.textContent = e.text),
        (this.choicesEl.innerHTML = ``),
        (this.buttons = []),
        (this.wrongButtons = []));
      for (let t of e.choices) {
        let n = document.createElement(`button`);
        ((n.textContent = String(t)),
          (n.style.cssText = `font-family:inherit;font-size:2rem;font-weight:bold;min-width:110px;height:84px;border:none;border-radius:18px;background:#5c7cfa;color:#fff;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,0.18);`),
          n.addEventListener(`click`, () => {
            this.locked ||
              n.disabled ||
              (t === e.answer
                ? ((this.locked = !0),
                  this.host.session.cheer(),
                  (this.score += 1),
                  this.host.session.reportScore(this.score),
                  (n.style.background = `#51cf66`),
                  this.timers.push(setTimeout(() => this.newRound(), 600)))
                : (this.host.audio.wrong(), (n.style.background = `#fa5252`), (n.disabled = !0)));
          }),
          this.choicesEl.appendChild(n),
          this.buttons.push(n),
          t !== e.answer && this.wrongButtons.push(n));
      }
    }
    destroy() {
      (this.clearTimers(),
        document.removeEventListener(`keydown`, this.keyHandler),
        (this.container.innerHTML = ``));
    }
  },
  r = { manifest, create: () => new n() };
export { r as default };
