import manifest from './manifest.js';
import { CafeLogic, OPTIONS } from './logic.js';

const BTN = 'border:0;border-radius:22px;padding:14px 28px;font:900 24px system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;min-height:56px;';
const EMOJI_FONT = 'system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif';
const BAKE_MS = 1500;
const REACT_MS = 1700;
const ARRIVE_MS = 700;

const find = (step, id) => OPTIONS[step].find((o) => o.id === id);

class Game {
  manifest = manifest;

  init({ host, container }) {
    this.host = host;
    this.container = container;
  }

  mount() {
    const { fx, music } = this.host;
    this.age = this.host.profile?.age ?? 6;
    this.logic = new CafeLogic(this.host.session.random, this.age);
    this.parts = fx.particles({ cap: 120, gravity: 200 });
    this.cleanups = [];
    this.phase = 'menu';
    this.tAnim = 0;
    this.wait = 0;
    this.patience = 0;
    this.hintId = null;
    this.hintT = 0;
    this.idle = 0;
    this.reported = 0;
    this.wonShown = false;
    this.size = { w: 360, h: 560 };
    this.dpr = 1;
    this.arrive = 1;
    this.optBtns = [];

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;background:linear-gradient(180deg,#fff0f6,#ffe3ef 45%,#fff4d6);font-family:system-ui,sans-serif;';
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:4;';
    this.ctx = this.canvas.getContext?.('2d') || null;

    const hud = document.createElement('div');
    hud.style.cssText = 'position:absolute;top:0;left:0;right:0;display:flex;justify-content:space-between;gap:8px;padding:8px 12px;pointer-events:none;font-weight:900;color:#b0476f;z-index:5;';
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = 'font-size:22px;white-space:nowrap;';
    this.starsEl = document.createElement('div');
    this.starsEl.style.cssText = 'font-size:22px;white-space:nowrap;';
    hud.append(this.scoreEl, this.starsEl);

    // customer zone
    this.custZone = document.createElement('div');
    this.custZone.style.cssText = 'position:absolute;left:0;right:0;top:34px;height:30%;display:flex;align-items:center;justify-content:center;gap:12px;padding:0 10px;';
    this.cust = document.createElement('div');
    this.cust.style.cssText = 'line-height:1;will-change:transform;position:relative;text-align:center;';
    this.custFace = document.createElement('div');
    this.custFace.style.cssText = 'line-height:1;';
    this.mood = document.createElement('div');
    this.mood.style.cssText = 'position:absolute;right:-12%;top:-14%;line-height:1;opacity:0;will-change:transform,opacity;';
    this.patBar = document.createElement('div');
    this.patBar.style.cssText = 'height:8px;border-radius:4px;background:#ff8fb8;margin:6px auto 0;transform-origin:left center;will-change:transform;';
    this.cust.append(this.custFace, this.mood, this.patBar);
    this.bubble = document.createElement('div');
    this.bubble.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:center;background:#fff;border-radius:26px;padding:10px 14px;box-shadow:0 6px 0 rgba(0,0,0,.12);position:relative;flex-wrap:nowrap;will-change:transform;';
    this.custZone.append(this.cust, this.bubble);

    // counter zone
    this.counter = document.createElement('div');
    this.counter.style.cssText = 'position:absolute;left:0;right:0;top:calc(34px + 30%);height:30%;display:flex;align-items:center;justify-content:center;gap:10px;';
    this.cake = this.buildCupcake();
    this.oven = document.createElement('div');
    this.oven.textContent = '🔥';
    this.oven.style.cssText = 'position:absolute;left:50%;top:50%;line-height:1;transform:translate(-50%,-50%) scale(0);opacity:0;pointer-events:none;will-change:transform,opacity;';
    this.counter.append(this.cake.wrap, this.oven);

    // choices
    this.choiceZone = document.createElement('div');
    this.choiceZone.style.cssText = 'position:absolute;left:0;right:0;bottom:2%;height:30%;display:flex;align-items:center;justify-content:center;gap:12px;padding:0 10px;z-index:3;';
    this.prompt = document.createElement('div');
    this.prompt.style.cssText = 'position:absolute;left:0;right:0;bottom:calc(2% + 30%);text-align:center;font:900 24px system-ui,sans-serif;color:#b0476f;pointer-events:none;z-index:3;';

    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:16px;text-align:center;color:#fff;background:rgba(176,71,111,.55);z-index:10;';

    root.append(this.canvas, hud, this.custZone, this.counter, this.prompt, this.choiceZone, this.overlay);
    this.container.appendChild(root);

    const onKey = (e) => {
      const k = String(e.key);
      if (this.phase === 'menu') { if (k === ' ' || k === 'Enter') { e.preventDefault?.(); this.start(); } return; }
      if (k === ' ' || k === 'Enter') { e.preventDefault?.(); if (this.phase === 'serve') this.serve(); return; }
      const n = parseInt(k, 10);
      if (n >= 1 && this.phase === 'pick' && this.logic.choices[n - 1]) { e.preventDefault?.(); this.choose(this.logic.choices[n - 1], this.optBtns[n - 1]); }
    };
    document.addEventListener('keydown', onKey);
    this.cleanups.push(() => document.removeEventListener('keydown', onKey));

    const resize = () => {
      const r = this.root.getBoundingClientRect();
      const w = r.width || this.root.clientWidth || 360;
      const h = r.height || this.root.clientHeight || 560;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.size = { w, h };
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.layout();
    };
    this.resize = resize;
    resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(resize);
      this.ro.observe(this.root);
    } else {
      window.addEventListener('resize', resize);
      this.cleanups.push(() => window.removeEventListener('resize', resize));
    }

    this.host.session.setHint(() => {
      if (this.phase === 'pick') { this.hintId = this.logic.hint(); this.hintT = 2500; }
      else if (this.phase === 'serve') { this.hintId = 'serve'; this.hintT = 2500; }
    });

    this.updateHud();
    this.showMenu();
    this.stopLoop = fx.loop((dt) => this.frame(dt));
    music.play('candy', { volume: 0.12 });
  }

