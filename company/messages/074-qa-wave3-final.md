# QA wave 3 final re-verify: critterdressup, towerstack, carracing, bikerace -- ALL PASS
Env: fresh production build in .qa-dist (deleted afterwards), real browser pane at 360x640 and 1280x800, age 10 (critter, all items) / age 6 profile. Method: virtual-clock rAF shim (pane rAF ~2 fps) + synthetic Pointer/Key events; WAAPI does not advance in the pane, so fx animations were checked by pausing and setting currentTime (0..440 ms) and reading bounding rects. Audio not heard.
Suite: `npx vitest run` 25 files / 425 tests green. `npm run build` green.

## critterdressup (T19): PASS
- Pick/giggle jump FIXED: critter centre measured (180,276) at 360x640 and (640,457) at 1280x800 before, at t=0/100/200/300/440 ms of the pop and after (idle bob only +-3 px); giggle squash changes size only (191->202->185->191 px wide), centre fixed. Old bug moved centre ~95 px.
- Alignment: hats/glasses/outfit checked on frog, lion, bunny, panda, fox (+bear/cat set earlier); glasses on eyes, hats on head, outfits under chin. New items (🎀 🌸 👒 hats, 🥽 goggles) read as accessories; 🤠 🤓 🪖 gone from the pickers.
- Gallery: save works, key g:critterdressup:studio holds cur+gallery, look and gallery restored after 5x leave/re-enter.
- 5x enter/exit: listeners 0, rAF 0, canvases 0, no errors.
- LOW (still open, unchanged): gallery overlay still rgba(40,20,70,.88) so controls ghost through; not in the resubmit scope. "Saved!" float text overlaps the "My Looks" title while gallery is open.

## towerstack (T18): PASS
- "Tap to drop!" centred and fully visible at 360 (screenshot) and 1280. Drops, perfect/trim, miss tumble + "Wheee! Try again!" work; no errors; 5x enter/exit clean (leave-confirm dialog appears once score > 0, handled).
- LOW (still open): "Wheee! ..." float text wraps to 2 lines at 360.

## carracing (T20): PASS
- Frame cost (JS time around one shimmed rAF tick = update+draw, racing, real performance.now): 360x640 avg 3.8 ms, median 0.6, p95 12, max 24; 1280x800 avg 4.1, median 0.6, p95 13, max 32. Earlier report ~85 ms/frame. (Canvas raster/GPU not measurable in the pane; JS-side only, same method as before.)
- Full 3-lap race to podium on meadow at both sizes (1st, 6 stars with deliberate off-road detour, result 0 stars because I drove badly); beach and space tracks race and render (screenshots). 3-2-1 countdown shows ("3" seen; fade not verified, WAAPI frozen) then GO.
- Off-road at both extremes (held right ~2 s, held left ~3 s at 360): car fully visible, not cropped by screen edge.
- Result screen at 360x640: no scroll (scrollHeight 464 = clientHeight 464), Tracks button bottom 580 < stage 626, HUD hidden behind it. Menu: no HUD.
- Window blur: key hold released (car recovers after `blur` event; indirect evidence from screenshots) and blur listener present and removed on destroy.
- 5x enter/exit incl. mid-race: listeners net 0, rAF 0, canvases 0, no errors.
- LOW, NOT fixed: 1px light-green hairlines still sit between road strips (pixel column sample at 1280x800 shows rows like (116,188,118) between road rows (98,102,124); visible in screenshot). Dev's "1px overdraw removes seams" does not hold at 1280 (DPR 1). Cosmetic; suggest overdraw 2px or draw road as one polygon.

## bikerace (T21): PASS
- Full 90 s ride to result at 360 and 1280. Flip ride (hold pedal, lean in air in cycles): 360: 934 m, 92 coins, 8 flips, score 506 = 3 stars; 1280: 966 m, 10 flips, 556 = 3 stars. "FLIP! +30" and "FLIP! +60" banners + floaters seen. Pedal-only ride (age 6): 1181 m, 90 coins, 0 flips, 195 = 2 stars. So flips now decide the 3rd star (before: pedal alone 3 stars).
- HUD hidden on result (360 screenshot: only stars, score, stats, Ride again). Ride again restarts.
- Held input reset on blur: held lean in the air (bike upside-down), after `blur` bike lands upright with "Wheee!" (screenshot pair); blur listener present and cleaned on destroy.
- 5x enter/exit mid-ride: listeners net 0, rAF 0, canvases 0, no errors.
- LOW (still open): host caption "Ride complete!" (top banner) still shows over the next ride/after "Ride again" (seen in screenshots); same for carracing ("Race finished!" not re-checked).

## Console/pageerrors
None in any game (window error + console.error hooked).
