import manifest from './manifest.js';
import { TowerLogic, WORLD } from './logic.js';

const COLORS = ['#ff6b9d', '#ffa94d', '#ffd43b', '#51cf66', '#4dabf7', '#a368f0', '#ff8787'];
const SKY = [
  [[135, 206, 250], [200, 240, 255]],   // day
  [[255, 150, 120], [255, 214, 150]],   // sunset
  [[40, 30, 100], [120, 70, 170]],      // dusk
  [[10, 10, 40], [40, 30, 100]],        // space
];
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

function skyAt(height) {
  const f = Math.min(0.999, Math.max(0, height / 45)) * (SKY.length - 1);
  const i = Math.floor(f), t = f - i;
  return [mix(SKY[i][0], SKY[i + 1][0], t), mix(SKY[i][1], SKY[i + 1][1], t)];
}

class Game {
  manifest = manifest;

  init({ host, container }) {
    this.host = host;
    this.container = container;
  }

  mount() {
    const { fx, music } = this.host;
    this.age = this.host.profile?.age ?? 6;
    this.logic = new TowerLogic(this.host.session.random, this.age);
    this.parts = fx.particles({ cap: 150, gravity: 400 });
    this.shake = fx.shake();
    this.size = { w: 360, h: 480 };
    this.dpr = 1;
    this.cam = 0;
    this.time = 0;
    this.pops = new Map();     // block index -> ms since placed
    this.pieces = [];          // falling trimmed pieces
    this.rings = [];
    this.hintT = 0;
    this.started = false;
    this.reported = 0;
    this.won = false;
    this.lastDrop = 0;
    this.cleanups = [];

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;font-family:system-ui,sans-serif;background:#87cefa;';
    this.root = root;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext?.('2d') || null;

    this.hud = document.createElement('div');
    this.hud.style.cssText = 'position:absolute;top:0;left:0;right:0;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;pointer-events:none;color:#fff;font:900 22px system-ui,sans-serif;text-shadow:0 2px 0 rgba(0,0,0,.35);white-space:nowrap;';
    this.scoreEl = document.createElement('div');
    this.heightEl = document.createElement('div');
    this.bestEl = document.createElement('div');
    this.hud.append(this.scoreEl, this.heightEl, this.bestEl);
    root.appendChild(this.hud);
    this.container.appendChild(root);

    const onDown = (e) => { e.preventDefault?.(); this.drop(); };
    root.addEventListener('pointerdown', onDown);
    const onKey = (e) => {
      if (e.repeat) return;
      const k = e.key;
      if (k === ' ' || k === 'Enter' || k === 'ArrowDown') { e.preventDefault?.(); this.drop(); }
    };
    document.addEventListener('keydown', onKey);
    this.cleanups.push(() => document.removeEventListener('keydown', onKey));

    const resize = () => {
      const r = root.getBoundingClientRect();
      const w = r.width || root.clientWidth || 360;
      const h = r.height || root.clientHeight || 480;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.size = { w, h };
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    };
    resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(resize);
      this.ro.observe(root);
    } else {
      window.addEventListener('resize', resize);
      this.cleanups.push(() => window.removeEventListener('resize', resize));
    }

