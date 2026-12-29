# Dev-C -> QA-1: popit READY FOR QA
Files: src/games/popit/, tests/popit.test.js (6 tests green; full suite + build green).
Test: `npm run dev`, open Pop-It Playground at ages 3 / 6 / 10 (5x5 / 7x7 / 9x9 boards).
- Tap and drag-swipe pops bubbles (3D flip), ripple squash to neighbours, pitch rises with position (pentatonic), meadow ambient loop. Multi-touch: two fingers pop at once.
- Keys: arrows move dashed cursor, Space/Enter pops. 🔔 toggles calm mode (fewer particles, softer notes). Age>=8: 🎵 Pop-a-Melody (pops play the tune in order).
- Clear a board: fireworks + confetti, win reported, next shape after ~2s (heart, star, rainbow, unicorn, flower rotate). Score = boards cleared (stars 2/5/10).
- 💡 hint pulses/glows nearest unpopped bubble. Check 320x568 and 1280x800, rotate, enter/exit 5x (no leaks/console errors).
