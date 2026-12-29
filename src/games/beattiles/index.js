import manifest from './manifest.js';
import { BeatLogic, SONGS, SONG_IDS } from './logic.js';

const LANE_COLORS = ['#ff6b9d', '#4dabf7', '#51cf66', '#ffa94d'];
const NOTE_EMOJI = ['🎵', '⭐', '💎', '🎶'];
const KEYS = { d: 0, f: 1, j: 2, k: 3, 1: 0, 2: 1, 3: 2, 4: 3 };
const RAINBOW = ['#ff6b9d', '#ffa94d', '#ffd43b', '#51cf66', '#4dabf7', '#a368f0'];
const BTN = 'border:0;border-radius:22px;padding:14px 22px;font:900 20px system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;min-height:56px;';

class Game {
  manifest = manifest;

  init({ host, container }) {
    this.host = host;
    this.container = container;
  }

  mount() {
    const { fx, music } = this.host;
    this.age = this.host.profile?.age ?? 6;
    this.parts = fx.particles({ cap: 150, gravity: 300 });
    this.shake = fx.shake();
    this.rings = [];
    this.flash = [];
    this.laneGlow = [0, 0, 0, 0];
    this.hintT = 0;
    this.hintLane = -1;
    this.logic = null;
    this.phase = 'menu';
    this.size = { w: 360, h: 480 };
    this.cleanups = [];

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;background:linear-gradient(#2b1b5e,#5b2a86 60%,#a368f0);font-family:system-ui,sans-serif;';
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext?.('2d') || null;

    this.hud = document.createElement('div');
    this.hud.style.cssText = 'position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:10px;padding:8px 12px;pointer-events:none;color:#fff;font-weight:900;';
    this.mascot = fx.mascot('🐰', 44);
    this.mascotWrap = document.createElement('div');
    this.mascotWrap.style.cssText = 'transform-origin:left center;transition:transform .25s;';
    this.mascotWrap.appendChild(this.mascot.el);
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = 'font-size:26px;text-shadow:0 2px 0 rgba(0,0,0,.3);min-width:70px;';
    this.multEl = document.createElement('div');
    this.multEl.style.cssText = 'font-size:20px;color:#ffd43b;text-shadow:0 2px 0 rgba(0,0,0,.3);';
    this.barWrap = document.createElement('div');
    this.barWrap.style.cssText = 'flex:1;height:10px;border-radius:6px;background:rgba(255,255,255,.25);overflow:hidden;';
    this.bar = document.createElement('div');
    this.bar.style.cssText = 'height:100%;width:100%;transform-origin:left;transform:scaleX(0);background:linear-gradient(90deg,#ffd43b,#ff6b9d);';
    this.barWrap.appendChild(this.bar);
    this.hud.append(this.mascotWrap, this.scoreEl, this.multEl, this.barWrap);
    root.appendChild(this.hud);

    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;text-align:center;color:#fff;overflow:auto;';
    root.appendChild(this.overlay);
    this.container.appendChild(root);

    // input
    const onDown = (e) => {
      if (this.phase !== 'play') return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const lane = this.laneAt(x);
      if (lane >= 0) this.tapLane(lane);
    };
    this.canvas.addEventListener('pointerdown', onDown);
    const onKey = (e) => {
      if (e.repeat) return;
      const k = String(e.key).toLowerCase();
      if (this.phase === 'play' && k in KEYS && KEYS[k] < this.logic.lanes) this.tapLane(KEYS[k]);
      else if (this.phase === 'menu' && (k === ' ' || k === 'enter')) this.start(this.selected || 'nest');
    };
    document.addEventListener('keydown', onKey);
    this.cleanups.push(() => document.removeEventListener('keydown', onKey));

    const resize = () => {
      const r = this.root.getBoundingClientRect();
      const w = r.width || this.root.clientWidth || 360;
      const h = r.height || this.root.clientHeight || 480;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.size = { w, h };
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.dpr = dpr;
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
      const n = this.logic?.nextNote();
      if (n) { this.hintLane = n.lane; this.hintT = 1800; }
    });

    this.stopLoop = fx.loop((dt) => this.frame(dt));
    this.showMenu();
    music.play('ocean', { volume: 0.35 });
  }

  // ----- geometry -----
  playRect() {
    const { w } = this.size;
    const pw = Math.min(w, 640);
    return { x0: (w - pw) / 2, pw };
  }
  laneAt(x) {
    const { x0, pw } = this.playRect();
    const n = this.logic.lanes;
    const l = Math.floor(((x - x0) / pw) * n);
    return l < 0 || l >= n ? (x < x0 ? 0 : n - 1) : l;
  }
  laneX(lane) {
    const { x0, pw } = this.playRect();
    return x0 + (pw / this.logic.lanes) * (lane + 0.5);
  }
  get hitY() { return this.size.h * 0.8; }

