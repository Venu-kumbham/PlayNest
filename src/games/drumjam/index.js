// Drum Jam: animal drum pads, multitouch, loop recorder, backing groove. Logic in ./logic.js.
import manifest from './manifest.js';
import { DrumLogic, PADS, KEY_TO_PAD, padsForAge } from './logic.js';

const CSS = `
.dj-stage{position:absolute;inset:0;display:flex;flex-direction:column;gap:2vmin;padding:2vmin;box-sizing:border-box;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;
 background:linear-gradient(160deg,#2b1d5c,#5b2a86 55%,#c2417c);font-family:system-ui,sans-serif;color:#fff}
.dj-bar{display:flex;align-items:center;justify-content:center;gap:12px;flex:none;min-height:64px;flex-wrap:wrap}
.dj-btn{min-width:56px;min-height:56px;border:0;border-radius:20px;font:800 22px system-ui;color:#fff;background:#4dabf7;box-shadow:0 6px 0 rgba(0,0,0,.25);cursor:pointer;touch-action:none;padding:0 16px;display:flex;align-items:center;justify-content:center;gap:8px}
.dj-btn:active{transform:translateY(3px);box-shadow:0 3px 0 rgba(0,0,0,.25)}
.dj-rec{position:relative;width:76px;height:76px;border-radius:50%;padding:0;background:#ff4d6d;font-size:34px}
.dj-rec.on{animation:dj-rec .6s ease-in-out infinite}
.dj-ring{position:absolute;inset:-6px;width:calc(100% + 12px);height:calc(100% + 12px);transform:rotate(-90deg);pointer-events:none}
.dj-grid{flex:1 1 auto;min-height:0;display:grid;gap:2vmin;position:relative;z-index:1}
.dj-pad{position:relative;border:0;border-radius:28px;display:flex;align-items:center;justify-content:center;touch-action:none;cursor:pointer;color:#fff;box-shadow:0 8px 0 rgba(0,0,0,.28);
 transition:box-shadow .12s,filter .12s;min-width:56px;min-height:56px;padding:0;overflow:hidden}
.dj-pad span{font-size:min(15vw,17vh,92px);line-height:1;pointer-events:none;display:block;animation:dj-bob 1.6s ease-in-out infinite;will-change:transform}
.dj-pad small{position:absolute;left:8px;bottom:4px;font:800 13px system-ui;opacity:.75;pointer-events:none}
.dj-pad.lit{filter:brightness(1.35) saturate(1.2);box-shadow:0 2px 0 rgba(0,0,0,.28),0 0 28px 6px rgba(255,255,255,.6)}
.dj-tempo{display:flex;align-items:center;gap:8px;font-size:28px}
.dj-tempo input{width:min(40vw,240px);height:40px;accent-color:#ffd43b}
.dj-dot{width:16px;height:16px;border-radius:50%;background:#ffd43b;opacity:.35}
@keyframes dj-bob{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-6%) rotate(3deg)}}
@keyframes dj-rec{0%,100%{transform:scale(1)}50%{transform:scale(1.1)}}
`;

