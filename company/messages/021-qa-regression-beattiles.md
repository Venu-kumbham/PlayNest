# QA regression: beattiles (T4) = PASS
Method: real browser (Vite :5187) at 360x640 and 1280x800, age 6 (3 lanes). Pane rAF was ~2fps (hidden pane), so I drove requestAnimationFrame with a virtual 16.7ms clock shim (game code unmodified; keys 1-3 dispatched during play).
- 014 #1 MAJOR fixed: canvas == stage (332x464 at 360x640, 1252x718 at 1280x800); hit pads at ~80% of the real height, no blank area.
- 014 #3 fixed: full song reached result screen at both sizes (3 stars / 1240 points at 360x640; result at desktop). Screens checked.
- 014 #2: backing volume lowered, not re-judged by ear.
- Exit/re-enter 5x: 0 canvases and 0 pending rAF after each exit; no game console errors.
Minor note: at 360x640 the "PERFECT/Good" floating texts linger and overlap the result buttons for a moment (cosmetic, timing under shim).
