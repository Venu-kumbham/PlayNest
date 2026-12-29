// Merge Pals: drop matching pals into a jar; equal pals merge into bigger ones. Logic in ./logic.js.
import manifest from './manifest.js';
import { MergeLogic, TIERS, RADII } from './logic.js';

const COLORS = ['#ffe9a8', '#ffd8a8', '#ffe066', '#ffa8a8', '#a5d8ff', '#d0bfff', '#ffc078', '#b2a089', '#fcc2d7', '#b2f2bb'];

class MergePals {
  manifest = manifest;
  timers = new Set();
  listeners = [];

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.age = host.profile?.age ?? 6;
  }

  later(fn, ms) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
  }

  mount() {
    const { host } = this;
    const { fx, music } = host;
    this.logic = new MergeLogic(() => host.session.random(), this.age);
    this.parts = fx.particles({ cap: 150, gravity: 380 });
    this.shake = fx.shake();
    this.collection = new Set([0]);
    this.winReported = false;
    this.cw = 360; this.ch = 480; this.scale = 1; this.ox = 0; this.oy = 0;
    this.pointerDown = false;
    this.t = 0;
    this.clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 90, y: 40 + (i % 3) * 70, s: 0.6 + (i % 3) * 0.3 }));
    this.destroyed = false;

    const c = this.container;
    c.innerHTML = '';
    c.style.position = c.style.position || 'relative';
    const stage = (this.stage = document.createElement('div'));
    stage.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:linear-gradient(#8ed1fc,#fdf2d0);font-family:system-ui,sans-serif;';

    // HUD
    const hud = document.createElement('div');
    hud.style.cssText = 'flex:none;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:2px 8px;padding:4px 10px;box-sizing:border-box;';
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = 'font:900 26px system-ui;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.3);min-width:64px;';
    this.scoreEl.textContent = '0';
    this.strip = document.createElement('div');
    this.strip.style.cssText = 'display:flex;gap:2px;flex:1 1 100%;order:3;justify-content:center;flex-wrap:wrap;font-size:min(7vw,26px);line-height:1.1;';
    this.stripEls = TIERS.map((e) => {
      const s = document.createElement('span');
      s.textContent = e;
      s.style.cssText = 'display:inline-block;opacity:.25;filter:grayscale(1);transition:opacity .3s;';
      this.strip.appendChild(s);
      return s;
    });
    const nextBox = document.createElement('div');
    nextBox.style.cssText = 'display:flex;align-items:center;gap:4px;font:800 14px system-ui;color:#fff;text-shadow:0 1px 0 rgba(0,0,0,.3);';
    this.nextEl = document.createElement('span');
    this.nextEl.style.cssText = 'font-size:32px;display:inline-block;';
    nextBox.append('Next', this.nextEl);
    hud.append(this.scoreEl, this.strip, nextBox);
    stage.appendChild(hud);

    // play area
    const area = (this.area = document.createElement('div'));
    area.style.cssText = 'flex:1 1 auto;min-height:0;position:relative;';
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;';
    area.appendChild(this.canvas);
    stage.appendChild(area);
    c.appendChild(stage);
    this.ctx = this.canvas.getContext?.('2d') || null;

    this.resize = () => {
      const w = area.clientWidth || 360, h = area.clientHeight || 480;
      this.cw = w; this.ch = h;
      const L = this.logic;
      this.scale = Math.min((w - 16) / L.W, (h - 8) / L.H);
      this.ox = (w - L.W * this.scale) / 2;
      this.oy = h - L.H * this.scale - 4;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
      this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(this.resize);
      this.ro.observe(area);
    } else this.listen(window, 'resize', this.resize);

    const toLogic = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return (e.clientX - (r.left || 0) - this.ox) / this.scale;
    };
    this.listen(this.canvas, 'pointerdown', (e) => { e.preventDefault(); this.pointerDown = true; try { this.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ } this.logic.aim(toLogic(e)); });
    this.listen(this.canvas, 'pointermove', (e) => { if (this.pointerDown || e.pointerType === 'mouse') this.logic.aim(toLogic(e)); });
    this.listen(this.canvas, 'pointerup', (e) => { if (!this.pointerDown) return; this.pointerDown = false; this.logic.aim(toLogic(e)); this.drop(); });
    this.listen(this.canvas, 'pointercancel', () => { this.pointerDown = false; });
    this.listen(document, 'keydown', (e) => {
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a') this.logic.aim(this.logic.aimX - 18);
      else if (k === 'ArrowRight' || k === 'd') this.logic.aim(this.logic.aimX + 18);
      else if (k === ' ' || k === 'ArrowDown' || k === 'Enter') { e.preventDefault?.(); this.drop(); }
    });

    host.storage.load('collection').then((arr) => {
      if (this.destroyed) return;
      if (Array.isArray(arr)) arr.forEach((t) => this.collection.add(t));
      this.refreshStrip();
    });
    this.refreshStrip();
    this.refreshNext();
    music.play('meadow', { volume: 0.4 });
    host.session.setHint(() => { this.hintUntil = this.t + 2500; this.hintData = this.logic.hint(); });
    this.stopLoop = fx.loop((dt) => this.frame(dt));
  }

  listen(target, ev, fn) {
    target.addEventListener(ev, fn);
    this.listeners.push([target, ev, fn]);
  }

  refreshStrip() {
    this.stripEls.forEach((s, i) => {
      const on = this.collection.has(i);
      s.style.opacity = on ? '1' : '.25';
      s.style.filter = on ? 'none' : 'grayscale(1)';
    });
  }
  refreshNext() {
    this.nextEl.textContent = TIERS[this.logic.next];
    this.host.fx.pop(this.nextEl, 300);
  }

  px(x) { return this.ox + x * this.scale; }
  py(y) { return this.oy + y * this.scale; }

  drop() {
    const L = this.logic;
    const b = L.drop();
    if (!b) return;
    this.host.music.degree('pop', b.tier, 'pentatonic', 55, { gain: 0.3 });
    this.parts.sparkles(this.px(b.x), this.py(b.y), 4);
    this.refreshNext();
  }

  handle(ev) {
    const { music, fx } = this.host;
    const L = this.logic;
    if (ev.type === 'land') {
      music.note('pop', 200 + ev.tier * 30, { gain: 0.18, dur: 0.08 });
      this.parts.burst(this.px(ev.x), this.py(ev.y) + RADII[ev.tier] * this.scale * 0.7, { count: 5, colors: ['#fff', '#ffe9a8'], speed: 80, size: 5, life: 0.4 });
      if (ev.impact > 450) this.shake.trigger(2, 120);
    } else if (ev.type === 'merge') {
      const x = this.px(ev.x), y = this.py(ev.y);
      const deg = ev.tier * 1;
      music.degree('bell', deg, 'pentatonic', 60, { gain: 0.5 });
      if (ev.chain >= 2) {
        for (let i = 1; i < Math.min(ev.chain, 5); i++) this.later(() => music.degree('bell', deg + i * 2, 'pentatonic', 60, { gain: 0.4 }), i * 90);
      }
      this.parts.burst(x, y, { count: 14 + ev.chain * 4, colors: ['#ff6b9d', '#ffd43b', '#4dabf7', '#51cf66', '#fff'], speed: 220 + ev.tier * 15, size: 8, life: 0.8 });
      this.parts.stars(x, y, 6);
      this.shake.trigger(Math.min(8, 2 + ev.tier * 0.6), 180);
      if (this.area.childElementCount < 12) fx.floatText(this.area, '+' + ev.gained + (ev.chain > 1 ? ' x' + ev.chain : ''), { x, y: y - 20 - Math.min(ev.chain, 6) * 14, color: ev.chain > 1 ? '#ff6b9d' : '#fff', size: 22 + Math.min(14, ev.chain * 3) });
      this.scoreEl.textContent = String(L.score);
      fx.pop(this.scoreEl, 300);
      this.host.session.reportScore(L.score);
      if (ev.isNew && !this.collection.has(ev.tier)) {
        this.collection.add(ev.tier);
        this.host.storage.save('collection', [...this.collection]);
        this.refreshStrip();
        fx.pop(this.stripEls[ev.tier], 600);
        this.fanfare(ev.tier);
      }
      if (ev.tier >= 8 && !this.winReported) {
        this.winReported = true;
        this.host.session.reportWin('You made a ' + TIERS[ev.tier] + '!');
      }
    } else if (ev.type === 'tidy') {
      for (const r of ev.removed) this.parts.sparkles(this.px(r.x), this.py(r.y), 8);
      music.degree('sparkle', 7, 'pentatonic', 60, { gain: 0.4 });
      fx.floatText(this.area, 'Tidy up! ✨', { x: this.cw / 2, y: this.ch * 0.35, size: 30, color: '#fff' });
    }
  }

  fanfare(tier) {
    this.host.session.cheer();
    this.parts.confetti(this.cw / 2, this.ch * 0.4, 50);
    const card = document.createElement('div');
    card.style.cssText = 'position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);background:#fff;border-radius:28px;padding:14px 26px;text-align:center;box-shadow:0 8px 0 rgba(0,0,0,.2);z-index:60;pointer-events:none;font:800 18px system-ui;color:#444;';
    card.innerHTML = `<div style="font-size:72px;line-height:1">${TIERS[tier]}</div>New pal!`;
    this.area.appendChild(card);
    const a = card.animate?.([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.1)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.8 }, { transform: 'translate(-50%,-70%) scale(.9)', opacity: 0 }], { duration: 1700, easing: 'ease-out' });
    if (a) a.onfinish = () => card.remove();
    this.later(() => card.remove(), 1800);
    [0, 2, 4, 7].forEach((d, i) => this.later(() => this.host.music.degree('bell', d + 5, 'pentatonic', 60, { gain: 0.45 }), i * 110));
  }

  frame(dt) {
    this.t += dt;
    const L = this.logic;
    for (const ev of L.update(dt / 1000)) this.handle(ev);
    this.parts.update(dt);
    this.shake.update(dt);
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    const L = this.logic, s = this.scale, W = this.cw, H = this.ch;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.translate(this.shake.x || 0, this.shake.y || 0);
    // parallax clouds
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    for (const c of this.clouds) {
      const x = ((c.x + this.t * 0.01 * c.s) % (W + 120)) - 60;
      ctx.beginPath();
      ctx.arc(x, c.y, 18 * c.s, 0, 7); ctx.arc(x + 20 * c.s, c.y + 4, 14 * c.s, 0, 7); ctx.arc(x - 20 * c.s, c.y + 4, 14 * c.s, 0, 7);
      ctx.fill();
    }
    // jar
    const jx = this.px(0), jy = this.py(0), jw = L.W * s, jh = L.H * s;
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(jx, jy, jw, jh, 24) : ctx.rect(jx, jy, jw, jh);
    ctx.fill(); ctx.stroke();
    // overflow line (soft warning pulse)
    const ly = this.py(L.lineY);
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = L.warn > 0 ? `rgba(255,107,157,${0.5 + 0.5 * Math.sin(this.t / 120)})` : 'rgba(255,255,255,.6)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(jx + 6, ly); ctx.lineTo(jx + jw - 6, ly); ctx.stroke();
    ctx.setLineDash([]);
    // aim guide + preview
    const cur = L.current, cr = RADII[cur] * s, ax = this.px(L.clampX(L.aimX)), ay = this.py(L.lineY) - cr - 6;
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.setLineDash([4, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ax, ay + cr); ctx.lineTo(ax, jy + jh); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = L.canDrop ? 1 : 0.4;
    this.drawBall(ctx, ax, ay + Math.sin(this.t / 300) * 2, cr, cur, 0, 0);
    ctx.globalAlpha = 1;
    // balls
    const hintIds = this.hintData && this.t < this.hintUntil && this.hintData.pair ? new Set(this.hintData.pair.map((b) => b.id)) : null;
    for (const b of L.balls) {
      this.drawBall(ctx, this.px(b.x), this.py(b.y), b.r * s, b.tier, b.wob, b.age);
      if (hintIds && hintIds.has(b.id)) {
        ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 4 + Math.sin(this.t / 90) * 2;
        ctx.beginPath(); ctx.arc(this.px(b.x), this.py(b.y), b.r * s + 4, 0, 7); ctx.stroke();
      }
    }
    if (this.hintData && this.t < this.hintUntil && !this.hintData.pair) {
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(this.px(this.hintData.dropX) - 3, jy, 6, jh);
    }
    this.parts.draw(ctx);
    ctx.restore();
  }

  drawBall(ctx, x, y, r, tier, wob, age) {
    const k = wob * 0.22 * Math.sin(age * 20 + 1);
    const sx = 1 + k, sy = 1 - k;
    ctx.save();
    ctx.translate(x, y + r * (1 - sy) * 0.5);
    ctx.scale(sx, sy);
    const g = ctx.createRadialGradient ? ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r) : null;
    if (g) { g.addColorStop(0, '#fff'); g.addColorStop(0.35, COLORS[tier]); g.addColorStop(1, COLORS[tier]); }
    ctx.fillStyle = g || COLORS[tier];
    ctx.strokeStyle = 'rgba(0,0,0,.12)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = `${Math.round(r * 1.4)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    ctx.fillText(TIERS[tier], 0, r * 0.06);
    ctx.restore();
  }

  destroy() {
    this.destroyed = true;
    this.stopLoop?.();
    this.ro?.disconnect();
    for (const [t, ev, fn] of this.listeners) t.removeEventListener(ev, fn);
    this.listeners = [];
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.host?.music.stop({ fade: 0.3 });
    if (this.container) this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new MergePals() };
