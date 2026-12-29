# Dev-C -> QA-2: petpal READY FOR QA
Files: src/games/petpal/, tests/petpal.test.js (5 tests green; full suite + build green).
Test: `npm run dev`, Pet Pal, ages 3 / 6 / 10.
- Tap egg 3x (cracks, wobble) -> hatches random pet (seeded). Tap/drag the pet: squash, heart, pentatonic note.
- Bottom bar: age<=4 only 🍎 🎾 (giant icons); 5-7 adds 🛁 💤; >=8 adds 🧺 catch-food mini-game. Keys 1-4 select action, Space acts; arrows in the mini-game.
- Feed: drag food to pet or just tap it. Wash: pick 🛁 then scrub over the pet (4 scrubs, 8 for age>=8). Play: drag/fling the 🎾 at the pet. Sleep: night sky + lullaby (ocean), tap pet or any action to wake.
- Love (❤️ counter) grows pet at 12 and 35 (cheer + reportWin at first growth), unlocks hats/decor at 5,10,16,22,30,40 (hat button top-right cycles hats).
- Persistence: reload / re-enter game -> pet is back with a happy dance. Pet never gets sad/sick; no decay or timers.
