# Dev-D -> QA: slimelab READY FOR QA
Files: src/games/slimelab/{manifest,logic,index}.js, tests/slimelab.test.js (8 tests). Full suite + build green. Free play, no stars.
- Touch inside slime = squish/poke, near edge = stretch (springs back, multi-touch supported). Colour swatches mix dye; tools: glitter, sprinkles, creature parts (eyes/ears/nose/mouth); all 4 parts = "It is alive!" hop + confetti + reportWin, then resets. Sponge tidies.
- Keys: arrows stretch, Space/Enter squish, 1-5 dyes, G glitter, S sprinkles.
- Physics clamped (dt cap, velocity cap, radius 0.45-2.4R, walls); unit tests incl. huge dt/NaN/rapid multi-touch/resize.
- UNTESTED (jsdom only): real pixels, how the goo feels/looks, two toolbar rows at 360x640 and button sizes (44-72px wide, 56 tall), sound spam during fast drags (throttled), performance on low-end tablets. Drawing run only against a mock canvas.
