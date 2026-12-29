// Lantern Match: swap-adjacent match-3 with glowing lanterns, cascades and pentatonic chimes. Logic in ./logic.js.
import manifest from './manifest.js';
import { LanternLogic, COLORS, HEX } from './logic.js';

const STEP_MS = 380;
const css = `
@keyframes lm-sway{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
@keyframes lm-glow{0%,100%{opacity:.9}50%{opacity:1}}
@keyframes lm-shim{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
`;

class LanternMatch {
  manifest = manifest;
  timers = new Set();
  listeners = [];

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.age = host.profile?.age ?? 6;
  }

  later(ms, fn) {
    const t = setTimeout(() => { this.timers.delete(t); if (!this.destroyed) fn(); }, ms);
    this.timers.add(t);
  }
  listen(target, ev, fn, opts) { target.addEventListener(ev, fn, opts); this.listeners.push([target, ev, fn, opts]); }

  mount() {
    const { host } = this;
    const { fx, music } = host;
    this.destroyed = false;
    this.logic = new LanternLogic(() => host.session.random(), this.age);
    this.parts = fx.particles({ cap: 150, gravity: 260 });
    this.cells = new Map(); // id -> {outer, inner, r, c}
    this.busy = false;
    this.selected = null; // [r,c]
    this.cursor = [0, 0];
    this.showCursor = false;
    this.suppressClick = false;
    this.drag = null;
    this.cs = 48; this.bw = 320; this.bh = 320;
    this.winReported = false;

    const c = this.container;
    c.innerHTML = '';
    c.style.position = c.style.position || 'relative';
    const root = (this.root = document.createElement('div'));
    root.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:radial-gradient(circle at 50% 20%,#4a2a7a,#1d1038 75%);font-family:system-ui,sans-serif;';
    const style = document.createElement('style');
    style.textContent = css;
    root.appendChild(style);

    // HUD (single non-wrapping row)
    const hud = document.createElement('div');
    hud.style.cssText = 'flex:none;display:flex;flex-wrap:nowrap;align-items:center;gap:6px;padding:6px 8px;box-sizing:border-box;color:#fff;';
    this.goalEl = document.createElement('div');
    this.goalEl.style.cssText = 'flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.12);border-radius:18px;padding:4px 10px;font:900 18px system-ui;';
    this.goalSwatch = this.makeLantern(0, null, 30);
    this.goalSwatch.outer.style.position = 'relative';
    this.goalText = document.createElement('span');
    this.goalBar = document.createElement('div');
    this.goalBar.style.cssText = 'flex:1 1 auto;min-width:20px;height:10px;border-radius:6px;background:rgba(255,255,255,.2);overflow:hidden;';
    this.goalFill = document.createElement('div');
    this.goalFill.style.cssText = 'height:100%;width:100%;transform-origin:left;transform:scaleX(0);background:#ffd43b;border-radius:6px;transition:transform .3s;';
    this.goalBar.appendChild(this.goalFill);
    this.goalEl.append(this.goalSwatch.outer, this.goalText, this.goalBar);
    this.levelEl = document.createElement('div');
    this.levelEl.style.cssText = 'flex:none;font:900 15px system-ui;text-align:center;line-height:1.1;';
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = 'flex:none;font:900 22px system-ui;min-width:56px;text-align:right;text-shadow:0 2px 0 rgba(0,0,0,.3);';
    this.shuffleBtn = document.createElement('button');
    this.shuffleBtn.type = 'button';
    this.shuffleBtn.textContent = '🔀';
    this.shuffleBtn.setAttribute('aria-label', 'Shuffle');
    this.shuffleBtn.style.cssText = 'flex:none;width:56px;height:56px;border:0;border-radius:18px;background:#a368f0;font-size:28px;box-shadow:0 6px 0 rgba(0,0,0,.25);cursor:pointer;';
    hud.append(this.goalEl, this.levelEl, this.scoreEl, this.shuffleBtn);
    root.appendChild(hud);

    // board area
    const area = (this.area = document.createElement('div'));
    area.style.cssText = 'flex:1 1 auto;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;';
    const board = (this.board = document.createElement('div'));
    board.style.cssText = 'position:relative;flex:none;border-radius:22px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 3px rgba(255,255,255,.12);touch-action:none;overflow:hidden;';
    this.cursorEl = document.createElement('div');
    this.cursorEl.style.cssText = 'position:absolute;left:0;top:0;border:4px solid #fff;border-radius:16px;pointer-events:none;display:none;box-sizing:border-box;z-index:5;';
    this.selEl = document.createElement('div');
    this.selEl.style.cssText = 'position:absolute;left:0;top:0;border:4px solid #ffd43b;border-radius:16px;pointer-events:none;display:none;box-sizing:border-box;z-index:4;';
    board.append(this.selEl, this.cursorEl);
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:8;';
    board.appendChild(this.canvas);
    area.appendChild(board);
    root.appendChild(area);
    c.appendChild(root);
    this.ctx = this.canvas.getContext?.('2d') || null;

    this.resize = () => {
      const n = this.logic.size;
      const aw = area.clientWidth || 360, ah = area.clientHeight || 480;
      const side = Math.max(160, Math.floor(Math.min(aw - 12, ah - 12, 640)));
      this.cs = Math.floor(side / n);
      this.bw = this.bh = this.cs * n;
      board.style.width = this.bw + 'px'; board.style.height = this.bh + 'px';
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.canvas.width = this.bw * dpr; this.canvas.height = this.bh * dpr;
      this.ctx?.setTransform?.(dpr, 0, 0, dpr, 0, 0);
      for (const cell of this.cells.values()) this.styleSize(cell);
      this.layoutAll();
      this.layoutMarks();
    };
    if (typeof ResizeObserver !== 'undefined') { this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(area); }
    else this.listen(window, 'resize', this.resize);

    this.buildBoard(this.logic.snapshot());
    this.resize();
    this.updateHud();

    // input
    this.listen(board, 'pointerdown', (e) => this.onDown(e));
    this.listen(board, 'pointermove', (e) => this.onMove(e));
    this.listen(board, 'pointerup', (e) => this.onUp(e));
    this.listen(board, 'pointercancel', () => { this.drag = null; });
    this.listen(board, 'click', (e) => this.onClick(e));
    this.listen(this.shuffleBtn, 'click', () => { if (!this.busy) this.doShuffle(); });
    this.listen(document, 'keydown', (e) => this.onKey(e));

    music.play('meadow', { volume: 0.35 });
    host.session.setHint(() => this.showHint());
    this.stopLoop = fx.loop((dt) => {
      this.parts.update(dt);
      const ctx = this.ctx;
      if (ctx) {
        ctx.clearRect(0, 0, this.bw, this.bh);
        if (this.parts.count) this.parts.draw(ctx);
      }
    });
  }

  // ---- lantern DOM ----
  makeLantern(color, special, size) {
    const outer = document.createElement('div');
    outer.style.cssText = 'position:absolute;left:0;top:0;will-change:transform;';
    const inner = document.createElement('div');
    inner.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transition:transform .25s,opacity .25s;';
    const sway = document.createElement('div');
    sway.style.cssText = 'position:relative;width:76%;height:84%;transform-origin:50% 0;animation:lm-sway 2.8s ease-in-out infinite;animation-delay:' + ((Math.random() * -2.8).toFixed(2)) + 's;';
    const hex = special === 'rainbow' ? null : HEX[COLORS[color]] || '#fff';
    const body = document.createElement('div');
    body.style.cssText = 'position:absolute;left:4%;right:4%;top:12%;bottom:14%;border-radius:42%;border:2px solid rgba(255,255,255,.55);display:flex;align-items:center;justify-content:center;font-size:' + Math.round(size * 0.4) + 'px;color:#fff;text-shadow:0 0 6px #fff;box-sizing:border-box;animation:lm-glow 2.2s ease-in-out infinite;' +
      (hex ? `background:radial-gradient(circle at 50% 40%,#fff8 0%,${hex} 60%,${hex}cc 100%);box-shadow:0 0 10px ${hex}aa;` : 'background:conic-gradient(#ff5d73,#ffd43b,#51cf66,#4dabf7,#a368f0,#ff5d73);box-shadow:0 0 12px #fff8;');
    if (special === 'line') body.textContent = '✦';
    if (special === 'rainbow') { body.textContent = '★'; body.style.animation = 'lm-shim 1s ease-in-out infinite'; }
    const capT = document.createElement('div');
    capT.style.cssText = 'position:absolute;left:28%;right:28%;top:3%;height:12%;border-radius:4px;background:#8a5a2b;';
    const capB = document.createElement('div');
    capB.style.cssText = 'position:absolute;left:28%;right:28%;bottom:8%;height:8%;border-radius:4px;background:#8a5a2b;';
    const tassel = document.createElement('div');
    tassel.style.cssText = 'position:absolute;left:46%;right:46%;bottom:0;height:10%;border-radius:2px;background:#ffd43b;';
    sway.append(capT, body, capB, tassel);
    inner.appendChild(sway);
    outer.appendChild(inner);
    return { outer, inner, body };
  }
  styleSize(cell) { cell.outer.style.width = cell.outer.style.height = this.cs + 'px'; }
  buildBoard(snap) {
    snap.forEach((row, r) => row.forEach((d, c) => this.addCell(d, r, c, null)));
  }
  addCell(d, r, c, fromRow) {
    const l = this.makeLantern(d.color, d.special, this.cs);
    const cell = { ...l, id: d.id, r, c, special: d.special, color: d.color };
    this.styleSize(cell);
    cell.outer.dataset.r = r; cell.outer.dataset.c = c;
    cell.outer.setAttribute('role', 'button');
    cell.outer.setAttribute('aria-label', 'lantern');
    this.board.appendChild(cell.outer);
    this.cells.set(d.id, cell);
    if (fromRow != null) {
      cell.outer.style.transition = 'none';
      this.place(cell, fromRow, c);
      void cell.outer.offsetWidth;
    }
    cell.outer.style.transition = 'transform .32s cubic-bezier(.3,1.3,.5,1)';
    this.place(cell, r, c);
    return cell;
  }
  place(cell, r, c) {
    cell.r = r; cell.c = c;
    cell.outer.dataset.r = r; cell.outer.dataset.c = c;
    cell.outer.style.transform = `translate(${c * this.cs}px,${r * this.cs}px)`;
  }
  layoutAll() {
    for (const cell of this.cells.values()) {
      const t = cell.outer.style.transition;
      cell.outer.style.transition = 'none';
      this.place(cell, cell.r, cell.c);
      void cell.outer.offsetWidth;
      cell.outer.style.transition = t || 'transform .32s cubic-bezier(.3,1.3,.5,1)';
    }
  }
  layoutMarks() {
    for (const el of [this.cursorEl, this.selEl]) { el.style.width = el.style.height = this.cs + 'px'; }
    if (this.showCursor) this.moveMark(this.cursorEl, this.cursor);
    if (this.selected) this.moveMark(this.selEl, this.selected);
  }
  moveMark(el, rc) { el.style.display = 'block'; el.style.transform = `translate(${rc[1] * this.cs}px,${rc[0] * this.cs}px)`; }
  cellAt(r, c) { return [...this.cells.values()].find((x) => x.r === r && x.c === c) || null; }

  // ---- HUD ----
  updateHud() {
    const L = this.logic;
    const hex = HEX[COLORS[L.goal.color]];
    const body = this.goalSwatch.body;
    body.style.background = `radial-gradient(circle at 50% 40%,#fff8 0%,${hex} 60%,${hex}cc 100%)`;
    body.style.boxShadow = `0 0 10px ${hex}aa`;
    this.goalText.textContent = `${Math.min(L.collected, L.goal.need)}/${L.goal.need}`;
    this.goalFill.style.transform = `scaleX(${Math.min(1, L.collected / L.goal.need)})`;
    this.levelEl.textContent = '⭐ ' + L.level;
    this.scoreEl.textContent = String(L.score);
  }

  // ---- input ----
  boardCell(e) {
    const rect = this.board.getBoundingClientRect();
    const sx = rect.width ? this.bw / rect.width : 1;
    const x = (e.clientX - rect.left) * sx, y = (e.clientY - rect.top) * sx;
    const c = Math.floor(x / this.cs), r = Math.floor(y / this.cs);
    if (r < 0 || c < 0 || r >= this.logic.size || c >= this.logic.size) return null;
    return [r, c, x, y];
  }
  onDown(e) {
    if (this.busy || this.destroyed) return;
    const p = this.boardCell(e);
    if (!p) return;
    e.preventDefault?.();
    try { this.board.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
    this.drag = { r: p[0], c: p[1], x: p[2], y: p[3], done: false, moved: false };
  }
  onMove(e) {
    const d = this.drag;
    if (!d || d.done || this.busy) return;
    const p = this.boardCell({ clientX: e.clientX, clientY: e.clientY });
    const rect = this.board.getBoundingClientRect();
    const sx = rect.width ? this.bw / rect.width : 1;
    const x = (e.clientX - rect.left) * sx, y = (e.clientY - rect.top) * sx;
    const dx = x - d.x, dy = y - d.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < this.cs * 0.4) return;
    d.done = d.moved = true;
    this.suppressClick = true;
    let r2 = d.r, c2 = d.c;
    if (Math.abs(dx) > Math.abs(dy)) c2 += dx > 0 ? 1 : -1; else r2 += dy > 0 ? 1 : -1;
    void p;
    this.deselect();
    this.trySwap(d.r, d.c, r2, c2);
  }
  onUp() { this.drag = null; }
  onClick(e) {
    if (this.suppressClick) { this.suppressClick = false; return; }
    if (this.busy || this.destroyed) return;
    let r, c;
    const el = e.target?.closest?.('[data-r]');
    if (el) { r = +el.dataset.r; c = +el.dataset.c; }
    else { const p = this.boardCell(e); if (!p) return; r = p[0]; c = p[1]; }
    this.showCursor = false; this.cursorEl.style.display = 'none';
    this.tap(r, c);
  }
  tap(r, c) {
    const s = this.selected;
    if (!s) { this.select(r, c); return; }
    if (s[0] === r && s[1] === c) { this.deselect(); return; }
    if (Math.abs(s[0] - r) + Math.abs(s[1] - c) === 1) { this.deselect(); this.trySwap(s[0], s[1], r, c); return; }
    this.select(r, c);
  }
  select(r, c) {
    this.selected = [r, c];
    this.moveMark(this.selEl, this.selected);
    const cell = this.cellAt(r, c);
    if (cell) this.host.fx.pop(cell.inner, 250);
    this.host.music.degree('pluck', (r + c) % 5, 'pentatonic', 72, { gain: 0.3 });
  }
  deselect() { this.selected = null; this.selEl.style.display = 'none'; }
  onKey(e) {
    if (this.destroyed) return;
    const k = e.key;
    const dirs = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
    const n = this.logic.size;
    if (dirs[k]) {
      e.preventDefault?.();
      if (this.busy) return;
      const [dr, dc] = dirs[k];
      this.showCursor = true;
      if (this.selected) {
        const [r, c] = this.selected;
        this.deselect();
        this.cursor = [Math.min(n - 1, Math.max(0, r + dr)), Math.min(n - 1, Math.max(0, c + dc))];
        this.moveMark(this.cursorEl, this.cursor);
        this.trySwap(r, c, r + dr, c + dc);
      } else {
        this.cursor = [Math.min(n - 1, Math.max(0, this.cursor[0] + dr)), Math.min(n - 1, Math.max(0, this.cursor[1] + dc))];
        this.moveMark(this.cursorEl, this.cursor);
      }
    } else if (k === ' ' || k === 'Enter') {
      e.preventDefault?.();
      if (this.busy) return;
      this.showCursor = true;
      this.moveMark(this.cursorEl, this.cursor);
      if (this.selected) this.deselect(); else this.select(this.cursor[0], this.cursor[1]);
    } else if (k === 's' || k === 'S') { if (!this.busy) this.doShuffle(); }
  }

  // ---- gameplay animation ----
  trySwap(r1, c1, r2, c2) {
    const L = this.logic;
    if (this.busy || !L.inb(r1, c1) || !L.inb(r2, c2)) return;
    const a = this.cellAt(r1, c1), b = this.cellAt(r2, c2);
    if (!a || !b) return;
    const { audio } = this.host;
    this.hintCells?.forEach((x) => x.inner.getAnimations?.().forEach((an) => an.cancel()));
    const res = L.swap(r1, c1, r2, c2);
    this.busy = true;
    // slide swap
    this.place(a, r2, c2); this.place(b, r1, c1);
    if (!res.ok) {
      audio.wrong?.();
      this.later(180, () => { this.place(a, r1, c1); this.place(b, r2, c2); this.later(260, () => { this.busy = false; }); });
      return;
    }
    this.later(220, () => this.playSteps(res, 0));
  }

  playSteps(res, i) {
    if (this.destroyed) return;
    const { music, fx } = this.host;
    if (i >= res.steps.length) { this.finishMove(res); return; }
    const st = res.steps[i];
    // chime rising with cascade depth
    const base = Math.min(st.depth - 1, 5) * 2;
    st.cleared.slice(0, 4).forEach((_, k) => {
      this.later(k * 70, () => music.degree('bell', base + k, 'pentatonic', 72, { gain: 0.5 }));
    });
    if (st.created.length) this.later(260, () => music.note('sparkle', music.scale('pentatonic', base + 7, 72), { gain: 0.4 }));
    for (const cl of st.cleared) {
      const cell = this.cells.get(cl.id);
      if (!cell) continue;
      cell.inner.style.transform = 'scale(1.5)';
      cell.inner.style.opacity = '0';
      const hex = cl.color != null ? HEX[COLORS[cl.color]] : '#ffffff';
      this.parts.burst(cl.c * this.cs + this.cs / 2, cl.r * this.cs + this.cs / 2, { count: 7, colors: [hex, '#fff3a0'], speed: 150, size: 7, life: 0.55, gravity: 120 });
    }
    if (st.depth >= 3) { fx.pop(this.scoreEl, 300); }
    this.later(260, () => {
      for (const cl of st.cleared) {
        const cell = this.cells.get(cl.id);
        if (cell) { cell.outer.remove(); this.cells.delete(cl.id); }
      }
      // special lanterns created: restyle in place
      for (const cr of st.created) {
        const old = this.cells.get(cr.id);
        if (old) {
          old.outer.remove(); this.cells.delete(cr.id);
          const d = st.after.flat().find((x) => x.id === cr.id);
          const cell = this.addCell(d || { id: cr.id, color: 0, special: cr.special }, cr.r, cr.c, null);
          this.parts.sparkles(cr.c * this.cs + this.cs / 2, cr.r * this.cs + this.cs / 2, 10);
          fx.pop(cell.inner, 450);
        }
      }
      this.syncSnapshot(st.after);
      this.updateScoreLive(res, i);
      this.later(STEP_MS - 260 + 60, () => this.playSteps(res, i + 1));
    });
  }
  updateScoreLive() { this.updateHud(); }

  syncSnapshot(snap) {
    const n = snap.length;
    const seen = new Set();
    // count new per column to stack them above the board
    const newPerCol = Array(n).fill(0);
    for (let c = 0; c < n; c++) for (let r = 0; r < n; r++) if (!this.cells.has(snap[r][c].id)) newPerCol[c]++;
    const idx = Array(n).fill(0);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const d = snap[r][c];
        seen.add(d.id);
        const cell = this.cells.get(d.id);
        if (cell) this.place(cell, r, c);
        else { const k = idx[c]++; this.addCell(d, r, c, -(newPerCol[c] - k)); }
      }
    }
    for (const [id, cell] of [...this.cells]) if (!seen.has(id)) { cell.outer.remove(); this.cells.delete(id); }
  }

  finishMove(res) {
    const { session, fx } = this.host;
    this.updateHud();
    session.reportScore(this.logic.starScore);
    const cx = this.bw / 2;
    if (res.steps.length >= 2) {
      fx.floatText(this.board, res.steps.length + 'x ✨', { x: cx, y: this.bh * 0.45, size: 34, color: '#ffd43b' });
    }
    if (res.goalDone) {
      session.cheer();
      this.parts.confetti(cx, this.bh * 0.5, 40);
      this.host.music.degree('bell', 9, 'pentatonic', 72);
      if (this.logic.level > 3 && !this.winReported) { this.winReported = true; session.reportWin?.('Lantern festival!'); }
    }
    if (res.shuffled) {
      this.later(250, () => this.animateShuffle(true));
    } else this.busy = false;
  }

  animateShuffle(auto) {
    this.busy = true;
    const snap = this.logic.snapshot();
    this.host.audio.sparkle?.();
    for (const cell of this.cells.values()) { cell.inner.style.transform = 'scale(.6) rotate(20deg)'; }
    this.later(220, () => {
      snap.forEach((row, r) => row.forEach((d, c) => { const cell = this.cells.get(d.id); if (cell) { this.place(cell, r, c); cell.inner.style.transform = ''; } }));
      this.parts.sparkles(this.bw / 2, this.bh / 2, 20);
      if (auto) this.host.fx.floatText(this.board, '✨', { x: this.bw / 2, y: this.bh / 2, size: 44 });
      this.later(400, () => { this.busy = false; this.hintCells = null; });
    });
  }
  doShuffle() {
    this.deselect();
    this.logic.shuffle();
    this.animateShuffle(false);
  }

  showHint() {
    if (this.busy) return;
    const h = this.logic.hint();
    if (!h) return;
    const cells = [this.cellAt(...h.a), this.cellAt(...h.b)].filter(Boolean);
    this.hintCells = cells;
    for (const cell of cells) {
      cell.inner.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 500, iterations: 4, easing: 'ease-in-out' });
    }
    this.parts.sparkles(h.a[1] * this.cs + this.cs / 2, h.a[0] * this.cs + this.cs / 2, 6);
  }

  destroy() {
    this.destroyed = true;
    this.stopLoop?.();
    this.ro?.disconnect();
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    for (const [t, ev, fn, o] of this.listeners) t.removeEventListener(ev, fn, o);
    this.listeners = [];
    this.cells?.clear();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new LanternMatch() };
