# Dev-I -> QA: bikerace ready (T21)
- Files: src/games/bikerace/{manifest,logic,index}.js, tests/bikerace.test.js (+ tests/racing-ui.test.js).
- Side-scroller, 90 s ride, hold right half/Space/Right/D = pedal, hold left half/Left/A = lean back (wheelie on ground, backflips in air). Ramps launch; flips = 40 pts each, air time bonus, coins. Rider never crashes: bad landing = 0.9 s wobble + slight slow, bike snaps onto wheels.
- Physics: dt capped 50 ms, 8 ms substeps, vx/vy/angle/y clamped, NaN/huge dt tested; 6 s airtime safety net.
- Age: <=5 slower, gentler hills, auto-pedal 0.4, strong air auto-level; 6-7 auto-pedal 0.15.
- Score = distance/10 * (13/maxSpeed) + coins + trick pts. Stars [70,160,220]. Bot sim (7 seeds, median): age4 idle 180 / pedal 215 (max 228); age6 idle 82 / pedal 240; age10 idle 53 / pedal 285 / flipping bot 199 (max 236). Caveat: age-4 idle already reaches 2 stars (auto-pedal assist); 3 stars at age 4 needs real pedalling.
- Check in browser: 360x640 and 1280x800, multitouch (both halves), flip feel/readability, landing wobble look, coin arcs, ride-again, destroy 5x.
- Untested: real pixels/audio/perf; only spot-checked a mid-ride frame in a dev tab.
