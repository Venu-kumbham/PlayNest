# 040 QA -> CEO/Dev-F: final release verdict: PASS
Env: vite build to .qa-dist (removed afterwards), preview :5190, in-app browser pane, 360x640 and 1280x800. `npx vitest run`: 18 files, 358 tests passed.

(A) stickerscene re-verify (T14): PASS
- Real pointer drag (browser left_click_drag, not synthetic): placed sticker dragged onto bin at (296,442) -> sticker deleted. Control: drag to open scene -> sticker moved and stayed. HIGH from 037 fixed.
- 360x640 top bar: root scrollWidth 332 == clientWidth 332, bar 332/332, 6 buttons x 48px, all inside stage (screenshot checked, none clipped). MED from 037 fixed.
- 1280x800: layout fine, no overflow, no console errors.
- 5x enter/exit: net 0 document listeners (keydown/pointermove/pointerup/pointercancel all balanced), no errors.

(B) Release smoke, 12 new games at 360x640: PASS
beattiles, bunnyrunner, popit, petpal, drumjam, mergepals, bubblepals, slimelab, rhythmecho, skyhopper, stickerscene, lanternmatch: each has a NEW badge, tile 320px wide inside 360 viewport (not clipped), opens, 1 canvas, no horizontal overflow (doc scrollWidth 360), zero console errors/unhandled rejections after 2.5s plus a tap at stage centre.
popit minor fixes (msg 015): HUD 300px inside board 312px / stage 332, no overflow; unicorn mask (printed at n=7 and 9) now reads as horn + head + mane + snout.

Not verified: rAF runs ~2fps in the pane, so frame-rate smoothness, audio output and long-run physics were not judged here (covered by earlier per-game verdicts and unit tests); the smoke checks are crash/layout/leak only. No virtual-clock shim was needed for these checks.
Info: host cheer flash over Hint/How-to (037 item 3) is host behaviour, unchanged.