  // ----- builders -----
  buildCupcake() {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;will-change:transform;';
    const mk = (css) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;${css}`; wrap.appendChild(d); return d; };
    const plate = mk('left:-12%;right:-12%;bottom:-6%;height:9%;border-radius:50%;background:#fff;box-shadow:0 4px 0 rgba(0,0,0,.15);');
    const cake = mk('left:8%;right:8%;bottom:20%;height:42%;border-radius:55% 55% 25% 25%;background:#fff;opacity:0;transform:scale(0);transform-origin:50% 100%;will-change:transform,opacity;');
    const cup = mk('left:12%;right:12%;bottom:0;height:34%;background:repeating-linear-gradient(90deg,#f4b183 0 10px,#e8985e 10px 20px);clip-path:polygon(0 0,100% 0,86% 100%,14% 100%);');
    const f1 = mk('left:4%;right:4%;bottom:46%;height:22%;border-radius:50%;background:#fff;opacity:0;transform:scale(0);will-change:transform,opacity;');
    const f2 = mk('left:16%;right:16%;bottom:60%;height:20%;border-radius:50%;background:#fff;opacity:0;transform:scale(0);will-change:transform,opacity;');
    const f3 = mk('left:30%;right:30%;bottom:72%;height:16%;border-radius:50%;background:#fff;opacity:0;transform:scale(0);will-change:transform,opacity;');
    const top = mk('left:0;right:0;bottom:80%;text-align:center;line-height:1;opacity:0;transform:scale(0);will-change:transform,opacity;');
    const extra = mk('right:-8%;top:8%;line-height:1;opacity:0;transform:scale(0);will-change:transform,opacity;');
    return { wrap, cake, cup, plate, frost: [f1, f2, f3], top, extra };
  }

  iconEl(step, id, size) {
    const o = find(step, id);
    const d = document.createElement('div');
    if (o.emoji) {
      d.textContent = o.emoji;
      d.style.cssText = `font-size:${Math.round(size * 0.78)}px;line-height:1;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;font-family:${EMOJI_FONT};pointer-events:none;`;
    } else {
      d.style.cssText = `width:${size}px;height:${size}px;border-radius:${step === 'base' ? '40% 40% 25% 25%' : '50%'};background:radial-gradient(circle at 35% 30%,#fff,${o.color} 60%);box-shadow:inset 0 -4px 0 rgba(0,0,0,.12);display:flex;align-items:center;justify-content:center;font-size:${Math.round(size * 0.4)}px;pointer-events:none;`;
      if (o.label) d.textContent = o.label;
    }
    return d;
  }

