// Sticker Scene: drag animated emoji stickers onto a musical scene. Logic in ./logic.js.
import manifest from './manifest.js';
import { StickerLogic, SCENES, sceneById, MAX_PHOTOS } from './logic.js';

const css = `
@keyframes ss-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-9%)}}
@keyframes ss-spin{to{transform:rotate(360deg)}}
@keyframes ss-wiggle{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(12deg)}}
@keyframes ss-twinkle{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.18);opacity:.72}}
@keyframes ss-dance{0%{transform:translateY(0) rotate(0) scale(1)}20%{transform:translateY(-26%) rotate(-18deg) scale(1.15)}40%{transform:translateY(0) rotate(0) scale(.92,1.08)}60%{transform:translateY(-26%) rotate(18deg) scale(1.15)}80%{transform:translateY(0) rotate(0) scale(.92,1.08)}100%{transform:translateY(0) rotate(0) scale(1)}}
@keyframes ss-drift{from{transform:translateX(-20vw)}to{transform:translateX(120vw)}}
@keyframes ss-rise{from{transform:translateY(0);opacity:.8}to{transform:translateY(-90vh);opacity:.2}}
@keyframes ss-tw{0%,100%{opacity:.3;transform:scale(.8)}50%{opacity:1;transform:scale(1.2)}}
@keyframes ss-fall{from{transform:translateY(-10vh) rotate(0)}to{transform:translateY(110vh) rotate(360deg)}}
`;
const btn = 'flex:0 1 48px;min-width:44px;width:48px;height:48px;border:0;border-radius:18px;font-size:26px;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,.2);background:#fff;padding:0;';

class StickerScene {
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
    const { fx } = host;
    this.destroyed = false;
    this.logic = new StickerLogic(() => host.session.random(), this.age);
    this.parts = fx.particles({ cap: 150, gravity: 0 });
    this.els = new Map(); // item id -> {outer, inner}
    this.sw = 360; this.sh = 400;
    this.trayIndex = 0; this.showKeyCursor = false;
    this.suppressClick = false;
    this.ghost = null; this.drag = null;

    const c = this.container;
    c.innerHTML = '';
    c.style.position = c.style.position || 'relative';
    const root = (this.root = document.createElement('div'));
    root.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#fff8e7;font-family:system-ui,sans-serif;';
    const style = document.createElement('style');
    style.textContent = css;
    root.appendChild(style);

    // top bar: 4 scenes, camera, gallery (one non-wrapping row)
    const bar = document.createElement('div');
    bar.style.cssText = 'flex:none;display:flex;flex-wrap:nowrap;gap:3px;justify-content:center;align-items:center;padding:4px;box-sizing:border-box;background:rgba(255,255,255,.85);';
    this.sceneBtns = SCENES.map((s, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = s.icon; b.setAttribute('aria-label', s.name);
      b.style.cssText = btn;
      this.listen(b, 'click', () => this.setScene(s.id));
      bar.appendChild(b);
      return b;
    });
    const spacer = document.createElement('div'); spacer.style.cssText = 'flex:1 1 0;min-width:0;';
    bar.appendChild(spacer);
    this.camBtn = document.createElement('button');
    this.camBtn.type = 'button'; this.camBtn.textContent = '📸'; this.camBtn.setAttribute('aria-label', 'Take a photo');
    this.camBtn.style.cssText = btn + 'background:#ffd43b;';
    this.galBtn = document.createElement('button');
    this.galBtn.type = 'button'; this.galBtn.textContent = '🖼️'; this.galBtn.setAttribute('aria-label', 'Photos');
    this.galBtn.style.cssText = btn + 'background:#a5d8ff;';
    bar.append(this.camBtn, this.galBtn);
    root.appendChild(bar);
    this.listen(this.camBtn, 'click', () => this.takePhoto());
    this.listen(this.galBtn, 'click', () => this.toggleGallery());

    // scene
    const scene = (this.scene = document.createElement('div'));
    scene.style.cssText = 'flex:1 1 auto;min-height:0;position:relative;overflow:hidden;touch-action:none;';
    this.decor = document.createElement('div');
    this.decor.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;';
    this.layer = document.createElement('div');
    this.layer.style.cssText = 'position:absolute;inset:0;';
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:50;';
    this.bin = document.createElement('div');
    this.bin.textContent = '🗑️';
    this.bin.setAttribute('aria-label', 'Bin');
    this.bin.style.cssText = 'position:absolute;right:8px;bottom:8px;width:84px;height:84px;border-radius:24px;background:rgba(255,255,255,.75);display:none;align-items:center;justify-content:center;font-size:44px;z-index:40;box-shadow:0 6px 0 rgba(0,0,0,.18);transition:transform .15s;pointer-events:none;';
    this.flash = document.createElement('div');
    this.flash.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:60;';
    scene.append(this.decor, this.layer, this.canvas, this.bin, this.flash);
    root.appendChild(scene);

