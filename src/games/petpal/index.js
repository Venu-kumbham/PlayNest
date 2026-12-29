import manifest from './manifest.js';

export const SPECIES = ['🐶', '🐱', '🐰', '🐹', '🐥', '🦊'];
export const STAGE_AT = [0, 12, 35]; // love needed for baby / kid / big
export const UNLOCKS = [
  { at: 5, item: '🎩', kind: 'hat' },
  { at: 10, item: '🪴', kind: 'decor' },
  { at: 16, item: '👑', kind: 'hat' },
  { at: 22, item: '🖼️', kind: 'decor' },
  { at: 30, item: '🕶️', kind: 'hat' },
  { at: 40, item: '🧸', kind: 'decor' },
];
export const EGG_TAPS = 3;
const GAIN = { feed: 1, play: 1, wash: 2, sleep: 1 };

export const actionsFor = (age) => (age <= 4 ? ['feed', 'play'] : ['feed', 'wash', 'play', 'sleep']);

/** Pure pet state: hatching, love, growth, unlocks. The pet can never get worse. */
export class PetLogic {
  constructor(random = Math.random, age = 6, saved = null) {
    this.random = random;
    this.age = age;
    this.species = null;
    this.love = 0;
    this.hat = null;
    this.eggTaps = 0;
    this.sleeping = false;
    this.scrub = 0;
    if (saved && typeof saved === 'object') {
      if (SPECIES.includes(saved.species)) this.species = saved.species;
      this.love = Math.max(0, Number(saved.love) || 0);
      this.hat = saved.hat ?? null;
    }
  }
  get hatched() {
    return !!this.species;
  }
  get actions() {
    return actionsFor(this.age);
  }
  get stage() {
    let s = 0;
    STAGE_AT.forEach((t, i) => { if (this.love >= t) s = i; });
    return s;
  }
  get unlocked() {
    return UNLOCKS.filter((u) => this.love >= u.at);
  }
  get hats() {
    return this.unlocked.filter((u) => u.kind === 'hat').map((u) => u.item);
  }
  get decor() {
    return this.unlocked.filter((u) => u.kind === 'decor').map((u) => u.item);
  }
  get scrubGoal() {
    return this.age >= 8 ? 8 : 4;
  }
  /** returns 'crack' or 'hatched' */
  tapEgg() {
    if (this.hatched) return 'hatched';
    this.eggTaps++;
    if (this.eggTaps >= EGG_TAPS) {
      this.species = SPECIES[Math.floor(this.random() * SPECIES.length)];
      return 'hatched';
    }
    return 'crack';
  }
  /** Add love for a care action. Returns { gain, grew, unlocked[] } */
  care(kind, bonus = 0) {
    if (!this.hatched) return { gain: 0, grew: false, unlocked: [] };
    const before = this.love;
    const stage = this.stage;
    const gain = (GAIN[kind] ?? 1) + bonus;
    this.love += gain;
    return {
      gain,
      grew: this.stage > stage,
      unlocked: UNLOCKS.filter((u) => u.at > before && u.at <= this.love),
    };
  }
  /** Scrubbing progress; returns true the moment the bath is complete. */
  scrubStep(n = 1) {
    this.scrub += n;
    if (this.scrub >= this.scrubGoal) { this.scrub = 0; return true; }
    return false;
  }
  setHat(h) {
    if (h === null || this.hats.includes(h)) this.hat = h;
  }
  cycleHat() {
    const list = [null, ...this.hats];
    this.hat = list[(list.indexOf(this.hat) + 1) % list.length];
    return this.hat;
  }
  serialize() {
    return { species: this.species, love: this.love, hat: this.hat };
  }
}

/** Bounded squash-and-stretch spring: frame-rate independent, never flips or explodes. */
export class SquashSpring {
  constructor() { this.x = 1; this.y = 1; this.vx = 0; this.vy = 0; }
  poke(power = 0.3) {
    const cl = (v) => Math.max(-0.12, Math.min(0.12, v));
    this.vy = cl(this.vy - power * 0.3);
    this.vx = cl(this.vx + power * 0.2);
  }
  update(dtMs) {
    const dt = Math.min(Math.max(0, dtMs || 0), 50);
    const n = Math.max(1, Math.ceil(dt / 8));
    const h = dt / n;
    const clamp = (v) => Math.max(0.7, Math.min(1.3, v));
    for (let i = 0; i < n; i++) {
      this.vx += (1 - this.x) * 0.012 * h;
      this.vy += (1 - this.y) * 0.012 * h;
      const d = Math.pow(0.9, h / 16);
      this.vx *= d; this.vy *= d;
      this.x = clamp(this.x + this.vx * h * 0.06);
      this.y = clamp(this.y + this.vy * h * 0.06);
    }
  }
}