  layout() {
    const { w, h } = this.size;
    const cust = Math.max(44, Math.min(96, Math.floor(h * 0.12), Math.floor(w * 0.2)));
    this.custFace.style.fontSize = `${cust}px`;
    this.mood.style.fontSize = `${Math.round(cust * 0.45)}px`;
    this.patBar.style.width = `${Math.round(cust * 0.9)}px`;
    const cake = Math.max(90, Math.min(170, Math.floor(h * 0.24), Math.floor(w * 0.42)));
    this.cakeSize = cake;
    this.cake.wrap.style.width = `${cake}px`;
    this.cake.wrap.style.height = `${cake}px`;
    this.cake.top.style.fontSize = `${Math.round(cake * 0.3)}px`;
    this.cake.extra.style.fontSize = `${Math.round(cake * 0.3)}px`;
    this.oven.style.fontSize = `${Math.round(cake * 0.9)}px`;
    this.bubbleIcon = Math.max(34, Math.min(56, Math.floor((w * 0.55 - 40) / Math.max(2, this.logic.steps.length) - 8)));
    this.buildBubble();
    this.buildOptions();
  }

  buildBubble() {
    this.bubble.innerHTML = '';
    this.bubbleEls = this.logic.steps.map((s) => {
      const cell = document.createElement('div');
      cell.style.cssText = 'position:relative;border-radius:16px;padding:3px;will-change:transform;';
      cell.appendChild(this.iconEl(s, this.logic.order[s], this.bubbleIcon));
      const tick = document.createElement('div');
      tick.textContent = '✅';
      tick.style.cssText = `position:absolute;right:-6px;bottom:-6px;font-size:${Math.round(this.bubbleIcon * 0.45)}px;line-height:1;opacity:0;transition:opacity .2s;`;
      cell.appendChild(tick);
      this.bubble.appendChild(cell);
      return { cell, tick, step: s };
    });
  }

  buildOptions() {
    this.choiceZone.innerHTML = '';
    this.optBtns = [];
    const { w, h } = this.size;
    const L = this.logic;
    if (this.phase !== 'pick' && this.phase !== 'serve') { this.serveBtn = null; return; }
    if (this.phase === 'serve') {
      const b = this.btn('🍽️ Serve!', '#51cf66', () => this.serve());
      b.style.fontSize = '30px';
      b.style.padding = '18px 36px';
      this.serveBtn = b;
      this.choiceZone.appendChild(b);
      return;
    }
    this.serveBtn = null;
    const n = Math.max(1, L.choices.length);
    const sz = Math.max(64, Math.min(110, Math.floor((w - 24 - (n - 1) * 12) / n), Math.floor(h * 0.17)));
    L.choices.forEach((id, i) => {
      const step = L.step;
      const b = document.createElement('div');
      b.setAttribute('role', 'button');
      b.setAttribute('aria-label', `${step} ${id}`);
      b.style.cssText = `width:${sz}px;height:${sz}px;border-radius:24px;background:#fff;box-shadow:0 6px 0 rgba(0,0,0,.18);display:flex;align-items:center;justify-content:center;cursor:pointer;touch-action:none;will-change:transform;flex:none;`;
      b.appendChild(this.iconEl(step, id, Math.round(sz * 0.7)));
      b.addEventListener('pointerdown', (e) => { e.preventDefault?.(); this.choose(id, b); });
      this.choiceZone.appendChild(b);
      this.optBtns.push(b);
    });
  }

  btn(text, color, onClick) {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = BTN + `background:${color};`;
    b.addEventListener('click', onClick);
    return b;
  }

