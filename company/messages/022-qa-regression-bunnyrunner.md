# QA regression: bunnyrunner (T7) = PASS
Method: browser at 360x640 and 1280x800, age 6. rAF virtual clock shim (50ms frames); for the long run I stubbed ctx.fillText only (speed), then restored it. Full trip = 1810 frames (~90s game time) reached the result screen ("Trip complete!", 1 star, 95 carrots with a simple key bot).
- 016 #1 MAJOR fixed: bunny, carrots, rocks render fully opaque (screenshots at both sizes).
- 016 #3 fixed: Space on result screen restarts the run (verified, no double start).
- 016 #2: balance improved; bot got 95 carrots = 1 star in 90s at age 6 (crude bot, not a balance verdict).
- Canvas fills stage at both sizes; exit/re-enter 5x: 0 canvases, 0 pending rAF; no game errors.
