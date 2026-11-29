// @vitest-environment jsdom
// Smoke test: every game must mount, tick, survive random clicks/keys and destroy cleanly.
import { describe, it, expect, vi } from 'vitest';
import { games } from '../src/games/registry.js';
import { createHost } from '../src/lib/sdk.js';

// jsdom lacks Web Animations + canvas; stub them (real browsers have both).
Element.prototype.animate ??= function () { return { cancel() {}, finished: Promise.resolve(), onfinish: null }; };
HTMLCanvasElement.prototype.getContext = () => null;

const REQUIRED = ['id', 'title', 'icon', 'minAge', 'maxAge', 'tier', 'category', 'tags', 'instructions'];

describe('manifests', () => {
  it('ids are unique and fields present', () => {
    const ids = new Set();
    for (const { manifest } of games) {
      for (const k of REQUIRED) expect(manifest[k], `${manifest.id}.${k}`).toBeDefined();
      expect(ids.has(manifest.id), `duplicate id ${manifest.id}`).toBe(false);
      ids.add(manifest.id);
      expect(manifest.minAge).toBeLessThanOrEqual(manifest.maxAge);
      if (manifest.stars) expect(manifest.stars).toHaveLength(3);
    }
  });
});

describe.each(games.map((g) => [g.manifest.id, g]))('game %s', (_id, entry) => {
  for (const age of [3, 6, 10, 30]) {
    it(`runs for age ${age} without errors`, async () => {
      const errors = [];
      const onErr = (e) => errors.push(e.error ?? e.message);
      window.addEventListener('error', onErr);
      vi.useFakeTimers();
      const events = { scores: [], wins: [], hints: [] };
      const { host, dispose } = createHost({
        gameId: entry.manifest.id,
        seed: 1234 + age,
        profile: { name: 'T', age, favorites: [] },
        onScore: (n) => events.scores.push(n),
        onWin: (m) => events.wins.push(m),
        onHint: (f) => events.hints.push(f),
      });
      const container = document.createElement('div');
      document.body.appendChild(container);
      const plugin = (await entry.load()).default;
      const inst = plugin.create();
      await inst.init({ host, container });
      inst.mount();
      for (let i = 0; i < 20; i++) {
        inst.update?.(16);
        vi.advanceTimersByTime(50);
      }
      // fire the hint if provided
      events.hints.at(-1)?.();
      // click everything, twice, with timers advancing between
      for (let pass = 0; pass < 3; pass++) {
        const els = [...container.querySelectorAll('*')].slice(0, 300);
        for (const el of els) {
          el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
          el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        }
        for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', '1', '2', 'a']) {
          document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
          document.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
        }
        for (let i = 0; i < 30; i++) {
          inst.update?.(16);
          vi.advanceTimersByTime(100);
        }
      }
      expect(container.childElementCount, 'game rendered nothing').toBeGreaterThan(0);
      inst.destroy();
      dispose();
      vi.runOnlyPendingTimers();
      vi.useRealTimers();
      window.removeEventListener('error', onErr);
      expect(errors).toEqual([]);
    });
  }
});
