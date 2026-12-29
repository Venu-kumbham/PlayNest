// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { createHost } from '../src/lib/sdk.js';
import plugin from '../src/games/stickerscene/index.js';
import { StickerLogic, SCENES, MAX_PHOTOS } from '../src/games/stickerscene/logic.js';

describe('stickerscene logic', () => {
  it('has 4 scenes with 10 stickers each, with anims', () => {
    expect(SCENES.map((s) => s.id)).toEqual(['meadow', 'ocean', 'space', 'party']);
    for (const s of SCENES) { expect(s.stickers).toHaveLength(10); expect(s.stickers.every((k) => k.anim && k.e)).toBe(true); }
  });
  it('places, clamps, moves, dances, removes', () => {
    const L = new StickerLogic(() => 0.5, 6);
    const a = L.place(0, -5, 9);
    expect(a.x).toBeGreaterThanOrEqual(0.04); expect(a.y).toBeLessThanOrEqual(0.96);
    expect(L.move(a.id, 0.5, 0.5)).toBe(true);
    expect(L.move(a.id, NaN, Infinity)).toBe(true);
    expect(L.find(a.id).x).toBeLessThanOrEqual(0.96);
    expect(L.dance(a.id)).toBe(true);
    expect(L.place(99, 0.5, 0.5)).toBeNull();
    expect(L.remove(a.id)).toBe(true);
    expect(L.remove(a.id)).toBe(false);
  });
  it('limits stickers by age and keeps scenes separate', () => {
    const L = new StickerLogic(() => 0.5, 4);
    for (let i = 0; i < 30; i++) L.place(i % 10, 0.5, 0.5);
    expect(L.current).toHaveLength(14);
    L.setScene('ocean');
    expect(L.current).toHaveLength(0);
    expect(L.setScene('nope')).toBe(false);
    expect(L.scene).toBe('ocean');
  });
  it('random spot stays inside the scene', () => {
    for (const v of [0, 0.999999]) { const s = new StickerLogic(() => v, 6).randomSpot(); expect(s.x).toBeGreaterThan(0.04); expect(s.x).toBeLessThan(0.96); expect(s.y).toBeGreaterThan(0.04); expect(s.y).toBeLessThan(0.96); }
  });
  it('photo gallery caps, ignores empty scenes, round-trips and survives bad data', () => {
    const L = new StickerLogic(() => 0.5, 6);
    expect(L.photo()).toBeNull();
    L.place(1, 0.3, 0.3);
    for (let i = 0; i < MAX_PHOTOS + 3; i++) L.photo();
    expect(L.gallery).toHaveLength(MAX_PHOTOS);
    const L2 = new StickerLogic(() => 0.5, 6);
    L2.restoreGallery(JSON.parse(JSON.stringify(L.serializeGallery())));
    expect(L2.gallery).toHaveLength(MAX_PHOTOS);
    L2.restoreGallery('junk'); expect(L2.gallery).toEqual([]);
    L2.restoreGallery([null, { scene: 'x', items: [] }, { scene: 'space', items: [{ k: 3, x: 5, y: -1 }, { k: 77 }] }]);
    expect(L2.gallery).toHaveLength(1);
    expect(L2.gallery[0].items).toHaveLength(1);
    expect(L2.gallery[0].items[0].x).toBeLessThanOrEqual(0.96);
  });
});

describe('stickerscene view (jsdom)', () => {
  it('places by click, dances, photographs, switches scene, destroys cleanly', async () => {
    Element.prototype.animate ??= function () { return { cancel() {}, finished: Promise.resolve() }; };
    HTMLCanvasElement.prototype.getContext = () => null;
    vi.useFakeTimers();
    const saved = [];
    const { host, dispose } = createHost({ gameId: 'stickerscene', seed: 5, profile: { name: 'T', age: 6 }, onScore() {}, onWin() {}, onHint() {} });
    host.storage = { load: async () => [], save: async (k, v) => { saved.push([k, v]); } };
    const container = document.createElement('div'); document.body.appendChild(container);
    const g = plugin.create(); await g.init({ host, container }); g.mount();
    const tray = container.querySelectorAll('[aria-label^="sticker"]');
    expect(tray.length).toBe(10);
    tray[0].click(); tray[3].click();
    expect(g.logic.current).toHaveLength(2);
    container.querySelector('[aria-label^="placed"]').click();
    container.querySelector('[aria-label="Take a photo"]').click();
    expect(g.logic.gallery).toHaveLength(1);
    expect(saved[0][0]).toBe('gallery');
    container.querySelector('[aria-label="Photos"]').click();
    container.querySelector('[aria-label="Ocean"]').click();
    expect(g.logic.scene).toBe('ocean');
    expect(container.querySelectorAll('[aria-label^="placed"]').length).toBe(0);
    for (let i = 0; i < 40; i++) container.querySelectorAll('[aria-label^="sticker"]')[0].click();
    expect(g.logic.current.length).toBe(30);
    vi.advanceTimersByTime(5000);
    g.destroy(); dispose();
    expect(container.innerHTML).toBe('');
    vi.runOnlyPendingTimers(); vi.useRealTimers();
  });
});

describe('stickerscene bin drag (jsdom)', () => {
  it('dragging a placed sticker onto the bin removes it; elsewhere keeps it', async () => {
    Element.prototype.animate ??= function () { return { cancel() {}, finished: Promise.resolve() }; };
    HTMLCanvasElement.prototype.getContext = () => null;
    vi.useFakeTimers();
    const { host, dispose } = createHost({ gameId: 'stickerscene', seed: 5, profile: { name: 'T', age: 6 }, onScore() {}, onWin() {}, onHint() {} });
    const container = document.createElement('div'); document.body.appendChild(container);
    const g = plugin.create(); await g.init({ host, container }); g.mount();
    // jsdom has no layout: emulate a bin that only has size while displayed
    g.bin.getBoundingClientRect = () => (g.bin.style.display === 'none' ? { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 } : { left: 200, top: 300, right: 284, bottom: 384, width: 84, height: 84 });
    const ev = (t, x, y) => new MouseEvent(t, { bubbles: true, clientX: x, clientY: y });
    const drag = (el, x, y) => { el.dispatchEvent(ev('pointerdown', 50, 50)); document.dispatchEvent(ev('pointermove', 70, 70)); document.dispatchEvent(ev('pointermove', x, y)); document.dispatchEvent(ev('pointerup', x, y)); };
    g.place(0, 0.3, 0.3); g.place(1, 0.6, 0.6);
    expect(g.logic.current).toHaveLength(2);
    const [a, b] = [...g.els.values()];
    drag(a.outer, 240, 340);
    expect(g.logic.current).toHaveLength(1);
    drag(b.outer, 10, 10);
    expect(g.logic.current).toHaveLength(1);
    g.destroy(); dispose(); vi.runOnlyPendingTimers(); vi.useRealTimers();
  });
});