  // ----- flow -----
  showMenu() {
    this.phase = 'menu';
    this.overlay.innerHTML = '';
    this.overlay.style.display = 'flex';
    const t = document.createElement('div');
    t.textContent = '🧁 Cupcake Cafe';
    t.style.cssText = 'font:900 34px system-ui,sans-serif;text-shadow:0 3px 0 rgba(0,0,0,.3);';
    const row = document.createElement('div');
    row.textContent = '🐻 🧁 🐰 🍓 🐼';
    row.style.cssText = 'font-size:40px;';
    const go = this.btn('▶ Open the cafe', '#51cf66', () => this.start());
    this.overlay.append(t, row, go);
    this.host.fx.floatUpDown(row, 6, 1800);
    this.paintOrderPlaceholder();
  }

  paintOrderPlaceholder() {
    this.custFace.textContent = this.logic.customer;
    this.buildBubble();
    this.resetCake();
  }

  start() {
    if (this.phase !== 'menu') return;
    this.overlay.style.display = 'none';
    this.beginOrder();
  }

  beginOrder() {
    this.custFace.textContent = this.logic.customer;
    this.buildBubble();
    this.resetCake();
    this.phase = 'arrive';
    this.arrive = 0;
    this.wait = ARRIVE_MS;
    this.patience = 0;
    this.mood.style.opacity = '0';
    this.prompt.textContent = '';
    this.choiceZone.innerHTML = '';
    this.optBtns = [];
    this.host.music.degree('bell', 7, 'pentatonic', 72, { gain: 0.3 }); // shop bell
  }

  resetCake() {
    const c = this.cake;
    for (const el of [c.cake, ...c.frost, c.top, c.extra]) { el.style.opacity = '0'; el.style.transform = 'scale(0)'; }
    c.top.textContent = '';
    c.extra.textContent = '';
    this.cakeAnim = {};
  }

  setStepPrompt() {
    const s = this.logic.step;
    this.prompt.textContent = ({ base: '🧁 ?', frosting: '🎨 ?', topping: '🍒 ?', extra: '✨ ?' })[s] || '';
    this.host.fx.pop(this.prompt, 350);
  }

  startPick() {
    this.phase = 'pick';
    this.idle = 0;
    this.buildOptions();
    this.setStepPrompt();
  }

  choose(id, el) {
    if (this.phase !== 'pick') return;
    const { fx, audio } = this.host;
    this.idle = 0;
    this.hintId = null;
    this.hintT = 0;
    const step = this.logic.step;
    const res = this.logic.pick(id);
    if (res.type === 'invalid') return;
    if (res.type === 'wrong') {
      audio.wrong?.();
      if (el) fx.shakeEl(el, 8, 350);
      this.react('🤔');
      return;
    }
    this.host.music.degree('bell', ['base', 'frosting', 'topping', 'extra'].indexOf(step) * 2 + 2, 'pentatonic', 64, { gain: 0.4 });
    if (el) fx.pop(el, 300);
    this.applyToCake(step, id);
    const be = this.bubbleEls.find((b) => b.step === step);
    if (be) { be.tick.style.opacity = '1'; fx.pop(be.cell, 350); }
    this.sparkleAt(this.cake.wrap);
    this.updateHud();
    if (res.type === 'ready') {
      this.phase = 'serve';
      this.buildOptions();
      this.prompt.textContent = '🍽️ 👇';
      this.host.audio.sparkle?.();
      fx.pop(this.cake.wrap, 450);
      return;
    }
    if (step === 'base') {
      this.phase = 'bake';
      this.wait = BAKE_MS;
      this.choiceZone.innerHTML = '';
      this.optBtns = [];
      this.prompt.textContent = '⏳';
      this.bakeT0 = BAKE_MS;
    } else {
      this.startPick();
    }
  }