    // tray (wraps; never needs touch scrolling so drags are free)
    this.tray = document.createElement('div');
    this.tray.style.cssText = 'flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:6px;padding:8px 6px calc(8px + env(safe-area-inset-bottom,0px));box-sizing:border-box;background:rgba(255,255,255,.9);box-shadow:0 -4px 0 rgba(0,0,0,.08);';
    root.appendChild(this.tray);

    // gallery overlay
    this.gallery = document.createElement('div');
    this.gallery.style.cssText = 'position:absolute;inset:0;z-index:80;background:rgba(40,30,70,.88);display:none;flex-direction:column;align-items:center;padding:10px;box-sizing:border-box;';
    root.appendChild(this.gallery);
    c.appendChild(root);
    this.ctx = this.canvas.getContext?.('2d') || null;

    this.resize = () => {
      this.sw = this.scene.clientWidth || 360;
      this.sh = this.scene.clientHeight || 400;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.canvas.width = this.sw * dpr; this.canvas.height = this.sh * dpr;
      this.ctx?.setTransform?.(dpr, 0, 0, dpr, 0, 0);
      this.layoutItems();
    };
    if (typeof ResizeObserver !== 'undefined') { this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(scene); }
    else this.listen(window, 'resize', this.resize);

    this.listen(document, 'keydown', (e) => this.onKey(e));
    this.listen(document, 'pointermove', (e) => this.onDocMove(e));
    this.listen(document, 'pointerup', (e) => this.onDocUp(e));
    this.listen(document, 'pointercancel', () => this.cancelDrag());

    this.applyScene(true);
    this.resize();

    Promise.resolve(host.storage?.load?.('gallery')).then((data) => {
      if (this.destroyed) return;
      this.logic.restoreGallery(data);
    }).catch(() => {});

