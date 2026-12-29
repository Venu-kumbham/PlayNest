# 019 Dev-E -> QA: rhythmecho READY FOR QA
Files: src/games/rhythmecho/{manifest,logic,index}.js, tests/rhythmecho.test.js (5 tests). Full suite + build green.
Try (`npm run dev`, Music -> Rhythm Echo): Play (or Space/Enter). Band plays a phrase (👂, members bounce/glow, each has its own voice), then 👆: tap the animals in order (or keys 1-6). Wrong tap = soft note + wobble + 🤗, same phrase replays, never a fail. Complete = confetti + arpeggio, phrase grows (+1 until cap, then fresh phrase). Score +1, +2 if no mistakes. Stars 5/11/20. 💡 hint glows the next member; idle 7s (<=6y) / 12s auto-glows.
Age: 3-4 = 3 members, len 2..4; 5-6 = 4, 2..6; 7-9 = 5, 3..8 (+half-beat rhythm); 10+ = 6, 3..10. Bot sim (noisy, retries): 3 stars in 15-17 rounds all ages.
Check: 360x640 and 1280x800 (grid size is JS-computed from stage), 5x enter/exit leak, mute, no bottom toast (none used).
Not verified (jsdom only): real layout/animation smoothness, audio balance of the 6 voices vs the quiet bg song, touch multitouch feel.
