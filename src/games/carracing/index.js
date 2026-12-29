import { createTouchpad } from '../../lib/touchpad.js';
import manifest from './manifest.js';
import { CarLogic, TRACKS, TRACK_IDS, starsFor } from './logic.js';

const BTN = 'border:0;border-radius:22px;padding:14px 24px;font:900 22px system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;min-height:56px;';
const EMOJI_FONT = 'system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif';
const THEMES = {
  meadow: { icon: '🌳', sky: ['#6ec6ff', '#d7f1ff'], g1: '#6fcf6a', g2: '#5fc25c', side: ['🌳', '🌼', '🌲'], song: 'candy', bpm: 110, rumble: ['#ff6b6b', '#fff'] },
  beach: { icon: '🏖️', sky: ['#4dd0ff', '#fff3c4'], g1: '#f6dc9a', g2: '#efd08a', side: ['🌴', '⛱️', '🐚'], song: 'ocean', bpm: 100, rumble: ['#4dabf7', '#fff'] },
  space: { icon: '🪐', sky: ['#1b1050', '#5a3aa8'], g1: '#3a2a7a', g2: '#33256e', side: ['⭐', '🪐', '☄️'], song: 'space', bpm: 100, rumble: ['#ffd43b', '#a368f0'] },
};
const CAR_COLORS = ['#4dabf7', '#ffd43b', '#51cf66', '#b197fc', '#ff922b'];
const STRIPS = 56, DMIN = 6, DSTEP = 3.6;

class Game {
  manifest = manifest;

  init({ host, container }) { this.host = host; this.container = container; }