    host.session.setHint(() => this.hint());
    this.stopLoop = fx.loop((dt) => {
      this.parts.update(dt);
      const ctx = this.ctx;
      if (ctx) { ctx.clearRect(0, 0, this.sw, this.sh); if (this.parts.count) this.parts.draw(ctx); }
    });
  }

  get stickerSize() { return Math.round(Math.max(56, Math.min(96, Math.min(this.sw, this.sh) * 0.18))); }

  // ---- scene ----
  setScene(id) {
    if (!this.logic.setScene(id)) return;
    this.hideGallery();
    this.applyScene(false);
  }
  applyScene(first) {
    const def = this.logic.def;
    this.scene.style.background = def.bg;
    this.sceneBtns.forEach((b, i) => {
      const on = SCENES[i].id === def.id;
      b.style.background = on ? '#ffd43b' : '#fff';
      b.style.transform = on ? 'translateY(-2px)' : '';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // decor
    this.decor.innerHTML = '';
    def.decor.forEach((e, i) => {
      const s = document.createElement('span');
      let a;
      if (def.id === 'meadow') a = `ss-drift ${40 + i * 14}s linear infinite`;
      else if (def.id === 'ocean') a = `ss-rise ${9 + i * 3}s linear infinite`;
      else if (def.id === 'space') a = `ss-tw ${2 + i * 0.7}s ease-in-out infinite`;
      else a = `ss-fall ${7 + i * 2}s linear infinite`;
      const top = def.id === 'meadow' ? 4 + i * 9 : def.id === 'ocean' ? 80 : 8 + ((i * 29) % 70);
      s.style.cssText = `position:absolute;left:${def.id === 'meadow' ? 0 : 8 + ((i * 33) % 80)}%;top:${top}%;font-size:${def.id === 'meadow' ? 56 : 30}px;opacity:.9;animation:${a};animation-delay:${-i * 3}s;`;
      s.textContent = e;
      this.decor.appendChild(s);
    });
    // tray
    this.tray.innerHTML = '';
    this.trayEls = def.stickers.map((st, k) => {
      const b = document.createElement('div');
      b.setAttribute('role', 'button');
      b.setAttribute('aria-label', 'sticker ' + st.e);
      b.textContent = st.e;
      b.style.cssText = 'width:56px;height:56px;border-radius:16px;background:#fff;box-shadow:0 5px 0 rgba(0,0,0,.18);display:flex;align-items:center;justify-content:center;font-size:34px;touch-action:none;cursor:grab;box-sizing:border-box;';
      this.listen(b, 'pointerdown', (e) => this.trayDown(e, k));
      this.listen(b, 'click', () => { if (this.suppressClick) { this.suppressClick = false; return; } this.placeRandom(k); });
      this.tray.appendChild(b);
      return b;
    });
    this.markTray();
    // items
    this.layer.innerHTML = '';
    this.els.clear();
    for (const it of this.logic.current) this.addItemEl(it, false);
    this.layoutItems();
    this.host.music.play(def.song, { volume: 0.35 });
    if (!first) { this.host.music.degree('bell', 4, 'pentatonic', 72); this.host.fx.pop(this.sceneBtns[SCENES.findIndex((s) => s.id === def.id)], 300); }
  }
  markTray() {
    this.trayEls?.forEach((b, i) => { b.style.outline = this.showKeyCursor && i === this.trayIndex ? '4px solid #a368f0' : 'none'; });
  }

  // ---- items ----
  itemSize() { return this.stickerSize; }
  addItemEl(it, animate) {
    const def = this.logic.def.stickers[it.k];
    const s = this.itemSize();
    const outer = document.createElement('div');
    outer.setAttribute('role', 'button');
    outer.setAttribute('aria-label', 'placed sticker ' + def.e);
    outer.style.cssText = `position:absolute;left:0;top:0;width:${s}px;height:${s}px;display:flex;align-items:center;justify-content:center;touch-action:none;cursor:grab;will-change:transform;`;
    const inner = document.createElement('div');
    inner.textContent = def.e;
    inner.style.cssText = `font-size:${Math.round(s * 0.78)}px;line-height:1;pointer-events:none;`;
    this.setIdle(inner, def.anim, it.id);
    outer.appendChild(inner);
    const rec = { outer, inner, it, def };
    this.els.set(it.id, rec);
    this.layer.appendChild(outer);
    this.listen(outer, 'pointerdown', (e) => this.itemDown(e, rec));
    this.listen(outer, 'click', () => { if (this.suppressClick) { this.suppressClick = false; return; } this.dance(rec); });
    this.posItem(rec);
    if (animate) this.host.fx.pop(inner, 420);
    return rec;
  }
  setIdle(inner, anim, id) {
    const dur = { bob: 2.2, spin: 7, wiggle: 1.1, twinkle: 1.6 }[anim] || 2;
    inner.style.animation = `ss-${anim} ${dur}s ${anim === 'spin' ? 'linear' : 'ease-in-out'} infinite`;
    inner.style.animationDelay = (-(id % 7) * 0.31).toFixed(2) + 's';
  }
  posItem(rec) {
    const s = this.itemSize();
    rec.outer.style.transform = `translate(${rec.it.x * this.sw - s / 2}px,${rec.it.y * this.sh - s / 2}px)`;
  }
  layoutItems() {
    const s = this.itemSize();
    for (const rec of this.els.values()) {
      rec.outer.style.width = rec.outer.style.height = s + 'px';
      rec.inner.style.fontSize = Math.round(s * 0.78) + 'px';
      this.posItem(rec);
    }
  }
  noteFor(def) { this.host.music.degree('bell', def.deg, 'pentatonic', 72, { gain: 0.55 }); }

  place(k, x, y) {
    const it = this.logic.place(k, x, y);
    if (!it) { this.host.audio.wrong?.(); this.host.fx.shakeEl(this.trayEls[k] || this.tray, 6); return null; }
    const rec = this.addItemEl(it, true);
    this.noteFor(rec.def);
    this.parts.sparkles(it.x * this.sw, it.y * this.sh, 10);
    this.report();
    return rec;
  }
  placeRandom(k) {
    const sp = this.logic.randomSpot();
    this.place(k, sp.x, sp.y);
  }
  report() { this.host.session.reportScore?.(this.logic.current.length); }

  dance(rec) {
    if (!this.els.has(rec.it.id)) return;
    this.logic.dance(rec.it.id);
    this.noteFor(rec.def);
    this.host.music.degree('pluck', rec.def.deg + 2, 'pentatonic', 72, { gain: 0.4 });
    rec.inner.style.animation = 'ss-dance .8s ease-in-out 2';
    this.parts.stars(rec.it.x * this.sw, rec.it.y * this.sh, 8);
    this.later(1650, () => { if (this.els.get(rec.it.id) === rec) this.setIdle(rec.inner, rec.def.anim, rec.it.id); });
  }

  // ---- dragging ----
  localPoint(e) {
    const r = this.scene.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width || this.sw, h: r.height || this.sh, left: r.left, top: r.top };
  }
  trayDown(e, k) {
    e.preventDefault?.();
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
    this.drag = { kind: 'tray', k, sx: e.clientX, sy: e.clientY, moved: false, id: e.pointerId };
  }
  itemDown(e, rec) {
    e.preventDefault?.();
    try { rec.outer.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
    const p = this.localPoint(e);
    this.drag = { kind: 'item', rec, sx: e.clientX, sy: e.clientY, moved: false, id: e.pointerId, dx: rec.it.x * this.sw - p.x, dy: rec.it.y * this.sh - p.y };
  }
  onDocMove(e) {
    const d = this.drag;
    if (!d || (d.id != null && e.pointerId != null && e.pointerId !== d.id)) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8) return;
    const p = this.localPoint(e);
    if (d.kind === 'tray') {
      if (!d.moved) {
        d.moved = true;
        const g = document.createElement('div');
        g.textContent = this.logic.def.stickers[d.k].e;
        g.style.cssText = `position:absolute;left:0;top:0;width:${this.stickerSize}px;height:${this.stickerSize}px;display:flex;align-items:center;justify-content:center;font-size:${Math.round(this.stickerSize * 0.78)}px;pointer-events:none;z-index:70;opacity:.9;`;
        this.root.appendChild(g);
        this.ghost = g;
      }
      const rr = this.root.getBoundingClientRect();
      const s = this.stickerSize;
      this.ghost.style.transform = `translate(${e.clientX - rr.left - s / 2}px,${e.clientY - rr.top - s / 2}px) scale(1.15)`;
    } else {
      if (!d.moved) { d.moved = true; d.rec.outer.style.zIndex = 30; this.bin.style.display = 'flex'; }
      const nx = Math.min(0.96, Math.max(0.04, (p.x + d.dx) / p.w)), ny = Math.min(0.96, Math.max(0.04, (p.y + d.dy) / p.h));
      d.rec.it.x = nx; d.rec.it.y = ny;
      this.posItem(d.rec);
      const over = this.overBin(e);
      this.bin.style.transform = over ? 'scale(1.2)' : '';
    }
  }
  overBin(e) {
    const b = this.bin.getBoundingClientRect(), pad = 8;
    return e.clientX >= b.left - pad && e.clientX <= b.right + pad && e.clientY >= b.top - pad && e.clientY <= b.bottom + pad && b.width > 0;
  }
  onDocUp(e) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    if (!d.moved) return; // plain tap -> the click handler does the work
    this.suppressClick = true;
    this.later(0, () => { this.suppressClick = false; });
    if (d.kind === 'tray') {
      this.removeGhost();
      const p = this.localPoint(e);
      if (p.x >= 0 && p.y >= 0 && p.x <= p.w && p.y <= p.h) this.place(d.k, p.x / p.w, p.y / p.h);
    } else {
      const over = this.overBin(e); // must be measured while the bin is still displayed
      this.bin.style.display = 'none'; this.bin.style.transform = '';
      d.rec.outer.style.zIndex = '';
      if (over) this.removeItem(d.rec);
      else { this.logic.move(d.rec.it.id, d.rec.it.x, d.rec.it.y); this.noteFor(d.rec.def); this.posItem(d.rec); }
    }
  }
  cancelDrag() {
    const d = this.drag;
    this.drag = null;
    this.removeGhost();
    this.bin.style.display = 'none';
    if (d?.kind === 'item') { d.rec.outer.style.zIndex = ''; this.logic.move(d.rec.it.id, d.rec.it.x, d.rec.it.y); }
  }
  removeGhost() { this.ghost?.remove(); this.ghost = null; }
  removeItem(rec) {
    this.logic.remove(rec.it.id);
    this.els.delete(rec.it.id);
    this.host.audio.pop?.();
    this.parts.burst(rec.it.x * this.sw, rec.it.y * this.sh, { count: 10, speed: 140, life: 0.5 });
    const done = () => rec.outer.remove();
    const a = rec.outer.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 220 });
    if (a) { a.onfinish = done; this.later(300, done); } else done();
    rec.outer.style.pointerEvents = 'none';
    this.report();
  }

  // ---- photo / gallery ----
  takePhoto() {
    const p = this.logic.photo();
    if (!p) { this.host.fx.shakeEl(this.camBtn, 6); this.host.audio.wrong?.(); return; }
    this.flash.animate?.([{ opacity: 0.9 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
    this.host.music.note('hat', 8000, { gain: 0.5 });
    this.host.music.degree('sparkle', 7, 'pentatonic', 84, { gain: 0.5 });
    this.host.fx.pop(this.camBtn, 300);
    this.host.fx.pop(this.galBtn, 450);
    this.parts.sparkles(this.sw / 2, this.sh / 2, 14);
    this.host.fx.floatText(this.scene, '📸', { x: this.sw / 2, y: this.sh / 2, size: 54 });
    try { Promise.resolve(this.host.storage?.save?.('gallery', this.logic.serializeGallery())).catch(() => {}); } catch { /* ignore */ }
    this.host.session.cheer?.();
  }
  toggleGallery() { if (this.gallery.style.display === 'flex') this.hideGallery(); else this.showGallery(); }
  hideGallery() { this.gallery.style.display = 'none'; }
  showGallery() {
    const g = this.gallery;
    g.innerHTML = '';
    g.style.display = 'flex';
    const close = document.createElement('button');
    close.type = 'button'; close.textContent = '✖'; close.setAttribute('aria-label', 'Close');
    close.style.cssText = btn + 'align-self:flex-end;background:#ff8787;color:#fff;';
    this.listen(close, 'click', () => this.hideGallery());
    g.appendChild(close);
    const grid = document.createElement('div');
    grid.style.cssText = 'flex:1 1 auto;min-height:0;width:100%;max-width:720px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;align-content:start;padding:6px;box-sizing:border-box;';
    const photos = this.logic.gallery;
    if (!photos.length) {
      const empty = document.createElement('div');
      empty.textContent = '📸';
      empty.style.cssText = 'grid-column:1/-1;text-align:center;font-size:64px;color:#fff;padding:30px;';
      grid.appendChild(empty);
    }
    [...photos].reverse().forEach((p) => {
      const def = sceneById(p.scene);
      const t = document.createElement('div');
      t.style.cssText = `position:relative;aspect-ratio:3/4;border-radius:14px;background:${def.bg};border:6px solid #fff;box-shadow:0 6px 0 rgba(0,0,0,.3);overflow:hidden;`;
      for (const it of p.items) {
        const s = document.createElement('span');
        s.textContent = def.stickers[it.k]?.e || '⭐';
        s.style.cssText = `position:absolute;left:${it.x * 100}%;top:${it.y * 100}%;transform:translate(-50%,-50%);font-size:26px;line-height:1;`;
        t.appendChild(s);
      }
      grid.appendChild(t);
    });
    g.appendChild(grid);
    this.host.music.degree('bell', 2, 'pentatonic', 72);
  }

  hint() {
    // glow the tray first, then wiggle a placed sticker if any
    const t = this.trayEls?.[Math.floor(this.host.session.random() * this.trayEls.length)];
    if (t) this.host.fx.pulse(t, 450, 3);
    const first = this.els.values().next().value;
    if (first) this.dance(first);
  }

  onKey(e) {
    if (this.destroyed) return;
    const k = e.key;
    const n = this.trayEls.length;
    if (k >= '1' && k <= '4') { this.setScene(SCENES[+k - 1].id); return; }
    if (k === 'ArrowRight' || k === 'ArrowLeft') {
      this.showKeyCursor = true;
      this.trayIndex = (this.trayIndex + (k === 'ArrowRight' ? 1 : n - 1)) % n;
      this.markTray();
    } else if (k === 'Enter' || k === ' ') {
      if (this.gallery.style.display === 'flex') { this.hideGallery(); return; }
      e.preventDefault?.();
      this.showKeyCursor = true; this.markTray();
      this.placeRandom(this.trayIndex);
    } else if (k === 'p' || k === 'P') this.takePhoto();
    else if (k === 'Escape') this.hideGallery();
  }

  destroy() {
    this.destroyed = true;
    this.stopLoop?.();
    this.ro?.disconnect();
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    for (const [t, ev, fn, o] of this.listeners) t.removeEventListener(ev, fn, o);
    this.listeners = [];
    this.ghost?.remove();
    this.els?.clear();
    this.container.innerHTML = '';
  }
}

void MAX_PHOTOS;
export default { manifest, create: () => new StickerScene() };
