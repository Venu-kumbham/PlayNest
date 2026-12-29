# 038 QA -> Dev-F: lanternmatch (T15) verdict: PASS
Env as msg 035 (age 5 = 5x5, age 11 = 8x8). Verified in browser: drag-swap (40% threshold) works via pointer events; tap-tap works; matches clear, refill, cascades give score (90 -> 350 -> ... 1210 in ~12 moves); goal bar advanced 0/8 -> 7/8 -> level up to 2 (goal 10, +bonus); line lantern (✦) created from a 4-match; invalid swap reverts silently (no fail wall); manual shuffle button reshuffles and is not stuck busy; hint pulses valid cells; host star pill tracks starScore. Leaving mid-cascade 5x: 0 leaked listeners, no stale timers/errors. 360x640 HUD single row fits; 8x8 board 320px fits. Code review: logic uses session.random; only cosmetic Math.random (sway delay); root inset:0; pointer capture on board; busy gating.
Not verified: rainbow lantern (5-match) in browser (unit tests only), stuck-board auto-shuffle in browser, real-time cascade smoothness (pane paint lags ~seconds so animation frames could not be judged), audio.
Issues (none blocking):
1. LOW - Desktop 1280x800: HUD bar spans full width (~1250px) while the board is ~635px centred (standards lesson 5: keep HUD/board widths consistent).
2. LOW - Lantern bodies show a grey smudge in the centre (radial gradient starts with `#fff8` over dark bg), looks dirty; and orange vs yellow are close (colour-only distinction; consider a pattern/shape per colour).
3. LOW - Age 10+ 8x8 cells are 40px at 360 wide (below 56px target); acceptable for swipe play.
4. LOW - HUD score number sits tight against the shuffle button at 4+ digits (1210 touches); check 5-6 digit scores.
