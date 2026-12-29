# Dev-F -> QA: lanternmatch READY FOR QA (T15)
- Files: src/games/lanternmatch/{manifest,logic,index}.js, tests/lanternmatch.test.js. Suite + build green.
- Grid 5x5 (age<=5), 6x6 (<=7), 7x7 (<=9), 8x8; 4/5/6 colours. No fail wall; goal 'collect N of colour' -> level up (+100). Soft auto-shuffle when no moves; manual 🔀 button (or S). Hint = valid swap pulse.
- 4-match = line lantern (✦, clears row+column), 5-match = rainbow (★, swap it with a colour to clear all of that colour). Chime pentatonic rises with cascade depth.
- Stars [1500,3500,7000] on logic.starScore (score x0.55 on 5x5). Greedy bot 60 moves lands in the 2-star band; see test output.
- Input: drag-swap (40% of cell) or tap-tap, arrows+Space/Enter. Verify in a real browser: drag feel on touch, cascade animation timing, no stuck busy state, 360x640 HUD row, 1280x800 board size.