    this.host.session.setHint(() => { this.hintT = 2200; });
    this.updateHud();
    music.play('candy', { volume: 0.3 });
    this.stopLoop = fx.loop((dt) => this.frame(dt));
  }

  // ----- geometry (screen px) -----
  geom() {
    const { w, h } = this.size;
    const pw = Math.min(w, 520);
    return { pw, x0: (w - pw) / 2, s: pw / WORLD, bh: Math.min(34, Math.max(22, h * 0.045)), ground: h * 0.86 };
  }
  blockY(i, g = this.geom()) { return g.ground - (i + 1) * g.bh + this.cam; }

  drop() {
    const now = this.time;
    if (now - this.lastDrop < 90) return;
    this.lastDrop = now;
    this.started = true;
    const l = this.logic;
    const g = this.geom();
    const { music, fx } = this.host;
    const prevX = l.x;
    const r = l.drop();
    const px = g.x0 + prevX * g.s;
    if (r.type === 'miss') { this.onMiss(r, g); return; }
    const idx = l.height;
    this.pops.set(idx, 0);
    const bx = g.x0 + r.block.x * g.s;
    const by = this.blockY(idx, g);
    const mw = r.block.w * g.s;
    if (r.cut) {
      this.pieces.push({ x: g.x0 + r.cut.x * g.s, y: by, w: r.cut.w * g.s, vx: r.cut.side * 40, vy: -60, rot: 0, vr: r.cut.side * 2.5, color: COLORS[idx % COLORS.length], a: 1 });
    }
    if (r.type === 'perfect') {
      music.degree('bell', r.combo + 2, 'pentatonic', 60, { gain: 0.6, dur: 0.7 });
      this.parts.sparkles(bx, by, 10 + Math.min(14, r.combo * 2));
      this.parts.stars(bx, by, 6);
      this.rings.push({ x: bx, y: by + g.bh / 2, w: mw, t: 0 });
      fx.floatText(this.root, r.combo >= 3 ? `PERFECT x${r.combo}!` : 'PERFECT!', { x: bx, y: Math.max(70, by - 40), color: '#ffd43b', size: 26 });
      this.host.audio.sparkle?.();
    } else {
      music.degree('pluck', idx % 5, 'pentatonic', 55, { gain: 0.5 });
      this.parts.burst(px, by + g.bh / 2, { count: 6, speed: 120, size: 6 });
      this.shake.trigger(3, 120);
    }
    fx.floatText(this.root, '+' + r.points, { x: bx, y: Math.max(100, by - 8), size: 18, color: '#fff' });
    if (idx % 8 === 0) music.setTempo(Math.min(150, 100 + idx * 1.5));
    this.updateHud();
    if (l.best > this.reported) { this.reported = l.best; this.host.session.reportScore(l.best); }
    if (!this.won && l.height >= 30) { this.won = true; this.host.session.reportWin('Sky-high tower!'); }
  }

  onMiss(r, g) {
    const { music, fx } = this.host;
    // the old tower gently tumbles into confetti; a fresh one starts straight away
    const oldH = r.finalHeight;
    for (let i = 0; i <= oldH; i++) {
      const y = this.blockY(i, g);
      if (y < -g.bh || y > this.size.h + g.bh) continue;
      const bw = (i === 0 ? this.prevBase : this.prevWidths?.[i] ?? 20) * g.s;
      this.pieces.push({ x: g.x0 + (this.prevXs?.[i] ?? WORLD / 2) * g.s, y, w: bw, vx: (Math.random() - 0.5) * 120, vy: -120 - Math.random() * 80, rot: 0, vr: (Math.random() - 0.5) * 3, color: COLORS[i % COLORS.length], a: 1 });
    }
    this.parts.confetti(this.size.w / 2, this.size.h * 0.5, 50);
    this.shake.trigger(5, 250);
    music.degree('pad', 0, 'pentatonic', 48, { gain: 0.4, dur: 1.0 });
    music.setTempo(100);
    this.host.audio.wrong?.();
    fx.floatText(this.root, oldH >= 1 ? `Wheee! ${oldH} high!` : 'Wheee! Try again!', { x: this.size.w / 2, y: this.size.h * 0.35, size: 28, color: '#fff', ms: 1400 });
    this.pops.clear();
    this.rings.length = 0;
    this.updateHud();
  }

  updateHud() {
    const l = this.logic;
    this.scoreEl.textContent = `⭐ ${l.score}`;
    this.heightEl.textContent = `🏗️ ${l.height}`;
    this.bestEl.textContent = `🏆 ${l.best}`;
  }

  frame(dt) {
    this.time += dt;
    const l = this.logic;
    l.update(dt);
    this.parts.update(dt);
    this.shake.update(dt);
    if (this.hintT > 0) this.hintT -= dt;
    const g = this.geom();
    // remember widths/xs so a tumble can show the real tower
    this.prevXs = l.blocks.map((b) => b.x);
    this.prevWidths = l.blocks.map((b) => b.w);
    this.prevBase = l.blocks[0].w;
    // camera: keep the top of the tower around 45% of the screen
    const target = Math.max(0, (l.height + 1) * g.bh - this.size.h * 0.4);
    this.cam += (target - this.cam) * Math.min(1, dt / 220);
    for (const [k, v] of this.pops) { if (v > 450) this.pops.delete(k); else this.pops.set(k, v + dt); }
    for (let i = this.rings.length - 1; i >= 0; i--) { this.rings[i].t += dt; if (this.rings[i].t > 450) this.rings.splice(i, 1); }
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      const s = dt / 1000;
      p.vy += 900 * s; p.x += p.vx * s; p.y += p.vy * s; p.rot += p.vr * s;
      p.a -= s * 0.9;
      if (p.a <= 0 || p.y > this.size.h + 100) this.pieces.splice(i, 1);
    }
    this.draw(g);
  }

  roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  drawBlock(ctx, cx, y, w, bh, color, face) {
    this.roundRect(ctx, cx - w / 2, y, w, bh, 8);
    ctx.fillStyle = color; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    this.roundRect(ctx, cx - w / 2 + 3, y + 3, Math.max(0, w - 6), bh * 0.28, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 2;
    this.roundRect(ctx, cx - w / 2, y, w, bh, 8); ctx.stroke();
    if (face && w > 26) {
      ctx.fillStyle = '#333';
      const ey = y + bh * 0.58;
      ctx.beginPath(); ctx.arc(cx - w * 0.16, ey, 2.4, 0, Math.PI * 2); ctx.arc(cx + w * 0.16, ey, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#333'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx, ey + 1, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
  }

  draw(g) {
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this.size;
    const l = this.logic;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const [top, bot] = skyAt(l.height);
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, rgb(top)); grd.addColorStop(1, rgb(bot));
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(this.shake.x, this.shake.y);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // parallax deco: clouds low, stars high
    const high = l.height > 25;
    const deco = high ? '✨' : '☁️';
    ctx.font = `${high ? 22 : 54}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    for (let i = 0; i < 6; i++) {
      const px = ((i * 173 + this.time * (0.008 + i * 0.002)) % (w + 120)) - 60;
      const py = (((i * 211) % (h + 100)) + this.cam * 0.25) % (h + 100) - 50;
      ctx.fillStyle = '#000'; ctx.globalAlpha = 0.8;
      ctx.fillText(deco, px, py);
    }
    ctx.globalAlpha = 1;
    // ground
    const gy = g.ground + this.cam;
    if (gy < h + 40) {
      ctx.fillStyle = '#51cf66';
      ctx.fillRect(0, gy, w, h - gy + 40);
      ctx.fillStyle = '#3fae54';
      ctx.fillRect(0, gy, w, 6);
    }
    // tower with sway
    const sway = (i) => Math.sin(this.time / 650 - i * 0.22) * Math.min(5, i * 0.18);
    for (let i = 0; i < l.blocks.length; i++) {
      const y = this.blockY(i, g);
      if (y > h + g.bh || y < -g.bh) continue;
      const b = l.blocks[i];
      const pop = this.pops.get(i);
      let sy = 1;
      if (pop !== undefined) { const p = pop / 450; sy = 1 + Math.sin(p * Math.PI * 3) * (1 - p) * 0.18; }
      ctx.save();
      const cx = g.x0 + b.x * g.s + sway(i);
      ctx.translate(cx, y + g.bh);
      ctx.scale(1, Math.max(0.7, Math.min(1.3, sy)));
      this.drawBlock(ctx, 0, -g.bh, b.w * g.s, g.bh, COLORS[i % COLORS.length], true);
      ctx.restore();
    }
    // perfect rings
    for (const r of this.rings) {
      const p = r.t / 450;
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
      this.roundRect(ctx, r.x - r.w / 2 - p * 18, r.y - g.bh / 2 - p * 8, r.w + p * 36, g.bh + p * 16, 10);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // falling pieces
    for (const p of this.pieces) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.a);
      ctx.translate(p.x, p.y + g.bh / 2); ctx.rotate(p.rot);
      this.drawBlock(ctx, 0, -g.bh / 2, Math.max(4, p.w), g.bh, p.color, false);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // swinging block + hint line
    const topIdx = l.height;
    const topY = this.blockY(topIdx, g);
    const swingY = topY - g.bh * 2.6;
    const sx = g.x0 + l.x * g.s;
    if (this.hintT > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${0.5 + 0.4 * Math.sin(this.hintT / 80)})`;
      ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
      const tx = g.x0 + l.top.x * g.s + sway(topIdx);
      ctx.beginPath(); ctx.moveTo(tx, swingY); ctx.lineTo(tx, topY); ctx.stroke();
      ctx.setLineDash([]);
    }
    // rope
    ctx.strokeStyle = 'rgba(80,60,40,.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx, -10); ctx.lineTo(sx, swingY); ctx.stroke();
    this.drawBlock(ctx, sx, swingY, l.width * g.s, g.bh, COLORS[(topIdx + 1) % COLORS.length], true);
    this.parts.draw(ctx);
    ctx.restore();
    if (!this.started) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(this.time / 250);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 5;
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.strokeText('Tap to drop!', w / 2, h * 0.5);
      ctx.fillText('Tap to drop!', w / 2, h * 0.5);
      ctx.globalAlpha = 1;
    }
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
