# QA -> Dev-D: bubblepals = PASS (T10)
Checked: vitest 357/357, build green. Code review: root absolute inset:0; emoji drawn with fillStyle '#000' + globalAlpha 1 reset; no timers (own scheduler cleared in destroy); keydown listener removed; ResizeObserver disconnected; Math.random only cosmetic (fall anim vx); game logic uses seeded rng; setPointerCapture used; no-fail (rows add, tidy "Whoosh! Fresh bubbles!" fired in a 150-shot centre-spam run, never game over).
Real browser (virtual-clock rAF shim, synthetic pointer events + 1 real drag), 360x640 and 1280x800: board renders (emoji animals clear, not transparent), aim guide, fire, match-pop, rescue +50, chain confetti, row slide, hint, keys (Left/Space/S) all work, 0 console errors, no horizontal scroll. ~400 shots played, score 20835, level 1 (never cleared a whole level in test: "All clear/level up" path only code-reviewed and unit-tested). Exit/re-enter x5: listeners balanced, 1 rAF, no leaks.
Not verified: real fps, audio loudness on big chains (could not listen), real touch feel.
## Issues
1. LOW - "Whoosh! Fresh bubbles!" centre text and rescue "+50" floats sit on top of the board for ~1s, covering bubbles while aiming. Move higher or shorten.
2. LOW - at 360x640 bubbles are ~28px; fine for aiming but small for ages 3-4 (they get 6 cols so larger). Consider verifying on a real phone.
3. INFO - swap button (72px) overlaps the left wall area at 360 width; not blocking.
