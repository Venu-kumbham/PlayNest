import manifest from './manifest.js';
import { RunLogic } from './logic.js';

const CHARS = ['🐰', '🦊', '🐼'];
const BTN = 'border:0;border-radius:22px;padding:14px 24px;font:900 22px system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;min-height:56px;';
const ITEM_EMOJI = { carrot: '🥕', gem: '💎', rock: '🪨', branch: '🪵' };
const HORIZON = 0.3;
const GROUND = 0.82;

class Game {
  manifest = manifest;

  init({ host, container }) {
    this.host = host;
    this.container = container;
  }

  mount() {
    const { fx, music } = this.host;
    this.age = this.host.profile?.age ?? 6;
    this.parts = fx.particles({ cap: 150, gravity: 120 });
    this.shake = fx.shake();
    this.cleanups = [];
    this.char = '🐰';
    this.phase = 'menu';
    this.size = { w: 360, h: 560 };
    this.visLane = 1;
    this.squash = { t: 0, kind: '' };
    this.hintT = 0;
    this.logic = new RunLogic(this.host.session.random, this.age);
    this.visLane = (this.logic.lanes - 1) / 2;
    this.reported = 0;
    this.tAnim = 0;

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;background:#8fd3ff;font-family:system-ui,sans-serif;';
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext?.('2d') || null;

    this.hud = document.createElement('div');
    this.hud.style.cssText = 'position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:10px;padding:8px 12px;pointer-events:none;font-weight:900;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.35);';
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = 'font-size:26px;min-width:90px;';
    this.comboEl = document.createElement('div');
    this.comboEl.style.cssText = 'font-size:18px;color:#ffd43b;';
    const bw = document.createElement('div');
    bw.style.cssText = 'flex:1;height:10px;border-radius:6px;background:rgba(255,255,255,.35);overflow:hidden;';
    this.bar = document.createElement('div');
    this.bar.style.cssText = 'height:100%;width:100%;transform-origin:left;transform:scaleX(0);background:linear-gradient(90deg,#ffa94d,#ff6b9d);';
    bw.appendChild(this.bar);
    this.hud.append(this.scoreEl, this.comboEl, bw);
    root.appendChild(this.hud);

    this.banner = document.createElement('div');
    this.banner.style.cssText = 'position:absolute;left:50%;top:22%;transform:translate(-50%,0);font:900 34px system-ui,sans-serif;color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.35);pointer-events:none;opacity:0;white-space:nowrap;';
    root.appendChild(this.banner);

    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px;text-align:center;color:#fff;overflow:auto;';
    root.appendChild(this.overlay);
    this.container.appendChild(root);

    // swipe / tap input
    let g = null;
    const onDown = (e) => {
      if (this.phase !== 'play') return;
      const rect = this.canvas.getBoundingClientRect();
      g = { id: e.pointerId, x: e.clientX, y: e.clientY, used: false, w: rect.width, left: rect.left };
    };
    const onMove = (e) => {
      if (!g || g.used || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 32) return;
      g.used = true;
      if (Math.abs(dx) > Math.abs(dy)) this.act(dx < 0 ? 'left' : 'right');
      else this.act(dy < 0 ? 'jump' : 'slide');
    };
    const onUp = (e) => {
      if (g && !g.used && e.pointerId === g.id) this.act(e.clientX - g.left < g.w / 2 ? 'left' : 'right');
      g = null;
    };
    this.canvas.addEventListener('pointerdown', onDown);
    this.canvas.addEventListener('pointermove', onMove);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', () => { g = null; });
    const onKey = (e) => {
      const k = String(e.key).toLowerCase();
      const map = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'jump', w: 'jump', ' ': 'jump', arrowdown: 'slide', s: 'slide' };
      if (this.phase === 'play' && map[k]) { e.preventDefault?.(); this.act(map[k]); }
      else if ((this.phase === 'menu' || this.phase === 'result') && (k === ' ' || k === 'enter')) { e.preventDefault?.(); this.start(); }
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
    };
    resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(resize);
      this.ro.observe(this.root);
    } else {
      window.addEventListener('resize', resize);
      this.cleanups.push(() => window.removeEventListener('resize', resize));
    }

    this.host.session.setHint(() => {
      if (this.phase === 'play') { this.hintLane = this.logic.bestLane(); this.hintT = 2200; }
    });

    this.stopLoop = fx.loop((dt) => this.frame(dt));
    this.showMenu();
    music.play('candy', { volume: 0.3 });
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
    this.overlay.style.pointerEvents = 'auto';
    this.overlay.style.background = 'rgba(40,20,90,.35)';
    const t = document.createElement('div');
    t.textContent = '🐰 Bunny Runner';
    t.style.cssText = 'font:900 32px system-ui,sans-serif;text-shadow:0 3px 0 rgba(0,0,0,.35);';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;justify-content:center;';
    CHARS.forEach((c) => {
      const b = document.createElement('button');
      b.textContent = c;
      b.style.cssText = `font-size:44px;width:72px;height:72px;border-radius:20px;border:4px solid ${c === this.char ? '#ffd43b' : 'transparent'};background:rgba(255,255,255,.3);cursor:pointer;touch-action:manipulation;`;
      b.addEventListener('click', () => {
        this.char = c;
        this.host.fx.pop(b);
        this.host.music.degree('pop', CHARS.indexOf(c) * 2, 'pentatonic', 72);
        row.querySelectorAll('button').forEach((x) => { x.style.borderColor = 'transparent'; });
        b.style.borderColor = '#ffd43b';
      });
      row.appendChild(b);
    });
    const how = document.createElement('div');
    how.textContent = '⬅️ ➡️ lanes   ⬆️ jump   ⬇️ slide';
    how.style.cssText = 'font:800 18px system-ui,sans-serif;';
    const go = this.btn('▶ Run!', '#51cf66', () => this.start());
    this.overlay.append(t, row, how, go);
    this.host.fx.floatUpDown(t, 6, 2000);
  }

  start() {
    this.logic = new RunLogic(this.host.session.random, this.age);
    this.visLane = (this.logic.lanes - 1) / 2;
    this.phase = 'play';
    this.reported = 0;
    this.overlay.innerHTML = '';
    this.overlay.style.pointerEvents = 'none';
    this.overlay.style.background = 'none';
    this.host.music.play('disco', { volume: 0.32, bpm: 100 });
    this.updateHud();
  }

  showResult() {
    this.phase = 'result';
    const l = this.logic;
    const th = this.manifest.stars;
    const stars = th.filter((s) => l.score >= s).length;
    this.host.music.stop({ fade: 0.6 });
    this.host.audio.fanfare?.();
    this.parts.confetti(this.size.w / 2, this.size.h * 0.35, 80);
    this.overlay.innerHTML = '';
    this.overlay.style.pointerEvents = 'auto';
    this.overlay.style.background = 'rgba(40,20,90,.35)';
    const st = document.createElement('div');
    st.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    st.style.cssText = 'font-size:48px;';
    const sc = document.createElement('div');
    sc.textContent = `🥕 ${l.score}`;
    sc.style.cssText = 'font:900 40px system-ui,sans-serif;text-shadow:0 3px 0 rgba(0,0,0,.35);';
    const again = this.btn('🔁 Run again', '#51cf66', () => { this.host.music.play('candy', { volume: 0.3 }); this.start(); });
    this.overlay.append(st, sc, again);
    this.host.fx.pop(st, 600);
    this.host.session.reportWin('Trip complete!');
  }

  act(a) {
    const l = this.logic;
    if (this.phase !== 'play' || !l) return;
    const { music } = this.host;
    if (a === 'left' || a === 'right') {
      const ok = a === 'left' ? l.moveLeft() : l.moveRight();
      if (ok) {
        music.degree('pluck', l.lane * 2, 'pentatonic', 60, { gain: 0.15, dur: 0.15 });
        this.dust(this.laneScreenX(l.lane, 1), this.size.h * GROUND, 5);
      }
    } else if (a === 'jump') {
      if (l.jump()) {
        this.squash = { t: 0, kind: 'jump' };
        music.degree('pop', 4, 'pentatonic', 72, { gain: 0.25 });
      }
    } else if (a === 'slide') {
      if (l.slide()) {
        this.squash = { t: 0, kind: 'slide' };
        music.note('hat', 0, { gain: 0.3 });
      }
    }
  }

  dust(x, y, n = 6) {
    for (let i = 0; i < n; i++) this.parts.add({ x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 80, vy: -20 - Math.random() * 40, size: 8 + Math.random() * 6, max: 0.5, color: '#f1e3c8', grow: 10, g: 0, drag: 1.5 });
  }

  showBanner(text) {
    this.banner.textContent = text;
    const a = this.banner.animate?.([{ opacity: 0, transform: 'translate(-50%,20px) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.15)', offset: 0.25 }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%,-30px) scale(1)' }], { duration: 1600, fill: 'forwards' });
    if (!a) this.banner.style.opacity = '1';
  }

  updateHud() {
    const l = this.logic;
    this.scoreEl.textContent = `🥕 ${l.score}`;
    this.comboEl.textContent = l.combo >= 3 ? `${l.combo} in a row!` : '';
    this.bar.style.transform = `scaleX(${l.progress})`;
  }

  // ----- projection -----
  persp(dist) { return 1 / (1 + Math.max(-2, dist) * 0.075); }
  get laneW() { return Math.min(this.size.w / (this.logic.lanes + 0.6), 130); }
  laneScreenX(lane, s) { return this.size.w / 2 + (lane - (this.logic.lanes - 1) / 2) * this.laneW * s; }
  yAt(s) { const { h } = this.size; return h * HORIZON + (h * GROUND - h * HORIZON) * s; }

  frame(dt) {
    this.tAnim += dt;
    this.parts.update(dt);
    this.shake.update(dt);
    this.squash.t += dt;
    if (this.hintT > 0) this.hintT -= dt;
    const l = this.logic;
    if (this.phase === 'play') {
      const ev = l.update(dt);
      this.visLane += (l.lane - this.visLane) * Math.min(1, dt / 90);
      const { music, fx } = this.host;
      const px = this.laneScreenX(this.visLane, 1), py = this.size.h * GROUND;
      for (const e of ev) {
        if (e.type === 'carrot' || e.type === 'gem') {
          music.degree(e.type === 'gem' ? 'sparkle' : 'bell', e.pitch, 'pentatonic', 72, { gain: 0.4, dur: 0.25 });
          this.parts.sparkles(px, py - 50, 4);
          if (e.type === 'gem') this.parts.stars(px, py - 50, 6);
          fx.floatText(this.root, '+' + e.points, { x: px, y: py - 90, size: e.type === 'gem' ? 26 : 20 });
          if (l.score > this.reported) { this.reported = l.score; this.host.session.reportScore(l.score); }
          this.updateHud();
        } else if (e.type === 'oops') {
          this.host.audio.wrong?.();
          this.shake.trigger(6, 250);
          this.parts.burst(px, py - 40, { count: 8, colors: ['#ffd43b', '#fff'], shape: 'star', size: 10, speed: 160 });
          fx.floatText(this.root, 'Oops!', { x: px, y: py - 110, color: '#fff', size: 26 });
          this.updateHud();
        } else if (e.type === 'land') {
          this.squash = { t: 0, kind: 'land' };
          this.dust(px, py, 7);
        } else if (e.type === 'milestone') {
          this.showBanner(`🥕 ${e.value}!`);
          this.parts.confetti(this.size.w / 2, this.size.h * 0.3, 30);
          music.degree('bell', 9, 'pentatonic', 72);
        } else if (e.type === 'done') {
          this.showResult();
        }
      }
      music.setTempo(100 + (l.speed / l.baseSpeed - 1) * 90);
      if (Math.random() < 0.3 && !l.airborne) this.parts.trail(px, py + 4, '#ffd43b', 5);
      this.bar.style.transform = `scaleX(${l.progress})`;
    }
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this.size;
    const dpr = this.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const l = this.logic;
    const dist = l.distance;
    const hz = h * HORIZON;
    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#6ec6ff');
    sky.addColorStop(1, '#d7f1ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, hz + 2);
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath(); ctx.arc(w * 0.8, hz * 0.45, Math.min(w, h) * 0.07, 0, Math.PI * 2); ctx.fill();
    // clouds (far parallax)
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * w * 0.45 - dist * 1.2 - this.tAnim * 0.01) % (w * 1.8) + w * 1.8) % (w * 1.8) - w * 0.2;
      const cy = hz * (0.2 + (i % 2) * 0.3);
      ctx.beginPath(); ctx.arc(cx, cy, 22, 0, 7); ctx.arc(cx + 22, cy + 4, 18, 0, 7); ctx.arc(cx - 22, cy + 5, 16, 0, 7); ctx.fill();
    }
    // hills: two layers
    const hill = (color, amp, speed, base, freq) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(0, hz + 2);
      for (let x = 0; x <= w; x += 12) ctx.lineTo(x, hz - base - Math.sin((x + dist * speed) * freq) * amp);
      ctx.lineTo(w, hz + 2); ctx.closePath(); ctx.fill();
    };
    hill('#7fcf8f', h * 0.05, 2, h * 0.03, 0.008);
    hill('#5cb870', h * 0.035, 5, h * 0.005, 0.014);
    // ground + road
    ctx.fillStyle = '#6fcf6a';
    ctx.fillRect(0, hz, w, h - hz);
    const nearHalf = (l.lanes * this.laneW) / 2 + 14;
    const farHalf = nearHalf * this.persp(60);
    ctx.fillStyle = '#d9b27c';
    ctx.beginPath();
    ctx.moveTo(w / 2 - farHalf, hz); ctx.lineTo(w / 2 + farHalf, hz);
    ctx.lineTo(w / 2 + nearHalf * 1.35, h); ctx.lineTo(w / 2 - nearHalf * 1.35, h);
    ctx.closePath(); ctx.fill();
    // lane stripes + fence posts moving toward the viewer
    const off = dist % 4;
    for (let k = 0; k < 16; k++) {
      const d = k * 4 - off;
      const s0 = this.persp(d), s1 = this.persp(d + 1.6);
      if (s0 <= 0) continue;
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      for (let b = 1; b < l.lanes; b++) {
        const lx0 = this.laneScreenX(b - 0.5, s0), lx1 = this.laneScreenX(b - 0.5, s1);
        ctx.beginPath();
        ctx.moveTo(lx0 - 3 * s0, this.yAt(s0)); ctx.lineTo(lx0 + 3 * s0, this.yAt(s0));
        ctx.lineTo(lx1 + 3 * s1, this.yAt(s1)); ctx.lineTo(lx1 - 3 * s1, this.yAt(s1));
        ctx.fill();
      }
    }
    for (let k = 0; k < 10; k++) {
      const d = k * 6 - (dist % 6);
      const s = this.persp(d);
      if (s <= 0) continue;
      const y = this.yAt(s);
      const post = 46 * s;
      for (const side of [-1, 1]) {
        const x = w / 2 + side * (nearHalf + 36) * s * 1.35;
        ctx.fillStyle = '#b07a46';
        ctx.fillRect(x - 5 * s, y - post, 10 * s, post);
        ctx.fillStyle = '#c99256';
        ctx.fillRect(x - 5 * s - 18 * s, y - post * 0.8, 46 * s, 5 * s);
      }
    }
    // items far -> near
    const emojiBase = Math.min(w * 0.16, h * 0.12, 80);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const items = [...l.items].sort((a, b) => b.dist - a.dist);
    for (const it of items) {
      if (it.dist > 62 || it.dist < -2) continue;
      const s = this.persp(it.dist);
      const size = emojiBase * s * (it.type === 'carrot' ? 0.7 : 1);
      const x = this.laneScreenX(it.lane, s);
      let y = this.yAt(s) - size * 0.5;
      if (it.type === 'branch') y -= size * 0.55;
      const bob = it.type === 'carrot' || it.type === 'gem' ? Math.sin(this.tAnim / 200 + it.dist) * size * 0.08 : 0;
      ctx.globalAlpha = Math.min(1, (62 - it.dist) / 12);
      ctx.fillStyle = 'rgba(0,0,0,.15)';
      ctx.beginPath(); ctx.ellipse(x, this.yAt(s), size * 0.45, size * 0.12, 0, 0, 7); ctx.fill();
      ctx.font = `${size}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`;
      ctx.fillStyle = '#000';
      ctx.fillText(ITEM_EMOJI[it.type], x, y + bob);
      ctx.globalAlpha = 1;
    }
    // hint arrow
    if (this.hintT > 0) {
      const x = this.laneScreenX(this.hintLane, 0.55);
      ctx.font = `${emojiBase}px system-ui`;
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(this.tAnim / 120);
      ctx.fillStyle = '#000';
      ctx.fillText('👇', x, this.yAt(0.55) - emojiBase * 1.2);
      ctx.globalAlpha = 1;
    }
    // player
    const px = this.laneScreenX(this.visLane, 1);
    const gy = h * GROUND;
    const jh = l.jumpHeight;
    const psize = emojiBase * 1.35;
    let sx = 1, sy = 1;
    const q = this.squash;
    if (q.kind === 'jump') { const p = Math.min(1, q.t / 250); sx = 1 - 0.18 * (1 - p); sy = 1 + 0.3 * (1 - p); }
    else if (q.kind === 'land') { const p = Math.min(1, q.t / 300); const k = Math.sin(p * Math.PI); sx = 1 + 0.3 * k; sy = 1 - 0.3 * k; }
    if (l.sliding) { sx = 1.25; sy = 0.55; }
    const hop = Math.abs(Math.sin(this.tAnim / 90)) * psize * 0.08 * (l.airborne || this.phase !== 'play' ? 0 : 1);
    const py = gy - jh * h * 0.17 - hop;
    const shadowS = 1 - jh * 0.4;
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.beginPath(); ctx.ellipse(px, gy + 2, psize * 0.4 * shadowS, psize * 0.1 * shadowS, 0, 0, 7); ctx.fill();
    const flicker = l.invuln > 0 && Math.floor(this.tAnim / 90) % 2 === 0;
    ctx.save();
    ctx.translate(px, py - (l.sliding ? psize * 0.2 : psize * 0.5));
    if (l.stumble > 0) ctx.rotate(Math.sin(this.tAnim / 40) * 0.3);
    ctx.scale(sx, sy);
    ctx.globalAlpha = flicker ? 0.35 : 1;
    ctx.font = `${psize}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`;
    ctx.fillStyle = '#000';
    ctx.fillText(this.char, 0, 0);
    ctx.restore();
    ctx.globalAlpha = 1;
    this.parts.draw(ctx);
    // speed lines at high speed
    const fast = (l.speed - l.baseSpeed) / (l.maxSpeed - l.baseSpeed);
    if (fast > 0.55 && this.phase === 'play') {
      ctx.strokeStyle = `rgba(255,255,255,${0.25 * fast})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        const t = ((this.tAnim / 350 + i * 0.37) % 1);
        const x = w / 2 + side * (w * 0.32 + (i * 17) % (w * 0.18));
        const y0 = h * (0.25 + t * 0.7);
        ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + side * 6, y0 + h * 0.1 * t); ctx.stroke();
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
