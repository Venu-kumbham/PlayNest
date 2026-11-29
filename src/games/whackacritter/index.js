import manifest from './manifest.js';

const CRITTERS = ['🐹', '🐭', '🐰', '🦔'];
export const ROUND_MS = 45000;
const POP_MS = 140;
const HIT_MS = 380;

/** Pure game logic: hole scheduling + scoring. */
export class WhackLogic {
  constructor(random, age = 6) {
    this.random = random;
    this.age = age;
    this.holeCount = age <= 5 ? 6 : 9;
    this.cols = 3;
    this.rows = this.holeCount / 3;
    this.upMs = age <= 4 ? 2300 : age <= 5 ? 2000 : age <= 8 ? 1500 : 1050;
    this.gapMs = age <= 4 ? 1200 : age <= 5 ? 1000 : age <= 8 ? 800 : 600;
    this.maxUp = age <= 5 ? 1 : age <= 8 ? 2 : 3;
    this.goldChance = 0.12;
    this.slots = Array(this.holeCount).fill(null);
    this.score = 0;
    this.timeLeft = ROUND_MS;
    this.nextIn = 400;
    this.over = false;
    this._id = 0;
  }
  get upCount() {
    return this.slots.filter((s) => s && !s.hit).length;
  }
  spawn() {
    const free = [];
    this.slots.forEach((s, i) => !s && free.push(i));
    if (!free.length || this.upCount >= this.maxUp) return -1;
    const i = free[Math.floor(this.random() * free.length)];
    const gold = this.random() < this.goldChance;
    const emoji = gold ? '🌟' : CRITTERS[Math.floor(this.random() * CRITTERS.length)];
    const dur = this.upMs * (0.85 + this.random() * 0.3);
    this.slots[i] = { id: ++this._id, emoji, gold, ttl: dur, age: 0, hit: false };
    return i;
  }
  update(dt) {
    if (this.over) return;
    this.timeLeft -= dt;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s) continue;
      s.age += dt;
      s.ttl -= dt;
      if (s.ttl <= 0) this.slots[i] = null;
    }
    this.nextIn -= dt;
    let guard = 0;
    while (this.nextIn <= 0 && guard++ < 5) {
      this.spawn();
      this.nextIn += this.gapMs * (0.7 + this.random() * 0.6);
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.over = true;
    }
  }
  /** returns points scored (0 for empty hole / already hit) */
  whack(i) {
    const s = this.slots[i];
    if (this.over || !s || s.hit) return 0;
    s.hit = true;
    s.ttl = HIT_MS;
    const pts = s.gold ? 3 : 1;
    this.score += pts;
    return pts;
  }
}

