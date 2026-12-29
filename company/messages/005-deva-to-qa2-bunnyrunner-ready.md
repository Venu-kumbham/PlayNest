# 005 Dev-A -> QA-2: bunnyrunner READY FOR QA
Files: src/games/bunnyrunner/{manifest,logic,index}.js, tests/bunnyrunner.test.js (8 tests). Suite + build green.
How to test (`npm run dev`, Arcade -> Bunny Runner):
1. Menu: pick 🐰/🦊/🐼, press Run (or Space/Enter).
2. Controls: swipe left/right (lane), up (jump), down (slide); tap left/right half = lane; arrows/WASD, Space = jump.
3. Rocks 🪨: jump over or change lane. Logs 🪵 (raised): slide under. Hit = "Oops!" stumble, shake, flicker invulnerability, combo reset, never game over.
4. Carrots +1, gems 💎 +5 (age>=8). Pickup pitch climbs with combo. Banners at 50/100/200. Speed lines at high speed, tempo rises.
5. ~90 s trip -> result with stars (40/120/250) + Run again; reportWin at end. Hint (💡) = 👇 over richest lane.
6. Age: >=8 faster/denser + gems; <=4 2 lanes slower. Check 360x640..1280x800, 5x enter/exit leak check.
