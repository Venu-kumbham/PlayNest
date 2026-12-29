import manifest from './manifest.js';
import { EchoLogic, VOICES } from './logic.js';

const BPM = { 3: 84, 5: 96, 8: 108, 11: 120 };
const BTN = 'border:0;border-radius:22px;padding:14px 28px;font:900 24px system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;min-height:56px;';
const EMOJI_FONT = 'system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif';

class Game {
  manifest = manifest;

  init({ host, container }) {
    this.host = host;
    this.container = container;
  }

  mount() {
    const { fx, music } = this.host;
    this.age = this.host.profile?.age ?? 6;
    this.logic = new EchoLogic(this.host.session.random, this.age);
    const bpm = this.age <= 4 ? BPM[3] : this.age <= 6 ? BPM[5] : this.age <= 9 ? BPM[8] : BPM[11];
    this.beatMs = 60000 / bpm;
    this.parts = fx.particles({ cap: 120, gravity: 160 });
    this.cleanups = [];
    this.phase = 'menu';
    this.tAnim = 0;
    this.size = { w: 360, h: 560 };
    this.seq = null;
    this.wait = 0;
    this.idle = 0;
    this.hintMember = -1;
    this.hintT = 0;
    this.reported = 0;
    this.wonShown = false;
    this.dpr = 1;
    this.floaters = Array.from({ length: 9 }, (_, i) => ({ x: (i * 0.113) % 1, y: (i * 0.37) % 1, v: 0.015 + (i % 4) * 0.006, ch: ['🎵', '🎶', '✨', '⭐'][i % 4], s: 18 + (i % 3) * 8 }));

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;background:linear-gradient(180deg,#ffd6f5,#cfe8ff 60%,#d9ffe9);font-family:system-ui,sans-serif;';
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext?.('2d') || null;

    // HUD (top)
    const hud = document.createElement('div');
    hud.style.cssText = 'position:absolute;top:0;left:0;right:0;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;pointer-events:none;font-weight:900;color:#5b3fa8;';
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = 'font-size:22px;white-space:nowrap;';
    this.starsEl = document.createElement('div');
    this.starsEl.style.cssText = 'font-size:22px;white-space:nowrap;';
    hud.append(this.scoreEl, this.starsEl);
    root.appendChild(hud);

    // status emoji + progress dots (above band)
    this.status = document.createElement('div');
    this.status.style.cssText = 'position:absolute;left:50%;top:9%;transform:translateX(-50%);font-size:54px;pointer-events:none;will-change:transform;';
    root.appendChild(this.status);
    this.dotsEl = document.createElement('div');
    this.dotsEl.style.cssText = 'position:absolute;left:0;right:0;top:calc(9% + 70px);display:flex;gap:6px;justify-content:center;flex-wrap:wrap;padding:0 16px;pointer-events:none;';
    root.appendChild(this.dotsEl);

    this.grid = document.createElement('div');
    this.grid.style.cssText = 'position:absolute;left:50%;top:56%;transform:translate(-50%,-50%);display:grid;gap:12px;justify-content:center;';
    root.appendChild(this.grid);
    this.buildBand();

    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:16px;text-align:center;color:#fff;background:rgba(70,40,130,.35);';
    root.appendChild(this.overlay);
    this.container.appendChild(root);

    const onKey = (e) => {
      const k = String(e.key).toLowerCase();
      if (this.phase === 'menu' && (k === ' ' || k === 'enter')) { e.preventDefault?.(); this.start(); return; }
      const n = parseInt(k, 10);
      if (n >= 1 && n <= this.logic.members) { e.preventDefault?.(); this.tap(n - 1); }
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
      this.layoutBand();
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
      if (this.phase === 'echo') { this.hintMember = this.logic.expected(); this.hintT = 2500; }
    });

    this.updateHud();
    this.showMenu();
    this.stopLoop = fx.loop((dt) => this.frame(dt));
    music.play('meadow', { volume: 0.14 });
  }

  buildBand() {
    this.grid.innerHTML = '';
    this.cells = [];
    for (let i = 0; i < this.logic.members; i++) {
      const v = VOICES[i];
      const btn = document.createElement('div');
      btn.setAttribute('role', 'button');
      btn.setAttribute('aria-label', `${v.face} ${i + 1}`);
      btn.style.cssText = 'position:relative;touch-action:none;cursor:pointer;';
      const body = document.createElement('div');
      body.style.cssText = `position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,${v.color});box-shadow:0 8px 0 rgba(0,0,0,.16);display:flex;align-items:center;justify-content:center;will-change:transform;`;
      const face = document.createElement('div');
      face.textContent = v.face;
      face.style.cssText = 'line-height:1;pointer-events:none;';
      const badge = document.createElement('div');
      badge.textContent = v.badge;
      badge.style.cssText = 'position:absolute;right:-2%;bottom:-2%;line-height:1;pointer-events:none;filter:drop-shadow(0 2px 0 rgba(0,0,0,.2));';
      const ring = document.createElement('div');
      ring.style.cssText = `position:absolute;inset:-9px;border-radius:50%;border:8px solid ${v.color};opacity:0;pointer-events:none;will-change:opacity,transform;`;
      body.append(face, badge);
      btn.append(ring, body);
      btn.addEventListener('pointerdown', (e) => { e.preventDefault?.(); this.tap(i); });
      this.grid.appendChild(btn);
      this.cells.push({ btn, body, face, badge, ring, bounce: 0, glow: 0, kind: 'play', lastBob: 0 });
    }
  }

