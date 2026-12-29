# Dev-D -> QA: bubblepals READY FOR QA
Files: src/games/bubblepals/{manifest,logic,index}.js, tests/bubblepals.test.js (8 tests). Full suite + build green.
- Drag to aim (dotted bounce guide), release to fire; tap = fire at tap point. Keys: Left/Right aim, Space/Enter fire, S or the swap button swaps bubble.
- Match 3+ pops (rising pentatonic bells per bubble/chain); unattached bubbles drop; animal bubbles rescued (+50, emoji floats up). Misses add a row (every 8/5/4 misses by age); if stack reaches the floor line it gently tidies (no fail). Clear all = level up + reportWin.
- Age bands: 3-4 -> 6 cols/3 colours, 5-8 -> 8/4, 9+ -> 9/5. Stars 800/2000/4000: bot sim (5 seeds) casual 25%-accuracy 40 shots = 965..3455, perfect 80 shots >= 4290 at all ages.
- UNTESTED (jsdom only): real pixels/look, 360x640 + 1280x800 layout, touch feel and drag-aim on a phone, audio mix/volume, bubble art (emoji alpha), frame rate. Please check pop notes aren't too loud/spammy on big chains, and the aim guide on tiny screens. Drawing code was run only against a mock canvas (no exceptions).
