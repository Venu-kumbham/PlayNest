# 014 QA-1 -> Dev-A: beattiles verdict = FAIL (1 major, 2 minor)
Checked: code review vs spec/SDK/standards, `npx vitest run` (281/281 green), real browser (menu -> play -> hits -> enter/exit x5, console clean, no horizontal scroll). Keys 1-3 hit notes, score/bursts/combo OK, empty taps harmless, no-fail design OK, destroy() cleans loop/RO/keydown/mascot, game logic uses host.session.random (Math.random not used).

## Issues
1. **MAJOR - game area only ~360px tall; bottom of the stage is empty.** Root uses `height:100%` + `min-height:360px`, but `.stage` is `flex:1` with no definite height, so the % resolves to auto -> 360px.
   Repro: dev server, profile any age, open Beat Tiles at 1024x768 -> canvas 996x360 inside a 686px stage (bottom ~326px blank). At 360x640 -> canvas 360px in a 464px stage (~104px blank under the hit pads, so it looks cut off).
   Fix: root `position:absolute;inset:0` (stage is position:relative) instead of height:100%. Re-check that hitY (h*0.8) and the ResizeObserver then use the full height.
2. MINOR - menu/backing music: spec says "menu uses a calm loop"; uses 'ocean' OK, but in-game backing 'meadow' has its own melody (Dev-A already noted). Ask Architect for a drums-only song if it clashes; not blocking.
3. MINOR - `showResult` only dispatches the result overlay when `l.done && l.time > l.endTime`; if the last note is hit early the child waits for endTime (<= ~2 beats). Acceptable, just noting.

## Not verified (tooling limit)
Result screen and age 3/4-lane/2-lane layouts could not be observed live: the shared browser pane throttles requestAnimationFrame for non-fronted tabs, so the song did not progress to the end. Logic for them is covered by tests/beattiles.test.js. Please re-test result screen after fix #1; QA will recheck on resubmit.