  layoutBand() {
    const n = this.logic.members;
    const cols = n <= 3 ? 3 : n === 4 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    const { w, h } = this.size;
    const cell = Math.max(70, Math.min(190, Math.floor(Math.min((w - 40) / cols, (h * 0.56) / rows) - 14)));
    this.cell = cell;
    this.grid.style.gridTemplateColumns = `repeat(${cols}, ${cell}px)`;
    this.grid.style.gridAutoRows = `${cell}px`;
    for (const c of this.cells) {
      c.btn.style.width = c.btn.style.height = `${cell}px`;
      c.face.style.fontSize = `${Math.round(cell * 0.56)}px`;
      c.badge.style.fontSize = `${Math.round(cell * 0.26)}px`;
    }
  }

  rebuildDots() {
    this.dotsEl.innerHTML = '';
    this.dots = this.logic.phrase.map(() => {
      const d = document.createElement('div');
      d.style.cssText = 'width:16px;height:16px;border-radius:50%;background:rgba(91,63,168,.25);transition:transform .15s,background .15s;';
      this.dotsEl.appendChild(d);
      return d;
    });
  }

  paintDots() {
    const p = this.phase === 'echo' ? this.logic.pos : this.phase === 'cheer' ? this.logic.phrase.length : 0;
    (this.dots || []).forEach((d, i) => {
      d.style.background = i < p ? '#ffd43b' : 'rgba(91,63,168,.25)';
      d.style.transform = i < p ? 'scale(1.25)' : 'scale(1)';
    });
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
    t.textContent = '🥁 Rhythm Echo';
    t.style.cssText = 'font:900 34px system-ui,sans-serif;text-shadow:0 3px 0 rgba(0,0,0,.3);';
    const row = document.createElement('div');
    row.textContent = VOICES.slice(0, this.logic.members).map((v) => v.face).join(' ');
    row.style.cssText = 'font-size:44px;';
    const how = document.createElement('div');
    how.textContent = '👂 listen  →  👆 echo';
    how.style.cssText = 'font:800 22px system-ui,sans-serif;';
    const go = this.btn('▶ Play', '#51cf66', () => this.start());
    this.overlay.append(t, row, how, go);
    this.host.fx.floatUpDown(row, 6, 1800);
  }

  start() {
    if (this.phase !== 'menu') return;
    this.overlay.style.display = 'none';
    this.host.music.setVolume?.(0.1);
    this.beginRound(true);
  }

  beginRound(fresh) {
    this.rebuildDots();
    this.phase = 'listen';
    this.setStatus('👂');
    this.seq = { i: 0, t: -600 }; // short lead-in
    this.logic.pos = 0;
    this.paintDots();
    this.idle = 0;
    void fresh;
  }

  setStatus(e) {
    this.status.textContent = e;
    this.host.fx.pop(this.status, 400);
  }

  voice(i, soft = 1) {
    const v = VOICES[i];
    const { music } = this.host;
    music.degree(v.inst, v.deg, 'pentatonic', v.root, { gain: 0.55 * soft, dur: v.inst === 'pad' ? 0.5 : 0.35 });
    if (v.kick) music.note('kick', 0, { gain: 0.35 * soft });
  }

  cellCenter(i) {
    const rr = this.root.getBoundingClientRect();
    const r = this.cells[i].btn.getBoundingClientRect();
    return { x: r.left - rr.left + r.width / 2, y: r.top - rr.top + r.height / 2 };
  }

  bounce(i, kind = 'play') {
    const c = this.cells[i];
    c.bounce = 1;
    c.glow = 1;
    c.kind = kind;
  }

  tap(i) {
    if (!this.cells[i]) return;
    const { fx } = this.host;
    if (this.phase === 'menu') return;
    if (this.phase !== 'echo') return; // listening: eyes and ears only
    this.idle = 0;
    this.hintT = 0;
    this.hintMember = -1;
    const res = this.logic.input(i);
    const { x, y } = this.cellCenter(i);
    if (res.type === 'wrong') {
      this.bounce(i, 'wrong');
      this.voice(i, 0.35);
      this.host.audio.wrong?.();
      fx.wobble(this.cells[i].body, 450);
      this.setStatus('🤗');
      this.phase = 'oops';
      this.wait = 1100;
      this.paintDots();
      return;
    }
    this.bounce(i);
    this.voice(i);
    this.parts.sparkles(x, y, 6);
    this.parts.burst(x, y, { count: 8, colors: [VOICES[i].color, '#fff'], shape: 'star', size: 9, speed: 150, life: 0.6 });
    this.paintDots();
    if (res.type === 'complete') this.onComplete(res);
  }