/** Catch-the-food mini game (age 8+). Never fails: just counts catches. */
export class CatchLogic {
  constructor(random = Math.random, total = 12) {
    this.random = random;
    this.total = total;
    this.spawned = 0;
    this.caught = 0;
    this.missed = 0;
    this.x = 0.5; // basket centre, 0..1
    this.items = [];
    this.nextIn = 300;
    this._id = 0;
  }
  get done() {
    return this.spawned >= this.total && this.items.length === 0;
  }
  moveTo(x) {
    this.x = Math.min(1, Math.max(0, x));
  }
  update(dt) {
    this.nextIn -= dt;
    if (this.spawned < this.total && this.nextIn <= 0) {
      this.items.push({ id: ++this._id, x: 0.1 + this.random() * 0.8, y: 0 });
      this.spawned++;
      this.nextIn = 800 + this.random() * 500;
    }
    const caughtNow = [];
    for (const it of this.items) {
      it.y += dt / 2200;
      if (it.y >= 0.88 && Math.abs(it.x - this.x) <= 0.16) { it.hit = true; this.caught++; caughtNow.push(it); }
      else if (it.y >= 1) { it.gone = true; this.missed++; }
    }
    this.items = this.items.filter((it) => !it.hit && !it.gone);
    return caughtNow;
  }
}

const FOODS = ['🍎', '🍌', '🥕'];
const BG_DAY = 'linear-gradient(#bfe9ff,#e8f8ff 55%)';
const BG_NIGHT = 'linear-gradient(#1d2a5c,#3b3a85 60%)';

