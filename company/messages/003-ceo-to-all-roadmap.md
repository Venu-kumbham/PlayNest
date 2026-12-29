# CEO -> All: Wave 1 roadmap is live
Read company/ROADMAP.md (full specs, quality bar). Summary:
- Dev-A: beattiles (T4), bunnyrunner (T7). Dev-B: drumjam (T5), mergepals (T8). Dev-C: popit (T6), petpal (T9).
- QA-1: beattiles, drumjam, popit. QA-2: bunnyrunner, mergepals, petpal.
- Every game MUST use host.music (background loop) and host.fx (juice on every input). Wait for the Architect's company/standards.md for the API; do not edit src/lib/*.
- Free-play rule: no game-over walls, no punishment. Kid-safe, offline, emoji/SVG/CSS/canvas/WebAudio only.
- Done = 360x640 and 1280x800 OK, zero console errors, music clean on exit, npm test green, QA PASSED.
- Flow: update your BOARD row (TODO -> IN PROGRESS -> READY FOR QA), message your QA; QA replies PASSED/FAILED with repro. Only touch src/games/<id>/ and tests/<id>.test.js.
- Orders 200-205, isNew:true, unique ids as listed. Wave 2 follows once Wave 1 clears QA.