class Game {
  manifest = manifest;
  init({ host, container }) {
    this.host = host;
    this.container = container;
  }
  mount() {
    const c = this.container;
    c.innerHTML = '';
    this.floats = [];
    this.reported = false;
    this.lastScore = 0;
    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px;box-sizing:border-box;background:linear-gradient(#bde7ff,#d9f7be 55%,#8fd36b);user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:hidden;font-family:inherit;';
    c.appendChild(this.root);

    const head = document.createElement('div');
    head.style.cssText = 'width:min(96%,560px);display:flex;align-items:center;gap:10px;flex:none;';
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText =
      'font-weight:bold;font-size:24px;color:#444;background:#fff;border-radius:18px;padding:4px 14px;box-shadow:0 4px 0 rgba(0,0,0,.18);min-width:70px;text-align:center;';
    const barWrap = document.createElement('div');
    barWrap.style.cssText =
      'flex:1;height:20px;background:rgba(255,255,255,.8);border-radius:12px;overflow:hidden;box-shadow:inset 0 2px 4px rgba(0,0,0,.15);';
    this.bar = document.createElement('div');
    this.bar.style.cssText = 'height:100%;width:100%;background:linear-gradient(90deg,#ffd43b,#ff8787);border-radius:12px;';
    barWrap.appendChild(this.bar);
    head.append(this.scoreEl, barWrap);
    this.root.appendChild(head);

    this.grid = document.createElement('div');
    this.root.appendChild(this.grid);
    this.cells = [];
    this.overlay = null;
    this.startRound();
    this.host.session.registerDisposer(() => this.teardown());
  }
  buildGrid() {
    const L = this.logic;
    this.grid.innerHTML = '';
    this.cells = [];
    const ratio = L.cols / L.rows;
    this.grid.style.cssText = `flex:1;min-height:0;width:min(96%,560px,calc((100vh - 120px) * ${ratio}));max-width:100%;display:grid;grid-template-columns:repeat(${L.cols},1fr);grid-template-rows:repeat(${L.rows},1fr);gap:6px;align-content:center;`;
    for (let i = 0; i < L.holeCount; i++) {
      const cell = document.createElement('div');
      cell.style.cssText = 'position:relative;min-height:0;min-width:0;container-type:size;cursor:pointer;touch-action:manipulation;';
      const back = document.createElement('div');
      back.style.cssText =
        'position:absolute;left:6%;right:6%;bottom:8%;height:28%;border-radius:50%;background:#3b2314;box-shadow:inset 0 6px 8px rgba(0,0,0,.5);';
      const win = document.createElement('div');
      win.style.cssText = 'position:absolute;left:6%;right:6%;top:0;bottom:22%;overflow:hidden;';
      const crit = document.createElement('div');
      crit.style.cssText =
        'position:absolute;left:0;right:0;bottom:0;text-align:center;line-height:1;font-size:min(60cqmin,64px);transform:translateY(110%);will-change:transform;';
      win.appendChild(crit);
      const lip = document.createElement('div');
      lip.style.cssText =
        'position:absolute;left:2%;right:2%;bottom:3%;height:21%;border-radius:0 0 50% 50% / 0 0 100% 100%;background:linear-gradient(#a0693b,#7a4b2a);box-shadow:0 5px 0 rgba(0,0,0,.2);';
      cell.append(back, win, lip);
      const onDown = (e) => {
        e.preventDefault?.();
        this.whack(i, cell);
      };
      cell.addEventListener('pointerdown', onDown);
      this.grid.appendChild(cell);
      this.cells.push({ cell, crit, slotId: 0 });
    }
  }
  startRound() {
    const age = this.host.profile.age ?? 6;
    this.logic = new WhackLogic(() => this.host.session.random(), age);
    this.reported = false;
    this.lastScore = 0;
    this.buildGrid();
    this.overlay?.remove();
    this.overlay = null;
    this.renderHud();
  }
  whack(i, cell) {
    const s = this.logic.slots[i];
    const gold = s && s.gold;
    const pts = this.logic.whack(i);
    if (!pts) return;
    this.host.audio.pop();
    if (gold) {
      this.host.audio.sparkle();
      this.host.session.cheer();
    }
    this.host.session.reportScore(this.logic.score);
    const f = document.createElement('div');
    f.textContent = gold ? '+3 ⭐' : '+1';
    f.style.cssText =
      'position:absolute;left:0;right:0;top:10%;text-align:center;font-weight:bold;font-size:28px;color:#ff6b9d;text-shadow:0 2px 0 #fff;pointer-events:none;';
    cell.appendChild(f);
    this.floats.push({ el: f, age: 0 });
    this.renderHud();
  }
  renderHud() {
    this.scoreEl.textContent = `🔨 ${this.logic.score}`;
  }
  update(dtMs) {
    if (!this.logic) return;
    const dt = Math.min(dtMs, 100);
    const L = this.logic;
    if (!L.over) L.update(dt);
    this.bar.style.width = `${(L.timeLeft / ROUND_MS) * 100}%`;
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      const s = L.slots[i];
      if (!s) {
        if (c.slotId) {
          c.slotId = 0;
          c.crit.style.transform = 'translateY(110%)';
        }
        continue;
      }
      if (c.slotId !== s.id) {
        c.slotId = s.id;
        c.crit.textContent = s.emoji;
      }
      const up = Math.min(1, s.age / POP_MS);
      const down = s.hit ? 1 : Math.min(1, s.ttl / POP_MS);
      const p = Math.min(up, down);
      const ease = 1 - (1 - p) * (1 - p);
      const squash = s.hit ? ' scale(1.25,0.55)' : '';
      c.crit.style.transform = `translateY(${(1 - ease) * 110 + (s.hit ? 12 : 0)}%)${squash}`;
      c.crit.style.transformOrigin = 'bottom';
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.age += dt;
      const t = f.age / 650;
      if (t >= 1) {
        f.el.remove();
        this.floats.splice(i, 1);
      } else {
        f.el.style.transform = `translateY(${-t * 40}px)`;
        f.el.style.opacity = String(1 - t);
      }
    }
    if (L.over && !this.reported) {
      this.reported = true;
      this.host.session.reportScore(L.score);
      this.host.session.reportWin(`Time's up! You whacked ${L.score}!`);
      this.showOverlay(`Time's up! You whacked ${L.score}! 🎉`);
    }
  }
  showOverlay(text) {
    const o = document.createElement('div');
    o.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:rgba(255,255,255,.7);text-align:center;padding:20px;z-index:5;';
    const t = document.createElement('div');
    t.textContent = text;
    t.style.cssText = 'font-size:28px;font-weight:bold;color:#444;';
    const b = document.createElement('button');
    b.textContent = '🔁 Play again';
    b.style.cssText =
      'font-family:inherit;font-weight:bold;font-size:24px;min-height:64px;padding:0 28px;border:none;border-radius:24px;color:#fff;background:#51cf66;box-shadow:0 6px 0 rgba(0,0,0,.18);cursor:pointer;touch-action:manipulation;';
    b.addEventListener('click', () => this.startRound());
    o.append(t, b);
    this.root.appendChild(o);
    this.overlay = o;
  }
  teardown() {
    this.floats = [];
  }
  destroy() {
    this.teardown();
    this.container.innerHTML = '';
    this.cells = [];
    this.logic = null;
  }
}

export default { manifest, create: () => new Game() };