  // ----- screens -----
  btn(text, color, onClick) {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = BTN + `background:${color};`;
    b.addEventListener('click', onClick);
    return b;
  }
  showMenu() {
    this.phase = 'menu';
    this.logic = this.logic || new BeatLogic(this.host.session.random, this.age, 'nest');
    this.selected = this.selected || 'nest';
    this.overlay.innerHTML = '';
    this.overlay.style.pointerEvents = 'auto';
    const t = document.createElement('div');
    t.textContent = '🎹 Pick a song!';
    t.style.cssText = 'font:900 30px system-ui,sans-serif;text-shadow:0 3px 0 rgba(0,0,0,.3);';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px;justify-content:center;';
    const colors = ['#ff6b9d', '#4dabf7', '#51cf66'];
    SONG_IDS.forEach((id, i) => {
      const s = SONGS[id];
      const b = this.btn(`${s.icon} ${s.title}`, colors[i % 3], () => {
        this.host.music.degree('bell', i * 2, 'pentatonic', 64);
        this.host.fx.pop(b);
        this.start(id);
      });
      b.style.minWidth = '140px';
      b.style.fontSize = '22px';
      row.appendChild(b);
    });
    this.overlay.append(t, row);
    this.host.fx.floatUpDown(t, 6, 2000);
  }
  showResult() {
    this.phase = 'result';
    const l = this.logic;
    const manifestStars = this.manifest.stars;
    const stars = l.starsEarned(manifestStars);
    this.host.music.stop({ fade: 0.6 });
    this.host.audio.fanfare?.();
    this.parts.confetti(this.size.w / 2, this.size.h * 0.4, 70);
    this.overlay.innerHTML = '';
    const star = document.createElement('div');
    star.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    star.style.cssText = 'font-size:48px;';
    const sc = document.createElement('div');
    sc.textContent = `${l.score} points · best combo ${l.bestCombo}`;
    sc.style.cssText = 'font:900 24px system-ui,sans-serif;text-shadow:0 2px 0 rgba(0,0,0,.3);';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;flex-wrap:wrap;justify-content:center;';
    row.append(
      this.btn('🔁 Again', '#51cf66', () => this.start(this.selected)),
      this.btn('🎵 Songs', '#a368f0', () => { this.host.music.play('ocean', { volume: 0.35 }); this.showMenu(); }),
    );
    this.overlay.append(star, sc, row);
    this.host.fx.pop(star, 600);
    this.mascot.react(stars ? 'dance' : 'happy');
    if (stars >= 1) this.host.session.reportWin('Song complete!');
  }

  start(id) {
    this.selected = id;
    this.logic = new BeatLogic(this.host.session.random, this.age, id);
    this.phase = 'play';
    this.rings.length = 0;
    this.scoreReported = 0;
    this.doneT = 0;
    this.overlay.innerHTML = '';
    this.overlay.style.pointerEvents = 'none';
    // backing drums + bass loop at the song tempo; the child plays the lead melody
    this.host.music.play('meadow', { bpm: this.logic.bpm, volume: 0.14 });
    this.updateHud();
  }

  // ----- gameplay -----
  tapLane(lane) {
    const l = this.logic;
    this.laneGlow[lane] = 1;
    const r = l.tap(lane);
    const x = this.laneX(lane), y = this.hitY;
    if (!r) {
      // empty tap: still musical, soft click, no penalty
      this.host.music.degree('pop', lane, 'pentatonic', 72, { gain: 0.12 });
      return;
    }
    const { music, fx } = this.host;
    if (!r.note.silent) music.degree('bell', r.note.deg, SONGS[this.selected].scale, SONGS[this.selected].root + 12, { gain: 0.55, dur: 0.6 });
    const c = l.combo;
    const mult = l.multiplier;
    this.parts.burst(x, y, { count: 10 + Math.min(20, c), speed: 200 + c * 4, size: 8 });
    this.parts.sparkles(x, y, 6 + mult * 3);
    this.rings.push({ x, y, t: 0, color: LANE_COLORS[lane], size: 1 + mult * 0.3 });
    this.shake.trigger(2 + mult, 120);
    const label = r.judge === 'perfect' ? 'PERFECT!' : 'Good!';
    fx.floatText(this.root, label, { x, y: y - 40, color: r.judge === 'perfect' ? '#ffd43b' : '#a5d8ff', size: r.judge === 'perfect' ? 26 : 20 });
    fx.floatText(this.root, '+' + r.points, { x, y: y - 8, size: 16, color: '#fff' });
    this.hitNoteFx = { id: r.note.id, t: 0 };
    this.mascot.react(c > 0 && c % 12 === 0 ? 'dance' : 'happy');
    const s = Math.min(1.6, 1 + c / 40);
    this.mascotWrap.style.transform = `scale(${s})`;
    if (l.score > this.scoreReported) { this.scoreReported = l.score; this.host.session.reportScore(l.score); }
    this.updateHud();
  }