  applyToCake(step, id) {
    const o = find(step, id);
    const c = this.cake;
    const show = (el) => { el.style.opacity = '1'; this.cakeAnim[el === c.cake ? 'cake' : el === c.top ? 'top' : el === c.extra ? 'extra' : 'f' + c.frost.indexOf(el)] = 1; };
    if (step === 'base') { c.cake.style.background = `radial-gradient(circle at 35% 30%,#fff8,${o.color} 55%)`; show(c.cake); }
    else if (step === 'frosting') { for (const f of c.frost) { f.style.background = `radial-gradient(circle at 35% 30%,#fff9,${o.color} 60%)`; show(f); } }
    else if (step === 'topping') { c.top.textContent = o.emoji; show(c.top); }
    else if (step === 'extra') { c.extra.textContent = o.emoji; show(c.extra); }
  }

  sparkleAt(el) {
    const r = el.getBoundingClientRect(), rr = this.root.getBoundingClientRect();
    const x = r.left - rr.left + r.width / 2, y = r.top - rr.top + r.height * 0.4;
    this.parts.sparkles(x, y, 8);
  }

  react(face) {
    this.mood.textContent = face;
    this.moodT = 1;
    this.host.fx.pop(this.mood, 400);
  }

  serve() {
    if (this.phase !== 'serve') return;
    const { fx, session, music } = this.host;
    const res = this.logic.serve(); // creates the next order; keep old customer visuals until the next arrival
    if (res.type !== 'served') return;
    this.phase = 'react';
    this.wait = REACT_MS;
    this.choiceZone.innerHTML = '';
    this.optBtns = [];
    this.prompt.textContent = '';
    this.react(res.perfect ? '😍' : '😋');
    this.custBounce = 1;
    for (let k = 0; k < 4; k++) music.degree('bell', k * 2, 'pentatonic', 72, { gain: 0.3, dur: 0.25 });
    music.note('hat', 0, { gain: 0.3 });
    const { w, h } = this.size;
    this.parts.confetti(w / 2, h * 0.3, res.perfect ? 44 : 22);
    fx.floatText(this.root, `+${res.coins} 🪙`, { x: w * 0.25, y: h * 0.3, size: 30 });
    if (res.tip > 0) fx.floatText(this.root, `💰 +${res.tip}`, { x: w * 0.75, y: h * 0.38, size: 26, color: '#51cf66' });
    this.updateHud();
    const L = this.logic;
    if (L.score > this.reported) { this.reported = L.score; session.reportScore(L.score); }
    if (!this.wonShown && L.served >= 6) { this.wonShown = true; session.reportWin('The cafe is a hit!'); }
    else if (L.served % 3 === 0) session.cheer();
  }

  updateHud() {
    const L = this.logic;
    const th = this.manifest.stars;
    const stars = th.filter((x) => L.score >= x).length;
    this.scoreEl.textContent = `🪙 ${L.coins}`;
    this.starsEl.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
  }

