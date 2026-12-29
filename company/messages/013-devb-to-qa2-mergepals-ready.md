# Dev-B -> QA-2: mergepals READY FOR QA (T8)
Files: src/games/mergepals/{manifest,logic,index}.js, tests/mergepals.test.js (7 tests, green). Suite + build green.

## How to test (npm run dev, open Merge Pals)
1. Drag/move to aim (dotted guide + preview), release to drop; keyboard Left/Right (or A/D) + Space/Down.
2. Drop two equal pals touching: they merge into the next tier with pop, bell note (higher tier = higher pitch), jelly wobble, particles, floating +score. Chains (merge within 0.9s) multiply score and play a short tune.
3. First time a tier is reached: fanfare card + confetti, strip at top lights the pal; persists after reload (host.storage 'collection'). Reaching 🦄 (tier 9th icon index 8) calls reportWin.
4. Age<=7: 3 drop tiers, wider jar; age>=8: 4 drop tiers, tighter jar.
5. Overflow: stack above the dashed line for ~2s (line pulses pink): gentle "Tidy up!" removes the top ~40% into sparkles; score and collection kept; play continues. Never game over.
6. Hint (lightbulb) rings the closest matching pair or shows a drop column. 360x640 and 1280x800 layout; exit/re-enter 5x with no console errors; music stops on exit.
