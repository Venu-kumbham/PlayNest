import manifest from './manifest.js';
import { DressLogic, SLOTS, BACKGROUNDS, bgById, MAX_GALLERY } from './logic.js';

const TAB_ICON = { critter: '🐾', hat: '🎩', glasses: '🕶️', outfit: '👕', bg: '🌈' };
const TAB_COLOR = { critter: '#ff6b9d', hat: '#a368f0', glasses: '#4dabf7', outfit: '#51cf66', bg: '#ffa94d' };
const BTN = 'border:0;border-radius:18px;font:900 22px system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,.18);touch-action:manipulation;min-height:56px;min-width:56px;flex:0 0 auto;';

function animate(el, frames, opts) {
  try { return el.animate?.(frames, opts) || null; } catch { return null; }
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
    this.logic = new DressLogic(this.host.session.random, this.age);
    this.tab = 'hat';
    this.parts = fx.particles({ cap: 120, gravity: 380 });
    this.size = { w: 360, h: 300 };
    this.cleanups = [];
    this.changed = false;
    this.destroyed = false;
    this.galleryOpen = false;
    this.keyUsed = false;

    const root = document.createElement('div');
    root.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;font-family:system-ui,sans-serif;background:#fff7fb;user-select:none;';
    this.root = root;

    this.stage = document.createElement('div');
    this.stage.style.cssText = 'position:relative;flex:1 1 0;min-height:0;overflow:hidden;touch-action:manipulation;';
    this.decoEl = document.createElement('div');
    this.decoEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    this.figWrap = document.createElement('div');
    this.figWrap.style.cssText = 'position:absolute;left:50%;top:50%;width:0;height:0;';
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    this.ctx = this.canvas.getContext?.('2d') || null;
    this.stage.append(this.decoEl, this.figWrap, this.canvas);

    // tapping the critter makes it giggle
    this.figWrap.style.pointerEvents = 'auto';
    this.stage.addEventListener('pointerdown', () => this.giggle());

    this.panel = document.createElement('div');
    this.panel.style.cssText = 'flex:0 0 auto;display:flex;flex-direction:column;gap:8px;padding:8px 10px 10px;background:#fff;box-shadow:0 -4px 12px rgba(0,0,0,.08);';
    this.tabRow = document.createElement('div');
    this.tabRow.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:nowrap;';
    this.optRow = document.createElement('div');
    this.optRow.style.cssText = 'display:flex;gap:8px;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;padding:4px 2px 8px;justify-content:safe center;-webkit-overflow-scrolling:touch;';
    this.actRow = document.createElement('div');
    this.actRow.style.cssText = 'display:flex;gap:10px;justify-content:center;flex-wrap:nowrap;';
    this.shuffleBtn = this.mkBtn('🎲 Shuffle', '#ff6b9d', () => this.doShuffle());
    this.saveBtn = this.mkBtn('💾 Save', '#51cf66', () => this.doSave());
    this.galBtn = this.mkBtn('🖼️', '#4dabf7', () => this.openGallery());
    this.shuffleBtn.style.flex = '1 1 0'; this.saveBtn.style.flex = '1 1 0';
    this.actRow.append(this.shuffleBtn, this.saveBtn, this.galBtn);
    this.panel.append(this.tabRow, this.optRow, this.actRow);
    root.append(this.stage, this.panel);
    this.container.appendChild(root);

    this.tabBtns = {};
    for (const s of SLOTS) {
      const b = this.mkBtn(TAB_ICON[s], TAB_COLOR[s], () => { this.setTab(s); this.host.music.degree('pop', SLOTS.indexOf(s), 'pentatonic', 72, { gain: 0.3 }); });
      b.style.flex = '1 1 0'; b.style.maxWidth = '90px';
      this.tabBtns[s] = b;
      this.tabRow.appendChild(b);
    }

    const onKey = (e) => {
      const k = e.key;
      if (this.galleryOpen) { if (k === 'Escape') this.closeGallery(); return; }
      const slot = this.tab;
      if (k === 'ArrowRight' || k === 'ArrowLeft') { this.keyUsed = true; this.pick(slot, this.logic.step(slot, k === 'ArrowRight' ? 1 : -1)); e.preventDefault?.(); }
      else if (k === 'ArrowDown' || k === 'ArrowUp') { const i = SLOTS.indexOf(slot); this.setTab(SLOTS[(i + (k === 'ArrowDown' ? 1 : SLOTS.length - 1)) % SLOTS.length]); e.preventDefault?.(); }
      else if (k === 's' || k === 'S') this.doShuffle();
      else if (k === 'Enter') this.doSave();
      else if (k === 'g' || k === 'G') this.openGallery();
    };
    document.addEventListener('keydown', onKey);
    this.cleanups.push(() => document.removeEventListener('keydown', onKey));

    const resize = () => {
      const r = this.stage.getBoundingClientRect();
      const w = r.width || this.stage.clientWidth || 360;
      const h = r.height || this.stage.clientHeight || 300;
      const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
      this.size = { w, h };
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.renderFigure(false);
    };
    this.resize = resize;
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(resize);
      this.ro.observe(this.stage);
    } else {
      window.addEventListener('resize', resize);
      this.cleanups.push(() => window.removeEventListener('resize', resize));
    }

    this.host.session.setHint(() => {
      // hint: gently suggest the next item in the current category
      const v = this.logic.step(this.tab, 1);
      this.pick(this.tab, v);
    });

    this.setTab('hat', true);
    resize();
    this.renderBg();
    music.play(bgById(this.logic.cur.bg).song, { volume: 0.3 });
    this.stopLoop = fx.loop((dt) => this.frame(dt));

    Promise.resolve(this.host.storage?.load?.('studio')).then((data) => {
      if (this.destroyed || this.changed || !data) return;
      if (this.logic.restore(data)) {
        this.renderAll();
        this.host.music.play(bgById(this.logic.cur.bg).song, { volume: 0.3 });
      }
    }).catch(() => {});
  }

  mkBtn(text, color, onClick) {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = BTN + `background:${color};`;
    b.addEventListener('click', onClick);
    return b;
  }

  // ----- compose a critter look into an element (shared by stage and gallery thumbnails) -----
  compose(parent, o, u, animated) {
    const layer = (text, x, y, size, extra = '') => {
      const wrap = document.createElement('div');
      wrap.style.cssText = `position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%);pointer-events:none;${extra}`;
      const s = document.createElement('div');
      s.textContent = text;
      s.style.cssText = `font-size:${size}px;line-height:1;will-change:transform;`;
      wrap.appendChild(s);
      parent.appendChild(wrap);
      return s;
    };
    const els = {};
    els.outfit = o.outfit !== 'none' ? layer(o.outfit, 0, u * 0.3, u * 0.36) : null;
    els.critter = layer(o.critter, 0, 0, u * 0.6);
    els.glasses = o.glasses !== 'none' ? layer(o.glasses, 0, -u * 0.01, u * 0.3) : null;
    els.hat = o.hat !== 'none' ? layer(o.hat, 0, -u * 0.34, u * 0.34) : null;
    if (animated) {
      const t = (k) => animate(k, [], {});
      if (els.critter) animate(els.critter, [{ transform: 'scale(1,1)' }, { transform: 'translateY(-4%) scale(1.03,.97)' }, { transform: 'scale(1,1)' }], { duration: 1800, iterations: Infinity, easing: 'ease-in-out' });
      if (els.hat) animate(els.hat, [{ transform: 'rotate(-7deg)' }, { transform: 'translateY(-6%) rotate(7deg)' }, { transform: 'rotate(-7deg)' }], { duration: 1600, iterations: Infinity, easing: 'ease-in-out' });
      if (els.glasses) animate(els.glasses, [{ transform: 'scaleY(1)', offset: 0 }, { transform: 'scaleY(1)', offset: 0.9 }, { transform: 'scaleY(.2)', offset: 0.95 }, { transform: 'scaleY(1)', offset: 1 }], { duration: 3200, iterations: Infinity });
      if (els.outfit) animate(els.outfit, [{ transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-4deg)' }], { duration: 2000, iterations: Infinity, easing: 'ease-in-out' });
      void t;
    }
    return els;
  }

  bgCss(id) {
    const b = bgById(id);
    return `linear-gradient(${b.colors[0]},${b.colors[1]})`;
  }

  renderBg() {
    const b = bgById(this.logic.cur.bg);
    this.stage.style.background = this.bgCss(b.id);
    this.decoEl.innerHTML = '';
    const pos = [[12, 14], [80, 18], [18, 72], [82, 66]];
    b.deco.forEach((e, i) => {
      const d = document.createElement('div');
      d.textContent = e;
      d.style.cssText = `position:absolute;left:${pos[i][0]}%;top:${pos[i][1]}%;font-size:${Math.max(28, Math.min(this.size.w, this.size.h) * 0.14)}px;transform:translate(-50%,-50%);`;
      this.decoEl.appendChild(d);
      animate(d, [{ transform: 'translate(-50%,-50%)' }, { transform: `translate(-50%,calc(-50% - ${8 + i * 3}px)) rotate(${i % 2 ? 6 : -6}deg)` }, { transform: 'translate(-50%,-50%)' }], { duration: 2200 + i * 500, iterations: Infinity, easing: 'ease-in-out' });
    });
  }

  renderFigure(burst) {
    const u = Math.max(120, Math.min(this.size.w * 0.85, this.size.h * 0.95));
    this.u = u;
    this.figWrap.innerHTML = '';
    this.els = this.compose(this.figWrap, this.logic.cur, u, true);
    if (burst) {
      this.host.fx.pop(this.figWrap.firstChild?.parentElement ? this.els.critter : null, 450);
    }
  }

  renderAll() {
    this.renderBg();
    this.renderFigure(false);
    this.renderOptions();
    this.updateTabs();
  }

  setTab(s) {
    this.tab = s;
    this.updateTabs();
    this.renderOptions();
  }
  updateTabs() {
    for (const s of SLOTS) {
      const b = this.tabBtns[s];
      b.style.outline = s === this.tab ? '4px solid #333' : 'none';
      b.style.outlineOffset = '2px';
      b.style.transform = s === this.tab ? 'translateY(-2px)' : 'none';
    }
  }

  optionLabel(slot, v) {
    if (v === 'none') return '🚫';
    if (slot === 'bg') return bgById(v).icon;
    return v;
  }
  renderOptions() {
    const slot = this.tab;
    this.optRow.innerHTML = '';
    for (const v of this.logic.options(slot)) {
      const sel = this.logic.cur[slot] === v;
      const b = this.mkBtn(this.optionLabel(slot, v), sel ? '#ffd43b' : '#f1e9ff', () => this.pick(slot, v));
      b.style.fontSize = '34px';
      b.style.width = '64px';
      b.style.height = '64px';
      b.style.padding = '0';
      if (sel) b.style.outline = '4px solid #333';
      b.setAttribute('aria-label', slot + ' ' + v);
      this.optRow.appendChild(b);
    }
  }

  pick(slot, v) {
    if (!this.logic.set(slot, v)) return;
    this.changed = true;
    const { music } = this.host;
    const idx = this.logic.options(slot).indexOf(v);
    music.degree('bell', Math.max(0, idx) + SLOTS.indexOf(slot), 'pentatonic', 64, { gain: 0.5 });
    if (slot === 'bg') {
      this.renderBg();
      music.play(bgById(v).song, { volume: 0.3 });
    }
    this.renderFigure(true);
    this.renderOptions();
    this.celebrate();
    this.persist();
  }

  celebrate() {
    const { w, h } = this.size;
    this.parts.sparkles(w / 2, h / 2 - this.u * 0.1, 14);
    this.parts.stars(w / 2, h / 2, 6);
  }

  giggle() {
    const { fx, music } = this.host;
    if (this.els?.critter) fx.squash(this.els.critter, 400);
    music.degree('pluck', Math.floor(this.host.session.random() * 5), 'pentatonic', 72, { gain: 0.5 });
    this.parts.burst(this.size.w / 2, this.size.h / 2, { count: 8, speed: 160, size: 7 });
  }

  doShuffle() {
    this.changed = true;
    const prevBg = this.logic.cur.bg;
    this.logic.shuffle();
    if (this.logic.cur.bg !== prevBg) this.host.music.play(bgById(this.logic.cur.bg).song, { volume: 0.3 });
    [0, 2, 4, 5, 7].forEach((d, i) => this.host.music.degree('sparkle', d, 'pentatonic', 72, { gain: 0.25, delay: i * 0.06 }));
    this.renderAll();
    this.parts.confetti(this.size.w / 2, this.size.h * 0.6, 40);
    this.host.fx.wobble(this.shuffleBtn, 400);
    this.persist();
  }

  doSave() {
    this.changed = true;
    this.logic.save();
    this.host.audio.sparkle?.();
    this.parts.stars(this.size.w / 2, this.size.h / 2, 10);
    this.host.fx.floatText(this.stage, '💾 Saved!', { x: this.size.w / 2, y: 48, size: 28, color: '#fff', ms: 1100 });
    this.host.fx.pop(this.galBtn, 400);
    this.persist();
  }

  persist() {
    try { Promise.resolve(this.host.storage?.save?.('studio', this.logic.serialize())).catch(() => {}); } catch { /* ignore */ }
  }

  // ----- gallery -----
  openGallery() {
    if (this.galleryOpen) return;
    this.galleryOpen = true;
    const ov = document.createElement('div');
    ov.style.cssText = 'position:absolute;inset:0;z-index:20;background:rgba(40,20,70,.88);display:flex;flex-direction:column;align-items:center;gap:10px;padding:12px;overflow:auto;color:#fff;';
    this.galleryEl = ov;
    this.renderGallery();
    this.root.appendChild(ov);
  }
  renderGallery() {
    const ov = this.galleryEl;
    if (!ov) return;
    ov.innerHTML = '';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;width:100%;max-width:520px;';
    const t = document.createElement('div');
    t.textContent = '🖼️ My Looks';
    t.style.cssText = 'font:900 26px system-ui,sans-serif;';
    const x = this.mkBtn('✖', '#ff6b9d', () => this.closeGallery());
    head.append(t, x);
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;width:100%;max-width:520px;';
    for (let i = 0; i < MAX_GALLERY; i++) {
      const cell = document.createElement('div');
      cell.style.cssText = 'display:flex;flex-direction:column;gap:6px;align-items:stretch;';
      const o = this.logic.gallery[i];
      if (o) {
        const thumb = document.createElement('button');
        thumb.style.cssText = `position:relative;aspect-ratio:1;border:0;border-radius:20px;overflow:hidden;cursor:pointer;touch-action:manipulation;box-shadow:0 5px 0 rgba(0,0,0,.25);background:${this.bgCss(o.bg)};`;
        thumb.setAttribute('aria-label', 'load look ' + (i + 1));
        const inner = document.createElement('div');
        inner.style.cssText = 'position:absolute;left:50%;top:52%;width:0;height:0;';
        thumb.appendChild(inner);
        const u = 110;
        this.compose(inner, o, u, false);
        inner.style.transform = 'scale(var(--k,0.8))';
        thumb.addEventListener('click', () => { this.logic.load(i); this.changed = true; this.closeGallery(); this.host.music.play(bgById(this.logic.cur.bg).song, { volume: 0.3 }); this.renderAll(); this.celebrate(); this.persist(); });
        const del = this.mkBtn('🗑️', '#845ef7', () => { this.logic.remove(i); this.changed = true; this.persist(); this.renderGallery(); });
        del.style.fontSize = '20px';
        cell.append(thumb, del);
      } else {
        const empty = document.createElement('div');
        empty.textContent = '➕';
        empty.style.cssText = 'aspect-ratio:1;border:3px dashed rgba(255,255,255,.5);border-radius:20px;display:flex;align-items:center;justify-content:center;font-size:32px;opacity:.7;';
        cell.append(empty);
      }
      grid.appendChild(cell);
    }
    ov.append(head, grid);
  }
  closeGallery() {
    this.galleryOpen = false;
    this.galleryEl?.remove();
    this.galleryEl = null;
  }

  frame(dt) {
    this.parts.update(dt);
    const ctx = this.ctx;
    if (!ctx) return;
    const { w, h } = this.size;
    ctx.setTransform(this.dpr || 1, 0, 0, this.dpr || 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (this.parts.count) this.parts.draw(ctx);
  }

  destroy() {
    this.destroyed = true;
    this.stopLoop?.();
    this.ro?.disconnect();
    for (const c of this.cleanups) c();
    this.cleanups = [];
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