  // ----- frame -----
  frame(dt) {
    dt = Math.min(dt, 100);
    this.tAnim += dt;
    this.parts.update(dt);
    const { fx, music } = this.host;
    const c = this.cake;

    if (this.phase === 'arrive') {
      this.wait -= dt;
      this.arrive = Math.min(1, 1 - Math.max(0, this.wait) / ARRIVE_MS);
      if (this.wait <= 0) { this.arrive = 1; this.startPick(); }
    } else if (this.phase === 'bake') {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.phase = 'ding';
        music.degree('bell', 9, 'pentatonic', 84, { gain: 0.55, dur: 0.6 }); // oven ding
        fx.pop(c.wrap, 400);
        this.parts.stars(this.size.w / 2, this.size.h * 0.5, 10);
        this.startPick();
      }
    } else if (this.phase === 'react') {
      this.wait -= dt;
      if (this.wait <= 0) this.beginOrder();
    } else if (this.phase === 'pick') {
      this.idle += dt;
      if (this.idle > (this.age <= 6 ? 7000 : 12000) && this.hintT <= 0) { this.hintId = this.logic.hint(); this.hintT = 2200; this.idle = 0; }
    }
    if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 0) this.hintId = null; }
    if (this.phase === 'arrive' || this.phase === 'pick' || this.phase === 'bake' || this.phase === 'serve') this.patience = Math.min(1, this.patience + dt / 45000);

    // cupcake part pop-in (transform/opacity only)
    const popIn = (el, key, extra = '') => {
      const v = this.cakeAnim[key];
      if (v == null) return;
      const nv = Math.max(0, v - dt / 380);
      this.cakeAnim[key] = nv;
      const p = 1 - nv;
      const s = p >= 1 ? 1 : fx.ease.easeOutBack(p);
      el.style.transform = `scale(${Math.min(1.3, Math.max(0, s)).toFixed(3)}) ${extra}`;
    };
    popIn(c.cake, 'cake');
    c.frost.forEach((f, i) => popIn(f, 'f' + i));
    popIn(c.top, 'top');
    popIn(c.extra, 'extra');

    // wrapper wiggle while baking / idle bob
    const baking = this.phase === 'bake';
    const bob = Math.sin(this.tAnim / 380) * 3;
    const wig = baking ? Math.sin(this.tAnim / 60) * 3 : 0;
    const sc = baking ? 0.8 : 1;
    c.wrap.style.transform = `translateY(${bob.toFixed(1)}px) rotate(${wig.toFixed(1)}deg) scale(${sc})`;
    const ov = baking ? 1 : 0;
    this.ovenA = (this.ovenA ?? 0) + (ov - (this.ovenA ?? 0)) * Math.min(1, dt / 120);
    this.oven.style.opacity = this.ovenA.toFixed(2);
    this.oven.style.transform = `translate(-50%,-50%) scale(${(this.ovenA * (1 + 0.08 * Math.sin(this.tAnim / 90))).toFixed(3)})`;

    // customer
    const slide = 1 - fx.ease.easeOutBack(this.arrive);
    let cb = 0;
    if (this.custBounce > 0) { this.custBounce = Math.max(0, this.custBounce - dt / 500); cb = Math.sin((1 - this.custBounce) * Math.PI * 3) * this.custBounce; }
    const sway = Math.sin(this.tAnim / 450) * 2;
    this.cust.style.transform = `translateX(${(-slide * 120).toFixed(1)}px) translateY(${(-Math.abs(cb) * 18 + sway).toFixed(1)}px)`;
    this.bubble.style.transform = `scale(${Math.min(1.1, Math.max(0, this.arrive)).toFixed(3)})`;
    this.patBar.style.transform = `scaleX(${(1 - this.patience * 0.65).toFixed(3)})`;
    if (this.moodT > 0) { this.moodT = Math.max(0, this.moodT - dt / 1500); this.mood.style.opacity = Math.min(1, this.moodT * 2.5).toFixed(2); }

    // current bubble cell highlight + hints
    const cur = this.logic.step;
    for (const b of this.bubbleEls || []) {
      const on = this.phase === 'pick' && b.step === cur;
      b.cell.style.transform = on ? `scale(${(1 + 0.08 * Math.sin(this.tAnim / 140)).toFixed(3)})` : '';
      b.cell.style.background = on ? '#ffe3ef' : 'transparent';
    }
    this.optBtns.forEach((b, i) => {
      const hint = this.hintId && this.logic.choices[i] === this.hintId;
      b.style.transform = hint ? `scale(${(1.08 + 0.1 * Math.sin(this.tAnim / 100)).toFixed(3)})` : '';
    });
    if (this.serveBtn) {
      const pulse = this.hintId === 'serve' ? 0.12 : 0.04;
      this.serveBtn.style.transform = `scale(${(1 + pulse * Math.sin(this.tAnim / 160)).toFixed(3)})`;
    }
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this.size;
    const dpr = this.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 6; i++) {
      const x = ((i * 0.19 + 0.07) % 1) * w + Math.sin(this.tAnim / 1000 + i) * 12;
      const y = ((i * 0.31 + this.tAnim / 14000) % 1.1) * h;
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#000';
      ctx.font = `${18 + (i % 3) * 6}px ${EMOJI_FONT}`;
      ctx.fillText(['🧁', '🍓', '⭐', '🍪', '🍒', '✨'][i], x, y);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    this.parts.draw(ctx);
  }

  destroy() {
    this.stopLoop?.();
    this.ro?.disconnect();
    for (const c of this.cleanups || []) c();
    this.cleanups = [];
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
