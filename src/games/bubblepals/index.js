import manifest from './manifest.js';
import { BubbleLogic, botAngle, PALS, ROW_H } from './logic.js';

const COLORS = ['#ff6b9d', '#4dabf7', '#51cf66', '#ffd43b', '#a368f0', '#ffa94d'];
const DARK = ['#d6336c', '#1c7ed6', '#2f9e44', '#f08c00', '#7048e8', '#e8590c'];
const FLY_SPEED = 28; // units / second
const BTN = 'border:0;border-radius:20px;font:900 26px system-ui,sans-serif;background:#fff;color:#444;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;width:56px;height:56px;padding:0;';

class Game {
  manifest = manifest;

  init({ host, container }) {
    this.host = host;
    this.container = container;
  }

  mount() {
    const { fx, music } = this.host;
    this.age = this.host.profile?.age ?? 6;
    this.logic = new BubbleLogic(() => this.host.session.random(), this.age);
    this.parts = fx.particles({ cap: 150, gravity: 380 });
    this.shake = fx.shake();
    this.size = { w: 360, h: 560 };
    this.cleanups = [];
    this.sched = [];
    this.anims = [];
    this.fly = null;
    this.snapshot = null;
    this.rowSlide = 0;
    this.aim = -Math.PI / 2;
    this.chain = 0;
    this.hintT = 0;
    this.hintAngle = null;
    this.reported = 0;
    this.t = 0;
    this.pointerId = null;

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;background:linear-gradient(#bfe9ff,#e3d4ff 60%,#ffd6ec);font-family:system-ui,sans-serif;';
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext?.('2d') || null;

    this.hud = document.createElement('div');
    this.hud.style.cssText = 'position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:10px;padding:6px 12px;pointer-events:none;color:#5a3d8a;font-weight:900;';
    this.mascot = fx.mascot('🐻', 40);
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = 'font-size:26px;min-width:64px;text-shadow:0 2px 0 rgba(255,255,255,.8);';
    this.palEl = document.createElement('div');
    this.palEl.style.cssText = 'font-size:20px;flex:1;';
    this.lvlEl = document.createElement('div');
    this.lvlEl.style.cssText = 'font-size:18px;background:rgba(255,255,255,.7);border-radius:14px;padding:4px 10px;';
    this.hud.append(this.mascot.el, this.scoreEl, this.palEl, this.lvlEl);
    root.appendChild(this.hud);

    this.swapBtn = document.createElement('button');
    this.swapBtn.textContent = '🔄';
    this.swapBtn.setAttribute('aria-label', 'swap bubble');
    this.swapBtn.style.cssText = BTN + 'position:absolute;left:10px;bottom:10px;';
    this.swapBtn.addEventListener('click', () => this.swap());
    root.appendChild(this.swapBtn);
    this.container.appendChild(root);

    // pointer aiming: drag to aim, release to fire (a tap fires at the tap point)
    const aimAt = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const g = this.geo();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      const sx = g.ox + this.logic.shooter.x * g.u, sy = g.oy + this.logic.shooter.y * g.u;
      this.aim = this.logic.clampAngle(Math.atan2(py - sy, px - sx));
    };
    const down = (e) => {
      if (this.pointerId !== null) return;
      this.pointerId = e.pointerId;
      try { this.canvas.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
      aimAt(e);
    };
    const move = (e) => { if (e.pointerId === this.pointerId) aimAt(e); };
    const up = (e) => {
      if (e.pointerId !== this.pointerId) return;
      this.pointerId = null;
      aimAt(e);
      this.fire();
    };
    const cancel = (e) => { if (e.pointerId === this.pointerId) this.pointerId = null; };
    this.canvas.addEventListener('pointerdown', down);
    this.canvas.addEventListener('pointermove', move);
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', cancel);

    const onKey = (e) => {
      const k = String(e.key).toLowerCase();
      if (k === 'arrowleft' || k === 'a') this.aim = this.logic.clampAngle(this.aim - 0.07);
      else if (k === 'arrowright' || k === 'd') this.aim = this.logic.clampAngle(this.aim + 0.07);
      else if (k === ' ' || k === 'enter' || k === 'arrowup') { e.preventDefault?.(); this.fire(); }
      else if (k === 's' || k === 'arrowdown') this.swap();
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
      this.hintAngle = botAngle(this.logic, () => this.host.session.random());
      this.hintT = 2200;
    });
    this.updateHud();
    this.stopLoop = fx.loop((dt) => this.frame(dt));
    music.play('candy', { volume: 0.3 });
  }

