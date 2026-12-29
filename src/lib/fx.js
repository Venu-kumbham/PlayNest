// Juice helpers: easing/tweens, canvas particles, screen shake, DOM animations, combo meter, mascot.
// Pure parts (easing, Tween, Particles math, Shake, ComboMeter) work without a DOM.
// Cosmetic effects may use Math.random; game logic must use host.session.random.

// ---------- easing / tween ----------
export const clamp01 = (t) => Math.min(1, Math.max(0, t));
export const lerp = (a, b, t) => a + (b - a) * t;

export const ease = {
  linear: (t) => t,
  easeOutQuad: (t) => 1 - (1 - t) * (1 - t),
  easeInOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
  easeOutBack: (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  elastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin(((t * 10 - 0.75) * (2 * Math.PI)) / 3) + 1;
  },
  bounce: (t) => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
};

/** Time-driven tween: call update(dtMs) each frame; returns the current value. */
export class Tween {
  constructor(from, to, ms, easing = ease.easeOutQuad, onDone) {
    this.from = from; this.to = to; this.ms = Math.max(1, ms);
    this.easing = typeof easing === 'string' ? ease[easing] || ease.linear : easing;
    this.t = 0; this.done = false; this.onDone = onDone;
    this.value = from;
  }
  update(dtMs) {
    if (this.done) return this.value;
    this.t += dtMs;
    const p = clamp01(this.t / this.ms);
    this.value = lerp(this.from, this.to, this.easing(p));
    if (p >= 1) {
      this.done = true;
      this.value = this.to;
      this.onDone?.();
    }
    return this.value;
  }
}

// ---------- particles (canvas) ----------
export const PARTICLE_CAP = 150;
const PALETTE = ['#ff6b9d', '#a368f0', '#4dabf7', '#51cf66', '#ffa94d', '#ffd43b', '#ff8787'];
const rnd = (a, b) => a + Math.random() * (b - a);

