# QA verdict: carracing (T20) -- PASS (with 1 MEDIUM perf issue + LOW notes)
Tested: production build, real browser pane, 360x640 + 1280x800, age 6 profile. jsdom: tests/carracing, racing-ui, games.smoke all green (236 tests).
Method note: pane rAF is ~2 fps, so a virtual-clock rAF shim stepped frames manually (50 ms dt for fast-forward, 16 ms for looks). Pointer input was synthetic PointerEvents (down/move/up) plus keyboard events; real mouse drag not used. Audio not heard (only checked no errors).

## Verified
- Menu (3 track buttons, Race!), Space starts from menu and from result screen. 3-2-1-GO countdown shown (banner WAAPI frozen in the pane so it looks semi-transparent there; real fade not verified).
- Full 3-lap race played to the podium on meadow (1st, 18 stars, 154 pts = 2 stars). Beach and space tracks rendered and driven (screenshots); all three themes look right, sprites opaque and readable, no road tearing (see LOW-2).
- Controls: hold right half, drag (analog), arrows/AD all steer the right way. Boost pad ("ZOOM!"), stars (+3 floaters), lap banners ("Last lap!"), bump sparkles OK.
- Rivals friendly: gentle bumps, no stopping. Player ended 1st when lazy or road-centering (25/25 seeds at age 4/6 even with zero steering).
- Enter/exit 5x incl. mid-race: rAF queue 0, canvases 0, document key listeners net 0, no console errors. Root is absolute inset:0; ResizeObserver used; fillStyle/globalAlpha reset before emoji; dt capped 50 ms, NaN guarded.
- Sim (my own, 25 seeds, meadow): age 4/6 never steering = 1st place always, 2 stars (median 139/142, min >=110), 3 stars (175) 0/25 lazy; age 10 lazy = 5th, 0 stars. 3 stars needs ~25 star pickups: reachable with aiming (I got 18 without aiming). Dev's star note confirmed; fine.

## Issues
1. MEDIUM perf: every emoji fillText runs at a font size that changes each frame (scenery/rivals/items scale with distance). In this pane that cost ~3.4 ms per emoji call, ~25 calls/frame = ~85 ms/frame while racing, vs ~0 ms when stopped (countdown). Real phones/GPU may be far better, but low-end Android could stutter. Repro: time frames before/after GO. Suggest quantising font sizes to integer steps (e.g. round to 2 px) or caching emoji to small offscreen canvases per size bucket.
2. LOW: faint horizontal hairline seams between road strips (visible at 1280x800).
3. LOW: steering is very quick: holding a half for ~1 s at speed carries the car from centre to well off the road (x clamp 1.6); in that state the car was drawn cropped at the screen's left/right edge at 360 wide (car partly off-screen while off-road). Consider clamping car x on screen or lowering the rate for age <=7.
4. LOW: result screen at 360x640: overlay is a tight fit (scrollbar appears, "Tracks" button near bottom edge) and the live HUD (lap / place / bar) shows through behind the stars. Hide HUD on result.
5. LOW: kid emoji head floats above the car body rather than sitting in the cockpit; host caption "Race finished!" lingers over a new race.
6. LOW: Math.random used for cosmetic dust/exhaust only (not game logic) - acceptable. Keys can stick if window loses focus mid-hold (no blur handler).
7. Scratch file: tests/zz_dbg.test.js not present.