  updateHud() {
    const l = this.logic;
    if (!l) return;
    this.scoreEl.textContent = String(l.score);
    this.multEl.textContent = l.combo >= 2 ? `x${l.multiplier} · ${l.combo}🔥` : '';
    this.bar.style.transform = `scaleX(${l.progress})`;
  }

  frame(dt) {
    const l = this.logic;
    this.parts.update(dt);
    this.shake.update(dt);
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].t += dt;
      if (this.rings[i].t > 500) this.rings.splice(i, 1);
    }
    for (let i = 0; i < 4; i++) this.laneGlow[i] = Math.max(0, this.laneGlow[i] - dt / 300);
    if (this.hintT > 0) this.hintT -= dt;
    if (this.phase === 'play' && l) {
      const ev = l.update(dt);
      for (const e of ev) {
        if (e.type === 'miss') {
          // gentle: the note plays quietly and fades away
          if (!e.note.silent) this.host.music.degree('bell', e.note.deg, SONGS[this.selected].scale, SONGS[this.selected].root + 12, { gain: 0.1, dur: 0.4 });
          this.mascot.react('sad');
          this.mascotWrap.style.transform = 'scale(1)';
          this.updateHud();
        }
      }
      if (l.done) {
        this.doneT = (this.doneT || 0) + dt;
        this.updateHud();
        if (this.doneT > 700) { this.doneT = 0; this.showResult(); }
      }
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
    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);
    const l = this.logic;
    const { x0, pw } = this.playRect();
    const n = l ? l.lanes : 3;
    const laneW = pw / n;
    const hitY = this.hitY;
    // beat pulse
    if (l && this.phase === 'play') {
      const ph = ((l.time % l.beatMs) + l.beatMs) % l.beatMs / l.beatMs;
      ctx.fillStyle = `rgba(255,255,255,${(1 - ph) * 0.12})`;
      ctx.fillRect(0, 0, w, h);
    }
    // lanes
    for (let i = 0; i < n; i++) {
      const g = this.laneGlow[i] + (this.hintT > 0 && this.hintLane === i ? 0.5 + 0.4 * Math.sin(this.hintT / 90) : 0);
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.12)';
      ctx.fillRect(x0 + i * laneW, 0, laneW, h);
      if (g > 0) {
        ctx.globalAlpha = Math.min(0.55, g * 0.5);
        ctx.fillStyle = LANE_COLORS[i];
        ctx.fillRect(x0 + i * laneW, hitY - h * 0.5, laneW, h * 0.5 + 40);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(255,255,255,.2)';
      ctx.fillRect(x0 + i * laneW, 0, 1, h);
    }
    // hit line + pads
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = LANE_COLORS[i];
      ctx.globalAlpha = 0.55 + this.laneGlow[i] * 0.45;
      const pad = Math.min(laneW - 12, 90);
      this.roundRect(ctx, x0 + i * laneW + (laneW - pad) / 2, hitY - 10, pad, 20, 10);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // notes
    if (l) {
      const size = Math.min(laneW * 0.7, 64);
      ctx.font = `${size}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const note of l.notes) {
        const dtNote = note.t - l.time;
        if (dtNote > l.fallMs + 100) continue;
        const cx = this.laneX(note.lane);
        if (note.state === 'falling') {
          const y = hitY - (dtNote / l.fallMs) * (hitY + size);
          if (y < -size) continue;
          const near = Math.abs(dtNote) < l.goodMs;
          ctx.fillStyle = LANE_COLORS[note.lane];
          ctx.globalAlpha = near ? 0.55 : 0.3;
          ctx.beginPath(); ctx.arc(cx, y, size * (near ? 0.62 : 0.55), 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#000';
          ctx.fillText(NOTE_EMOJI[note.id % NOTE_EMOJI.length], cx, y);
        } else if (note.state === 'missed') {
          const age = (l.time - note.t - l.goodMs) / 600;
          if (age < 1) {
            ctx.globalAlpha = 1 - age;
            ctx.fillStyle = '#000';
            ctx.fillText(NOTE_EMOJI[note.id % NOTE_EMOJI.length], cx, hitY + 20 + age * 60);
            ctx.globalAlpha = 1;
          }
        }
      }
    }
    // rings
    for (const r of this.rings) {
      const p = r.t / 500;
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 5 * (1 - p) + 1;
      ctx.beginPath(); ctx.arc(r.x, r.y, (20 + p * 70) * r.size, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // rainbow trail at x4
    if (l && l.multiplier >= 4 && this.phase === 'play' && l.combo > 0) {
      const lane = Math.floor(((l.time / 200) % n));
      this.parts.trail(this.laneX(lane), hitY, RAINBOW[Math.floor(l.time / 80) % RAINBOW.length], 9);
    }
    this.parts.draw(ctx);
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  destroy() {
    this.stopLoop?.();
    this.ro?.disconnect();
    for (const c of this.cleanups) c();
    this.cleanups = [];
    this.mascot?.destroy();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
