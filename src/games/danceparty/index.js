import manifest from './manifest.js';
import { DanceLogic, MixLogic, MOVES, DANCERS, LAYERS, STEPS } from './logic.js';

const BTN = 'border:0;border-radius:22px;padding:14px 26px;font:900 24px system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;min-height:56px;';
const FLOOR_COLORS = ['#ff6b9d', '#a368f0', '#4dabf7', '#51cf66', '#ffd43b', '#ffa94d'];
const MOVE_MS = 650;

class Game {
  manifest = manifest;

  init({ host, container }) {
    this.host = host;
    this.container = container;
  }

  mount() {
    const { fx, music } = this.host;
    this.age = this.host.profile?.age ?? 6;
    this.logic = new DanceLogic(this.host.session.random, this.age);
    this.mix = new MixLogic();
    this.bpm = this.age <= 4 ? 96 : this.age <= 6 ? 108 : this.age <= 9 ? 118 : 126;
    this.beatMs = 60000 / this.bpm;
    this.parts = fx.particles({ cap: 120, gravity: 140 });
    this.cleanups = [];
    this.mode = null; // 'copy' | 'mix'
    this.phase = 'menu';
    this.tAnim = 0;
    this.beatT = 0;
    this.beatN = 0;
    this.mixT = 0;
    this.mixStep = 0;
    this.stepFlash = 0;
    this.size = { w: 360, h: 560 };
    this.seq = null;
    this.wait = 0;
    this.idle = 0;
    this.hintMove = -1;
    this.hintT = 0;
    this.reported = 0;
    this.wonShown = false;
    this.dpr = 1;
    this.dancerCells = [];
    this.moveBtns = [];

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;background:linear-gradient(180deg,#2b1055,#5b2a9d 55%,#2b1055);font-family:system-ui,sans-serif;';
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext?.('2d') || null;

    const hud = document.createElement('div');
    hud.style.cssText = 'position:absolute;top:0;left:0;right:0;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;pointer-events:none;font-weight:900;color:#fff;z-index:3;';
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = 'font-size:22px;white-space:nowrap;';
    this.starsEl = document.createElement('div');
    this.starsEl.style.cssText = 'font-size:22px;white-space:nowrap;';
    hud.append(this.scoreEl, this.starsEl);
    root.appendChild(hud);

    // DJ + status (top)
    this.dj = document.createElement('div');
    this.dj.style.cssText = 'position:absolute;left:50%;top:7%;transform:translateX(-50%);font-size:54px;line-height:1;pointer-events:none;will-change:transform;z-index:2;text-align:center;';
    root.appendChild(this.dj);
    this.say = document.createElement('div');
    this.say.style.cssText = 'position:absolute;left:0;right:0;top:calc(7% + 64px);text-align:center;font:900 26px system-ui,sans-serif;color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.35);pointer-events:none;z-index:2;';
    root.appendChild(this.say);
    this.dotsEl = document.createElement('div');
    this.dotsEl.style.cssText = 'position:absolute;left:0;right:0;top:calc(7% + 104px);display:flex;gap:6px;justify-content:center;flex-wrap:wrap;padding:0 16px;pointer-events:none;z-index:2;';
    root.appendChild(this.dotsEl);

    this.stage = document.createElement('div'); // dancers
    this.stage.style.cssText = 'position:absolute;left:0;right:0;top:34%;height:30%;display:flex;align-items:flex-end;justify-content:center;gap:2%;padding:0 8px;z-index:1;';
    root.appendChild(this.stage);

    this.pad = document.createElement('div'); // move buttons
    this.pad.style.cssText = 'position:absolute;left:0;right:0;bottom:2%;display:grid;gap:10px;justify-content:center;padding:0 12px;z-index:3;';
    root.appendChild(this.pad);

    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:16px;text-align:center;color:#fff;background:rgba(30,10,70,.55);z-index:10;';
    root.appendChild(this.overlay);
    this.container.appendChild(root);

    const onKey = (e) => {
      const k = String(e.key);
      if (this.phase === 'menu') {
        if (k === ' ' || k === 'Enter') { e.preventDefault?.(); this.start('copy'); }
        else if (k.toLowerCase() === 'm') this.start('mix');
        return;
      }
      if (this.phase === 'result') { if (k === ' ' || k === 'Enter') { e.preventDefault?.(); this.showMenu(); } return; }
      const n = parseInt(k, 10);
      if (n >= 1 && n <= (this.mode === 'mix' ? LAYERS.length : this.logic.moves)) { e.preventDefault?.(); this.press(n - 1); return; }
      if (this.mode === 'copy') {
        const idx = MOVES.slice(0, this.logic.moves).findIndex((m) => m.key === k);
        if (idx >= 0) { e.preventDefault?.(); this.press(idx); }
      }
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
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(resize);
      this.ro.observe(this.root);
    } else {
      window.addEventListener('resize', resize);
      this.cleanups.push(() => window.removeEventListener('resize', resize));
    }

    this.host.session.setHint(() => {
      if (this.mode === 'copy' && this.phase === 'echo') { this.hintMove = this.logic.expected(); this.hintT = 2500; }
      else if (this.mode === 'mix') this.nudgeMix();
    });

    this.buildStage(4);
    this.buildPad(0);
    resize();
    this.updateHud();
    this.showMenu();
    this.stopLoop = fx.loop((dt) => this.frame(dt));
    music.play('disco', { volume: 0.12, bpm: this.bpm });
  }

  // ----- building -----
  buildStage(n) {
    this.stage.innerHTML = '';
    this.dancerCells = [];
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', `dancer ${i + 1}`);
      el.style.cssText = 'position:relative;display:flex;align-items:center;justify-content:center;line-height:1;touch-action:none;cursor:pointer;will-change:transform;transform-origin:50% 90%;';
      const face = document.createElement('div');
      face.textContent = DANCERS[i % DANCERS.length];
      face.style.cssText = 'line-height:1;pointer-events:none;';
      const badge = document.createElement('div');
      badge.style.cssText = 'position:absolute;right:-6%;top:-12%;line-height:1;pointer-events:none;';
      const ring = document.createElement('div');
      ring.style.cssText = 'position:absolute;inset:-8%;border-radius:50%;border:6px solid #fff;opacity:0;pointer-events:none;';
      el.append(ring, face, badge);
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault?.();
        if (this.mode === 'mix' && i < LAYERS.length) this.press(i);
        else this.hopDancer(i);
      });
      this.stage.appendChild(el);
      this.dancerCells.push({ el, face, badge, ring, kind: null, t: 0, delay: 0, glow: 0 });
    }
    this.layout();
  }

  buildPad(n) {
    this.pad.innerHTML = '';
    this.moveBtns = [];
    for (let i = 0; i < n; i++) {
      const m = this.mode === 'mix' ? LAYERS[i] : MOVES[i];
      const b = document.createElement('button');
      b.textContent = m.emoji;
      b.setAttribute('aria-label', m.id);
      b.style.cssText = `border:0;border-radius:22px;background:${m.color};box-shadow:0 6px 0 rgba(0,0,0,.25);cursor:pointer;touch-action:manipulation;line-height:1;will-change:transform;`;
      b.addEventListener('pointerdown', (e) => { e.preventDefault?.(); this.press(i); });
      this.pad.appendChild(b);
      this.moveBtns.push(b);
    }
    this.layout();
  }

  layout() {
    const { w, h } = this.size;
    const nd = this.dancerCells.length || 4;
    const dsz = Math.max(40, Math.min(110, Math.floor((w - 24) / nd - 6), h * 0.17));
    this.dsz = dsz;
    for (const c of this.dancerCells) {
      c.el.style.width = c.el.style.height = `${dsz}px`;
      c.face.style.fontSize = `${Math.round(dsz * 0.82)}px`;
      c.badge.style.fontSize = `${Math.round(dsz * 0.34)}px`;
    }
    const n = this.moveBtns.length;
    if (n) {
      const cols = n <= 4 ? n : 3;
      const rows = Math.ceil(n / cols);
      const bsz = Math.max(56, Math.min(96, Math.floor((w - 24 - (cols - 1) * 10) / cols), Math.floor(h * 0.2 / rows)));
      this.pad.style.gridTemplateColumns = `repeat(${cols}, ${bsz}px)`;
      this.pad.style.gridAutoRows = `${bsz}px`;
      for (const b of this.moveBtns) b.style.fontSize = `${Math.round(bsz * 0.55)}px`;
    }
    const dj = Math.max(38, Math.min(60, Math.floor(h * 0.09)));
    this.dj.style.fontSize = `${dj}px`;
  }

  rebuildDots() {
    this.dotsEl.innerHTML = '';
    this.dots = this.logic.seq.map(() => {
      const d = document.createElement('div');
      d.style.cssText = 'width:14px;height:14px;border-radius:50%;background:rgba(255,255,255,.3);transition:transform .15s,background .15s;';
      this.dotsEl.appendChild(d);
      return d;
    });
  }

  paintDots() {
    const p = this.phase === 'echo' ? this.logic.pos : this.phase === 'cheer' ? this.logic.seq.length : 0;
    (this.dots || []).forEach((d, i) => {
      d.style.background = i < p ? '#ffd43b' : 'rgba(255,255,255,.3)';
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

  // ----- menu / modes -----
  showMenu() {
    this.phase = 'menu';
    this.mode = null;
    this.mix.on = this.mix.on.map(() => false);
    this.say.textContent = '';
    this.dotsEl.innerHTML = '';
    this.dots = [];
    this.dj.textContent = '🦊🎧';
    this.buildStage(this.logic.dancers);
    this.buildPad(0);
    this.host.music.play('disco', { volume: 0.12, bpm: this.bpm });
    this.overlay.innerHTML = '';
    this.overlay.style.display = 'flex';
    const t = document.createElement('div');
    t.textContent = '🪩 Dance Party';
    t.style.cssText = 'font:900 34px system-ui,sans-serif;text-shadow:0 3px 0 rgba(0,0,0,.4);';
    const row = document.createElement('div');
    row.textContent = DANCERS.slice(0, 5).join(' ');
    row.style.cssText = 'font-size:40px;';
    const a = this.btn('👏 Copy the Move', '#ff6b9d', () => this.start('copy'));
    const b = this.btn('🎛️ Mix the Music', '#4dabf7', () => this.start('mix'));
    this.overlay.append(t, row, a, b);
    this.host.fx.floatUpDown(row, 6, 1800);
  }

  start(mode) {
    if (this.phase !== 'menu') return;
    this.overlay.style.display = 'none';
    this.mode = mode;
    if (mode === 'copy') {
      this.buildStage(this.logic.dancers);
      this.buildPad(this.logic.moves);
      this.beginRound();
    } else {
      this.host.music.stop({ fade: 0.3 });
      this.phase = 'mix';
      this.dj.textContent = '🦊🎧';
      this.say.textContent = '👆🎛️';
      this.dotsEl.innerHTML = '';
      this.buildStage(Math.max(4, Math.min(this.logic.dancers, 6)));
      this.dancerCells.forEach((c, i) => { c.badge.textContent = LAYERS[i % LAYERS.length].emoji; });
      this.buildPad(0);
      this.mixStep = 0;
      this.mixT = 0;
      this.mix.toggle(0); // start with a beat so the party is never silent
      this.stepLayers();
    }
  }

  beginRound() {
    this.rebuildDots();
    this.phase = 'call';
    this.dj.textContent = '🦊🎧';
    this.setSay('👀');
    this.seq = { i: 0, t: -700 };
    this.logic.pos = 0;
    this.paintDots();
    this.idle = 0;
  }

  setSay(t) {
    this.say.textContent = t;
    this.host.fx.pop(this.say, 400);
  }

  // ----- moves -----
  doMove(m, soft = 1, dancers = 'all') {
    const mv = MOVES[m];
    const { music } = this.host;
    music.degree(mv.inst, mv.deg, 'pentatonic', mv.root, { gain: 0.55 * soft, dur: 0.35 });
    if (m === 0) music.note('snare', 0, { gain: 0.25 * soft });
    this.dancerCells.forEach((c, i) => {
      c.kind = mv.id;
      c.t = 0;
      c.delay = dancers === 'all' ? i * 45 : 0;
      c.glow = 1;
    });
    const { w, h } = this.size;
    this.parts.burst(w / 2, h * 0.5, { count: 12, colors: [mv.color, '#fff', '#ffd43b'], shape: 'star', size: 9, speed: 180, life: 0.7 });
    this.stepFlash = 1;
  }

  hopDancer(i) {
    const c = this.dancerCells[i];
    if (!c) return;
    c.kind = 'jump'; c.t = 0; c.delay = 0; c.glow = 1;
    this.host.music.degree('pop', i * 2, 'pentatonic', 64, { gain: 0.3 });
  }

  press(i) {
    if (this.mode === 'mix') { this.pressMix(i); return; }
    if (this.mode !== 'copy' || this.phase !== 'echo') return;
    if (!MOVES[i] || i >= this.logic.moves) return;
    const { fx } = this.host;
    this.idle = 0;
    this.hintT = 0;
    this.hintMove = -1;
    const b = this.moveBtns[i];
    if (b) fx.squash(b, 250);
    const res = this.logic.input(i);
    if (res.type === 'wrong') {
      this.host.audio.wrong?.();
      this.dancerCells.forEach((c) => { c.kind = 'shrug'; c.t = 0; c.delay = 0; });
      this.dj.textContent = '🦊🤗';
      this.setSay('🔁');
      this.phase = 'oops';
      this.wait = 1200;
      this.paintDots();
      return;
    }
    this.doMove(i);
    this.paintDots();
    if (res.type === 'complete') this.onComplete(res);
  }

  onComplete(res) {
    const { fx, session, music } = this.host;
    this.phase = 'cheer';
    this.wait = 1700;
    this.dj.textContent = res.perfect ? '🦊🎉' : '🦊😄';
    this.setSay(res.perfect ? '🌟' : '👍');
    this.paintDots();
    for (let k = 0; k < 5; k++) music.degree('bell', k * 2, 'pentatonic', 72, { gain: 0.3, dur: 0.3 });
    this.parts.confetti(this.size.w / 2, this.size.h * 0.3, res.perfect ? 50 : 26);
    fx.floatText(this.root, res.perfect ? '+2 ⭐' : '+1', { x: this.size.w / 2, y: this.size.h * 0.3, size: 30 });
    this.dancerCells.forEach((c, i) => { c.kind = i % 2 ? 'flip' : 'jump'; c.t = 0; c.delay = i * 70; });
    this.updateHud();
    if (this.logic.score > this.reported) { this.reported = this.logic.score; session.reportScore(this.logic.score); }
    if (!this.wonShown && this.logic.round >= 6) {
      this.wonShown = true;
      session.reportWin('What a party!');
    } else if (this.logic.round % 3 === 0) session.cheer();
  }

  // ----- mix -----
  pressMix(i) {
    if (i < 0 || i >= LAYERS.length) return;
    const on = this.mix.toggle(i);
    const L = LAYERS[i];
    const { fx, music } = this.host;
    const c = this.dancerCells[i];
    if (c) {
      c.kind = on ? 'jump' : 'shrug'; c.t = 0; c.delay = 0; c.glow = 1;
      fx.pop(c.el, 350);
      const r = c.el.getBoundingClientRect(), rr = this.root.getBoundingClientRect();
      this.parts.burst(r.left - rr.left + r.width / 2, r.top - rr.top + r.height / 2, { count: 14, colors: [L.color, '#fff'], shape: 'star', size: 9, speed: 170, life: 0.7 });
    }
    music.degree(on ? 'bell' : 'pop', i * 2 + (on ? 4 : 0), 'pentatonic', 64, { gain: 0.35 });
    this.say.textContent = '🎶'.repeat(Math.max(1, this.mix.activeCount));
    if (this.mix.activeCount === LAYERS.length) { this.parts.confetti(this.size.w / 2, this.size.h * 0.35, 40); this.host.session.cheer(); }
  }

  nudgeMix() {
    const i = this.mix.on.findIndex((v) => !v);
    if (i >= 0 && this.dancerCells[i]) { this.dancerCells[i].glow = 1.4; this.hopDancer(i); }
  }

  stepLayers() {
    for (const n of this.mix.notesAt(this.mixStep)) {
      const { music } = this.host;
      if (n.plain) music.note(n.inst, 0, { gain: n.inst === 'hat' ? 0.25 : 0.4 });
      else music.degree(n.inst, n.deg, 'pentatonic', n.root, { gain: 0.35, dur: 0.3 });
      const c = this.dancerCells[n.layer];
      if (c) { c.glow = Math.max(c.glow, 0.8); if (c.kind == null) { c.kind = 'wiggle'; c.t = 0; c.delay = 0; } }
    }
    this.stepFlash = 1;
  }

  updateHud() {
    const s = this.logic.score;
    const th = this.manifest.stars;
    const stars = th.filter((x) => s >= x).length;
    this.scoreEl.textContent = this.mode === 'mix' ? '🎛️' : `🪩 ${s}`;
    this.starsEl.textContent = this.mode === 'mix' ? '' : '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
  }

  // ----- frame -----
  frame(dt) {
    dt = Math.min(dt, 100);
    this.tAnim += dt;
    this.parts.update(dt);
    this.beatT += dt;
    while (this.beatT >= this.beatMs) { this.beatT -= this.beatMs; this.beatN++; this.stepFlash = Math.max(this.stepFlash, 0.5); }
    this.stepFlash = Math.max(0, this.stepFlash - dt / 400);
    const L = this.logic;

    if (this.mode === 'copy') {
      if (this.phase === 'call' && this.seq) {
        const s = this.seq;
        s.t += dt;
        if (s.i < L.seq.length) {
          if (s.t >= 0) {
            const m = L.seq[s.i];
            this.doMove(m, 0.9);
            const b = this.moveBtns[m];
            if (b) this.host.fx.pop(b, 300);
            s.t -= this.beatMs * (this.age <= 4 ? 1.6 : 1.15);
            s.i++;
          }
        } else if (s.t >= -this.beatMs * 0.2) {
          this.phase = 'echo';
          this.seq = null;
          this.idle = 0;
          this.dj.textContent = '🦊👉';
          this.setSay('👆');
          this.paintDots();
        }
      } else if (this.phase === 'oops') {
        this.wait -= dt;
        if (this.wait <= 0) this.beginRound();
      } else if (this.phase === 'cheer') {
        this.wait -= dt;
        if (this.wait <= 0) { L.newRound(); this.beginRound(); }
      } else if (this.phase === 'echo') {
        this.idle += dt;
        if (this.idle > (this.age <= 6 ? 7000 : 12000) && this.hintT <= 0) { this.hintMove = L.expected(); this.hintT = 2200; this.idle = 0; }
      }
      if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 0) this.hintMove = -1; }
      this.moveBtns.forEach((b, i) => {
        const g = this.hintMove === i ? 1 + 0.12 * Math.sin(this.tAnim / 110) : 1;
        b.style.transform = g === 1 ? '' : `scale(${g.toFixed(3)})`;
      });
    } else if (this.mode === 'mix') {
      this.mixT += dt;
      const stepMs = this.beatMs / 2;
      while (this.mixT >= stepMs) {
        this.mixT -= stepMs;
        this.mixStep = (this.mixStep + 1) % STEPS;
        this.stepLayers();
      }
    }

    // dancers (transform/opacity only)
    const dsz = this.dsz || 80;
    this.dancerCells.forEach((c, i) => {
      if (c.kind) {
        if (c.delay > 0) c.delay -= dt; else c.t += dt;
        if (c.t >= MOVE_MS) { c.kind = null; c.t = 0; }
      }
      c.glow = Math.max(0, c.glow - dt / 450);
      const idle = Math.sin(this.tAnim / (this.beatMs / 2) * Math.PI / 1 + i);
      const bob = Math.sin(this.tAnim / this.beatMs * Math.PI * 2 + i * 0.6);
      let ty = -Math.abs(bob) * dsz * 0.06 * (this.phase === 'menu' ? 1.6 : 1), rot = idle * 2, sx = 1, sy = 1, tx = 0;
      if (c.kind && c.delay <= 0) {
        const p = Math.min(1, c.t / MOVE_MS), k = Math.sin(p * Math.PI);
        switch (c.kind) {
          case 'clap': sx = 1 + 0.25 * Math.abs(Math.sin(p * Math.PI * 4)); sy = 1 - 0.12 * Math.abs(Math.sin(p * Math.PI * 4)); break;
          case 'jump': ty = -k * dsz * 0.6; sy = 1 + 0.15 * k; break;
          case 'spin': rot = p * 360; ty = -k * dsz * 0.15; break;
          case 'wiggle': rot = Math.sin(p * Math.PI * 6) * 18; tx = Math.sin(p * Math.PI * 6) * dsz * 0.06; break;
          case 'wave': rot = Math.sin(p * Math.PI * 3) * 14; tx = Math.sin(p * Math.PI * 3) * dsz * 0.2; break;
          case 'flip': rot = p * 360; ty = -k * dsz * 0.5; break;
          case 'shrug': rot = Math.sin(p * Math.PI * 4) * 8 * (1 - p); sy = 1 - 0.1 * k; break;
          default: break;
        }
      }
      sx = Math.min(1.3, Math.max(0.7, sx)); sy = Math.min(1.3, Math.max(0.7, sy));
      c.el.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
      const lit = this.mode === 'mix' ? (this.mix.on[i] ? 0.55 + 0.45 * Math.sin(this.tAnim / 120) ** 2 : 0) : c.glow;
      c.ring.style.opacity = Math.min(1, lit).toFixed(2);
      if (this.mode === 'mix') c.badge.style.opacity = this.mix.on[i] ? '1' : '0.55';
    });
    this.dj.style.transform = `translateX(-50%) translateY(${(Math.sin(this.tAnim / this.beatMs * Math.PI * 2) * 5).toFixed(1)}px) rotate(${(Math.sin(this.tAnim / (this.beatMs * 2) * Math.PI * 2) * 4).toFixed(1)}deg)`;
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this.size;
    const dpr = this.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // dance floor tiles (lower 60%)
    const cols = 6, rows = 5;
    const fy = h * 0.4, fh = h * 0.6;
    const tw = w / cols, th = fh / rows;
    const tiles = this.mode === 'mix' ? this.mix.tiles(cols, rows, this.mixStep) : null;
    const beatPulse = 0.5 + 0.5 * Math.cos((this.beatT / this.beatMs) * Math.PI * 2);
    ctx.globalAlpha = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        let a;
        if (tiles) a = tiles[i];
        else a = (((c + r + this.beatN) % 3 === 0) ? 0.55 : 0.12) * (0.5 + 0.5 * beatPulse) + this.stepFlash * 0.2;
        ctx.globalAlpha = Math.max(0.06, Math.min(0.9, a + 0.06));
        ctx.fillStyle = FLOOR_COLORS[(c + r + (this.beatN >> 2)) % FLOOR_COLORS.length];
        ctx.fillRect(c * tw + 2, fy + r * th + 2, tw - 4, th - 4);
      }
    }
    // disco ball + spotlights
    ctx.globalAlpha = 0.14 + 0.1 * this.stepFlash;
    ctx.fillStyle = '#fff';
    for (let k = 0; k < 3; k++) {
      const x = w * (0.2 + 0.3 * k) + Math.sin(this.tAnim / 900 + k * 2) * w * 0.08;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(x - 30, fy + fh * 0.5);
      ctx.lineTo(x + 30, fy + fh * 0.5);
      ctx.closePath();
      ctx.fill();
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
