import manifest from './manifest.js';
import { HopLogic, } from './logic.js';

const CHARS = ['🐸', '🐰', '🐱'];
const BTN = 'border:0;border-radius:22px;padding:14px 28px;font:900 24px system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;min-height:56px;';
const EMOJI_FONT = 'system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif';
const RAINBOW = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'];
// sky gradients by altitude: day -> sunset -> dusk
const SKIES = [['#5fc3ff', '#d4f1ff'], ['#ff9ec4', '#ffe1b8'], ['#5b4bb7', '#f3a6d8']];

const lerp = (a, b, t) => a + (b - a) * t;
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (c1, c2, t) => { const a = hex(c1), b = hex(c2); return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`; };
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

class Game {
  manifest = manifest;

  init({ host, container }) {
    this.host = host;
    this.container = container;
  }

  mount() {
    const { fx, music } = this.host;
    this.age = this.host.profile?.age ?? 6;
    this.logic = new HopLogic(this.host.session.random, this.age);
    this.parts = fx.particles({ cap: 150, gravity: 200 });
    this.shake = fx.shake();
    this.cleanups = [];
    this.char = CHARS[0];
    this.phase = 'menu';
    this.tAnim = 0;
    this.size = { w: 360, h: 560 };
    this.dpr = 1;
    this.camX = 0;
    this.camY = 0;
    this.squash = { t: 999, kind: '' };
    this.cloudBounce = new Map();
    this.hintT = 0;
    this.reported = 0;
    this.wonShown = false;
    this.whoopT = 0;
    this.birds = Array.from({ length: 4 }, (_, i) => ({ seed: i + 1, ph: i * 1.7 }));

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;background:#8fd3ff;font-family:system-ui,sans-serif;cursor:pointer;';
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext?.('2d') || null;

    const hud = document.createElement('div');
    hud.style.cssText = 'position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:12px;padding:8px 12px;pointer-events:none;font-weight:900;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.35);';
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = 'font-size:26px;min-width:90px;';
    this.comboEl = document.createElement('div');
    this.comboEl.style.cssText = 'font-size:18px;color:#ffd43b;';
    hud.append(this.scoreEl, this.comboEl);
    root.appendChild(hud);

    this.banner = document.createElement('div');
    this.banner.style.cssText = 'position:absolute;left:50%;top:20%;transform:translate(-50%,0);font:900 34px system-ui,sans-serif;color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.35);pointer-events:none;opacity:0;white-space:nowrap;';
    root.appendChild(this.banner);

    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px;text-align:center;color:#fff;overflow:auto;background:rgba(40,20,90,.3);cursor:default;';
    root.appendChild(this.overlay);
    this.container.appendChild(root);

    const onDown = (e) => {
      if (this.phase !== 'play') return;
      e.preventDefault?.();
      this.hop();
    };
    this.canvas.addEventListener('pointerdown', onDown);
    const onKey = (e) => {
      const k = String(e.key).toLowerCase();
      if (this.phase === 'menu' && (k === ' ' || k === 'enter')) { e.preventDefault?.(); this.start(); }
      else if (this.phase === 'play' && (k === ' ' || k === 'arrowup' || k === 'w' || k === 'enter')) { e.preventDefault?.(); this.hop(); }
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
      this.unit = Math.max(26, Math.min(w / 9.5, h / 8, 110));
    };
    resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(resize);
      this.ro.observe(this.root);
    } else {
      window.addEventListener('resize', resize);
      this.cleanups.push(() => window.removeEventListener('resize', resize));
    }

    this.host.session.setHint(() => { this.hintT = 2500; });
    this.camX = this.logic.x - this.size.w * 0.28 / this.unit;
    this.camY = this.logic.y;
    this.updateHud();
    this.showMenu();
    this.stopLoop = fx.loop((dt) => this.frame(dt));
    music.play('candy', { volume: 0.18, bpm: this.logic.bpm });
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
    this.overlay.innerHTML = '';
    this.overlay.style.display = 'flex';
    const t = document.createElement('div');
    t.textContent = '☁️ Sky Hopper';
    t.style.cssText = 'font:900 34px system-ui,sans-serif;text-shadow:0 3px 0 rgba(0,0,0,.35);';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;justify-content:center;';
    CHARS.forEach((c, i) => {
      const b = document.createElement('button');
      b.textContent = c;
      b.style.cssText = `font-size:44px;width:72px;height:72px;border-radius:20px;border:4px solid ${c === this.char ? '#ffd43b' : 'transparent'};background:rgba(255,255,255,.3);cursor:pointer;touch-action:manipulation;`;
      b.addEventListener('click', () => {
        this.char = c;
        this.host.fx.pop(b);
        this.host.music.degree('pop', i * 2, 'pentatonic', 72);
        row.querySelectorAll('button').forEach((x) => { x.style.borderColor = 'transparent'; });
        b.style.borderColor = '#ffd43b';
      });
      row.appendChild(b);
    });
    const how = document.createElement('div');
    how.textContent = '✨ → ☁️   👆 tap!';
    how.style.cssText = 'font:800 24px system-ui,sans-serif;';
    const go = this.btn('▶ Hop!', '#51cf66', () => this.start());
    this.overlay.append(t, row, how, go);
    this.host.fx.floatUpDown(t, 6, 2000);
  }

  start() {
    if (this.phase !== 'menu') return;
    this.phase = 'play';
    this.overlay.style.display = 'none';
    this.updateHud();
  }

  hop() {
    const l = this.logic;
    if (this.phase !== 'play') return;
    if (l.tap()) {
      this.squash = { t: 0, kind: 'jump' };
      this.host.music.degree('pop', 4 + Math.round(l.meter * 3), 'pentatonic', 72, { gain: 0.18, dur: 0.12 });
      this.hintT = 0;
    }
  }

  showBanner(text) {
    this.banner.textContent = text;
    const a = this.banner.animate?.([{ opacity: 0, transform: 'translate(-50%,20px) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.15)', offset: 0.25 }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%,-30px) scale(1)' }], { duration: 1500, fill: 'forwards' });
    if (!a) this.banner.style.opacity = '1';
  }

  updateHud() {
    const l = this.logic;
    this.scoreEl.textContent = `☁️ ${l.score}`;
    this.comboEl.textContent = l.combo >= 3 ? `${l.combo} in a row!` : '';
  }

  // world -> screen
  sx(x) { return (x - this.camX) * this.unit; }
  sy(y) { return this.size.h * 0.66 - (y - this.camY) * this.unit; }

  handle(events) {
    const { music, fx, session } = this.host;
    const l = this.logic;
    for (const e of events) {
      if (e.type === 'land') {
        const x = this.sx(l.x), y = this.sy(l.y);
        music.degree('bell', e.degree, 'pentatonic', 60, { gain: 0.5, dur: 0.5 });
        if (e.index % 4 === 0) music.degree('pad', e.degree - 7, 'pentatonic', 60, { gain: 0.3, dur: 1.2 });
        this.squash = { t: 0, kind: 'land' };
        this.cloudBounce.set(e.cloud.id, 0);
        this.parts.sparkles(x, y - this.unit * 0.4, e.perfect ? 12 : 5);
        if (e.perfect) {
          music.degree('sparkle', e.degree + 5, 'pentatonic', 72, { gain: 0.35 });
          this.parts.stars(x, y - this.unit * 0.5, 8);
          fx.floatText(this.root, '+2 ⭐', { x: x - 16, y: y - this.unit * 1.6, size: 26 });
        } else {
          fx.floatText(this.root, '+1', { x: x - 8, y: y - this.unit * 1.5, size: 20, color: '#fff' });
        }
        if (l.score > this.reported) { this.reported = l.score; session.reportScore(l.score); }
        this.updateHud();
      } else if (e.type === 'whoops') {
        this.host.audio.wrong?.();
        this.whoopT = 900;
        this.shake.trigger(4, 250);
        fx.floatText(this.root, 'Whoops!', { x: this.sx(l.x) - 30, y: this.sy(l.y) - this.unit * 1.2, size: 28, color: '#fff' });
        this.updateHud();
      } else if (e.type === 'bounce') {
        music.degree('pop', 8, 'pentatonic', 72, { gain: 0.35 });
        this.squash = { t: 0, kind: 'land' };
        this.parts.burst(this.sx(l.x), this.sy(l.y), { count: 10, colors: ['#ff9ec4', '#fff'], shape: 'star', size: 9, speed: 140 });
      } else if (e.type === 'milestone') {
        this.showBanner(`🌈 ${e.value}!`);
        this.parts.confetti(this.size.w / 2, this.size.h * 0.3, 36);
        music.degree('bell', 11, 'pentatonic', 72);
        if (!this.wonShown && e.value >= 30) { this.wonShown = true; session.reportWin('Sky star!'); } else session.cheer();
      }
    }
  }

  frame(dt) {
    dt = Math.min(dt, 100);
    this.tAnim += dt;
    this.parts.update(dt);
    this.shake.update(dt);
    this.squash.t += dt;
    if (this.hintT > 0) this.hintT -= dt;
    if (this.whoopT > 0) this.whoopT -= dt;
    for (const [k, v] of this.cloudBounce) { if (v > 600) this.cloudBounce.delete(k); else this.cloudBounce.set(k, v + dt); }
    const l = this.logic;
    // the world (and meter) idles gently in the menu; hops only in play
    this.handle(l.update(dt));
    const tx = l.x - this.size.w * 0.28 / this.unit;
    const ty = l.state === 'fall' ? l.cur.y : l.y;
    this.camX += (tx - this.camX) * Math.min(1, dt / 220);
    this.camY += (ty - this.camY) * Math.min(1, dt / 350);
    if (this.phase === 'play' && l.state === 'air' && Math.random() < 0.5) this.parts.trail(this.sx(l.x), this.sy(l.y) - this.unit * 0.4, '#ffd43b', 5);
    this.draw();
  }

  cloudPath(ctx, cx, cy, w, sq) {
    const u = this.unit;
    const hw = (w * u) / 2;
    const sx = 1 + 0.12 * sq, sy = 1 - 0.18 * sq;
    ctx.beginPath();
    ctx.ellipse(cx, cy + u * 0.05, hw * sx, u * 0.34 * sy, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - hw * 0.45, cy - u * 0.1, hw * 0.4 * sx, u * 0.34 * sy, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + hw * 0.2, cy - u * 0.22, hw * 0.45 * sx, u * 0.42 * sy, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + hw * 0.62, cy - u * 0.05, hw * 0.32 * sx, u * 0.28 * sy, 0, 0, Math.PI * 2);
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this.size;
    const dpr = this.dpr || 1;
    const l = this.logic;
    const u = this.unit;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);

    // sky by altitude
    const alt = Math.min(1, Math.max(0, l.height / 14)) * 2;
    const i0 = Math.min(1, Math.floor(alt)), f = alt - i0;
    const top = mix(SKIES[i0][0], SKIES[i0 + 1][0], f), bot = mix(SKIES[i0][1], SKIES[i0 + 1][1], f);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    ctx.fillRect(-10, -10, w + 20, h + 20);
    // stars at dusk
    if (alt > 1.1) {
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 24; i++) {
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(this.tAnim / 600 + i));
        ctx.globalAlpha = Math.min(1, (alt - 1.1) * 1.5) * tw;
        ctx.fillRect(hash(i) * w, hash(i + 50) * h * 0.6, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;
    }
    // sun
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath(); ctx.arc(w * 0.82, h * 0.16 + alt * 18, Math.min(w, h) * 0.07, 0, Math.PI * 2); ctx.fill();

    // rainbows (parallax 0.12)
    const rbSpan = w * 1.6;
    for (let k = -1; k < 3; k++) {
      const base = k * rbSpan - ((this.camX * u * 0.12) % rbSpan);
      const cx = base + rbSpan * 0.5 + hash(Math.floor((this.camX * u * 0.12) / rbSpan) + k + 7) * 40;
      const cy = h * 0.62;
      for (let b = 0; b < RAINBOW.length; b++) {
        ctx.strokeStyle = RAINBOW[b];
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = Math.max(4, u * 0.14);
        ctx.beginPath(); ctx.arc(cx, cy, w * 0.34 - b * ctx.lineWidth, Math.PI, 0); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // parallax puffs
    const layer = (par, count, size, alpha, yBase, ySpread) => {
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      const span = w * 1.5;
      for (let i = 0; i < count; i++) {
        const off = (hash(i * 3 + par * 100) * span - this.camX * u * par - this.tAnim * 0.006 * par * 10) % span;
        const x = (off + span) % span - span * 0.15;
        const y = yBase * h + hash(i + par * 10) * ySpread * h + this.camY * u * par * 0.4;
        this.cloudPath(ctx, x, y, size, 0);
        ctx.fill();
      }
    };
    layer(0.18, 4, 2.6, 0.55, 0.1, 0.35);
    layer(0.4, 4, 2.0, 0.75, 0.25, 0.4);

    // birds with flapping wings
    ctx.fillStyle = '#000';
    for (const b of this.birds) {
      const span = w + 200;
      const bx = (((this.tAnim * (0.03 + b.seed * 0.008) + b.seed * 170) % span) - 80);
      const by = h * (0.14 + 0.12 * b.seed) + Math.sin(this.tAnim / 500 + b.ph) * 12;
      const flap = 0.55 + 0.45 * Math.abs(Math.sin(this.tAnim / 130 + b.ph));
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(-1, flap);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.font = `${Math.round(u * 0.6)}px ${EMOJI_FONT}`;
      ctx.fillText('🐦', 0, 0);
      ctx.restore();
    }

    // platform clouds
    for (const c of l.clouds) {
      const cx = this.sx(c.x), cy = this.sy(c.y);
      if (cx < -u * 3 || cx > w + u * 3) continue;
      const bt = this.cloudBounce.get(c.id);
      const sq = bt == null ? 0 : Math.sin(Math.min(1, bt / 350) * Math.PI);
      const bob = Math.sin(this.tAnim / 700 + c.id) * 3;
      ctx.fillStyle = 'rgba(120,100,190,.22)';
      this.cloudPath(ctx, cx, cy + u * 0.14 + bob + sq * 6, c.w, sq); ctx.fill();
      ctx.fillStyle = '#fff';
      this.cloudPath(ctx, cx, cy + bob + sq * 6, c.w, sq); ctx.fill();
    }

    // aim marker + dotted arc while grounded
    if (this.phase === 'play' && l.state === 'ground') {
      const m = l.meter;
      const d = l.distanceFor(m);
      const x1 = l.x + d;
      const tgt = l.aim;
      const y1 = tgt ? tgt.y : l.y;
      const apex = 1.1 + d * 0.14;
      ctx.fillStyle = tgt ? '#fff' : 'rgba(255,255,255,.75)';
      for (let i = 1; i < 12; i++) {
        const s = i / 12;
        const px = this.sx(l.x + d * s), py = this.sy(lerp(l.y, y1, s) + 4 * apex * s * (1 - s)) - u * 0.4;
        ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.arc(px, py, Math.max(2, u * 0.05), 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const mx = this.sx(x1), my = this.sy(y1) - u * 0.55 + Math.sin(this.tAnim / 160) * 3;
      ctx.font = `${Math.round(u * (tgt ? 0.85 : 0.65))}px ${EMOJI_FONT}`;
      ctx.fillStyle = '#000';
      ctx.fillText('✨', mx, my);
    }
    // hint: point at the ideal cloud
    if (this.hintT > 0 && l.nextCloud) {
      const c = l.nextCloud;
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(this.tAnim / 120);
      ctx.fillStyle = '#000';
      ctx.font = `${Math.round(u * 0.9)}px ${EMOJI_FONT}`;
      ctx.fillText('👇', this.sx(c.x), this.sy(c.y) - u * 1.3);
      ctx.globalAlpha = 1;
    }

    // rescue puff
    if (l.state === 'fall' || l.state === 'rescue') {
      const px = this.sx(l.state === 'fall' ? l.x : l.flight.x0);
      const py = this.sy(l.state === 'fall' ? l.fallFromY - 3.5 : l.flight.y0) + u * 0.4;
      ctx.fillStyle = '#ffb6d9';
      const sq = l.state === 'rescue' ? Math.sin(Math.min(1, l.flight.t / 300) * Math.PI) : 0;
      this.cloudPath(ctx, px, py, 2.0, sq); ctx.fill();
    }

    // player
    const px = this.sx(l.x);
    const ground = l.state === 'ground';
    const size = u * 1.05;
    const py = this.sy(l.y) - size * 0.4;
    let sxs = 1, sys = 1, rot = 0;
    const q = this.squash;
    if (q.kind === 'jump') { const p = Math.min(1, q.t / 250); sxs = 0.85 + 0.15 * p; sys = 1.3 - 0.3 * p; }
    else if (q.kind === 'land') { const p = Math.min(1, q.t / 320); const k = Math.sin(p * Math.PI); sxs = 1 + 0.3 * k; sys = 1 - 0.3 * k; }
    if (l.state === 'air' || l.state === 'rescue') rot = Math.sin((l.flight.t / l.flight.T) * Math.PI * 2) * 0.35;
    if (l.state === 'fall') rot = this.tAnim / 90;
    const idle = ground ? Math.abs(Math.sin(this.tAnim / 260)) * size * 0.05 : 0;
    ctx.save();
    ctx.translate(px, py - idle);
    ctx.rotate(rot);
    ctx.scale(sxs, sys);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.font = `${Math.round(size)}px ${EMOJI_FONT}`;
    ctx.fillText(this.whoopT > 0 && l.state === 'fall' ? '😮' : this.char, 0, 0);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    this.parts.draw(ctx);
    ctx.restore();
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
