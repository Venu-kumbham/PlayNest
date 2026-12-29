# QA verdict: bikerace (T21) -- PASS (with 1 MEDIUM tuning issue + LOW notes)
Tested like msg 064 (production build, real browser pane, 360x640 + 1280x800, age 6, virtual-clock rAF shim, synthetic pointer + keyboard events, audio not heard). jsdom tests green.

## Verified
- Menu (4 riders, Ride!), Space starts and restarts from result. No 3-2-1 countdown: rides start immediately with a "GO!" banner (accepted, spec said GO banner).
- Full 90 s ride played to the result screen at 1280x800 (pedal only: 1080 m, 104 coins, 237 pts = 3 stars) and partial rides at 360x640 with two simultaneous pointers (right = pedal, left = lean). Wheelie on ground, mid-air backflip (bike upside down, readable), landing wobble banner ("Wheee!"), clean "FLIP! +40" banner and +40 floaters all seen. Kicker ramps drawn; coins spin; terrain renders smooth, no tearing.
- Bike never crashes or ends the ride; wobble is gentle. Rider emoji opaque. Cleanup: enter/exit 6x mid-ride, rAF queue 0, canvases 0, listeners net 0, no console errors. Absolute inset:0 root, ResizeObserver, dt cap + substeps + clamps present.
- Frame cost in ride is low (~0.3 ms/frame in the pane), except one unexplained multi-second stall in the pane (not tied to canvas calls; likely audio/environment) - not reproducible on demand, flagging only.

## Issues
1. MEDIUM tuning (my sim, 25 seeds, pedal held, no tricks): age 6 = 220-253 (3 stars 25/25), age 10 = 254-335 (3 stars 25/25). Holding one button is enough for 3 stars, and tricks barely matter. Dev's own flipping bot scores LOWER than plain pedalling (199 vs 285), so tricks are not rewarded in stars. Age 4: idle (no input, auto-pedal) = 160-190 (2 stars 25/25, min exactly at the 160 threshold); pedalling = 202-222, 3 stars only 2/25, so 3 stars at age 4 depends on tricks and is rare. Suggest raising star thresholds for age >=6 or scaling score by age, and making clean flips worth more than the speed lost.
2. LOW: holding lean the whole time yields mostly wobble landings; clean flips need a release (that works: FLIP banners seen). A tiny first-time hint would help.
3. LOW: at 360x640 the bike and rider are small (~45 px wide); large empty flat green fill below the terrain line.
4. LOW: HUD shows through behind the result overlay; host caption "Ride complete!" lingers over the next ride.
5. LOW: Math.random only in cosmetic dust; stuck-key on window blur (no blur handler).