  mount() {
    const { fx, music } = this.host;
    this.age = this.host.profile?.age ?? 6;
    this.parts = fx.particles({ cap: 150, gravity: 120 });
    this.shake = fx.shake();
    this.cleanups = [];
    this.keys = { l: false, r: false };
    this.ptr = null;
    this.trackId = 'meadow';
    this.phase = 'menu';
    this.size = { w: 360, h: 560 };
    this.tAnim = 0;
    this.engineT = 0;
    this.hintT = 0;
    this.reported = 0;
    this.logic = new CarLogic(this.host.session.random, this.age, this.trackId);
    this.strips = new Array(STRIPS + 1).fill(0);
    this.carTilt = 0;
    this.cache = new Map();

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;background:#6ec6ff;font-family:system-ui,sans-serif;';
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext?.('2d') || null;

    this.hud = document.createElement('div');
    this.hud.style.cssText = 'position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:12px;padding:8px 12px;pointer-events:none;font-weight:900;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.4);font-size:22px;';
    this.lapEl = document.createElement('div');
    this.posEl = document.createElement('div');
    this.starEl = document.createElement('div');
    const bw = document.createElement('div');
    bw.style.cssText = 'flex:1;height:10px;border-radius:6px;background:rgba(255,255,255,.35);overflow:hidden;';
    this.bar = document.createElement('div');
    this.bar.style.cssText = 'height:100%;width:100%;transform-origin:left;transform:scaleX(0);background:linear-gradient(90deg,#ffa94d,#ff6b9d);';
    bw.appendChild(this.bar);
    this.hud.append(this.lapEl, this.posEl, this.starEl, bw);
    root.appendChild(this.hud);

    this.banner = document.createElement('div');
    this.banner.style.cssText = 'position:absolute;left:50%;top:30%;transform:translate(-50%,0);font:900 76px system-ui,sans-serif;color:#fff;text-shadow:0 5px 0 rgba(0,0,0,.35);pointer-events:none;opacity:0;white-space:nowrap;';
    root.appendChild(this.banner);

    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:10px;text-align:center;color:#fff;overflow:auto;';
    root.appendChild(this.overlay);
    this.container.appendChild(root);

    // input: hold left/right half to steer, or drag for analog steering
    const steerFromPtr = () => {
      const p = this.ptr;
      if (!p) return 0;
      const dx = p.x - p.sx;
      if (Math.abs(dx) > 18) return Math.max(-1, Math.min(1, dx / (p.w * 0.16)));
      return p.side;
    };
    this.steerFromPtr = steerFromPtr;
    const onDown = (e) => {
      if (this.phase !== 'race' && this.phase !== 'countdown') return;
      const r = this.canvas.getBoundingClientRect();
      const w = r.width || 360;
      this.ptr = { id: e.pointerId, sx: e.clientX, x: e.clientX, w, side: e.clientX - r.left < w / 2 ? -1 : 1 };
      try { this.canvas.setPointerCapture?.(e.pointerId); } catch (_) { /* ignore */ }
    };
    const onMove = (e) => { if (this.ptr && e.pointerId === this.ptr.id) this.ptr.x = e.clientX; };
    const onUp = (e) => { if (this.ptr && e.pointerId === this.ptr.id) this.ptr = null; };
    this.canvas.addEventListener('pointerdown', onDown);
    this.canvas.addEventListener('pointermove', onMove);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
    const kmap = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r' };
    const onKey = (e) => {
      const k = String(e.key).toLowerCase();
      if (kmap[k]) { this.keys[kmap[k]] = true; e.preventDefault?.(); }
      else if ((k === ' ' || k === 'arrowup' || k === 'b') && (this.phase === 'race')) { e.preventDefault?.(); this.useBoost(); }
      else if ((this.phase === 'menu' || this.phase === 'result') && (k === ' ' || k === 'enter')) { e.preventDefault?.(); this.start(); }
    };
    const onKeyUp = (e) => { const k = String(e.key).toLowerCase(); if (kmap[k]) this.keys[kmap[k]] = false; };
    const onBlur = () => { this.keys.l = this.keys.r = false; this.ptr = null; };
    window.addEventListener('blur', onBlur);
    this.cleanups.push(() => window.removeEventListener('blur', onBlur));
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onKeyUp);
    this.cleanups.push(() => { document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp); });

    this.pad = createTouchpad(root, [{ label: '⚡', aria: 'Use booster', key: 'boost', tap: true, color: '#ff922b' }, { label: '◀', aria: 'Steer left', key: 'l' }, { label: '▶', aria: 'Steer right', key: 'r' }], (k, on) => {
      if (k === 'boost') { if (on) this.useBoost(); } else this.keys[k] = on;
    });

    // booster stock + draining meter (meter only shows while a boost is running)
    this.boostBox = document.createElement('div');
    this.boostBox.style.cssText = 'position:absolute;left:12px;bottom:14px;z-index:5;pointer-events:none;color:#fff;font:900 18px system-ui,sans-serif;text-shadow:0 2px 0 rgba(0,0,0,.35);display:none;';
    this.stockEl = document.createElement('div');
    const mw = document.createElement('div');
    mw.style.cssText = 'margin-top:6px;width:150px;height:18px;border-radius:10px;background:rgba(0,0,0,.35);overflow:hidden;border:2px solid rgba(255,255,255,.8);display:none;';
    this.meterWrap = mw;
    this.meter = document.createElement('div');
    this.meter.style.cssText = 'height:100%;width:100%;transform-origin:left;background:linear-gradient(90deg,#ffd43b,#ff922b,#ff6b6b);';
    mw.appendChild(this.meter);
    this.boostBox.append(this.stockEl, mw);
    root.appendChild(this.boostBox);
    this.cleanups.push(() => this.boostBox.remove());
    this.pad.setVisible(false);
    this.cleanups.push(() => this.pad.destroy());

    const resize = () => {
      const r = this.root.getBoundingClientRect();
      const w = r.width || this.root.clientWidth || 360;
      const h = r.height || this.root.clientHeight || 560;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.size = { w, h };
      if (this.dpr !== dpr) this.cache?.clear();
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    };
    resize();
    if (typeof ResizeObserver !== 'undefined') { this.ro = new ResizeObserver(resize); this.ro.observe(this.root); }
    else { window.addEventListener('resize', resize); this.cleanups.push(() => window.removeEventListener('resize', resize)); }

    this.host.session.setHint(() => { this.hintT = 2500; });
    this.stopLoop = fx.loop((dt) => this.frame(dt));
    this.showMenu();
    music.play('candy', { volume: 0.28 });
  }

  btn(text, color, onClick) {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = BTN + `background:${color};`;
    b.addEventListener('click', onClick);
    return b;
  }

  showMenu() {
    this.phase = 'menu';
    this.ptr = null;
    this.hud.style.display = 'none';
    this.overlay.innerHTML = '';
    this.overlay.style.pointerEvents = 'auto';
    this.overlay.style.background = 'rgba(40,20,90,.35)';
    const t = document.createElement('div');
    t.textContent = '🏎️ Car Racing';
    t.style.cssText = 'font:900 34px system-ui,sans-serif;text-shadow:0 3px 0 rgba(0,0,0,.35);';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;justify-content:center;';
    TRACK_IDS.forEach((id) => {
      const b = document.createElement('button');
      b.textContent = THEMES[id].icon;
      b.setAttribute('aria-label', TRACKS[id].name);
      b.style.cssText = `font-size:44px;width:76px;height:76px;border-radius:20px;border:4px solid ${id === this.trackId ? '#ffd43b' : 'transparent'};background:rgba(255,255,255,.3);cursor:pointer;touch-action:manipulation;`;
      b.addEventListener('click', () => {
        this.trackId = id;
        this.host.fx.pop(b);
        this.host.music.degree('pop', TRACK_IDS.indexOf(id) * 2, 'pentatonic', 72);
        row.querySelectorAll('button').forEach((x) => { x.style.borderColor = 'transparent'; });
        b.style.borderColor = '#ffd43b';
        this.logic = new CarLogic(this.host.session.random, this.age, id);
      });
      row.appendChild(b);
    });
    const how = document.createElement('div');
    how.textContent = '◀ ▶ steer  •  ⚡ use a booster you collected';
    how.style.cssText = 'font:800 18px system-ui,sans-serif;';
    const go = this.btn('🏁 Race!', '#51cf66', () => this.start());
    this.overlay.append(t, row, how, go);
    this.host.fx.floatUpDown(t, 6, 2000);
  }

  start() {
    this.logic = new CarLogic(this.host.session.random, this.age, this.trackId);
    this.phase = 'countdown';
    this.hud.style.display = 'flex';
    this.reported = 0;
    this.carTilt = 0;
    this.overlay.innerHTML = '';
    this.overlay.style.pointerEvents = 'none';
    this.overlay.style.background = 'none';
    const th = THEMES[this.trackId];
    this.host.music.play(th.song, { volume: 0.28, bpm: th.bpm });
    this.updateHud();
  }

  useBoost() {
    if (this.phase === 'race') this.logic.useBoost();
  }

  showBanner(text, ms = 800) {
    this.banner.textContent = text;
    const a = this.banner.animate?.([{ opacity: 0, transform: 'translate(-50%,20px) scale(.5)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.15)', offset: 0.3 }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%,-20px) scale(1)' }], { duration: ms, fill: 'forwards' });
    if (!a) this.banner.style.opacity = '1';
  }

  updateHud() {
    const l = this.logic;
    this.lapEl.textContent = `🏁 ${l.lap}/${l.laps}`;
    const medals = ['🥇', '🥈', '🥉'];
    const rk = l.done ? l.place : l.rank();
    this.posEl.textContent = `${medals[rk - 1] || '🏎️'} ${rk}/${l.rivals.length + 1}`;
    this.starEl.textContent = `⭐ ${l.starsGot}`;
    this.bar.style.transform = `scaleX(${l.progress})`;
  }

  showResult() {
    this.phase = 'result';
    this.ptr = null;
    this.hud.style.display = 'none';
    const l = this.logic;
    const stars = starsFor(l.score, this.manifest.stars);
    this.host.music.stop({ fade: 0.6 });
    this.host.audio.fanfare?.();
    this.parts.confetti(this.size.w / 2, this.size.h * 0.3, 90);
    this.parts.confetti(this.size.w * 0.2, this.size.h * 0.5, 40);
    this.parts.confetti(this.size.w * 0.8, this.size.h * 0.5, 40);
    this.overlay.innerHTML = '';
    this.overlay.style.pointerEvents = 'auto';
    this.overlay.style.background = 'rgba(40,20,90,.4)';
    const st = document.createElement('div');
    st.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    st.style.cssText = 'font-size:38px;';
    const order = l.standings().slice(0, 3);
    const pod = document.createElement('div');
    pod.style.cssText = 'display:flex;align-items:flex-end;justify-content:center;gap:6px;';
    // podium layout: 2nd, 1st, 3rd
    [1, 0, 2].forEach((i) => {
      const e = order[i];
      if (!e) return;
      const col = document.createElement('div');
      col.style.cssText = 'display:flex;flex-direction:column;align-items:center;';
      const who = document.createElement('div');
      who.textContent = e.player ? '🏎️' : e.emoji;
      who.style.cssText = `font-size:${e.player ? 52 : 40}px;${e.player ? 'filter:drop-shadow(0 0 8px #ffd43b);' : ''}`;
      const blk = document.createElement('div');
      blk.textContent = ['🥇', '🥈', '🥉'][i];
      const hts = [78, 56, 40];
      blk.style.cssText = `width:72px;height:${hts[i]}px;border-radius:12px 12px 0 0;background:${['#ffd43b', '#c9d1d9', '#e0a96d'][i]};font-size:28px;line-height:${hts[i]}px;color:#000;`;
      col.append(who, blk);
      pod.appendChild(col);
      this.host.fx.pop(who, 700);
    });
    const sc = document.createElement('div');
    sc.textContent = `⭐ ${l.starsGot}   🏆 ${l.score}`;
    sc.style.cssText = 'font:900 26px system-ui,sans-serif;text-shadow:0 3px 0 rgba(0,0,0,.35);';
    const brow = document.createElement('div');
    brow.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;justify-content:center;';
    brow.append(this.btn('🔁 Race again', '#51cf66', () => this.start()), this.btn('🗺️ Tracks', '#4dabf7', () => { this.host.music.play('candy', { volume: 0.28 }); this.showMenu(); }));
    this.overlay.append(st, pod, sc, brow);
    this.host.fx.pop(st, 600);
    this.host.session.reportScore(l.score);
    if (l.place <= 3) this.host.session.reportWin('Race finished!');
  }

  dust(x, y, n = 4, color = '#f1e3c8') {
    for (let i = 0; i < n; i++) this.parts.add({ x: x + (Math.random() - 0.5) * 26, y, vx: (Math.random() - 0.5) * 90, vy: -10 - Math.random() * 40, size: 8 + Math.random() * 6, max: 0.5, color, grow: 10, g: 0, drag: 1.5 });
  }

  // Emoji are pre-rendered once per size bucket and drawn with drawImage (changing font sizes every frame is very slow).
  emoji(ctx, e, x, y, size) {
    if (!(size > 1)) return;
    const bucket = Math.max(8, Math.ceil(size / 8) * 8);
    const key = e + bucket;
    let c = this.cache.get(key);
    if (c === undefined) {
      c = null;
      try {
        const cv = document.createElement('canvas');
        const d = this.dpr || 1;
        const side = Math.ceil(bucket * 1.4);
        cv.width = cv.height = Math.ceil(side * d);
        const cx = cv.getContext?.('2d');
        if (cx) {
          cx.setTransform(d, 0, 0, d, 0, 0);
          cx.textAlign = 'center'; cx.textBaseline = 'middle';
          cx.globalAlpha = 1; cx.fillStyle = '#000';
          cx.font = `${bucket}px ${EMOJI_FONT}`;
          cx.fillText(e, side / 2, side / 2);
          c = { cv, side };
        }
      } catch (_) { c = null; }
      this.cache.set(key, c);
    }
    if (c && c.cv.width > 0 && typeof ctx.drawImage === 'function') {
      const k = size / bucket, side = c.side * k;
      ctx.drawImage(c.cv, x - side / 2, y - side / 2, side, side);
    } else {
      ctx.fillStyle = '#000';
      ctx.font = `${Math.round(size)}px ${EMOJI_FONT}`;
      ctx.fillText(e, x, y);
    }
  }

  // Rear-view car (emoji cars are side-on, so they looked sideways on the road). (x, y) = ground contact, centre.
  drawCar(ctx, x, y, w, color, spoiler) {
    const rr = (x0, y0, x1, y1, r) => {
      ctx.beginPath();
      ctx.moveTo(x0 + r, y0); ctx.lineTo(x1 - r, y0); ctx.quadraticCurveTo(x1, y0, x1, y0 + r);
      ctx.lineTo(x1, y1 - r); ctx.quadraticCurveTo(x1, y1, x1 - r, y1);
      ctx.lineTo(x0 + r, y1); ctx.quadraticCurveTo(x0, y1, x0, y1 - r);
      ctx.lineTo(x0, y0 + r); ctx.quadraticCurveTo(x0, y0, x0 + r, y0); ctx.closePath();
    };
    ctx.fillStyle = '#2b2d42'; // wheels
    for (const sd of [-1, 1]) { rr(x + sd * w * 0.5 - w * 0.09, y - w * 0.3, x + sd * w * 0.5 + w * 0.09, y, w * 0.04); ctx.fill(); }
    ctx.fillStyle = color; // cabin
    ctx.beginPath(); ctx.moveTo(x - w * 0.36, y - w * 0.4); ctx.lineTo(x - w * 0.24, y - w * 0.7); ctx.lineTo(x + w * 0.24, y - w * 0.7); ctx.lineTo(x + w * 0.36, y - w * 0.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#bfe6ff'; // rear window
    ctx.beginPath(); ctx.moveTo(x - w * 0.3, y - w * 0.42); ctx.lineTo(x - w * 0.2, y - w * 0.65); ctx.lineTo(x + w * 0.2, y - w * 0.65); ctx.lineTo(x + w * 0.3, y - w * 0.42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = color; rr(x - w * 0.48, y - w * 0.46, x + w * 0.48, y - w * 0.08, w * 0.09); ctx.fill(); // body
    ctx.fillStyle = 'rgba(255,255,255,.28)'; rr(x - w * 0.42, y - w * 0.44, x + w * 0.42, y - w * 0.38, w * 0.03); ctx.fill();
    ctx.fillStyle = '#ff2d2d'; // tail lights
    for (const sd of [-1, 1]) { rr(x + sd * w * 0.3 - w * 0.1, y - w * 0.34, x + sd * w * 0.3 + w * 0.1, y - w * 0.22, w * 0.03); ctx.fill(); }
    ctx.fillStyle = '#fff'; rr(x - w * 0.1, y - w * 0.27, x + w * 0.1, y - w * 0.17, w * 0.02); ctx.fill(); // plate
    ctx.fillStyle = '#3a3a4a'; rr(x - w * 0.46, y - w * 0.1, x + w * 0.46, y - w * 0.04, w * 0.03); ctx.fill(); // bumper
    if (spoiler) {
      ctx.fillStyle = '#2b2d42'; rr(x - w * 0.5, y - w * 0.56, x + w * 0.5, y - w * 0.49, w * 0.02); ctx.fill();
      ctx.fillRect?.(x - w * 0.3, y - w * 0.5, w * 0.05, w * 0.08); ctx.fillRect?.(x + w * 0.25, y - w * 0.5, w * 0.05, w * 0.08);
    }
  }

  // ----- projection -----
  buildStrips() {
    const l = this.logic;
    let cum = 0;
    this.strips[0] = 0;
    for (let i = 1; i <= STRIPS; i++) {
      const d = DMIN + i * DSTEP;
      cum += l.curve(l.z + d) * DSTEP * 0.0125;
      this.strips[i] = cum;
    }
  }
  shiftAt(d) {
    const f = Math.max(0, Math.min(STRIPS - 0.001, (d - DMIN) / DSTEP));
    const i = Math.floor(f);
    return this.strips[i] + (this.strips[i + 1] - this.strips[i]) * (f - i);
  }

  frame(dt) {
    this.tAnim += dt;
    this.parts.update(dt);
    this.shake.update(dt);
    if (this.hintT > 0) this.hintT -= dt;
    const showPad = this.phase === 'countdown' || this.phase === 'race';
    if (showPad !== this.padShown) { this.padShown = showPad; this.pad?.setVisible(showPad); this.boostBox.style.display = showPad ? 'block' : 'none'; }
    if (showPad) {
      const lg = this.logic;
      const st = '⚡'.repeat(lg.boostStock) + '▫️'.repeat(Math.max(0, 3 - lg.boostStock));
      if (this.stockEl.textContent !== st) this.stockEl.textContent = st;
      const on = lg.boostT > 0;
      this.meterWrap.style.display = on ? 'block' : 'none';
      if (on) this.meter.style.transform = `scaleX(${lg.boostFrac})`;
      this.pad?.setEnabled('boost', lg.boostStock > 0 && !on);
    }
    const l = this.logic;
    if (this.phase === 'countdown' || this.phase === 'race') {
      const kb = (this.keys.r ? 1 : 0) - (this.keys.l ? 1 : 0);
      l.setSteer(kb !== 0 ? kb : this.steerFromPtr());
      const ev = l.update(dt);
      this.handleEvents(ev);
      if (this.phase === 'countdown' && l.phase === 'race') this.phase = 'race';
      this.carTilt += (l.steer - this.carTilt) * Math.min(1, dt / 120);
      if (this.phase === 'race') this.engine(dt);
      this.updateHud();
    }
    if (this.phase === 'finishing') { this.finishT -= dt; if (this.finishT <= 0) this.showResult(); }
    this.draw();
  }

  engine(dt) {
    const l = this.logic, { music } = this.host;
    music.setTempo(Math.round(92 + l.speedFrac * 60));
    this.engineT -= dt;
    if (this.engineT <= 0) {
      this.engineT = 210 - 120 * Math.min(1, l.speedFrac);
      music.note('pluck', 70 + l.speedFrac * 70, { gain: 0.07, dur: 0.09 });
    }
  }

  handleEvents(ev) {
    const { music, fx, audio } = this.host;
    const { w, h } = this.size;
    for (const e of ev) {
      if (e.type === 'count') { this.showBanner(String(e.value), 900); audio.tone?.(440, 140); }
      else if (e.type === 'go') { this.showBanner('GO!', 900); audio.tone?.(880, 320); this.shake.trigger(6, 300); this.parts.confetti(w / 2, h * 0.5, 30); }
      else if (e.type === 'star') {
        music.degree('sparkle', Math.min(14, e.count), 'pentatonic', 72, { gain: 0.4, dur: 0.25 });
        this.parts.stars(w / 2, h * 0.7, 8);
        fx.floatText(this.root, '+3', { x: w / 2, y: h * 0.62, size: 24 });
      } else if (e.type === 'boostpick') {
        music.note('sparkle', 880, { gain: 0.5, dur: 0.35 });
        music.degree('bell', 9, 'pentatonic', 72);
        this.parts.stars(w / 2, h * 0.7, 8);
        this.showBanner(`⚡ Booster saved ×${e.stock}`, 800);
      } else if (e.type === 'boostuse') {
        music.note('sparkle', 1175, { gain: 0.5, dur: 0.4 });
        this.shake.trigger(6, 350);
        this.parts.burst(w / 2, h * 0.76, { count: 14, colors: ['#ffa94d', '#ffd43b', '#fff'], speed: 260, size: 9, life: 0.6, gravity: 0 });
        this.showBanner('ZOOM!', 700);
      } else if (e.type === 'rail') {
        music.note('pop', 140, { gain: 0.3 });
        this.shake.trigger(4, 200);
        this.parts.sparkles(e.side < 0 ? w * 0.2 : w * 0.8, h * 0.75, 6);
      } else if (e.type === 'bump') {
        music.note('pop', 220, { gain: 0.25 });
        this.parts.sparkles(w / 2, h * 0.7, 6);
      } else if (e.type === 'lap') {
        this.showBanner(e.lap === this.logic.laps ? 'Last lap!' : `Lap ${e.lap}`, 1100);
        music.degree('bell', 9, 'pentatonic', 72);
      } else if (e.type === 'finish') {
        this.showBanner('🏁', 900);
        this.host.session.reportScore(e.score);
        this.finishT = 900;
        this.phase = 'finishing';
        this.host.music.stop({ fade: 0.8 });
      }
    }
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this.size;
    const dpr = this.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const l = this.logic;
    const th = THEMES[l.trackId];
    const hz = h * 0.36;
    this.buildStrips();
    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]);
    ctx.fillStyle = sky; ctx.fillRect(-10, -10, w + 20, hz + 12);
    ctx.fillStyle = l.trackId === 'space' ? '#fff' : '#fff3a0';
    if (l.trackId === 'space') for (let i = 0; i < 26; i++) { const sx = (i * 97 + 13) % w, sy = (i * 53) % Math.max(1, hz - 8); ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.tAnim / 300 + i); ctx.fillRect(sx, sy, 2, 2); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath(); ctx.arc(w * 0.78 - l.curve(l.z) * 20, hz * 0.5, Math.min(w, h) * 0.06, 0, 7); ctx.fill();
    // far hills with parallax by curve
    ctx.fillStyle = l.trackId === 'space' ? '#4b3a9a' : l.trackId === 'beach' ? '#7fd6e8' : '#7fcf8f';
    const par = (l.z * 0.02 + l.curve(l.z) * 40);
    ctx.beginPath(); ctx.moveTo(-10, hz + 2);
    for (let x = -10; x <= w + 10; x += 14) ctx.lineTo(x, hz - h * 0.04 - Math.sin((x + par) * 0.012) * h * 0.03 - Math.sin((x - par) * 0.03) * h * 0.012);
    ctx.lineTo(w + 10, hz + 2); ctx.closePath(); ctx.fill();
    // ground
    ctx.fillStyle = th.g1; ctx.fillRect(-10, hz, w + 20, h - hz + 10);
    const K = (h - hz) * DMIN;
    const roadHalf = Math.min(w * 0.46, h * 0.5);
    const camX = l.x * 0.75;
    const yOf = (d) => hz + K / d;
    const scOf = (d) => (K / d) / (h - hz);
    const cxOf = (d, sc) => w / 2 + (this.shiftAt(d) - camX) * roadHalf * sc;
    for (let i = STRIPS - 1; i >= 0; i--) {
      const d0 = DMIN + i * DSTEP, d1 = d0 + DSTEP;
      const y0 = yOf(d0), y1 = yOf(d1);
      if (y0 > h + 4) continue;
      const s0 = scOf(d0), s1 = scOf(d1);
      const c0 = cxOf(d0, s0), c1 = cxOf(d1, s1);
      const band = Math.floor((l.z + d0) / 9) % 2 === 0;
      ctx.fillStyle = band ? th.g1 : th.g2;
      ctx.fillRect(-10, y1 - 1, w + 20, y0 - y1 + 2);
      const rw0 = roadHalf * s0, rw1 = roadHalf * s1;
      ctx.fillStyle = th.rumble[band ? 0 : 1];
      ctx.beginPath(); ctx.moveTo(c0 - rw0 * 1.14, y0 + 1); ctx.lineTo(c0 + rw0 * 1.14, y0 + 1); ctx.lineTo(c1 + rw1 * 1.14, y1); ctx.lineTo(c1 - rw1 * 1.14, y1); ctx.fill();
      ctx.fillStyle = band ? '#6b6f85' : '#62667c';
      ctx.beginPath(); ctx.moveTo(c0 - rw0, y0 + 1); ctx.lineTo(c0 + rw0, y0 + 1); ctx.lineTo(c1 + rw1, y1); ctx.lineTo(c1 - rw1, y1); ctx.fill();
      if (band) {
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.beginPath(); ctx.moveTo(c0 - rw0 * 0.03, y0); ctx.lineTo(c0 + rw0 * 0.03, y0); ctx.lineTo(c1 + rw1 * 0.03, y1); ctx.lineTo(c1 - rw1 * 0.03, y1); ctx.fill();
      }
      // guard rails just outside the road edge
      for (const sd of [-1, 1]) {
        const a0 = c0 + sd * rw0 * 1.2, a1 = c1 + sd * rw1 * 1.2;
        const t0 = rw0 * 0.13, t1 = rw1 * 0.13;
        ctx.fillStyle = '#4a4e69';
        ctx.beginPath(); ctx.moveTo(a0, y0 + 1); ctx.lineTo(a1, y1); ctx.lineTo(a1, y1 - t1 * 0.55); ctx.lineTo(a0, y0 - t0 * 0.55); ctx.fill();
        ctx.fillStyle = band ? '#ffffff' : '#ff6b6b';
        ctx.beginPath(); ctx.moveTo(a0, y0 - t0 * 0.55); ctx.lineTo(a1, y1 - t1 * 0.55); ctx.lineTo(a1, y1 - t1); ctx.lineTo(a0, y0 - t0); ctx.fill();
      }
      // start/finish line
      const lapPos = (l.z + d0) % l.lapLen;
      if (lapPos < DSTEP + 0.1 || (l.z + d0 >= l.total && l.z + d0 < l.total + DSTEP)) {
        ctx.fillStyle = Math.floor(this.tAnim / 200) % 2 ? '#fff' : '#222';
        ctx.fillRect(c0 - rw0, y1, rw0 * 2, Math.max(2, y0 - y1));
      }
    }
    // sprites far -> near: scenery, items, rivals
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const base = Math.min(w * 0.2, h * 0.14, 96);
    const sprites = [];
    const z0 = l.z;
    for (let k = Math.ceil((z0 + DMIN) / 22); k * 22 < z0 + DMIN + STRIPS * DSTEP; k++) {
      const d = k * 22 - z0;
      if (d < DMIN) continue;
      sprites.push({ d, kind: 'side', k });
    }
    for (const it of l.items) { const d = it.z - z0 + 0; if (!it.got && d > DMIN - 3 && d < DMIN + STRIPS * DSTEP) sprites.push({ d: d + DMIN, kind: it.type, x: it.x, it }); }
    for (const r of l.rivals) { const d = r.z - z0 + DMIN; if (d > DMIN - 4 && d < DMIN + STRIPS * DSTEP) sprites.push({ d, kind: 'rival', r }); }
    sprites.sort((a, b) => b.d - a.d);
    const hintItem = this.hintT > 0 ? l.items.find((i) => !i.got && i.z > z0 + 8 && i.type === 'boost') : null;
    for (const sp of sprites) {
      const d = Math.max(DMIN - 3, sp.d);
      const s = scOf(d);
      const y = yOf(d);
      const cx = cxOf(d, s);
      const fade = Math.min(1, (DMIN + STRIPS * DSTEP - sp.d) / 40);
      ctx.globalAlpha = fade;
      if (sp.kind === 'side') {
        const e = th.side[sp.k % th.side.length];
        const size = base * 1.5 * s;
        for (const side of [-1, 1]) {
          if ((sp.k + (side > 0 ? 1 : 0)) % 2 && side > 0) continue;
          this.emoji(ctx, e, cx + side * roadHalf * s * (1.45 + (sp.k % 3) * 0.2), y - size * 0.35, size);
        }
      } else if (sp.kind === 'star' || sp.kind === 'boost') {
        const x = cx + sp.x * roadHalf * s;
        const size = base * 0.8 * s;
        if (sp.kind === 'boost') {
          ctx.fillStyle = hintItem === sp.it ? '#fff' : '#ffd43b';
          ctx.beginPath(); ctx.ellipse(x, y, roadHalf * 0.2 * s, roadHalf * 0.06 * s, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#ff6b9d';
          ctx.beginPath(); ctx.moveTo(x - 10 * s, y + 3 * s); ctx.lineTo(x, y - 5 * s); ctx.lineTo(x + 10 * s, y + 3 * s); ctx.lineTo(x, y); ctx.fill();
          ctx.globalAlpha = fade;
          this.emoji(ctx, '⚡', x, y - size * 0.55, size);
        } else {
          const bob = Math.sin(this.tAnim / 220 + sp.d) * size * 0.1;
          this.emoji(ctx, '⭐', x, y - size * 0.7 + bob, size * 1.1);
        }
      } else if (sp.kind === 'rival') {
        const r = sp.r;
        const x = cx + r.x * roadHalf * s;
        const size = base * 1.1 * s;
        ctx.fillStyle = 'rgba(0,0,0,.2)';
        ctx.beginPath(); ctx.ellipse(x, y, size * 0.5, size * 0.12, 0, 0, 7); ctx.fill();
        this.drawCar(ctx, x, y, size * 0.95, CAR_COLORS[l.rivals.indexOf(r) % CAR_COLORS.length], false);
        this.emoji(ctx, r.emoji, x, y - size * 0.55, size * 0.4);
        ctx.globalAlpha = fade;
      }
      ctx.globalAlpha = 1;
    }
    // player car
    const cs = base * 1.6;
    const pxRaw = w / 2 + (l.x - camX) * roadHalf;
    const px = Math.max(cs * 0.55, Math.min(w - cs * 0.55, pxRaw));
    const py = h * 0.86;
    const bounce = this.phase === 'race' ? Math.sin(this.tAnim / 60) * 1.5 * l.speedFrac : 0;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(px, py + cs * 0.1, cs * 0.5, cs * 0.12, 0, 0, 7); ctx.fill();
    ctx.save();
    ctx.translate(px, py + bounce);
    ctx.rotate(this.carTilt * 0.18);
    ctx.globalAlpha = 1; ctx.fillStyle = '#000';
    this.drawCar(ctx, 0, 0, cs * 0.85, '#ff4d6d', true);
    ctx.globalAlpha = 1; ctx.fillStyle = '#000';
    this.emoji(ctx, '🧒', 0, -cs * 0.85 * 0.52, cs * 0.34);
    ctx.restore();
    ctx.globalAlpha = 1;
    // exhaust / dust
    if (this.phase === 'race') {
      if (l.boostT > 0) this.parts.add({ x: px + (Math.random() - 0.5) * 16, y: py + cs * 0.1, vx: (Math.random() - 0.5) * 50, vy: 60 + Math.random() * 80, size: 12, max: 0.35, color: Math.random() < 0.5 ? '#ffa94d' : '#ffd43b', grow: -20 });
      else if (Math.random() < 0.3 + l.speedFrac * 0.3) this.parts.trail(px, py + cs * 0.12, '#fff', 6);
      if (l.offroad && Math.random() < 0.6) this.dust(px, py + cs * 0.1, 2, th.g2 === '#33256e' ? '#8a7ad8' : '#e9d9b0');
    }
    this.parts.draw(ctx);
    // speed lines
    const fast = l.speedFrac;
    if (fast > 0.5 && (this.phase === 'race')) {
      ctx.strokeStyle = `rgba(255,255,255,${(l.boostT > 0 ? 0.6 : 0.3) * fast})`;
      ctx.lineWidth = 2;
      const n = l.boostT > 0 ? 14 : 8;
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1;
        const t = ((this.tAnim / (l.boostT > 0 ? 220 : 380) + i * 0.173) % 1);
        const x = w / 2 + side * (w * 0.12 + t * w * 0.42);
        const y0 = hz + (h - hz) * (0.1 + t * 0.9);
        ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + side * w * 0.05 * t, y0 + h * 0.12 * t); ctx.stroke();
      }
    }
    ctx.restore();
  }

  destroy() {
    this.stopLoop?.();
    this.ro?.disconnect();
    for (const c of this.cleanups) c();
    this.cleanups = [];
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
