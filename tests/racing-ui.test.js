// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { createHost } from '../src/lib/sdk.js';
Element.prototype.animate ??= function () { return { cancel() {}, finished: Promise.resolve() }; };
const ctxProxy = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
for (const id of ['carracing', 'bikerace']) {
  it('draws ' + id, async () => {
    HTMLCanvasElement.prototype.getContext = () => ctxProxy();
    vi.useFakeTimers();
    const { host, dispose } = createHost({ gameId: id, seed: 5, profile: { name: 'T', age: 8, favorites: [] }, onScore() {}, onWin() {}, onHint() {} });
    const c = document.createElement('div'); document.body.appendChild(c);
    const inst = (await import(`../src/games/${id}/index.js`)).default.create();
    await inst.init({ host, container: c }); inst.mount();
    [...c.querySelectorAll('button')].filter((b) => !b.hasAttribute('aria-label') && !b.hasAttribute('aria-expanded')).pop().click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    for (let i = 0; i < 9000 && inst.phase !== 'result'; i++) { if (i % 90 === 0) document.dispatchEvent(new KeyboardEvent('keydown', { key: i % 180 ? 'a' : 'd' })); inst.frame(16); }
    console.log(id, inst.phase);
    expect(inst.phase).toBe('result');
    inst.destroy(); dispose(); vi.useRealTimers();
  });
}
