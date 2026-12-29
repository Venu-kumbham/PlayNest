import manifest from './manifest.js';
import { SlimeLogic, PARTS, DYES } from './logic.js';

const BAR_H = 132;
const PART_EMOJI = { eyes: '👀', ears: '👂', nose: '👃', mouth: '👄' };
const BTN = 'flex:1 1 0;max-width:72px;min-width:44px;height:56px;border:0;border-radius:18px;font:900 26px system-ui,sans-serif;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,.2);touch-action:manipulation;padding:0;display:flex;align-items:center;justify-content:center;transition:transform .15s;';

class Game {
  manifest = manifest;

  init({ host, container }) {
    this.host = host;
    this.container = container;
  }

  mount() {
    const { fx, music } = this.host;
    this.logic = new SlimeLogic(() => this.host.session.random(), 360, 480);
    this.parts = fx.particles({ cap: 120, gravity: 520 });
    this.size = { w: 360, h: 480 };
    this.cleanups = [];
    this.sched = [];
    this.tool = 'squish';
    this.pointers = new Map();
    this.noteStep = 0;
    this.lastSound = 0;
    this.lastStretch = 0;
    this.t = 0;
    this.hintT = 0;
    this.idleT = 2500;
    this.lastItemPos = new Map();
    this.calm = false;

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;background:linear-gradient(#d0ebff,#e5dbff 55%,#ffdeeb);font-family:system-ui,sans-serif;';
    this.root = root;
    this.stage = document.createElement('div');
    this.stage.style.cssText = `position:absolute;left:0;right:0;top:0;bottom:${BAR_H}px;overflow:hidden;touch-action:none;`;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    this.stage.appendChild(this.canvas);
    this.ctx = this.canvas.getContext?.('2d') || null;
    root.appendChild(this.stage);

    this.mascot = fx.mascot('🧑‍🔬', 40);
    const top = document.createElement('div');
    top.style.cssText = 'position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:10px;padding:6px 12px;pointer-events:none;color:#5a3d8a;font-weight:900;';
    this.goalEl = document.createElement('div');
    this.goalEl.style.cssText = 'font-size:22px;flex:1;text-shadow:0 2px 0 rgba(255,255,255,.8);';
    this.countEl = document.createElement('div');
    this.countEl.style.cssText = 'font-size:18px;background:rgba(255,255,255,.7);border-radius:14px;padding:4px 10px;';
    top.append(this.mascot.el, this.goalEl, this.countEl);
    root.appendChild(top);

    const bar = document.createElement('div');
    bar.style.cssText = `position:absolute;left:0;right:0;bottom:0;height:${BAR_H}px;display:flex;flex-direction:column;justify-content:center;gap:10px;padding:0 8px;box-sizing:border-box;`;
    const row = () => { const r = document.createElement('div'); r.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:nowrap;'; return r; };
    const row1 = row(), row2 = row();
    this.dyeBtns = DYES.map((d) => {
      const b = document.createElement('button');
      b.style.cssText = BTN + `background:${d};border:3px solid #fff;`;
      b.setAttribute('aria-label', 'mix colour');
      b.addEventListener('click', () => this.dye(d, b));
      row1.appendChild(b);
      return b;
    });
    const tidy = document.createElement('button');
    tidy.textContent = '🧽';
    tidy.setAttribute('aria-label', 'tidy up');
    tidy.style.cssText = BTN + 'background:#fff;';
    tidy.addEventListener('click', () => { this.logic.tidy(); this.logic.mix('#51cf66', 0.6); fx.pop(tidy); this.pump(); this.refresh(); });
    row1.appendChild(tidy);
    this.toolBtns = {};
    const tools = [['glitter', '✨'], ['sprinkle', '🍬'], ...PARTS.map((p) => [p, PART_EMOJI[p]])];
    for (const [name, emoji] of tools) {
      const b = document.createElement('button');
      b.textContent = emoji;
      b.setAttribute('aria-label', name);
      b.style.cssText = BTN + 'background:#fff;';
      b.addEventListener('click', () => this.pick(name));
      this.toolBtns[name] = b;
      row2.appendChild(b);
    }
    bar.append(row1, row2);
    root.appendChild(bar);
    this.container.appendChild(root);

    // ----- pointers (multi-touch) -----
    const local = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const down = (e) => {
      const p = local(e);
      try { this.canvas.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
      this.pointers.set(e.pointerId, p);
      this.lastItemPos.set(e.pointerId, p);
      this.touch(e.pointerId, p);
    };
    const move = (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const p = local(e);
      this.pointers.set(e.pointerId, p);
      this.logic.move(e.pointerId, p.x, p.y);
      if (this.tool === 'glitter' || this.tool === 'sprinkle') {
        const l = this.lastItemPos.get(e.pointerId);
        if (!l || Math.hypot(p.x - l.x, p.y - l.y) > 16) { this.lastItemPos.set(e.pointerId, p); this.sprinkle(p); }
      }
    };
    const up = (e) => {
      this.pointers.delete(e.pointerId);
      this.lastItemPos.delete(e.pointerId);
      this.logic.up(e.pointerId);
    };
    this.canvas.addEventListener('pointerdown', down);
    this.canvas.addEventListener('pointermove', move);
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);

    // ----- keyboard -----
    const onKey = (e) => {
      const k = String(e.key).toLowerCase();
      const L = this.logic;
      const dirs = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
      if (k in dirs) {
        const [dx, dy] = dirs[k];
        this.virtual(-1, 'stretch', L.home.x + dx * L.R * 1.05, L.home.y + dy * L.R * 1.05, L.home.x + dx * L.R * 2, L.home.y + dy * L.R * 2);
      } else if (k === ' ' || k === 'enter') {
        e.preventDefault?.();
        this.virtual(-2, 'squish', L.home.x, L.home.y, L.home.x, L.home.y);
      } else if (k >= '1' && k <= '5') this.dye(DYES[Number(k) - 1], this.dyeBtns[Number(k) - 1]);
      else if (k === 'g') this.pick('glitter');
      else if (k === 's') this.pick('sprinkle');
    };
    document.addEventListener('keydown', onKey);
    this.cleanups.push(() => document.removeEventListener('keydown', onKey));

    const resize = () => {
      const r = this.stage.getBoundingClientRect();
      const w = r.width || this.stage.clientWidth || 360;
      const h = r.height || this.stage.clientHeight || 400;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.size = { w, h };
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.logic.resize(w, h);
    };
    resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(resize);
      this.ro.observe(this.stage);
    } else {
      window.addEventListener('resize', resize);
      this.cleanups.push(() => window.removeEventListener('resize', resize));
    }

    this.host.session.setHint(() => {
      this.hintT = 2200;
      const left = this.logic.partsLeft();
      const b = this.toolBtns[left[0]] || this.toolBtns.glitter;
      fx.pulse(b); fx.wobble(b);
    });
    this.refresh();
    this.stopLoop = fx.loop((dt) => this.frame(dt));
    music.play('ocean', { volume: 0.22 });
  }

  // ---------- interaction ----------
  pick(name) {
    this.tool = this.tool === name ? 'squish' : name;
    this.host.music.note('pop', 520, { dur: 0.08, gain: 0.4 });
    if (this.toolBtns[name]) this.host.fx.pop(this.toolBtns[name]);
    this.refresh();
  }

  dye(color, btn) {
    this.logic.mix(color, 0.45);
    this.host.fx.pop(btn);
    const c = this.logic.centroid();
    this.parts.burst(c.x, c.y, { count: 16, colors: [color, '#ffffff'], speed: 230, size: 7, life: 0.7 });
    this.host.music.degree('bell', DYES.indexOf(color) * 2, 'pentatonic', 64, { dur: 0.5, gain: 0.5 });
    this.pump();
  }

  touch(id, p) {
    if (this.tool === 'glitter' || this.tool === 'sprinkle') { this.sprinkle(p); return; }
    if (PARTS.includes(this.tool)) {
      const r = this.logic.addPart(this.tool, p.x, p.y);
      if (r) { this.tool = 'squish'; this.refresh(); this.pump(); }
      return;
    }
    this.logic.down(id, p.x, p.y);
    this.pump();
  }

  sprinkle(p) {
    if (this.logic.addItem(this.tool === 'glitter' ? 'glitter' : 'sprinkle', p.x, p.y)) {
      this.parts.sparkles(p.x, p.y, 3);
      this.pump();
    }
  }

  /** Keyboard "virtual finger": press at A, drag to B over ~300ms, release. */
  virtual(id, kind, ax, ay, bx, by) {
    if (this.logic.handles.has(id)) return;
    this.logic.down(id, ax, ay);
    this.later(0, () => this.logic.move(id, bx, by));
    this.later(kind === 'squish' ? 180 : 420, () => this.logic.up(id));
    this.pump();
  }

  later(ms, fn) { this.sched.push({ ms, fn }); }

  refresh() {
    for (const [name, b] of Object.entries(this.toolBtns)) {
      const active = this.tool === name;
      const done = PARTS.includes(name) && this.logic.parts[name];
      b.style.background = active ? '#ffd43b' : done ? '#d3f9d8' : '#fff';
      b.style.transform = active ? 'translateY(-4px) scale(1.08)' : 'none';
    }
    const left = this.logic.partsLeft();
    this.goalEl.textContent = left.length === PARTS.length ? '🦄 Make a creature!' : '🦄 ' + left.map((p) => PART_EMOJI[p]).join(' ') + (left.length ? '' : ' 🎉');
    this.countEl.textContent = '🌟 ' + this.logic.creatures;
  }

  // ---------- events -> sound & juice ----------
  pump() {
    const { music, fx } = this.host;
    const evs = this.logic.drainEvents();
    const now = this.t;
    const hex = this.logic.colorHex;
    for (const e of evs) {
      const loud = now - this.lastSound > 55;
      if (e.type === 'poke' && loud) {
        this.lastSound = now;
        music.note('pop', 150 + this.host.session.random() * 120, { dur: 0.14, gain: 0.6 });
        music.degree('bell', this.noteStep++ % 8, 'pentatonic', 60, { dur: 0.3, gain: 0.4 });
        this.parts.burst(e.x, e.y, { count: 6, colors: [hex, '#ffffff'], speed: 120, size: 5, life: 0.5 });
      } else if (e.type === 'grab' && loud) {
        this.lastSound = now;
        music.note('pluck', 196, { dur: 0.2, gain: 0.5 });
      } else if (e.type === 'stretch' && now - this.lastStretch > 120) {
        this.lastStretch = now;
        music.degree('pluck', 2 + Math.round(e.strength * 9), 'pentatonic', 55, { dur: 0.16, gain: 0.35 });
      } else if (e.type === 'release' && loud) {
        this.lastSound = now;
        music.note('pop', 110, { dur: 0.25, gain: 0.7 });
        music.degree('bell', 7 + (this.noteStep++ % 3), 'pentatonic', 60, { dur: 0.4, gain: 0.45 });
        this.parts.burst(e.x, e.y, { count: 10, colors: [hex, '#ffffff'], speed: 200, size: 6, life: 0.6 });
      } else if (e.type === 'item' && loud) {
        this.lastSound = now;
        music.note('sparkle', 1200 + this.host.session.random() * 900, { dur: 0.15, gain: 0.3 });
      } else if (e.type === 'part') {
        music.degree('bell', 5 + PARTS.indexOf(e.name) * 2, 'pentatonic', 64, { dur: 0.45, gain: 0.55 });
        this.mascot.react('happy');
        this.refresh();
      } else if (e.type === 'creature') {
        const c = this.logic.centroid();
        this.parts.confetti(c.x, c.y - this.logic.R * 0.4, 70);
        this.host.audio.fanfare?.();
        this.mascot.react('dance');
        fx.floatText(this.stage, 'It is alive!', { x: c.x, y: c.y - this.logic.R * 1.3, size: 30, color: '#d6336c' });
        this.logic.impulse(0, -520);
        this.later(350, () => this.logic.impulse(0, -420));
        this.later(3200, () => { this.logic.clearCreature(); this.refresh(); });
        this.host.session.reportWin('Creature created!');
        this.refresh();
      } else if (e.type === 'tidy') {
        this.host.audio.sparkle?.();
      }
    }
  }

  // ---------- frame ----------
  frame(rawDt) {
    const dt = Math.min(50, rawDt || 16);
    this.t += dt;
    for (let i = this.sched.length - 1; i >= 0; i--) {
      this.sched[i].ms -= dt;
      if (this.sched[i].ms <= 0) { const s = this.sched.splice(i, 1)[0]; try { s.fn(); } catch { /* keep going */ } }
    }
    // keep dragging handles pinned to their pointer positions
    for (const [id, p] of this.pointers) this.logic.move(id, p.x, p.y);
    this.logic.step(dt);
    this.pump();
    this.idleT -= dt;
    if (this.idleT <= 0 && this.pointers.size === 0) {
      this.idleT = 3500 + this.host.session.random() * 2500;
      this.logic.impulse((this.host.session.random() - 0.5) * 160, -140);
    }
    if (this.hintT > 0) this.hintT -= dt;
    this.parts.update(dt);
    this.draw();
  }

  blobPath(ctx) {
    const n = this.logic.nodes, N = n.length;
    ctx.beginPath();
    const mid = (a, b) => [(a.x + b.x) / 2, (a.y + b.y) / 2];
    let m = mid(n[N - 1], n[0]);
    ctx.moveTo(m[0], m[1]);
    for (let i = 0; i < N; i++) {
      const m2 = mid(n[i], n[(i + 1) % N]);
      ctx.quadraticCurveTo(n[i].x, n[i].y, m2[0], m2[1]);
    }
    ctx.closePath();
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this.size;
    const dpr = this.dpr || 1;
    const L = this.logic;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const c = L.centroid();
    const hex = L.colorHex;
    // shadow
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#5a3d8a';
    ctx.beginPath(); ctx.ellipse(c.x, Math.min(h - 6, L.home.y + L.R * 1.05), L.R * 1.0, L.R * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // body
    this.blobPath(ctx);
    const g = ctx.createRadialGradient(c.x - L.R * 0.3, c.y - L.R * 0.4, L.R * 0.1, c.x, c.y, L.R * 1.4);
    g.addColorStop(0, '#ffffffcc'); g.addColorStop(0.18, hex); g.addColorStop(1, hex);
    ctx.fillStyle = hex; ctx.fill();
    ctx.fillStyle = g; ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.stroke();
    // gloss
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(c.x - L.R * 0.35, c.y - L.R * 0.5, L.R * 0.22, L.R * 0.1, -0.6, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    // glitter + sprinkles
    for (const it of L.items) {
      const p = L.itemPos(it);
      if (it.kind === 'glitter') {
        const tw = 0.5 + 0.5 * Math.sin(this.t / 180 + it.a * 7);
        ctx.fillStyle = it.color; ctx.globalAlpha = 0.5 + tw * 0.5;
        const s = (2 + tw * 2.5) * it.s;
        ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 1.6); ctx.lineTo(p.x + s * 0.5, p.y); ctx.lineTo(p.x, p.y + s * 1.6); ctx.lineTo(p.x - s * 0.5, p.y); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(p.x - s * 1.6, p.y); ctx.lineTo(p.x, p.y + s * 0.5); ctx.lineTo(p.x + s * 1.6, p.y); ctx.lineTo(p.x, p.y - s * 0.5); ctx.closePath(); ctx.fill();
      } else {
        ctx.globalAlpha = 1; ctx.strokeStyle = it.color; ctx.lineWidth = 4 * it.s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x - 5 * it.s, p.y - 2 * it.s); ctx.lineTo(p.x + 5 * it.s, p.y + 2 * it.s); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    this.drawCreature(ctx, c);
    // hint ring
    if (this.hintT > 0) {
      ctx.strokeStyle = '#ff6b9d'; ctx.lineWidth = 4; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.t / 120);
      ctx.beginPath(); ctx.arc(c.x, c.y, L.R * 1.15, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // fingers
    for (const p of this.pointers.values()) {
      ctx.globalAlpha = 0.25; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(p.x, p.y, 22, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    }
    this.parts.draw(ctx);
  }

  drawCreature(ctx, c) {
    const L = this.logic;
    const P = L.parts;
    const at = (o) => L.itemPos(o);
    const look = [...this.pointers.values()][0];
    if (P.ears) {
      const base = L.radiusAt(P.ears.a);
      for (const da of [-0.55, 0.55]) {
        const a = P.ears.a + da;
        const r = L.radiusAt(a);
        const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(x, y, Math.max(10, base * 0.2), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.arc(x, y, Math.max(6, base * 0.12), 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    if (P.eyes) {
      const p = at(P.eyes);
      const sep = L.R * 0.28, er = L.R * 0.17;
      for (const s of [-1, 1]) {
        const ex = p.x + s * sep, ey = p.y;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
        let px = 0, py = 0;
        if (look) { const d = Math.hypot(look.x - ex, look.y - ey) || 1; px = ((look.x - ex) / d) * er * 0.4; py = ((look.y - ey) / d) * er * 0.4; }
        ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(ex + px, ey + py, er * 0.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (P.nose) {
      const p = at(P.nose);
      ctx.fillStyle = '#ff6b9d'; ctx.beginPath(); ctx.ellipse(p.x, p.y, L.R * 0.09, L.R * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (P.mouth) {
      const p = at(P.mouth);
      ctx.strokeStyle = '#5a3d8a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(p.x, p.y - L.R * 0.06, L.R * 0.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
  }

  destroy() {
    this.stopLoop?.();
    this.ro?.disconnect();
    for (const c of this.cleanups || []) c();
    this.cleanups = [];
    this.sched = [];
    this.pointers?.clear();
    this.logic?.releaseAll();
    this.mascot?.destroy();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
