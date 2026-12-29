# PlayNest Developer Standards (1 page)

## API cheat-sheet (full tables in GAME_SDK.md)
```js
mount() {
  const { music, fx } = this.host;
  music.play('candy');                                   // background loop (stops itself on exit)
  this.parts = fx.particles(); this.shake = fx.shake(); this.combo = fx.combo({ windowMs: 2000 });
  this.stop = fx.loop((dt) => { this.parts.update(dt); this.shake.update(dt); this.combo.update(dt); this.draw(); });
}
onHit(x, y) {
  this.parts.burst(x, y); music.degree('bell', this.combo.combo, 'pentatonic', 60);
  fx.floatText(this.stageEl, '+' + 10 * this.combo.hit(), { x, y }); fx.pop(targetEl);
  this.host.session.reportScore(this.score);
}
onMiss() { this.combo.miss(); fx.shakeEl(el); this.host.audio.wrong(); }   // gentle, never harsh
```
Cosmetic randomness (particles) may use `Math.random`; **game logic must use `host.session.random()`**.

## Performance rules (low-end tablets)
- Max ~150 particles (engine caps it). One rAF loop per game (`fx.loop`), no setInterval for animation.
- Animate only `transform` and `opacity`; never `left/top/width/height` per frame. Avoid layout reads in loops. No `filter: blur` on moving things, no huge box-shadows.
- Keep DOM small (< ~300 animated nodes); prefer one canvas for many sprites.
- Canvas DPR: `const dpr = Math.min(2, devicePixelRatio||1); c.width = w*dpr; c.height = h*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);` draw in CSS pixels.
- Resize: `new ResizeObserver(resize).observe(container)` (fallback: `window.addEventListener('resize')`); never trust `clientWidth` being non-zero at mount (fallback 360x480).
- Input: `pointerdown/pointermove/pointerup` + `touch-action:none`; targets >= 56px; keyboard where natural.
- Music: one song at a time; call `music.stop({fade:0.5})` on win/lose screens if you change mood. Don't create AudioContexts yourself.
- Everything is cleaned by `destroy()`: remove document/window listeners, ResizeObserver.disconnect(), timers. fx loops/music are auto-disposed but clear your own.

## QA review checklist
1. Mounts at 320px width and desktop; no horizontal scroll; works in portrait and landscape.
2. Touch (pointer) works; no hover-only interactions; keyboard path if applicable.
3. Music starts after first tap, stops on exit, respects mute toggle; no sound spam or clipping.
4. Animations smooth (no jank with max particles); nothing animates layout props.
5. Age scaling at 3/6/10; failure is gentle; instructions read well aloud.
6. Score reports monotonic; stars thresholds sensible (1* easy, 3* hard).
7. No timers/listeners leak after destroy (enter/exit game 5x); no console errors.
8. Logic is in a pure class with `tests/<id>.test.js`; `npx vitest run` and `npm run build` green.
9. No network, external assets, or text-heavy UI; emoji/SVG/CSS/WebAudio only.

## Lessons from Wave 1 QA (MANDATORY checks before READY FOR QA)
1. Game root must be `position:absolute;inset:0` (NOT height:100%) so canvases fill `.stage`.
2. Before every emoji `fillText` on canvas reset `ctx.fillStyle='#000'` and `ctx.globalAlpha=1` (a leftover rgba shadow fill makes colour emoji ~80% transparent).
3. Clamp every spring/physics integrator (cap dt, cap velocity, clamp scale 0.7-1.3). Add a unit test with huge dt and rapid input.
4. Physics in containers: iterate collisions (>=6 passes), re-clamp to walls, add damping; unit-test that nothing escapes after hundreds of drops. Always provide a soft escape (tidy-up) that cannot soft-lock.
5. Keep toolbars on one non-wrapping row at 360x640; make HUD/board widths consistent on desktop.
6. Use setPointerCapture for drags; keyboard cursors/outlines only after a real key press.
7. Star thresholds must be reachable for each age band: simulate with a bot and report numbers.
8. No bottom toasts or text banners that cover controls; the host caption now shows at top.
9. Space/Enter restart from result screens.
10. In jsdom you cannot see pixels: say honestly what is untested; QA does the real browser pass.