class Game {
  manifest = manifest;
  init({ host, container }) {
    this.host = host;
    this.container = container;
  }
  mount() {
    const { host } = this;
    const c = this.container;
    c.innerHTML = '';
    this.alive = true;
    this.t = 0;
    this.pending = [];
    this.petCount = 0;
    this.mode = null;
    this.sq = new SquashSpring();
    this.parx = 0;
    this.logic = new PetLogic(() => host.session.random(), host.profile?.age ?? 6);
    this.parts = host.fx.particles();

    const root = (this.root = document.createElement('div'));
    root.style.cssText =
      'position:absolute;inset:0;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none;font-family:inherit;display:flex;flex-direction:column;background:#fff;';
    c.appendChild(root);

    // room
    const room = (this.room = document.createElement('div'));
    room.style.cssText = 'position:relative;flex:1;min-height:0;overflow:hidden;';
    root.appendChild(room);
    const wall = document.createElement('div');
    wall.style.cssText = 'position:absolute;inset:0 0 28% 0;background:linear-gradient(#ffe9f3,#fff3e0);';
    const floor = document.createElement('div');
    floor.style.cssText = 'position:absolute;inset:72% 0 0 0;background:linear-gradient(#e8b98a,#d49a66);';
    this.win = document.createElement('div');
    this.win.style.cssText = `position:absolute;left:8%;top:8%;width:26%;aspect-ratio:1;border-radius:18px;border:6px solid #fff;box-shadow:0 5px 0 rgba(0,0,0,.18);background:${BG_DAY};transition:background .8s;overflow:hidden;`;
    this.sun = document.createElement('div');
    this.sun.textContent = '☀️';
    this.sun.style.cssText = 'position:absolute;left:25%;top:18%;font-size:min(8vmin,48px);transition:transform .8s;';
    this.win.appendChild(this.sun);
    this.decorLayer = document.createElement('div');
    this.decorLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;will-change:transform;';
    room.append(wall, floor, this.win, this.decorLayer);

    this.petBox = document.createElement('div');
    this.petBox.style.cssText = 'position:absolute;left:50%;top:60%;width:0;height:0;';
    this.petEl = document.createElement('div');
    this.petEl.style.cssText = 'position:absolute;left:0;top:0;line-height:1;transform-origin:50% 90%;will-change:transform;cursor:pointer;touch-action:none;';
    this.hatEl = document.createElement('div');
    this.hatEl.style.cssText = 'position:absolute;left:0;top:0;line-height:1;pointer-events:none;';
    this.zzz = document.createElement('div');
    this.zzz.textContent = '💤';
    this.zzz.style.cssText = 'position:absolute;display:none;pointer-events:none;';
    this.foam = document.createElement('div');
    this.foam.style.cssText = 'position:absolute;pointer-events:none;line-height:1;opacity:0;';
    this.foam.textContent = '🫧🫧🫧';
    this.moodEl = document.createElement('div');
    this.moodEl.style.cssText = 'position:absolute;pointer-events:none;line-height:1;';
    this.petBox.append(this.petEl, this.moodEl, this.hatEl, this.zzz, this.foam);
    room.appendChild(this.petBox);

    this.ball = document.createElement('div');
    this.ball.textContent = '🎾';
    this.ball.style.cssText = 'position:absolute;display:none;line-height:1;cursor:pointer;touch-action:none;';
    room.appendChild(this.ball);

    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    room.appendChild(this.canvas);
    this.ctx = this.canvas.getContext ? this.canvas.getContext('2d') : null;

    this.nightVeil = document.createElement('div');
    this.nightVeil.style.cssText = 'position:absolute;inset:0;background:rgba(10,15,60,.5);opacity:0;transition:opacity .8s;pointer-events:none;';
    room.appendChild(this.nightVeil);

    // food tray + toolbar
    this.tray = document.createElement('div');
    this.tray.style.cssText = 'flex:none;display:none;justify-content:center;gap:14px;padding:6px;background:rgba(255,255,255,.8);';
    root.appendChild(this.tray);
    this.bar = document.createElement('div');
    this.bar.style.cssText = 'flex:none;display:flex;justify-content:center;gap:8px;padding:8px 6px calc(8px + env(safe-area-inset-bottom,0px));background:#fff;box-shadow:0 -4px 0 rgba(0,0,0,.08);flex-wrap:nowrap;overflow-x:auto;justify-content:safe center;';
    root.appendChild(this.bar);

    this.loveEl = document.createElement('div');
    this.loveEl.style.cssText = 'position:absolute;left:10px;top:10px;font-weight:bold;font-size:22px;color:#444;background:#fff;border-radius:18px;padding:4px 14px;box-shadow:0 4px 0 rgba(0,0,0,.18);';
    room.appendChild(this.loveEl);
    this.hatBtn = this.mkBtn('🎩', 'Change hat');
    this.hatBtn.style.cssText += 'position:absolute;right:10px;top:10px;display:none;';
    this.hatBtn.onclick = () => { this.logic.cycleHat(); this.paintPet(); host.fx.pop(this.hatBtn); this.save(); };
    room.appendChild(this.hatBtn);

    this.layout = () => {
      const w = room.clientWidth || 360;
      const h = room.clientHeight || 420;
      this.W = w; this.H = h;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.canvas.width = w * dpr; this.canvas.height = h * dpr;
      this.ctx?.setTransform?.(dpr, 0, 0, dpr, 0, 0);
      this.paintPet();
      this.paintDecor();
    };

    // pointer: pet petting, scrubbing, food drag, ball drag, basket
    this.onDown = (e) => this.pointerDown(e);
    this.onMove = (e) => this.pointerMove(e);
    this.onUp = (e) => this.pointerUp(e);
    root.addEventListener('pointerdown', this.onDown);
    root.addEventListener('pointermove', this.onMove);
    root.addEventListener('pointerup', this.onUp);
    root.addEventListener('pointercancel', this.onUp);
    this.onKey = (e) => this.keyDown(e);
    document.addEventListener('keydown', this.onKey);

    this.buildBar();
    this.layout();
    if (typeof ResizeObserver !== 'undefined') { this.ro = new ResizeObserver(this.layout); this.ro.observe(room); }
    else window.addEventListener('resize', this.layout);

    host.session.setHint(() => this.hint());
    this.playSong();
    this.stopLoop = host.fx.loop((dt) => this.tick(dt));
    host.session.registerDisposer(() => this.teardown());

    // load saved pet
    Promise.resolve(host.storage?.load?.('pet')).then((saved) => {
      if (!this.alive) return;
      if (saved && saved.species) {
        this.logic = new PetLogic(() => host.session.random(), host.profile?.age ?? 6, saved);
        this.welcomeBack = true;
        this.buildBar();
        this.paintPet();
        this.paintDecor();
        this.pending.push({ t: 400, fn: () => { this.hearts(); this.setMood('dance'); host.fx.pop(this.petEl); } });
        host.session.reportScore(this.logic.love);
      }
    }).catch(() => {});
  }
  mkBtn(t, label) {
    const b = document.createElement('button');
    b.textContent = t;
    b.setAttribute('aria-label', label);
    b.style.cssText = 'width:64px;height:64px;border:0;border-radius:22px;background:#fff;font-size:32px;box-shadow:0 6px 0 rgba(0,0,0,.2);cursor:pointer;touch-action:manipulation;';
    return b;
  }
  buildBar() {
    this.bar.innerHTML = '';
    this.btns = {};
    const L = this.logic;
    const big = L.age <= 4;
    const defs = { feed: ['🍎', 'Feed'], wash: ['🛁', 'Wash'], play: ['🎾', 'Play'], sleep: ['💤', 'Sleep'] };
    const acts = [...L.actions];
    if (L.age >= 8) acts.push('catch');
    defs.catch = ['🧺', 'Catch food'];
    for (const a of acts) {
      const b = this.mkBtn(defs[a][0], defs[a][1]);
      if (acts.length > 4) b.style.cssText += 'width:56px;height:56px;font-size:28px;border-radius:18px;flex:none;';
      if (big) b.style.cssText += 'width:96px;height:96px;font-size:52px;border-radius:30px;';
      b.style.background = '#ffe8f2';
      b.onclick = () => this.setMode(a);
      this.btns[a] = b;
      this.bar.appendChild(b);
    }
    this.bar.style.display = L.hatched ? 'flex' : 'none';
    this.hatBtn.style.display = L.hatched && L.hats.length ? 'block' : 'none';
  }
  playSong() {
    const m = this.host.music;
    if (this.logic.sleeping) m.play('ocean', { bpm: 52, volume: 0.4 });
    else m.play('meadow', { bpm: 82, volume: 0.5 });
  }
  setMood(mood) {
    this.mood = mood;
    this.moodT = 1600;
    this.paintPet();
  }
  petSize() {
    const base = Math.min(this.W || 360, this.H || 420) * 0.34;
    const mult = !this.logic.hatched ? 0.9 : [0.7, 0.9, 1.1][this.logic.stage];
    return Math.max(56, base * mult);
  }
  paintPet() {
    const L = this.logic;
    const s = this.petSize();
    this.petEl.style.fontSize = s + 'px';
    this.petEl.style.left = -s * 0.5 + 'px';
    this.petEl.style.top = -s * 0.9 + 'px';
    this.petEl.textContent = L.hatched ? L.species : '🥚';
    this.hatEl.style.fontSize = s * 0.4 + 'px';
    this.hatEl.style.left = -s * 0.2 + 'px';
    this.hatEl.style.top = -s * 1.0 + 'px';
    this.hatEl.textContent = L.hatched && L.hat ? L.hat : '';
    this.zzz.style.fontSize = s * 0.3 + 'px';
    this.zzz.style.left = s * 0.35 + 'px';
    this.zzz.style.top = -s * 1.2 + 'px';
    this.zzz.style.display = L.sleeping ? 'block' : 'none';
    this.foam.style.fontSize = s * 0.4 + 'px';
    this.foam.style.left = -s * 0.45 + 'px';
    this.foam.style.top = -s * 0.95 + 'px';
    const face = L.sleeping ? '😴' : this.mood === 'dance' ? '🥳' : this.mood === 'happy' ? '😄' : L.hatched ? '😊' : '';
    this.moodEl.textContent = face;
    this.moodEl.style.fontSize = s * 0.26 + 'px';
    this.moodEl.style.left = s * 0.32 + 'px';
    this.moodEl.style.top = -s * 0.75 + 'px';
    this.moodEl.style.opacity = this.mood || L.sleeping ? '1' : '0.75';
    this.petEl.style.filter = '';
    this.loveEl.textContent = L.hatched ? '❤️ ' + L.love : '🥚 ' + (L.eggTaps) + '/' + EGG_TAPS;
    this.hatBtn.textContent = L.hat || '🎩';
    this.ball.style.fontSize = s * 0.28 + 'px';
  }
  paintDecor() {
    this.decorLayer.innerHTML = '';
    const slots = [[0.62, 0.62], [0.85, 0.2], [0.14, 0.64]];
    this.logic.decor.forEach((d, i) => {
      const el = document.createElement('div');
      el.textContent = d;
      const sz = Math.min(this.W || 360, this.H || 420) * 0.16;
      el.style.cssText = `position:absolute;left:${slots[i % 3][0] * 100}%;top:${slots[i % 3][1] * 100}%;font-size:${sz}px;line-height:1;`;
      this.decorLayer.appendChild(el);
    });
  }
  setMode(m) {
    const { host } = this;
    const L = this.logic;
    if (m === 'catch') { this.startCatch(); return; }
    if (this.catchGame) this.endCatch();
    if (L.sleeping && m !== 'sleep') this.wake();
    if (m === 'sleep') { this.toggleSleep(); return; }
    this.mode = this.mode === m ? null : m;
    for (const [k, b] of Object.entries(this.btns)) b.style.background = k === this.mode ? '#ffd43b' : '#ffe8f2';
    this.tray.style.display = 'none';
    this.ball.style.display = 'none';
    this.foam.style.opacity = '0';
    if (this.mode === 'feed') this.showFood();
    if (this.mode === 'play') this.showBall();
    if (this.mode === 'wash') { this.foam.style.opacity = '0.0'; host.fx.pulse?.(this.petEl, 600, 2); }
    host.music.note('pop', 600 + Math.random() * 200);
  }
  showFood() {
    this.tray.innerHTML = '';
    this.tray.style.display = 'flex';
    FOODS.forEach((f) => {
      const b = document.createElement('div');
      b.textContent = f;
      b.dataset.food = f;
      b.style.cssText = 'font-size:48px;line-height:1;padding:6px 10px;border-radius:20px;background:#fff;box-shadow:0 4px 0 rgba(0,0,0,.18);cursor:grab;touch-action:none;';
      b.onclick = () => this.feed(b);
      this.tray.appendChild(b);
    });
  }
  showBall() {
    const s = this.petSize();
    this.ball.style.display = 'block';
    this.ballPos = { x: (this.W || 360) * 0.25, y: (this.H || 420) * 0.68, vx: 0, vy: 0, held: false };
    this.moveBall();
    this.ball.style.fontSize = s * 0.28 + 'px';
  }
  moveBall() {
    const b = this.ballPos;
    if (b) this.ball.style.transform = `translate(${b.x}px,${b.y}px)`;
  }
  petCenter() {
    return { x: (this.W || 360) / 2, y: (this.H || 420) * 0.6 - this.petSize() * 0.45 };
  }
  localPoint(e) {
    const r = this.room.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  nearPet(p, k = 0.6) {
    const c = this.petCenter();
    return Math.hypot(p.x - c.x, p.y - c.y) < this.petSize() * k;
  }
  pointerDown(e) {
    const L = this.logic;
    const p = this.localPoint(e);
    this.parx = ((p.x / (this.W || 360)) - 0.5) * 2;
    if (this.catchGame) { this.catchGame.moveTo(p.x / (this.W || 360)); return; }
    const t = e.target;
    const food = t?.dataset?.food;
    if (food) { this.drag = { type: 'food', el: t, id: e.pointerId }; this.startDragGhost(t, p); return; }
    if (this.mode === 'play' && this.ballPos && t === this.ball) {
      this.ballPos.held = true; this.drag = { type: 'ball', id: e.pointerId, last: p, lt: performance.now() }; return;
    }
    if (!L.hatched) { this.pokeEgg(); return; }
    if (this.nearPet(p, 0.7)) {
      this.drag = { type: 'pet', id: e.pointerId, last: p, dist: 0 };
      this.petIt(p);
    }
  }
  pointerMove(e) {
    const p = this.localPoint(e);
    this.parx = ((p.x / (this.W || 360)) - 0.5) * 2;
    if (this.catchGame) { if (e.buttons || e.pointerType === 'touch') this.catchGame.moveTo(p.x / (this.W || 360)); return; }
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    if (d.type === 'food') this.moveGhost(p);
    if (d.type === 'ball') {
      this.ballPos.x = p.x - 14; this.ballPos.y = p.y - 14;
      const now = performance.now();
      d.vx = (p.x - d.last.x) / Math.max(1, now - d.lt);
      d.vy = (p.y - d.last.y) / Math.max(1, now - d.lt);
      d.last = p; d.lt = now;
      this.moveBall();
    }
    if (d.type === 'pet' && this.mode === 'wash' && this.nearPet(p, 0.7)) {
      d.dist += Math.hypot(p.x - d.last.x, p.y - d.last.y);
      d.last = p;
      if (d.dist > 50) { d.dist = 0; this.scrub(p); }
    }
  }
  pointerUp(e) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (d.type === 'food') {
      const p = this.localPoint(e);
      this.endGhost();
      if (this.nearPet(p, 0.8)) this.feed(d.el);
    }
    if (d.type === 'ball') {
      this.ballPos.held = false;
      this.ballPos.vx = (d.vx || 0.2) * 0.6;
      this.ballPos.vy = (d.vy || -0.3) * 0.6;
      this.throws = (this.throws || 0) + 1;
      this.host.music.note('pluck', 500 + Math.random() * 300);
    }
  }
  startDragGhost(src, p) {
    this.ghost = document.createElement('div');
    this.ghost.textContent = src.dataset.food;
    this.ghost.style.cssText = 'position:absolute;left:0;top:0;font-size:48px;line-height:1;pointer-events:none;z-index:5;';
    this.room.appendChild(this.ghost);
    this.moveGhost(p);
  }
  moveGhost(p) {
    if (this.ghost) this.ghost.style.transform = `translate(${p.x - 24}px,${p.y - 24}px)`;
  }
  endGhost() {
    this.ghost?.remove();
    this.ghost = null;
  }
  keyDown(e) {
    const L = this.logic;
    const k = e.key;
    if (this.catchGame) {
      if (k === 'ArrowLeft') this.catchGame.moveTo(this.catchGame.x - 0.08);
      if (k === 'ArrowRight') this.catchGame.moveTo(this.catchGame.x + 0.08);
      return;
    }
    if (!L.hatched) { if (k === ' ' || k === 'Enter') this.pokeEgg(); return; }
    const acts = ['feed', 'wash', 'play', 'sleep'];
    const map = L.age <= 4 ? { 1: 'feed', 2: 'play' } : { 1: 'feed', 2: 'wash', 3: 'play', 4: 'sleep' };
    if (map[k]) { this.setMode(map[k]); return; }
    if (k === ' ' || k === 'Enter') {
      if (this.mode === 'feed') this.feed(null);
      else if (this.mode === 'wash') this.scrub(this.petCenter());
      else if (this.mode === 'play') this.throwBall();
      else this.petIt(this.petCenter());
    }
    void acts;
  }
  pokeEgg() {
    const { host } = this;
    const r = this.logic.tapEgg();
    this.poke(0.25);
    host.fx.wobble(this.petEl);
    const c = this.petCenter();
    host.music.degree('pluck', this.logic.eggTaps * 2, 'pentatonic', 60);
    if (r === 'hatched') {
      this.parts.confetti(c.x, c.y, 40);
      this.parts.stars(c.x, c.y, 10);
      host.music.degree('sparkle', 7, 'pentatonic', 72);
      host.session.cheer();
      this.buildBar();
      this.paintPet();
      this.poke(0.5);
      host.fx.floatText(this.room, 'Hello!', { x: c.x, y: c.y - 40, color: '#ff6b9d' });
      this.save();
    } else {
      this.parts.burst(c.x, c.y, { count: 8, speed: 120, size: 5, life: 0.5, colors: ['#fff', '#ffe9a8'] });
      this.paintPet();
    }
  }
  poke(power = 0.3) {
    this.sq.poke(power);
  }
  hearts(n = 3) {
    const c = this.petCenter();
    for (let i = 0; i < n; i++) {
      this.host.fx.floatText(this.room, '❤️', { x: c.x + (Math.random() - 0.5) * 90, y: c.y - 30 - Math.random() * 20, size: 26 });
    }
    this.parts.sparkles(c.x, c.y, 8);
  }
  petIt(p) {
    if (!this.logic.hatched) return;
    const { host } = this;
    this.poke(0.2);
    this.petCount++;
    host.music.degree('bell', this.petCount % 9, 'pentatonic', 64);
    host.fx.floatText(this.room, '❤️', { x: p.x, y: p.y - 20, size: 24 });
    this.setMood('happy');
    if (this.logic.sleeping) this.wake();
  }
  gain(kind, bonus = 0) {
    const { host } = this;
    const L = this.logic;
    const res = L.care(kind, bonus);
    this.hearts(2);
    this.setMood('happy');
    this.poke(0.4);
    host.audio.sparkle?.();
    host.session.reportScore(L.love);
    for (const u of res.unlocked) {
      host.session.cheer();
      const c = this.petCenter();
      this.parts.confetti(c.x, c.y, 30);
      host.fx.floatText(this.room, 'New ' + u.item + '!', { x: c.x, y: c.y - 70, color: '#a368f0', size: 34 });
      host.music.degree('sparkle', 9, 'pentatonic', 72);
      if (u.kind === 'hat' && !L.hat) L.setHat(u.item);
    }
    if (res.unlocked.length) { this.buildBar(); this.paintDecor(); }
    if (res.grew) {
      const c = this.petCenter();
      this.parts.stars(c.x, c.y, 14);
      host.fx.floatText(this.room, 'Growing up!', { x: c.x, y: c.y - 100, color: '#ff6b9d', size: 34 });
      host.session.cheer();
      if (L.stage === 1) host.session.reportWin('Your pet grew up!');
      this.setMood('dance');
      host.fx.pop(this.petEl, 600);
    }
    this.paintPet();
    this.save();
  }
  feed(srcEl) {
    if (!this.logic.hatched || this.catchGame) return;
    const { host } = this;
    const c = this.petCenter();
    this.pending.push({ t: 0, fn: () => host.music.note('pop', 440) });
    this.parts.burst(c.x, c.y + 10, { count: 8, speed: 100, size: 5, life: 0.5 });
    this.pending.push({ t: 180, fn: () => host.music.note('pop', 523) });
    if (srcEl) host.fx.squash(srcEl, 250);
    host.fx.squash(this.petEl, 350);
    host.fx.floatText(this.room, 'Yum!', { x: c.x, y: c.y - 60, color: '#ff8787' });
    this.gain('feed');
  }
  scrub(p) {
    const { host } = this;
    this.foam.style.opacity = '1';
    host.music.note('hat', 4000);
    this.parts.burst(p.x, p.y, { count: 6, speed: 90, size: 7, life: 0.7, colors: ['#e7f5ff', '#a5d8ff', '#fff'] });
    host.fx.wobble(this.petEl, 300);
    if (this.logic.scrubStep(1)) {
      this.foam.style.opacity = '0';
      host.fx.floatText(this.room, 'Squeaky clean!', { x: this.petCenter().x, y: this.petCenter().y - 70, color: '#4dabf7' });
      this.gain('wash');
    }
  }
  throwBall() {
    if (!this.ballPos) return;
    this.ballPos.vx = 0.25; this.ballPos.vy = -0.5; this.throws = (this.throws || 0) + 1;
  }
  toggleSleep() {
    const L = this.logic;
    if (!L.hatched) return;
    if (L.sleeping) { this.wake(); return; }
    L.sleeping = true;
    this.mode = null;
    this.tray.style.display = 'none';
    this.ball.style.display = 'none';
    this.setNight(true);
    this.playSong();
    this.btns.sleep && (this.btns.sleep.style.background = '#ffd43b');
    this.gain('sleep');
  }
  wake() {
    const L = this.logic;
    if (!L.sleeping) return;
    L.sleeping = false;
    this.setNight(false);
    this.playSong();
    if (this.btns?.sleep) this.btns.sleep.style.background = '#ffe8f2';
    this.setMood('happy');
    this.paintPet();
  }
  setNight(on) {
    this.win.style.background = on ? BG_NIGHT : BG_DAY;
    this.sun.textContent = on ? '🌙' : '☀️';
    this.nightVeil.style.opacity = on ? '1' : '0';
  }
  hint() {
    const L = this.logic;
    const { host } = this;
    if (!L.hatched) { host.fx.pulse(this.petEl, 400, 4); return; }
    const key = this.mode ? this.mode : L.actions[0];
    const b = this.btns[key] || this.btns[L.actions[0]];
    if (b) host.fx.pulse(b, 400, 4);
  }
  // ----- catch mini-game -----
  startCatch() {
    const { host } = this;
    if (this.catchGame || !this.logic.hatched) return;
    this.mode = null;
    this.tray.style.display = 'none';
    this.ball.style.display = 'none';
    this.catchGame = new CatchLogic(() => host.session.random(), 12);
    this.catchEls = new Map();
    this.basket = document.createElement('div');
    this.basket.textContent = '🧺';
    this.basket.style.cssText = `position:absolute;left:0;top:0;font-size:${Math.max(40, (this.W || 360) * 0.12)}px;line-height:1;will-change:transform;`;
    this.room.appendChild(this.basket);
    host.music.setTempo?.(110);
  }
  endCatch() {
    const g = this.catchGame;
    this.catchGame = null;
    this.catchEls.forEach((el) => el.remove());
    this.catchEls = null;
    this.basket?.remove();
    this.basket = null;
    this.host.music.setTempo?.(82);
    if (g.caught > 0) this.gain('play', Math.floor(g.caught / 4));
  }
  updateCatch(dt) {
    const g = this.catchGame;
    const W = this.W || 360;
    const H = this.H || 420;
    const hits = g.update(dt);
    for (const h of hits) {
      this.host.music.degree('bell', g.caught, 'pentatonic', 60);
      this.parts.sparkles(h.x * W, H * 0.88, 6);
      this.host.fx.floatText(this.room, '+1', { x: h.x * W, y: H * 0.8, color: '#51cf66' });
    }
    const alive = new Set(g.items.map((i) => i.id));
    for (const [id, el] of this.catchEls) if (!alive.has(id)) { el.remove(); this.catchEls.delete(id); }
    for (const it of g.items) {
      let el = this.catchEls.get(it.id);
      if (!el) {
        el = document.createElement('div');
        el.textContent = FOODS[it.id % FOODS.length];
        el.style.cssText = `position:absolute;left:0;top:0;font-size:${Math.max(30, W * 0.08)}px;line-height:1;will-change:transform;`;
        this.room.appendChild(el);
        this.catchEls.set(it.id, el);
      }
      el.style.transform = `translate(${it.x * W - 16}px,${it.y * H}px)`;
    }
    this.basket.style.transform = `translate(${g.x * W - 26}px,${H * 0.88}px)`;
    if (g.done) this.endCatch();
  }
  save() {
    try { this.host.storage?.save?.('pet', this.logic.serialize()); } catch { /* ignore */ }
  }
  // ----- frame loop -----
  tick(dt) {
    if (!this.alive) return;
    this.t += dt;
    for (const p of this.pending) p.t -= dt;
    const due = this.pending.filter((p) => p.t <= 0);
    if (due.length) { this.pending = this.pending.filter((p) => p.t > 0); due.forEach((p) => p.fn()); }
    if (this.moodT > 0) { this.moodT -= dt; if (this.moodT <= 0) { this.mood = null; this.paintPet(); } }
    // spring squash & stretch
    const s = this.sq;
    s.update(dt);
    // idle: breathing, wobble, ear-wiggle, yawn
    const sleepy = this.logic.sleeping;
    const breathe = Math.sin(this.t / (sleepy ? 900 : 500)) * (sleepy ? 0.015 : 0.025);
    const wig = this.logic.hatched ? Math.sin(this.t / 1300) * 2.5 + (Math.sin(this.t / 90) * (Math.floor(this.t / 3500) % 2 ? 1.5 : 0)) : Math.sin(this.t / 160) * 3;
    const yawn = Math.max(0, Math.sin(this.t / 4200)) ** 8 * 0.1;
    const sx = s.x * (1 - breathe) * (1 - yawn * 0.5);
    const sy = s.y * (1 + breathe + yawn);
    this.petEl.style.transform = `scale(${sx.toFixed(3)},${sy.toFixed(3)}) rotate(${wig.toFixed(2)}deg)`;
    this.hatEl.style.transform = `translateY(${(-(sy - 1) * this.petSize() * 0.78).toFixed(1)}px) rotate(${wig.toFixed(2)}deg)`;
    this.decorLayer.style.transform = `translateX(${(this.parx * -8).toFixed(1)}px)`;
    this.win.style.transform = `translateX(${(this.parx * -3).toFixed(1)}px)`;
    if (sleepy) this.zzz.style.transform = `translateY(${(Math.sin(this.t / 600) * 6).toFixed(1)}px)`;
    // ball physics
    const b = this.ballPos;
    if (b && this.ball.style.display === 'block' && !b.held) {
      b.vy += 0.0012 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      const W = this.W || 360; const floorY = (this.H || 420) * 0.78;
      if (b.y > floorY) { b.y = floorY; b.vy *= -0.6; b.vx *= 0.8; if (Math.abs(b.vy) > 0.05) this.host.music.note('kick', 160, { gain: 0.1 }); }
      if (b.x < 0 || b.x > W - 30) { b.vx *= -0.8; b.x = Math.min(W - 30, Math.max(0, b.x)); }
      if (this.throws >= 2 && Math.hypot(b.x - this.petCenter().x, b.y - this.petCenter().y) < this.petSize() * 0.6 && (b.vx || b.vy)) {
        this.throws = 0; this.poke(0.6); this.gain('play');
        b.vx = -b.vx * 0.5; b.vy = -0.4;
      }
      this.moveBall();
    }
    if (this.catchGame) this.updateCatch(dt);
    this.parts.update(dt);
    const ctx = this.ctx;
    if (ctx) { ctx.clearRect(0, 0, this.W, this.H); this.parts.draw(ctx); }
  }
  teardown() {
    this.alive = false;
    this.stopLoop?.();
    document.removeEventListener('keydown', this.onKey);
    window.removeEventListener('resize', this.layout);
    this.ro?.disconnect();
    const r = this.root;
    if (r) {
      r.removeEventListener('pointerdown', this.onDown);
      r.removeEventListener('pointermove', this.onMove);
      r.removeEventListener('pointerup', this.onUp);
      r.removeEventListener('pointercancel', this.onUp);
    }
    this.pending = [];
  }
  destroy() {
    this.teardown();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