  // ---------- geometry ----------
  geo() {
    const { w, h } = this.size;
    const L = this.logic;
    const top = 50;
    const u = Math.max(8, Math.min(w / L.W, (h - top - 6) / (L.shooter.y + 0.8)));
    return { u, ox: (w - L.W * u) / 2, oy: top };
  }

  // ---------- actions ----------
  swap() {
    if (this.fly) return;
    this.logic.swap();
    this.host.music.note('pop', 700, { dur: 0.08, gain: 0.5 });
    this.host.fx.pop(this.swapBtn);
  }

  fire() {
    if (this.fly || !this.logic) return;
    const L = this.logic;
    this.snapshot = { grid: L.grid.map((r) => r.slice()), par: L.par };
    const slideBefore = this.rowSlide;
    const res = L.shoot(this.aim);
    const pts = res.path;
    let len = 0;
    const segs = [];
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      segs.push(d); len += d;
    }
    this.fly = { pts, segs, len: Math.max(0.01, len), d: 0, color: res.color, res, slideBefore };
    this.host.music.note('pluck', 330 + (res.color % 5) * 55, { dur: 0.12, gain: 0.5 });
    this.hintT = 0;
  }

  flyPos(f) {
    let d = f.d;
    for (let i = 0; i < f.segs.length; i++) {
      if (d <= f.segs[i] || i === f.segs.length - 1) {
        const k = f.segs[i] ? Math.min(1, d / f.segs[i]) : 1;
        return [f.pts[i][0] + (f.pts[i + 1][0] - f.pts[i][0]) * k, f.pts[i][1] + (f.pts[i + 1][1] - f.pts[i][1]) * k];
      }
      d -= f.segs[i];
    }
    return f.pts[f.pts.length - 1];
  }

  land(f) {
    this.fly = null;
    this.snapshot = null;
    const { music, fx } = this.host;
    const g = this.geo();
    const evs = f.res.events;
    const sp = (x, y) => [g.ox + x * g.u, g.oy + y * g.u];
    const pops = evs.filter((e) => e.type === 'pop' || e.type === 'drop');
    const popShot = pops.length > 0;
    if (popShot) this.chain++; else this.chain = 0;
    const base = Math.min(this.chain, 6);
    pops.forEach((e, i) => {
      const delay = Math.min(i, 12) * 55;
      this.later(delay, () => {
        const [x, y] = sp(e.x, e.y);
        this.parts.burst(x, y, { count: 10, colors: [COLORS[e.color % 6], '#ffffff'], speed: 190, size: 6, life: 0.6 });
        this.parts.sparkles(x, y, 4);
        this.anims.push({ kind: e.type === 'pop' ? 'pop' : 'fall', x: e.x, y: e.y, color: e.color, pal: e.pal, t: 0, vy: -2, vx: (Math.random() - 0.5) * 3 });
        music.degree('bell', base * 2 + Math.min(i, 9), 'pentatonic', 60, { dur: 0.35, gain: 0.55 });
      });
    });
    if (!popShot) music.note('pop', 260, { dur: 0.1, gain: 0.4 });
    for (const e of evs) {
      if (e.type === 'rescue') {
        this.later(120 + 0, () => {
          this.anims.push({ kind: 'rescue', x: e.x, y: e.y, pal: e.pal, t: 0 });
          const [x, y] = sp(e.x, e.y);
          this.parts.stars(x, y, 10);
          music.note('sparkle', 1568, { dur: 0.4, gain: 0.5 });
          music.degree('bell', 12 + base, 'pentatonic', 60);
          fx.floatText(this.root, '+50 ' + PALS[e.pal], { x, y, size: 26, color: '#e8590c' });
          this.mascot.react('happy');
          this.updateHud();
        });
      } else if (e.type === 'row') {
        this.rowSlide = ROW_H;
        music.note('pad', 220, { dur: 0.3, gain: 0.35 });
      } else if (e.type === 'tidy') {
        this.later(250, () => {
          const [x, y] = sp(this.logic.W / 2, 4);
          this.parts.confetti(x, y, 50);
          fx.floatText(this.root, 'Whoosh! Fresh bubbles!', { x, y, size: 24, color: '#7048e8' });
          this.host.audio.sparkle?.();
        });
      } else if (e.type === 'level') {
        this.later(400, () => {
          const [x, y] = sp(this.logic.W / 2, 5);
          this.parts.confetti(x, y, 80);
          this.shake.trigger(4, 250);
          fx.floatText(this.root, 'All clear!', { x, y, size: 34, color: '#d6336c' });
          this.mascot.react('dance');
          this.host.audio.fanfare?.();
          this.host.session.reportWin('Level cleared!');
        });
      }
    }
    if (this.logic.score > this.reported) { this.reported = this.logic.score; this.host.session.reportScore(this.reported); }
    this.updateHud();
  }

  later(ms, fn) { this.sched.push({ ms, fn }); }

  updateHud() {
    const L = this.logic;
    this.scoreEl.textContent = String(L.score);
    this.palEl.textContent = '🐾 ' + L.rescued;
    this.lvlEl.textContent = '⭐ ' + L.level;
  }

  // ---------- frame ----------
  frame(rawDt) {
    const dt = Math.min(50, rawDt || 16);
    this.t += dt;
    for (let i = this.sched.length - 1; i >= 0; i--) {
      const s = this.sched[i];
      s.ms -= dt;
      if (s.ms <= 0) { this.sched.splice(i, 1); try { s.fn(); } catch { /* keep going */ } }
    }
    if (this.fly) {
      this.fly.d += FLY_SPEED * dt / 1000;
      if (this.fly.d >= this.fly.len) this.land(this.fly);
    }
    if (this.rowSlide > 0) this.rowSlide = Math.max(0, this.rowSlide - dt / 260);
    if (this.hintT > 0) this.hintT -= dt;
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i];
      a.t += dt / 1000;
      if (a.kind === 'fall') { a.vy += 22 * dt / 1000; a.y += a.vy * dt / 1000; a.x += a.vx * dt / 1000; }
      if (a.t > (a.kind === 'rescue' ? 1.4 : a.kind === 'pop' ? 0.25 : 1.2)) this.anims.splice(i, 1);
    }
    if (this.anims.length > 80) this.anims.splice(0, this.anims.length - 80);
    this.parts.update(dt);
    this.shake.update(dt);
    this.draw();
  }

  bubble(ctx, x, y, r, color, pal, alpha = 1) {
    ctx.globalAlpha = alpha;
    const gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.25, COLORS[color % 6]);
    gr.addColorStop(1, DARK[color % 6]);
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (pal >= 0) {
      ctx.globalAlpha = 1; ctx.fillStyle = '#000';
      ctx.font = `${Math.round(r * 1.25)}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(PALS[pal], x, y + r * 0.05);
    }
    ctx.globalAlpha = 1;
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this.size;
    const dpr = this.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(this.shake.x || 0, this.shake.y || 0);
    const g = this.geo();
    const L = this.logic;
    const r = g.u * 0.5 - 0.5;
    // playfield
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(g.ox, g.oy, L.W * g.u, (L.shooter.y + 0.8) * g.u);
    ctx.strokeStyle = 'rgba(163,104,240,.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(g.ox, g.oy); ctx.lineTo(g.ox, g.oy + (L.shooter.y + 0.8) * g.u); ctx.moveTo(g.ox + L.W * g.u, g.oy); ctx.lineTo(g.ox + L.W * g.u, g.oy + (L.shooter.y + 0.8) * g.u); ctx.stroke();
    // soft floor line
    ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(255,107,157,.45)';
    const fy = g.oy + (0.5 + (L.maxRows - 1) * ROW_H + 0.5) * g.u;
    ctx.beginPath(); ctx.moveTo(g.ox, fy); ctx.lineTo(g.ox + L.W * g.u, fy); ctx.stroke(); ctx.setLineDash([]);
    // bubbles
    const grid = this.snapshot ? this.snapshot.grid : L.grid;
    const par = this.snapshot ? this.snapshot.par : L.par;
    const slideY = -this.rowSlide * g.u;
    const wob = Math.sin(this.t / 400);
    for (let rr = 0; rr < grid.length; rr++) {
      for (let c = 0; c < grid[rr].length; c++) {
        const b = grid[rr][c];
        if (!b) continue;
        const x = g.ox + (c + 0.5 + ((rr + par) % 2 ? 0.5 : 0)) * g.u;
        const y = g.oy + (0.5 + rr * ROW_H) * g.u + slideY + (b.pal >= 0 ? wob * 1.5 : 0);
        this.bubble(ctx, x, y, r, b.color, b.pal);
      }
    }
    // aim guide
    const aimA = this.hintT > 0 && this.hintAngle !== null ? this.hintAngle : this.aim;
    if (!this.fly) {
      const tr = L.trace(aimA);
      ctx.fillStyle = this.hintT > 0 ? '#ff6b9d' : 'rgba(90,61,138,.55)';
      let acc = 0, prev = tr.pts[0];
      for (let i = 1; i < tr.pts.length; i++) {
        const p = tr.pts[i];
        const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
        for (let s = acc; s < d; s += 0.7) {
          const k = s / d;
          ctx.beginPath();
          ctx.arc(g.ox + (prev[0] + (p[0] - prev[0]) * k) * g.u, g.oy + (prev[1] + (p[1] - prev[1]) * k) * g.u, 2.6 + (this.hintT > 0 ? 1.2 : 0), 0, Math.PI * 2);
          ctx.fill();
        }
        acc = ((acc + d) % 0.7);
        prev = p;
      }
      const cp = L.pos(tr.cell.r, tr.cell.c);
      ctx.strokeStyle = COLORS[L.current % 6]; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.arc(g.ox + cp.x * g.u, g.oy + cp.y * g.u + slideY * 0, r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // shooter + next
    const sx = g.ox + L.shooter.x * g.u, sy = g.oy + L.shooter.y * g.u;
    ctx.save();
    ctx.translate(sx, sy); ctx.rotate(this.aim + Math.PI / 2);
    ctx.fillStyle = '#a368f0';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-r * 0.45, -r * 1.7, r * 0.9, r * 1.5, 6) : ctx.rect(-r * 0.45, -r * 1.7, r * 0.9, r * 1.5);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#845ef7'; ctx.beginPath(); ctx.arc(sx, sy, r * 1.15, 0, Math.PI * 2); ctx.fill();
    if (!this.fly) this.bubble(ctx, sx, sy, r, L.current, -1);
    this.bubble(ctx, sx + 2.3 * g.u, sy + 0.1 * g.u, r * 0.7, L.next, -1, 0.9);
    // flying bubble
    if (this.fly) {
      const [fx_, fy_] = this.flyPos(this.fly);
      const px = g.ox + fx_ * g.u, py = g.oy + fy_ * g.u;
      this.parts.trail?.(px, py, COLORS[this.fly.color % 6], 5);
      this.bubble(ctx, px, py, r, this.fly.color, -1);
    }
    // animations
    for (const a of this.anims) {
      const x = g.ox + a.x * g.u, y = g.oy + a.y * g.u;
      if (a.kind === 'pop') {
        const k = a.t / 0.25;
        this.bubble(ctx, x, y, r * (1 + k * 0.5), a.color, -1, 1 - k);
      } else if (a.kind === 'fall') {
        this.bubble(ctx, x, y, r, a.color, a.pal, Math.max(0, 1 - a.t / 1.2));
      } else if (a.kind === 'rescue') {
        const k = Math.min(1, a.t / 1.4);
        const yy = y - k * g.u * 4;
        ctx.globalAlpha = 1 - k * k; ctx.fillStyle = '#000';
        ctx.font = `${Math.round(g.u * (1.2 + Math.sin(k * 3.14) * 0.9))}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(PALS[a.pal], x + Math.sin(k * 9) * g.u * 0.5, yy);
        ctx.globalAlpha = 1;
      }
    }
    this.parts.draw(ctx);
    ctx.restore();
  }

  destroy() {
    this.stopLoop?.();
    this.ro?.disconnect();
    for (const c of this.cleanups || []) c();
    this.cleanups = [];
    this.sched = [];
    this.anims = [];
    this.fly = null;
    this.mascot?.destroy();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
