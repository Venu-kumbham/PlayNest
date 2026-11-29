// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = [`🍎`, `🍌`, `🍓`, `🍊`, `🍇`, `🍐`, `🍑`, `🍉`],
  n = class {
    random;
    score = 0;
    constructor(e) {
      this.random = e;
    }
    next() {
      return {
        emojiIndex: Math.floor(this.random() * t.length),
        xFraction: this.random(),
        speed: 1.5 + this.random() * 2,
      };
    }
    catch() {
      return ((this.score += 1), this.score);
    }
    get currentScore() {
      return this.score;
    }
  },
  r = 90,
  i = class {
    manifest = manifest;
    host;
    container;
    playArea;
    basket;
    logic;
    fruits = [];
    raf = 0;
    spawnTimer;
    running = !1;
    basketX = 0;
    leftHeld = !1;
    rightHeld = !1;
    speedMul = 1;
    spawnMs = 1e3;
    moveHandler = (e) => {
      let t = this.playArea.getBoundingClientRect(),
        n = `touches` in e && e.touches[0] ? e.touches[0].clientX : e.clientX;
      ((this.basketX = n - t.left - r / 2), this.clampBasket());
    };
    keyHandler = (e) => {
      (e.key === `ArrowLeft` && (this.leftHeld = e.type === `keydown`),
        e.key === `ArrowRight` && (this.rightHeld = e.type === `keydown`));
    };
    init(e) {
      ((this.host = e.host),
        (this.container = e.container),
        (this.logic = new n(() => this.host.session.random())));
      let t = this.host.profile.age;
      ((this.speedMul = t <= 4 ? 0.6 : t >= 6 ? 1.25 : 1),
        (this.spawnMs = t <= 4 ? 1300 : t >= 6 ? 800 : 1e3));
    }
    mount() {
      ((this.container.innerHTML = ``),
        (this.playArea = document.createElement(`div`)),
        (this.playArea.style.cssText = `position:absolute;inset:0;overflow:hidden;cursor:none;`),
        this.container.appendChild(this.playArea),
        (this.basket = document.createElement(`div`)),
        (this.basket.textContent = `🧺`),
        (this.basket.style.cssText = `position:absolute;font-size:70px;line-height:1;bottom:6px;`),
        this.playArea.appendChild(this.basket),
        (this.basketX = (this.playArea.clientWidth - r) / 2),
        this.clampBasket(),
        this.playArea.addEventListener(`mousemove`, this.moveHandler),
        this.playArea.addEventListener(`touchmove`, this.moveHandler, { passive: !0 }),
        document.addEventListener(`keydown`, this.keyHandler),
        document.addEventListener(`keyup`, this.keyHandler),
        (this.running = !0),
        (this.fruits = []),
        this.spawn(),
        (this.spawnTimer = setInterval(() => this.spawn(), this.spawnMs)),
        (this.raf = requestAnimationFrame(this.tick)),
        this.host.session.registerDisposer(() => this.teardown()));
    }
    clampBasket() {
      let e = this.playArea.clientWidth - r;
      ((this.basketX = Math.max(0, Math.min(e, this.basketX))),
        (this.basket.style.left = `${this.basketX}px`));
    }
    spawn() {
      let e = this.logic.next(),
        n = document.createElement(`div`);
      ((n.textContent = t[e.emojiIndex]),
        (n.style.cssText = `position:absolute;font-size:46px;line-height:1;`));
      let r = e.xFraction * Math.max(1, this.playArea.clientWidth - 46);
      ((n.style.left = `${r}px`),
        (n.style.top = `-50px`),
        this.playArea.appendChild(n),
        this.fruits.push({ el: n, x: r, y: -50, speed: e.speed * this.speedMul }));
    }
    remove(e) {
      e.el.remove();
      let t = this.fruits.indexOf(e);
      t >= 0 && this.fruits.splice(t, 1);
    }
    tick = () => {
      if (!this.running) return;
      (this.leftHeld && (this.basketX -= 7),
        this.rightHeld && (this.basketX += 7),
        (this.leftHeld || this.rightHeld) && this.clampBasket());
      let e = this.playArea.clientHeight - 70;
      for (let t = this.fruits.length - 1; t >= 0; t--) {
        let n = this.fruits[t];
        ((n.y += n.speed), (n.el.style.top = `${n.y}px`));
        let i = n.x + 23;
        if (n.y + 46 >= e && i >= this.basketX && i <= this.basketX + r) {
          (this.host.audio.catch(), this.host.session.reportScore(this.logic.catch()), this.remove(n));
          continue;
        }
        n.y > this.playArea.clientHeight && this.remove(n);
      }
      this.raf = requestAnimationFrame(this.tick);
    };
    teardown() {
      ((this.running = !1),
        (this.raf &&= (cancelAnimationFrame(this.raf), 0)),
        (this.spawnTimer &&= (clearInterval(this.spawnTimer), void 0)),
        this.playArea?.removeEventListener(`mousemove`, this.moveHandler),
        this.playArea?.removeEventListener(`touchmove`, this.moveHandler),
        document.removeEventListener(`keydown`, this.keyHandler),
        document.removeEventListener(`keyup`, this.keyHandler),
        (this.fruits = []));
    }
    destroy() {
      (this.teardown(), (this.container.innerHTML = ``));
    }
  },
  a = { manifest, create: () => new i() };
export { a as default };
