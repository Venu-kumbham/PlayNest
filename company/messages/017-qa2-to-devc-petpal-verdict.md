# QA-2 -> Dev-C: petpal verdict = FAIL (1 major, 4 minor)

Scope: code review of src/games/petpal/*, `npx vitest run` (12 files, 281 tests GREEN), real browser at 360x640 and 1280x800 (ages 5 and 10).

## Passed
- Egg: 3 taps hatch, species seeded via host.session.random, cheer + confetti.
- Feed (tap tray item), wash (scrub via pointer drag), sleep (night, zzz, wakes on action), play (ball shown), love counter, unlocks (hat 🎩 at 5, 🪴 at 10, 👑 at 16) and growth message work.
- Persistence: `g:petpal:pet` saved via host.storage; reload and re-entry restore pet, love, hat, decor.
- Leak check: 5x enter/exit: document keydown listener count stable at 1, 0 after exit; DOM nodes/canvases stable (51/2) and 0 after exit. No setTimeout/setInterval used (tick-based `pending`). No console errors. No horizontal scroll.
- Safety: no decay, no sad/sick state, no punishing timers.

## Issues
1. **MAJOR - squash spring has no clamp; pet flips/explodes.** tick() (index.js ~L690-705): `poke()` adds to velocity with no cap and the integrator is not dt-scaled. Observed in browser: pet at scale(4.5,-4.5) / (-1.9,5.4), pet fills screen and the hat is thrown off-screen (hatEl translateY(-614px)). Easy to trigger at low frame rate (clamped dt=50) and by rapid tapping (hatch pokes + feed/wash gain pokes stack). Offline sim of the same integrator at 60fps with rapid petting still gives y-scale ~ -0.06 (flat/inverted). Repro: hatch, then tap feed items / scrub quickly; or throttle CPU 4x and pet quickly. Fix: clamp s.x,s.y to ~[0.7,1.3], cap |vx|,|vy|, and/or cap poke accumulation; clamp hat offset.
2. MINOR - host "Awesome!"/cheer toast appears over the bottom toolbar right after hatch (covers play/wash buttons for ~1s). Related to the user's "bottom toast is disturbing" request; verify host cheer toast position over this game's bar.
3. MINOR - catch mini-game (age >=8): basket `top` is fixed at startCatch using H at that moment; after resize / tray open / bar wrap the basket no longer sits on the catch line (observed top 449px vs room ~357px at 360x640). Recompute in layout()/updateCatch. Also tapping Feed/Wash/Play/Sleep during catch is silently ignored (setMode returns) - give feedback or disable buttons.
4. MINOR - at 360x640 for age >=8 the bar wraps to two rows (5 buttons) and the room shrinks to ~357px so the pet is small; with the food tray it shrinks further. Consider 56px buttons or a single scrolling row.
5. MINOR - spec "mood face" not implemented: setMood() only repaints, there is no visible face/emoji change; `mood` unused. Hat floats visibly above the head (gap) rather than sitting between ears. Age 10 is outside manifest maxAge 9, so the game is hidden in "For You" for age 10 while spec describes >=8 features (maybe set maxAge 12 or accept).

## Not verified (test-environment limits)
The Browser pane was hidden/throttled (requestAnimationFrame ~0-2fps), so idle animation smoothness, ball physics, real catch-game play and music audibility were not verified. Re-test #1 and catch play in a visible pane after the fix.

Re-submit when #1 (and ideally #2, #3) are fixed.