  onComplete(res) {
    const { fx, session, music } = this.host;
    this.phase = 'cheer';
    this.wait = 1500;
    this.setStatus(res.perfect ? '🎉' : '😄');
    this.paintDots();
    // happy arpeggio + everyone dances
    for (let k = 0; k < this.logic.members; k++) this.cells[k].dance = k * 110;
    for (let k = 0; k < 5; k++) music.degree('bell', k * 2, 'pentatonic', 72, { gain: 0.3, dur: 0.3 });
    this.parts.confetti(this.size.w / 2, this.size.h * 0.35, res.perfect ? 50 : 26);
    fx.floatText(this.root, res.perfect ? '+2 ⭐' : '+1', { x: this.size.w / 2 - 20, y: this.size.h * 0.25, size: 30 });
    this.updateHud();
    if (this.logic.score > this.reported) { this.reported = this.logic.score; session.reportScore(this.logic.score); }
    if (!this.wonShown && this.logic.round >= 6) {
      this.wonShown = true;
      session.reportWin('What a concert!');
    } else if (this.logic.round % 3 === 0) session.cheer();
  }

  updateHud() {
    const s = this.logic.score;
    const th = this.manifest.stars;
    const stars = th.filter((x) => s >= x).length;
    this.scoreEl.textContent = `🎵 ${s}`;
    this.starsEl.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
  }

  // ----- frame -----
  frame(dt) {
    dt = Math.min(dt, 100);
    this.tAnim += dt;
    this.parts.update(dt);
    const L = this.logic;

    if (this.phase === 'listen' && this.seq) {
      const s = this.seq;
      s.t += dt;
      if (s.i < L.phrase.length) {
        if (s.t >= 0) {
          const m = L.phrase[s.i];
          this.bounce(m);
          this.voice(m);
          const { x, y } = this.cellCenter(m);
          this.parts.sparkles(x, y, 4);
          s.t -= this.beatMs * (L.rhythm[s.i] || 1);
          s.i++;
        }
      } else if (s.t >= 0 - this.beatMs * 0.2) {
        this.phase = 'echo';
        this.seq = null;
        this.idle = 0;
        this.setStatus('👆');
        this.paintDots();
      }
    } else if (this.phase === 'oops') {
      this.wait -= dt;
      if (this.wait <= 0) { this.beginRound(false); this.dotsEl.style.opacity = '1'; }
    } else if (this.phase === 'cheer') {
      this.wait -= dt;
      if (this.wait <= 0) { L.newRound(); this.beginRound(true); }
    } else if (this.phase === 'echo') {
      this.idle += dt;
      if (this.idle > (this.age <= 6 ? 7000 : 12000) && this.hintT <= 0) { this.hintMember = L.expected(); this.hintT = 2200; this.idle = 0; }
    }
    if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 0) this.hintMember = -1; }

    // member animation (transform/opacity only)
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      if (c.dance != null) { c.dance -= dt; if (c.dance <= 0) { this.bounce(i, 'dance'); c.dance = null; } }
      c.bounce = Math.max(0, c.bounce - dt / (c.kind === 'wrong' ? 450 : 320));
      c.glow = Math.max(0, c.glow - dt / 450);
      const b = c.bounce;
      const idle = Math.sin(this.tAnim / 420 + i * 1.3);
      const pulse = this.hintMember === i ? 0.5 + 0.5 * Math.sin(this.tAnim / 130) : 0;
      let sc = 1 + 0.04 * idle, rot = idle * 2, ty = idle * 3;
      if (b > 0) {
        const p = 1 - b;
        const k = Math.sin(Math.min(1, p) * Math.PI);
        if (c.kind === 'wrong') { rot = Math.sin(p * 18) * 8 * b; sc = 1 - 0.05 * k; }
        else { sc = 1 + 0.3 * k * (1 + (c.kind === 'dance' ? 0.2 : 0)); ty = -k * this.cell * 0.14; rot = c.kind === 'dance' ? Math.sin(p * 10) * 12 : 0; }
      }
      c.body.style.transform = `translateY(${ty.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
      const g = Math.max(c.glow, pulse);
      c.ring.style.opacity = g.toFixed(2);
      c.ring.style.transform = `scale(${(1 + 0.12 * g).toFixed(3)})`;
    }
    this.status.style.transform = `translateX(-50%) translateY(${(Math.sin(this.tAnim / 300) * 5).toFixed(1)}px)`;
    this.draw(dt);
  }

  draw(dt) {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this.size;
    const dpr = this.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // floating notes
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floaters) {
      f.y -= f.v * dt / 1000;
      if (f.y < -0.1) { f.y = 1.1; f.x = (f.x + 0.37) % 1; }
      const x = f.x * w + Math.sin(this.tAnim / 900 + f.x * 20) * 14;
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#000';
      ctx.font = `${f.s}px ${EMOJI_FONT}`;
      ctx.fillText(f.ch, x, f.y * h);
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
