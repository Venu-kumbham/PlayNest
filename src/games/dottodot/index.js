// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = [
    {
      name: `a star`,
      emoji: `⭐`,
      pts: [
        [0.5, 0.05],
        [0.61, 0.38],
        [0.95, 0.38],
        [0.68, 0.59],
        [0.79, 0.92],
        [0.5, 0.71],
        [0.21, 0.92],
        [0.32, 0.59],
        [0.05, 0.38],
        [0.39, 0.38],
      ],
    },
    {
      name: `a house`,
      emoji: `🏠`,
      pts: [
        [0.2, 0.45],
        [0.5, 0.15],
        [0.8, 0.45],
        [0.8, 0.9],
        [0.2, 0.9],
      ],
    },
    {
      name: `a boat`,
      emoji: `⛵`,
      pts: [
        [0.5, 0.1],
        [0.5, 0.6],
        [0.85, 0.6],
        [0.7, 0.85],
        [0.3, 0.85],
        [0.15, 0.6],
        [0.5, 0.6],
      ],
    },
    {
      name: `a fish`,
      emoji: `🐟`,
      pts: [
        [0.15, 0.5],
        [0.45, 0.3],
        [0.75, 0.35],
        [0.9, 0.5],
        [0.75, 0.65],
        [0.45, 0.7],
        [0.15, 0.5],
      ],
    },
    {
      name: `a heart`,
      emoji: `❤️`,
      pts: [
        [0.5, 0.85],
        [0.18, 0.5],
        [0.2, 0.25],
        [0.38, 0.2],
        [0.5, 0.35],
        [0.62, 0.2],
        [0.8, 0.25],
        [0.82, 0.5],
      ],
    },
  ],
  n = class {
    random;
    shape;
    next = 1;
    pictures = 0;
    constructor(e) {
      ((this.random = e), (this.shape = this.pickShape()));
    }
    pickShape() {
      return t[Math.floor(this.random() * t.length)];
    }
    get total() {
      return this.shape.pts.length;
    }
    tap(e) {
      return e === this.next
        ? ((this.next += 1), this.next > this.total ? ((this.pictures += 1), `complete`) : `progress`)
        : `wrong`;
    }
    newPicture() {
      ((this.shape = this.pickShape()), (this.next = 1));
    }
  },
  r = `http://www.w3.org/2000/svg`,
  i = class {
    manifest = manifest;
    host;
    container;
    logic;
    stage;
    svg;
    dots = [];
    timers = [];
    keyHandler = (e) => {
      if (e.repeat || !/^[0-9]$/.test(e.key)) return;
      let t = e.key === `0` ? 10 : Number(e.key);
      t >= 1 && t <= this.logic.total && (e.preventDefault(), this.onTap(t));
    };
    init(e) {
      ((this.host = e.host),
        (this.container = e.container),
        (this.logic = new n(() => this.host.session.random())));
    }
    mount() {
      ((this.container.innerHTML = ``), (this.container.style.position = `relative`));
      let e = document.createElement(`div`);
      ((e.textContent = `Tap the dots in order: 1, 2, 3 ...`),
        (e.style.cssText = `position:absolute;top:14px;left:0;right:0;text-align:center;font-size:1.3rem;font-weight:bold;color:#555;`),
        (this.stage = document.createElement(`div`)),
        (this.stage.style.cssText = `position:absolute;top:60px;bottom:10px;left:10px;right:10px;`),
        (this.svg = document.createElementNS(r, `svg`)),
        this.svg.setAttribute(`width`, `100%`),
        this.svg.setAttribute(`height`, `100%`),
        this.stage.appendChild(this.svg),
        this.container.append(e, this.stage),
        this.timers.push(setTimeout(() => this.newPicture(), 50)),
        document.addEventListener(`keydown`, this.keyHandler),
        this.host.session.setHint(() => this.showHint()),
        this.host.session.registerDisposer(() => {
          (this.clearTimers(), document.removeEventListener(`keydown`, this.keyHandler));
        }));
    }
    newPicture() {
      for (this.dots = []; this.svg.firstChild;) this.svg.removeChild(this.svg.firstChild);
      let e = this.stage.clientWidth || 360,
        t = this.stage.clientHeight || 360,
        n = Math.min(e, t) - 80,
        i = (e - n) / 2,
        a = (t - n) / 2;
      this.logic.shape.pts.forEach((e, t) => {
        let o = i + e[0] * n,
          s = a + e[1] * n,
          c = document.createElementNS(r, `g`);
        c.style.cursor = `pointer`;
        let l = document.createElementNS(r, `circle`);
        (l.setAttribute(`cx`, String(o)),
          l.setAttribute(`cy`, String(s)),
          l.setAttribute(`r`, `20`),
          l.setAttribute(`fill`, `#fff`),
          l.setAttribute(`stroke`, `#4dabf7`),
          l.setAttribute(`stroke-width`, `4`));
        let u = document.createElementNS(r, `text`);
        (u.setAttribute(`x`, String(o)),
          u.setAttribute(`y`, String(s + 7)),
          u.setAttribute(`text-anchor`, `middle`),
          u.setAttribute(`font-size`, `20`),
          u.setAttribute(`font-weight`, `bold`),
          u.setAttribute(`fill`, `#4dabf7`),
          (u.textContent = String(t + 1)),
          c.append(l, u),
          c.addEventListener(`click`, () => this.onTap(t + 1)),
          this.svg.appendChild(c),
          this.dots.push({ num: t + 1, x: o, y: s, circle: l }));
      });
    }
    onTap(e) {
      let t = this.logic.tap(e);
      if (t === `wrong`) {
        this.host.audio.wrong();
        return;
      }
      this.host.audio.flip();
      let n = this.dots[e - 1];
      (n.circle.setAttribute(`fill`, `#51cf66`),
        n.circle.setAttribute(`stroke`, `#2f9e44`),
        e > 1 && this.drawLine(this.dots[e - 2], n),
        t === `complete` &&
          (this.drawLine(this.dots[this.dots.length - 1], this.dots[0]),
          this.host.audio.win(),
          this.host.session.reportScore(this.logic.pictures),
          this.host.session.reportWin(`You drew ${this.logic.shape.name}! ${this.logic.shape.emoji}`),
          this.timers.push(
            setTimeout(() => {
              (this.logic.newPicture(), this.newPicture());
            }, 2800),
          )));
    }
    showHint() {
      let e = this.dots[this.logic.next - 1];
      if (e) {
        (e.circle.style.setProperty(`transform-box`, `fill-box`),
          e.circle.style.setProperty(`transform-origin`, `center`),
          e.circle.animate(
            [{ transform: `scale(1)` }, { transform: `scale(1.6)` }, { transform: `scale(1)` }],
            { duration: 600, iterations: 3 },
          ));
        try {
          if (window.speechSynthesis) {
            window.speechSynthesis.cancel();
            let e = new SpeechSynthesisUtterance(`Tap number ${this.logic.next}`);
            ((e.rate = 0.95), (e.pitch = 1.2), window.speechSynthesis.speak(e));
          }
        } catch {}
      }
    }
    drawLine(e, t) {
      let n = document.createElementNS(r, `line`);
      (n.setAttribute(`x1`, String(e.x)),
        n.setAttribute(`y1`, String(e.y)),
        n.setAttribute(`x2`, String(t.x)),
        n.setAttribute(`y2`, String(t.y)),
        n.setAttribute(`stroke`, `#845ef7`),
        n.setAttribute(`stroke-width`, `5`),
        n.setAttribute(`stroke-linecap`, `round`),
        this.svg.insertBefore(n, this.svg.firstChild));
    }
    clearTimers() {
      (this.timers.forEach(clearTimeout), (this.timers = []));
    }
    destroy() {
      (this.clearTimers(),
        document.removeEventListener(`keydown`, this.keyHandler),
        (this.container.innerHTML = ``));
    }
  },
  a = { manifest, create: () => new i() };
export { a as default };