export class Particles {
  constructor({ cap = PARTICLE_CAP, gravity = 0 } = {}) {
    this.cap = Math.min(cap, PARTICLE_CAP);
    this.gravity = gravity; // px/s^2 default
    this.list = [];
  }
  get count() { return this.list.length; }
  add(p) {
    if (this.list.length >= this.cap) this.list.shift(); // drop oldest
    this.list.push({
      x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0.8, size: 6, color: '#ffd43b', shape: 'circle',
      rot: 0, vr: 0, g: this.gravity, drag: 0, grow: 0, ...p,
    });
  }
  burst(x, y, { count = 18, colors = PALETTE, speed = 220, size = 7, life = 0.7, shape = 'circle', gravity = this.gravity } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * rnd(0.4, 1);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: rnd(size * 0.6, size), max: life * rnd(0.7, 1.2), color: colors[i % colors.length], shape, g: gravity, drag: 1.5 });
    }
  }
  confetti(x, y, count = 40) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + rnd(-1.1, 1.1), s = rnd(180, 460);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: rnd(5, 9), max: rnd(1.2, 2.2), color: PALETTE[i % PALETTE.length], shape: 'rect', rot: rnd(0, 6), vr: rnd(-8, 8), g: 520, drag: 0.8 });
    }
  }
  sparkles(x, y, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, s = rnd(30, 140);
      this.add({ x: x + rnd(-10, 10), y: y + rnd(-10, 10), vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, size: rnd(5, 10), max: rnd(0.5, 1), color: i % 2 ? '#fff3a0' : '#ffffff', shape: 'star', vr: rnd(-4, 4), g: 0, drag: 1.2, grow: -4 });
    }
  }
  stars(x, y, count = 10) {
    this.burst(x, y, { count, colors: ['#ffd43b', '#ffa94d', '#fff3a0'], shape: 'star', speed: 260, size: 12, life: 0.9, gravity: 200 });
  }
  trail(x, y, color = '#ffd43b', size = 6) {
    this.add({ x: x + rnd(-2, 2), y: y + rnd(-2, 2), vx: rnd(-15, 15), vy: rnd(-15, 15), size, max: 0.4, color, grow: -size * 1.8 });
  }
  /** Advance by dtMs (clamped). Removes dead particles. */
  update(dtMs) {
    const dt = Math.min(dtMs, 50) / 1000;
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.life += dt;
      if (p.life >= p.max) { l.splice(i, 1); continue; }
      if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.size = Math.max(0, p.size + p.grow * dt);
    }
  }
  /** Draw in CSS-pixel coordinates (apply your DPR transform first). */
  draw(ctx) {
    for (const p of this.list) {
      const a = 1 - p.life / p.max;
      ctx.globalAlpha = a < 0 ? 0 : a;
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else if (p.shape === 'star') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? p.size * 0.45 : p.size;
          const ang = (i * Math.PI) / 5 - Math.PI / 2;
          ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        ctx.closePath(); ctx.fill(); ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  clear() { this.list.length = 0; }
}

// ---------- screen shake (canvas) ----------
export class Shake {
  constructor() { this.mag = 0; this.ms = 0; this.total = 0; this.x = 0; this.y = 0; }
  trigger(mag = 8, ms = 250) { this.mag = Math.max(this.mag, mag); this.ms = this.total = Math.max(this.ms, ms); }
  update(dtMs) {
    if (this.ms <= 0) { this.x = this.y = 0; return; }
    this.ms -= dtMs;
    const k = Math.max(0, this.ms / this.total) * this.mag;
    this.x = (Math.random() * 2 - 1) * k;
    this.y = (Math.random() * 2 - 1) * k;
    if (this.ms <= 0) { this.mag = 0; this.x = this.y = 0; }
  }
}

// ---------- combo meter ----------
export class ComboMeter {
  /** windowMs: time allowed between hits to keep the combo alive. */
  constructor({ windowMs = 2000, stepEvery = 5, maxMultiplier = 5, onChange } = {}) {
    Object.assign(this, { windowMs, stepEvery, maxMultiplier, onChange });
    this.combo = 0; this.best = 0; this.left = 0;
  }
  get multiplier() { return Math.min(this.maxMultiplier, 1 + Math.floor(this.combo / this.stepEvery)); }
  /** 0..1 how much of the window remains (for a draining bar). */
  get fraction() { return this.combo ? clamp01(this.left / this.windowMs) : 0; }
  hit() {
    this.combo++; this.left = this.windowMs;
    if (this.combo > this.best) this.best = this.combo;
    this.onChange?.(this);
    return this.multiplier;
  }
  miss() { this.reset(); }
  reset() { if (this.combo) { this.combo = 0; this.left = 0; this.onChange?.(this); } }
  update(dtMs) {
    if (!this.combo) return;
    this.left -= dtMs;
    if (this.left <= 0) this.reset();
  }
}

// ---------- DOM helpers ----------
const canAnimate = (el) => !!el && typeof el.animate === 'function';
function anim(el, frames, opts) {
  if (!canAnimate(el)) return null;
  try { return el.animate(frames, { fill: 'none', ...opts }); } catch { return null; }
}
export const pop = (el, ms = 350) => anim(el, [{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: ms, easing: 'cubic-bezier(.34,1.56,.64,1)' });
export const squash = (el, ms = 300) => anim(el, [{ transform: 'scale(1,1)' }, { transform: 'scale(1.25,.75)', offset: 0.35 }, { transform: 'scale(.9,1.15)', offset: 0.7 }, { transform: 'scale(1,1)' }], { duration: ms, easing: 'ease-out' });
export const wobble = (el, ms = 500) => anim(el, [{ transform: 'rotate(0)' }, { transform: 'rotate(-12deg)' }, { transform: 'rotate(10deg)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(0)' }], { duration: ms, easing: 'ease-in-out' });
export const pulse = (el, ms = 900, iterations = Infinity) => anim(el, [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: ms, iterations, easing: 'ease-in-out' });
export const floatUpDown = (el, px = 8, ms = 2200) => anim(el, [{ transform: 'translateY(0)' }, { transform: `translateY(${-px}px)` }, { transform: 'translateY(0)' }], { duration: ms, iterations: Infinity, easing: 'ease-in-out' });
export const shakeEl = (el, px = 8, ms = 350) => anim(el, [{ transform: 'translateX(0)' }, { transform: `translateX(${-px}px)` }, { transform: `translateX(${px}px)` }, { transform: `translateX(${-px / 2}px)` }, { transform: 'translateX(0)' }], { duration: ms });

/** Floating "+10" text inside `container` (must be position:relative/absolute). Returns the element. */
export function floatText(container, text, { x = 50, y = 50, color = '#ffd43b', size = 28, ms = 900, rise = 70, unit = 'px' } = {}) {
  if (!container || typeof document === 'undefined') return null;
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = `position:absolute;left:${x}${unit};top:${y}${unit};transform:translate(-50%,-50%);pointer-events:none;font:900 ${size}px system-ui,sans-serif;color:${color};text-shadow:0 2px 0 rgba(0,0,0,.35);z-index:50;will-change:transform,opacity;`;
  container.appendChild(el);
  const remove = () => el.remove();
  const a = anim(el, [{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-80%) scale(1.2)', opacity: 1, offset: 0.2 }, { transform: `translate(-50%,calc(-50% - ${rise}px)) scale(1)`, opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' });
  if (a) a.onfinish = remove;
  setTimeout(remove, ms + 100);
  return el;
}

/** rAF loop: fn(dtMs, tMs). dt clamped to 50ms. Returns stop(). Falls back to setTimeout without rAF. */
export function loop(fn) {
  let id = 0, last = 0, t = 0, stopped = false;
  const raf = typeof requestAnimationFrame === 'function';
  const step = (now) => {
    if (stopped) return;
    const ts = now ?? Date.now();
    const dt = last ? Math.min(50, ts - last) : 16;
    last = ts; t += dt;
    try { fn(dt, t); } catch (e) { console.error('[fx.loop]', e); }
    if (!stopped) id = raf ? requestAnimationFrame(step) : setTimeout(() => step(Date.now()), 16);
  };
  id = raf ? requestAnimationFrame(step) : setTimeout(() => step(Date.now()), 16);
  return () => {
    stopped = true;
    if (raf) cancelAnimationFrame(id); else clearTimeout(id);
  };
}

const MOODS = { idle: '', happy: '😄', sad: '🥺', dance: '🥳' };
/** Mascot: emoji element that reacts. m.el, m.react('happy'|'sad'|'dance'), m.setFace(emoji). */
export function mascot(face = '🐻', size = 64) {
  const el = document.createElement('div');
  el.textContent = face;
  el.style.cssText = `font-size:${size}px;line-height:1;display:inline-block;user-select:none;will-change:transform;`;
  let base = face;
  let timer = null;
  const api = {
    el,
    setFace(f) { base = f; el.textContent = f; },
    react(mood = 'happy') {
      if (timer) clearTimeout(timer);
      if (mood === 'happy') { pop(el, 400); } else if (mood === 'sad') { wobble(el, 600); } else if (mood === 'dance') { anim(el, [{ transform: 'rotate(-15deg) translateY(0)' }, { transform: 'rotate(15deg) translateY(-14px)' }, { transform: 'rotate(-15deg) translateY(0)' }], { duration: 450, iterations: 4, easing: 'ease-in-out' }); }
      if (MOODS[mood]) el.textContent = MOODS[mood];
      timer = setTimeout(() => { el.textContent = base; timer = null; }, mood === 'dance' ? 1800 : 900);
    },
    destroy() { if (timer) clearTimeout(timer); timer = null; el.remove(); },
  };
  return api;
}

// ---------- host-bound factory (auto-disposed with the session) ----------
export function createFx() {
  const stops = new Set();
  const mascots = new Set();
  let disposed = false;
  return {
    ease, Tween, lerp, clamp01, Particles, Shake, ComboMeter, PARTICLE_CAP,
    particles: (o) => new Particles(o),
    shake: () => new Shake(),
    combo: (o) => new ComboMeter(o),
    pop, squash, wobble, pulse, floatUpDown, shakeEl, floatText,
    mascot: (face, size) => {
      const m = mascot(face, size);
      mascots.add(m);
      return m;
    },
    /** Tracked rAF loop: cancelled automatically on session end. */
    loop(fn) {
      if (disposed) return () => {};
      const stop = loop(fn);
      const wrapped = () => { stop(); stops.delete(wrapped); };
      stops.add(wrapped);
      return wrapped;
    },
    dispose() {
      disposed = true;
      for (const s of [...stops]) s();
      stops.clear();
      for (const m of mascots) m.destroy();
      mascots.clear();
    },
  };
}