class DrumJam {
  manifest = manifest;
  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.age = host.profile?.age ?? 6;
  }

  mount() {
    const { host } = this;
    const { fx, music } = host;
    this.logic = new DrumLogic({ age: this.age, bpm: this.age <= 4 ? 90 : 100 });
    this.padIds = padsForAge(this.age);
    this.cheeredEight = false;
    this.W = 360; this.H = 480;
    this.parts = fx.particles({ cap: 150, gravity: 300 });
    this.levels = new Array(16).fill(0);
    this.padEls = new Map();
    this.lastStep = -1;
    this.listeners = [];

    const c = this.container;
    c.innerHTML = '';
    c.style.position = c.style.position || 'relative';
    const style = document.createElement('style');
    style.textContent = CSS;
    c.appendChild(style);

    const stage = (this.stage = document.createElement('div'));
    stage.className = 'dj-stage';

    // control bar
    const bar = document.createElement('div');
    bar.className = 'dj-bar';
    this.rec = document.createElement('button');
    this.rec.className = 'dj-btn dj-rec';
    this.rec.setAttribute('aria-label', 'Record');
    this.rec.textContent = '⏺';
    this.ringSvg = this.makeRing();
    this.rec.appendChild(this.ringSvg.svg);
    this.rec.addEventListener('pointerdown', (e) => { e.preventDefault(); this.toggleRecord(); });
    this.clearBtn = document.createElement('button');
    this.clearBtn.className = 'dj-btn';
    this.clearBtn.style.background = '#ffa94d';
    this.clearBtn.textContent = '🗑';
    this.clearBtn.setAttribute('aria-label', 'Clear loop');
    this.clearBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); this.clearLoop(); });
    this.dot = document.createElement('div');
    this.dot.className = 'dj-dot';
    bar.append(this.rec, this.clearBtn, this.dot);
    if (this.age >= 8) {
      const t = document.createElement('div');
      t.className = 'dj-tempo';
      const slider = (this.slider = document.createElement('input'));
      slider.type = 'range'; slider.min = '60'; slider.max = '160'; slider.value = String(this.logic.bpm);
      slider.setAttribute('aria-label', 'Tempo');
      slider.addEventListener('input', () => this.setTempo(+slider.value));
      t.append('🐢', slider, '🐰');
      bar.appendChild(t);
    }
    stage.appendChild(bar);

    // pads
    const n = this.padIds.length;
    const grid = document.createElement('div');
    grid.className = 'dj-grid';
    grid.style.gridTemplateColumns = n === 4 ? 'repeat(2,1fr)' : 'repeat(4,1fr)';
    grid.style.gridTemplateRows = n === 4 ? 'repeat(2,1fr)' : 'repeat(2,1fr)';
    this.padIds.forEach((id, i) => {
      const p = PADS[id];
      const b = document.createElement('button');
      b.className = 'dj-pad';
      b.style.background = `linear-gradient(${p.color},${p.color}cc)`;
      b.setAttribute('aria-label', p.name);
      const sp = document.createElement('span');
      sp.textContent = p.emoji;
      sp.style.animationDelay = `${(i % 4) * -0.4}s`;
      b.appendChild(sp);
      const hint = document.createElement('small');
      hint.textContent = p.key.toUpperCase();
      b.appendChild(hint);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.hitPad(id, true); });
      grid.appendChild(b);
      this.padEls.set(id, { el: b, sp });
    });
    stage.appendChild(grid);

    // overlay canvas: visualizer + particles
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5;';
    stage.appendChild(this.canvas);
    c.appendChild(stage);
    this.ctx = this.canvas.getContext?.('2d') || null;

    // resize
    this.resize = () => {
      const w = stage.clientWidth || 360, h = stage.clientHeight || 480;
      this.W = w; this.H = h;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
      this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(this.resize);
      this.ro.observe(stage);
    } else {
      window.addEventListener('resize', this.resize);
      this.listeners.push([window, 'resize', this.resize]);
    }

    // keyboard
    this.onKey = (e) => {
      if (e.repeat) return;
      const k = (e.key || '').toLowerCase();
      if (k === ' ') { e.preventDefault?.(); this.toggleRecord(); return; }
      const id = KEY_TO_PAD[k];
      if (id != null && this.padEls.has(id)) this.hitPad(id, true);
    };
    document.addEventListener('keydown', this.onKey);
    this.listeners.push([document, 'keydown', this.onKey]);

    music.play('candy', { bpm: this.logic.bpm, volume: 0.35 });
    host.session.setHint(() => this.hint());
    this.stopLoop = fx.loop((dt) => this.frame(dt));
  }

  makeRing() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('class', 'dj-ring');
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', '50'); c.setAttribute('cy', '50'); c.setAttribute('r', '46');
    c.setAttribute('fill', 'none'); c.setAttribute('stroke', '#ffd43b'); c.setAttribute('stroke-width', '6');
    c.setAttribute('stroke-linecap', 'round');
    const len = 2 * Math.PI * 46;
    c.setAttribute('stroke-dasharray', String(len));
    c.setAttribute('stroke-dashoffset', String(len));
    svg.appendChild(c);
    return { svg, c, len };
  }

  setTempo(b) {
    this.logic.setBpm(b);
    this.host.music.setTempo(this.logic.bpm);
  }

  hint() {
    const id = this.padIds.find((i) => !this.logic.used.has(i)) ?? this.padIds[0];
    const e = this.padEls.get(id);
    this.host.fx.pulse(e.el, 400, 3);
    this.light(id);
  }

  sound(id) {
    const p = PADS[id];
    const detune = p.freq ? p.freq : 0;
    this.host.music.note(p.inst, detune, { gain: p.gain, dur: p.dur });
  }

  light(id) {
    const e = this.padEls.get(id);
    if (!e) return;
    e.el.classList.add('lit');
    clearTimeout(e.t);
    e.t = setTimeout(() => e.el.classList.remove('lit'), 140);
    this.timers.add(e.t);
  }

  /** pad hit from the player (live=true) or loop playback. */
  hitPad(id, live) {
    const e = this.padEls.get(id);
    if (!e) return;
    const { fx } = this.host;
    this.sound(id);
    this.light(id);
    fx.squash(e.el, 260);
    fx.wobble(e.sp, 420);
    const r = e.el.getBoundingClientRect();
    const sr = this.stage.getBoundingClientRect();
    const x = (r.width ? r.left + r.width / 2 : this.W / 2) - sr.left;
    const y = (r.height ? r.top + r.height / 2 : this.H / 2) - sr.top;
    const col = [PADS[id].color, '#fff', '#ffd43b'];
    this.parts.burst(x, y, { count: live ? 16 : 8, colors: col, speed: live ? 260 : 170, size: 9, life: 0.7 });
    if (live) this.parts.sparkles(x, y, 6);
    // visualizer bump
    const base = Math.floor((id / 8) * 14);
    for (let k = 0; k < 3; k++) this.levels[Math.min(15, base + k)] = Math.min(1, this.levels[Math.min(15, base + k)] + (live ? 0.9 : 0.6));
    if (live) {
      const captured = this.logic.hit(id);
      if (captured) fx.floatText(this.stage, '●', { x, y: y - 30, color: '#ff4d6d', size: 22, ms: 500, rise: 30 });
      if (!this.cheeredEight && this.padIds.every((i) => this.logic.used.has(i))) {
        this.cheeredEight = true;
        this.host.session.cheer();
        this.parts.confetti(this.W / 2, this.H / 2, 40);
      }
      this.host.session.reportScore(this.logic.score);
    }
  }

  toggleRecord() {
    const L = this.logic;
    const { fx } = this.host;
    fx.pop(this.rec, 300);
    if (L.recording) {
      const got = L.stopRecord();
      if (got) this.onLoopMade();
    } else L.startRecord();
    this.rec.classList.toggle('on', L.recording);
    this.rec.firstChild.textContent = L.recording ? '⏹' : '⏺';
  }

  onLoopMade() {
    const L = this.logic;
    if (!L.firstLoopDone) {
      L.firstLoopDone = true;
      this.host.session.reportWin('You made a loop!');
      this.host.session.cheer();
      this.parts.confetti(this.W / 2, this.H * 0.4, 60);
    }
    this.host.session.reportScore(L.score);
  }

  clearLoop() {
    this.logic.clear();
    this.rec.classList.remove('on');
    this.rec.firstChild.textContent = '⏺';
    this.host.fx.shakeEl(this.clearBtn, 6, 250);
  }

  frame(dt) {
    const L = this.logic;
    const out = L.update(dt);
    for (const id of out.play) if (this.padEls.has(id)) this.hitPad(id, false);
    if (out.finished) {
      this.rec.classList.remove('on');
      this.rec.firstChild.textContent = '⏺';
      this.onLoopMade();
    }
    // beat dot + ring
    if (L.running) {
      const s = L.step;
      if (s !== this.lastStep && s % 4 === 0) {
        this.host.fx.pop(this.dot, 200);
        this.dot.style.opacity = '1';
        this.parts.sparkles(this.W - 30, 36, 2);
      }
      this.lastStep = s;
    } else this.dot.style.opacity = '.35';
    const { c, len } = this.ringSvg;
    c.setAttribute('stroke-dashoffset', String(len * (1 - (L.running ? L.fraction : 0))));
    this.draw(dt);
  }

  draw(dt) {
    this.parts.update(dt);
    for (let i = 0; i < 16; i++) this.levels[i] = Math.max(0, this.levels[i] - dt / 500);
    const ctx = this.ctx;
    if (!ctx) return;
    const W = this.W, H = this.H;
    ctx.clearRect(0, 0, W, H);
    const bw = W / 16;
    for (let i = 0; i < 16; i++) {
      const h = (0.05 + this.levels[i]) * H * 0.35;
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = `hsl(${(i * 22 + 300) % 360},90%,65%)`;
      ctx.fillRect(i * bw + 3, H - h, bw - 6, h);
    }
    ctx.globalAlpha = 1;
    this.parts.draw(ctx);
  }

  destroy() {
    this.stopLoop?.();
    this.ro?.disconnect();
    for (const [t, ev, fn] of this.listeners || []) t.removeEventListener(ev, fn);
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.host?.music.stop({ fade: 0.3 });
    if (this.container) this.container.innerHTML = '';
  }

  timers = new Set();
}

export default { manifest, create: () => new DrumJam() };
