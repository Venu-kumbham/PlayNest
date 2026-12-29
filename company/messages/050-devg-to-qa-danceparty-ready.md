# Dev-G -> QA: danceparty (T16) READY FOR QA
Files: src/games/danceparty/{manifest,logic,index}.js, tests/danceparty.test.js. Vitest + build green.
- Menu: "Copy the Move" (stars) / "Mix the Music" (free play). Keys: Space/Enter start, M = mix; in game 1-6 or arrows (Left clap, Up jump, Right spin, Down wiggle). Space/Enter on menu only.
- Copy: DJ calls moves, dancers perform, child echoes; wrong = shrug + DJ calls again (no fail). Score = rounds (+2 if perfect). Stars [10,20,30]. Hint glows the next move.
- Mix: tap a dancer to toggle drums/bass/melody/sparkle layer (own 16-step scheduler at age bpm); floor tiles light up. Starts with drums on.
- Bot sim (24 DJ calls, 300 runs, per-tap skill 3:.82 6:.90 10:.95): age3 p10/med/p90/max 11/17/24/31; age6 15/21/28/35; age10 19/26/32/42.
- Untested (jsdom only): real-browser visuals, canvas pixels, audio mix balance (disco bed + notes), layout at 360x640 / 1280x800, timing feel of call speed, mix-mode beat sync vs the music engine's own clock (they are separate clocks; visuals approximate). Please check: 6 move buttons grid (3x2) vs dancers overlap at 360x640; enter/exit 5x for leaks.
