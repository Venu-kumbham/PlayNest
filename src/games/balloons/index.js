// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = [`#ff6b9d`, `#a368f0`, `#4dabf7`, `#51cf66`, `#ffa94d`, `#ffd43b`, `#ff8787`],
  n = class {
    random;
    score = 0;
    constructor(e) {
      this.random = e;
    }
    next() {
      return {
        leftFraction: this.random(),
        size: 60 + this.random() * 50,
        speed: 0.8 + this.random() * 1.4,
        colorIndex: Math.floor(this.random() * t.length),
        wobble: this.random() * Math.PI * 2,
      };
    }
    pop() {
      return ((this.score += 1), this.score);
    }
    get currentScore() {
      return this.score;
    }
  },
  r = class {
    manifest = manifest;
    host;
    container;
    playArea;
    logic;
    balloons = [];
    raf = 0;
    spawnTimer;
    running = !1;
    speedMul = 1;
    spawnMs = 900;
    init(e) {
      ((this.host = e.host),
        (this.container = e.container),
        (this.logic = new n(() => this.host.session.random())));
      let t = this.host.profile.age;
      ((this.speedMul = t <= 4 ? 0.65 : t >= 6 ? 1.15 : 1),
        (this.spawnMs = t <= 4 ? 1200 : t >= 6 ? 750 : 900));
    }
    mount() {
      ((this.container.innerHTML = ``),
        (this.playArea = document.createElement(`div`)),
        (this.playArea.style.cssText = `position:absolute;inset:0;overflow:hidden;`),
        this.container.appendChild(this.playArea),
        (this.running = !0),
        (this.balloons = []));
      for (let e = 0; e < 4; e++) this.spawn();
      ((this.spawnTimer = setInterval(() => {
        this.balloons.length < 14 && this.spawn();
      }, this.spawnMs)),
        (this.raf = requestAnimationFrame(this.tick)),
        this.host.session.registerDisposer(() => this.teardown()));
    }
    spawn() {
      let e = this.logic.next(),
        n = this.playArea.clientWidth || 360,
        r = e.leftFraction * Math.max(1, n - e.size),
        i = document.createElement(`div`);
      ((i.textContent = `🎈`),
        (i.style.cssText = `position:absolute;line-height:1;cursor:pointer;filter:drop-shadow(2px 4px 3px rgba(0,0,0,0.2));`),
        (i.style.fontSize = `${e.size}px`),
        (i.style.color = t[e.colorIndex]),
        (i.style.left = `${r}px`));
      let a = {
        el: i,
        y: (this.playArea.clientHeight || 480) + e.size,
        speed: e.speed * this.speedMul,
        size: e.size,
        wobble: e.wobble,
        baseLeft: r,
      };
      ((i.style.top = `${a.y}px`),
        i.addEventListener(`click`, (e) => {
          (e.stopPropagation(), this.pop(a));
        }),
        this.playArea.appendChild(i),
        this.balloons.push(a));
    }
    pop(e) {
      e.popped ||
        ((e.popped = !0),
        this.host.audio.pop(),
        this.host.session.reportScore(this.logic.pop()),
        (e.el.textContent = `💥`),
        (e.el.style.transition = `transform 0.15s ease, opacity 0.15s ease`),
        (e.el.style.transform = `scale(1.6)`),
        (e.el.style.opacity = `0`),
        setTimeout(() => this.remove(e), 150));
    }
    remove(e) {
      e.el.remove();
      let t = this.balloons.indexOf(e);
      t >= 0 && this.balloons.splice(t, 1);
    }
    tick = () => {
      if (this.running) {
        for (let e = this.balloons.length - 1; e >= 0; e--) {
          let t = this.balloons[e];
          t.popped ||
            ((t.y -= t.speed),
            (t.wobble += 0.05),
            (t.el.style.top = `${t.y}px`),
            (t.el.style.left = `${t.baseLeft + Math.sin(t.wobble) * 15}px`),
            t.y < -t.size && this.remove(t));
        }
        this.raf = requestAnimationFrame(this.tick);
      }
    };
    teardown() {
      ((this.running = !1),
        (this.raf &&= (cancelAnimationFrame(this.raf), 0)),
        (this.spawnTimer &&= (clearInterval(this.spawnTimer), void 0)),
        (this.balloons = []));
    }
    destroy() {
      (this.teardown(), (this.container.innerHTML = ``));
    }
  },
  i = { manifest, create: () => new r() };
export { i as default };
