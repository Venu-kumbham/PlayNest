import { createTouchpad } from '../../lib/touchpad.js';
import manifest from './manifest.js';
import { BikeLogic, starsFor } from './logic.js';

const BTN = 'border:0;border-radius:22px;padding:14px 24px;font:900 22px system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;min-height:56px;';
const EMOJI_FONT = 'system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif';
const RIDERS = ['🧒', '🐻', '🦊', '🐼'];

class Game {
  manifest = manifest;

  init({ host, container }) { this.host = host; this.container = container; }

  mount() {
    const { fx, music } = this.host;
    this.age = this.host.profile?.age ?? 6;
    this.parts = fx.particles({ cap: 150, gravity: 300 });
    this.shake = fx.shake();
    this.cleanups = [];
    this.keys = { pedal: false, lean: false };
    this.ptrs = new Map(); // pointerId -> 'pedal' | 'lean'
    this.phase = 'menu';
    this.size = { w: 360, h: 560 };
    this.tAnim = 0;
    this.rider = '🧒';
    this.wheel = 0;
    this.camX = 0; this.camY = 0;
    this.reported = 0;
    this.reportT = 0;
    this.hintT = 0;
    this.tickT = 0;
    this.logic = new BikeLogic(this.host.session.random, this.age);

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;background:#8fd3ff;font-family:system-ui,sans-serif;';
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext?.('2d') || null;

    this.hud = document.createElement('div');
    this.hud.style.cssText = 'position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:12px;padding:8px 12px;pointer-events:none;font-weight:900;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.4);font-size:22px;';
    this.distEl = document.createElement('div');
    this.coinEl = document.createElement('div');
    this.scoreEl = document.createElement('div');
    const bw = document.createElement('div');
    bw.style.cssText = 'flex:1;height:10px;border-radius:6px;background:rgba(255,255,255,.35);overflow:hidden;';
    this.bar = document.createElement('div');
    this.bar.style.cssText = 'height:100%;width:100%;transform-origin:left;transform:scaleX(0);background:linear-gradient(90deg,#ffa94d,#ff6b9d);';
    bw.appendChild(this.bar);
    this.hud.append(this.distEl, this.coinEl, this.scoreEl, bw);
    root.appendChild(this.hud);

    this.banner = document.createElement('div');
    this.banner.style.cssText = 'position:absolute;left:50%;top:26%;transform:translate(-50%,0);font:900 44px system-ui,sans-serif;color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.35);pointer-events:none;opacity:0;white-space:nowrap;';
    root.appendChild(this.banner);

    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px;text-align:center;color:#fff;overflow:auto;';
    root.appendChild(this.overlay);
    this.container.appendChild(root);

    const onDown = (e) => {
      if (this.phase !== 'ride') return;
      const r = this.canvas.getBoundingClientRect();
      const w = r.width || 360;
      this.ptrs.set(e.pointerId, e.clientX - r.left < w / 2 ? 'lean' : 'pedal');
      try { this.canvas.setPointerCapture?.(e.pointerId); } catch (_) { /* ignore */ }
    };
    const onUp = (e) => { this.ptrs.delete(e.pointerId); };
    this.canvas.addEventListener('pointerdown', onDown);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
    const kmap = { arrowright: 'pedal', d: 'pedal', ' ': 'pedal', arrowup: 'pedal', arrowleft: 'lean', a: 'lean', arrowdown: 'lean' };
    const onKey = (e) => {
      const k = String(e.key).toLowerCase();
      if (this.phase === 'ride' && kmap[k]) { this.keys[kmap[k]] = true; e.preventDefault?.(); }
      else if ((this.phase === 'menu' || this.phase === 'result') && (k === ' ' || k === 'enter')) { e.preventDefault?.(); this.start(); }
    };
    const onKeyUp = (e) => { const k = String(e.key).toLowerCase(); if (kmap[k]) this.keys[kmap[k]] = false; };
    const onBlur = () => { this.keys.pedal = this.keys.lean = false; this.ptrs.clear(); };
    window.addEventListener('blur', onBlur);
    this.cleanups.push(() => window.removeEventListener('blur', onBlur));
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onKeyUp);
    this.cleanups.push(() => { document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp); });

    this.pad = createTouchpad(root, [{ label: '↺', aria: 'Lean back', key: 'lean' }, { label: '🚴', aria: 'Pedal', key: 'pedal' }], (k, on) => { this.keys[k] = on; });
    this.pad.setVisible(false);
    this.cleanups.push(() => this.pad.destroy());

    const resize = () => {
      const r = this.root.getBoundingClientRect();
      const w = r.width || this.root.clientWidth || 360;
      const h = r.height || this.root.clientHeight || 560;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.size = { w, h };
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
    music.play('meadow', { volume: 0.28 });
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
    this.ptrs.clear();
    this.hud.style.display = 'none';
    this.overlay.innerHTML = '';
    this.overlay.style.pointerEvents = 'auto';
    this.overlay.style.background = 'rgba(40,20,90,.35)';
    const t = document.createElement('div');
    t.textContent = '🚴 Bike Racing';
    t.style.cssText = 'font:900 34px system-ui,sans-serif;text-shadow:0 3px 0 rgba(0,0,0,.35);';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;justify-content:center;';
    RIDERS.forEach((c) => {
      const b = document.createElement('button');
      b.textContent = c;
      b.style.cssText = `font-size:40px;width:68px;height:68px;border-radius:20px;border:4px solid ${c === this.rider ? '#ffd43b' : 'transparent'};background:rgba(255,255,255,.3);cursor:pointer;touch-action:manipulation;`;
      b.addEventListener('click', () => {
        this.rider = c;
        this.host.fx.pop(b);
        this.host.music.degree('pop', RIDERS.indexOf(c) * 2, 'pentatonic', 72);
        row.querySelectorAll('button').forEach((x) => { x.style.borderColor = 'transparent'; });
        b.style.borderColor = '#ffd43b';
      });
      row.appendChild(b);
    });
    const how = document.createElement('div');
    how.textContent = '👉 Hold right: pedal   👈 In the air, hold left to flip, let go before landing';
    how.style.cssText = 'font:800 17px system-ui,sans-serif;max-width:320px;';
    const go = this.btn('🚴 Ride!', '#51cf66', () => this.start());
    this.overlay.append(t, row, how, go);
    this.host.fx.floatUpDown(t, 6, 2000);
  }

  start() {
    this.logic = new BikeLogic(this.host.session.random, this.age);
    this.phase = 'ride';
    this.hud.style.display = 'flex';
    this.reported = 0;
    this.camX = 0;
    this.camY = this.logic.y;
    this.overlay.innerHTML = '';
    this.overlay.style.pointerEvents = 'none';
    this.overlay.style.background = 'none';
    this.host.music.play('candy', { volume: 0.28, bpm: 104 });
    this.showBanner('GO!');
    this.updateHud();
  }

  showBanner(text, ms = 1000) {
    this.banner.textContent = text;
    const a = this.banner.animate?.([{ opacity: 0, transform: 'translate(-50%,20px) scale(.5)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.15)', offset: 0.3 }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%,-24px) scale(1)' }], { duration: ms, fill: 'forwards' });
    if (!a) this.banner.style.opacity = '1';
  }

  updateHud() {
    const l = this.logic;
    this.distEl.textContent = `📏 ${Math.floor(l.distance)}m`;
    this.coinEl.textContent = `🪙 ${l.coinsGot}`;
    this.scoreEl.textContent = `🏆 ${l.liveScore}`;
    this.bar.style.transform = `scaleX(${l.progress})`;
  }

  showResult() {
    this.phase = 'result';
    this.ptrs.clear();
    this.hud.style.display = 'none';
    const l = this.logic;
    const stars = starsFor(l.score, this.manifest.stars);
    this.host.music.stop({ fade: 0.6 });
    this.host.audio.fanfare?.();
    this.parts.confetti(this.size.w / 2, this.size.h * 0.3, 90);
    this.parts.confetti(this.size.w * 0.2, this.size.h * 0.5, 35);
    this.parts.confetti(this.size.w * 0.8, this.size.h * 0.5, 35);
    this.overlay.innerHTML = '';
    this.overlay.style.pointerEvents = 'auto';
    this.overlay.style.background = 'rgba(40,20,90,.4)';
    const st = document.createElement('div');
    st.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    st.style.cssText = 'font-size:48px;';
    const sc = document.createElement('div');
    sc.textContent = `🏆 ${l.score}`;
    sc.style.cssText = 'font:900 40px system-ui,sans-serif;text-shadow:0 3px 0 rgba(0,0,0,.35);';
    const det = document.createElement('div');
    det.textContent = `📏 ${Math.floor(l.distance)}m   🪙 ${l.coinsGot}   🔄 ${l.tricks}`;
    det.style.cssText = 'font:800 22px system-ui,sans-serif;';
    const again = this.btn('🔁 Ride again', '#51cf66', () => { this.host.music.play('meadow', { volume: 0.28 }); this.start(); });
    this.overlay.append(st, sc, det, again);
    this.host.fx.pop(st, 600);
    this.host.session.reportScore(Math.max(this.reported, l.score));
    this.host.session.reportWin('Ride complete!');
  }

  dust(x, y, n = 4) {
    for (let i = 0; i < n; i++) this.parts.add({ x: x + (Math.random() - 0.5) * 20, y, vx: -30 - Math.random() * 60, vy: -20 - Math.random() * 40, size: 7 + Math.random() * 6, max: 0.5, color: '#e9d9b0', grow: 10, g: 0, drag: 1.5 });
  }

  // world -> screen
  get ppm() { return Math.max(10, Math.min(this.size.w / 15, this.size.h / 12)); }
  sx(x) { return this.size.w * 0.32 + (x - this.camX) * this.ppm; }
  sy(y) { return this.size.h * 0.62 - (y - this.camY) * this.ppm; }

  frame(dt) {
    this.tAnim += dt;
    this.parts.update(dt);
    this.shake.update(dt);
    if (this.hintT > 0) this.hintT -= dt;
    const showPad = this.phase === 'ride';
    if (showPad !== this.padShown) { this.padShown = showPad; this.pad?.setVisible(showPad); }
    const l = this.logic;
    if (this.phase === 'ride') {
      const pedal = this.keys.pedal || [...this.ptrs.values()].includes('pedal');
      const lean = this.keys.lean || [...this.ptrs.values()].includes('lean');
      l.setInput(pedal ? 1 : 0, lean ? 1 : 0);
      const ev = l.update(dt);
      this.wheel += l.vx * Math.min(dt, 50) / 1000 / 0.4;
      this.camX += (l.x - this.camX) * Math.min(1, dt / 90);
      const camTarget = l.air ? l.ground(l.x) + Math.max(0, l.y - l.ground(l.x)) * 0.35 : l.y; // camera barely follows jumps
      this.camY += (camTarget - this.camY) * Math.min(1, dt / 320);
      if (l.crashes !== this.seenCrashes) { this.seenCrashes = l.crashes; this.camX = l.x; this.camY = l.y; }
      this.handleEvents(ev);
      const { music } = this.host;
      music.setTempo(Math.round(96 + l.speedFrac * 44));
      this.tickT -= dt;
      if (!l.air && this.tickT <= 0) { this.tickT = 260 - 140 * Math.min(1, l.speedFrac); music.note('hat', 0, { gain: 0.12 }); }
      if (!l.air && Math.random() < 0.25 * l.speedFrac) this.dust(this.sx(l.x) - 18, this.sy(l.y), 1);
      this.reportT -= dt;
      if (this.reportT <= 0) { this.reportT = 300; const s = l.liveScore; if (s > this.reported) { this.reported = s; this.host.session.reportScore(s); } }
      this.updateHud();
    } else if (this.phase === 'finishing') {
      this.finishT -= dt;
      if (this.finishT <= 0) this.showResult();
    }
    this.draw();
  }

  handleEvents(ev) {
    const { music, fx, audio } = this.host;
    for (const e of ev) {
      const px = this.sx(this.logic.x), py = this.sy(this.logic.y);
      if (e.type === 'coin') {
        music.degree('bell', e.count % 10, 'pentatonic', 72, { gain: 0.35, dur: 0.2 });
        this.parts.sparkles(this.sx(e.x), this.sy(e.y), 4);
      } else if (e.type === 'jump') {
        music.note('pop', 300 + e.power * 15, { gain: 0.3 });
        this.shake.trigger(1.5, 160);
        this.parts.burst(px, py + 10, { count: 8, colors: ['#fff', '#ffd43b'], speed: 160, size: 8, life: 0.5, gravity: 0 });
      } else if (e.type === 'trick') {
        music.degree('sparkle', 7 + e.flips * 2, 'pentatonic', 72, { gain: 0.5, dur: 0.4 });
        this.shake.trigger(3, 240);
        this.parts.confetti(px, py - 30, 24);
        this.showBanner(`${'🔄'.repeat(Math.min(3, e.flips))} FLIP! +${Math.round(e.points)}`, 1200);
        fx.floatText(this.root, '+' + Math.round(e.points), { x: px, y: py - 60, size: 28 });
      } else if (e.type === 'air') {
        fx.floatText(this.root, '+' + e.points, { x: px, y: py - 50, size: 20, color: '#fff' });
      } else if (e.type === 'crash') {
        audio.wrong?.();
        this.showBanner('Oops! Back to the checkpoint 🚩', 1600);
        this.parts.stars(px, py - 20, 8);
        this.ptrs.clear();
      } else if (e.type === 'checkpoint') {
        music.degree('bell', 5, 'pentatonic', 72, { gain: 0.4, dur: 0.3 });
        this.showBanner('🚩 Checkpoint!', 900);
      } else if (e.type === 'wobble') {
        audio.wrong?.();
        this.showBanner('Wheee! 😄', 800);
        this.parts.stars(px, py - 20, 6);
      } else if (e.type === 'land') {
        music.note('kick', 0, { gain: 0.25 });
        this.dust(px, py, 6);
      } else if (e.type === 'done') {
        this.showBanner('🏁 Finish!', 1000);
        this.finishT = 900;
        this.phase = 'finishing';
        this.ptrs.clear();
        this.host.session.reportScore(Math.max(this.reported, e.score));
        this.reported = Math.max(this.reported, e.score);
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
    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#5ec2ff'); sky.addColorStop(0.7, '#d7f1ff');
    ctx.fillStyle = sky; ctx.fillRect(-10, -10, w + 20, h + 20);
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath(); ctx.arc(w * 0.82, h * 0.16, Math.min(w, h) * 0.07, 0, 7); ctx.fill();
    // clouds + hills parallax
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 5; i++) {
      const cx = (((i * w * 0.42 - this.camX * 6 - this.tAnim * 0.006) % (w * 2.1)) + w * 2.1) % (w * 2.1) - w * 0.3;
      const cy = h * (0.1 + (i % 3) * 0.09);
      ctx.beginPath(); ctx.arc(cx, cy, 20, 0, 7); ctx.arc(cx + 22, cy + 4, 16, 0, 7); ctx.arc(cx - 20, cy + 5, 14, 0, 7); ctx.fill();
    }
    const hill = (color, amp, par, base, freq) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(-10, h + 10);
      for (let x = -10; x <= w + 10; x += 14) ctx.lineTo(x, h * base - Math.sin((x + this.camX * par * this.ppm) * freq) * amp - (this.camY * par * 0.4));
      ctx.lineTo(w + 10, h + 10); ctx.closePath(); ctx.fill();
    };
    hill('#9adba5', h * 0.07, 0.15, 0.55, 0.006);
    hill('#7fcf8f', h * 0.05, 0.35, 0.62, 0.011);
    // terrain
    const x0 = this.camX - (w * 0.32) / this.ppm - 1, x1 = this.camX + (w * 0.68) / this.ppm + 1;
    ctx.fillStyle = '#5fc25c';
    ctx.beginPath(); ctx.moveTo(this.sx(x0), h + 20);
    const step = 6 / this.ppm;
    for (let x = x0; x <= x1; x += step) ctx.lineTo(this.sx(x), this.sy(l.ground(x)));
    ctx.lineTo(this.sx(x1), h + 20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3fa046'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let x = x0; x <= x1; x += step) { const px = this.sx(x), py = this.sy(l.ground(x)); if (x === x0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.stroke();
    // ramps tint
    for (const r of l.ramps) {
      if (r.x + r.len < x0 || r.x > x1) continue;
      ctx.fillStyle = '#d9a35c';
      ctx.beginPath(); ctx.moveTo(this.sx(r.x), this.sy(l.ground(r.x)));
      for (let x = r.x; x <= r.x + r.len; x += r.len / 8) ctx.lineTo(this.sx(x), this.sy(l.ground(x)));
      ctx.lineTo(this.sx(r.x + r.len), this.sy(l.ground(r.x + r.len) - 0.01) + 6); ctx.lineTo(this.sx(r.x), this.sy(l.ground(r.x)) + 6); ctx.closePath(); ctx.fill();
    }
    // coins
    const cr = this.ppm * 0.45;
    const hintCoin = this.hintT > 0 ? l.coins.find((c) => !c.got && c.x > l.x + 4) : null;
    for (const c of l.coins) {
      if (c.got || c.x < x0 || c.x > x1) continue;
      const spin = Math.abs(Math.sin(this.tAnim / 220 + c.x));
      ctx.fillStyle = hintCoin === c ? '#fff' : '#ffd43b';
      ctx.beginPath(); ctx.ellipse(this.sx(c.x), this.sy(c.y), Math.max(2, cr * spin), cr, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e8a317'; ctx.lineWidth = 2; ctx.stroke();
    }
    // bike
    this.drawBike(ctx);
    this.parts.draw(ctx);
    // speed lines
    const fast = l.speedFrac;
    if (fast > 0.7 && this.phase === 'ride') {
      ctx.strokeStyle = `rgba(255,255,255,${0.35 * fast})`; ctx.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const t = (this.tAnim / 300 + i * 0.29) % 1;
        const y = h * (0.2 + ((i * 37) % 55) / 100);
        const x = w * (1 - t);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.12, y); ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawBike(ctx) {
    const l = this.logic;
    const m = this.ppm;
    const px = this.sx(l.x), py = this.sy(l.y);
    const rot = -l.angle + (l.wobble > 0 ? Math.sin(this.tAnim / 40) * 0.12 : 0);
    if (l.invuln > 0 && Math.floor(this.tAnim / 90) % 2) ctx.globalAlpha = 0.45;
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    const gdist = l.air ? Math.max(0, l.y - l.ground(l.x)) : 0;
    ctx.beginPath(); ctx.ellipse(px, this.sy(l.ground(l.x)) + 3, m * (1.1 - Math.min(0.5, gdist * 0.08)), m * 0.14, 0, 0, 7); ctx.fill();
    ctx.save();
    ctx.translate(px, py - m * 0.45);
    ctx.rotate(rot);
    const wr = m * 0.45;
    const drawWheel = (cx) => {
      ctx.strokeStyle = '#333'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, 0, wr, 0, 7); ctx.stroke();
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { const a = this.wheel * 6.28 + (i * Math.PI) / 2; ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx + Math.cos(a) * wr, Math.sin(a) * wr); ctx.stroke(); }
    };
    drawWheel(-m * 0.8); drawWheel(m * 0.8);
    ctx.strokeStyle = '#ff6b9d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-m * 0.8, 0); ctx.lineTo(-m * 0.1, -m * 0.55); ctx.lineTo(m * 0.65, -m * 0.55); ctx.lineTo(m * 0.8, 0); ctx.moveTo(-m * 0.1, -m * 0.55); ctx.lineTo(0, 0); ctx.lineTo(-m * 0.8, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(m * 0.65, -m * 0.55); ctx.lineTo(m * 0.6, -m * 0.85); ctx.stroke();
    ctx.fillStyle = '#000';
    ctx.font = `${m * 1.5}px ${EMOJI_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(this.rider, 0, -m * 1.25);
    ctx.restore();
    ctx.globalAlpha = 1;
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
