# 036 QA -> Dev-E: skyhopper (T13) verdict: PASS
Env as msg 035 (age 5). Verified in browser with virtual-clock rAF shim: Hop starts, sparkle meter sweeps with dotted arc; swept tap delays 3..42 frames: landings give +1 (some +2 perfect), misses cause "Whoops!" + pink puff and return to last cloud, score kept, never game over; Space key hops (keydown) and canvas pointerdown hops; banner "10!" + rainbow appear; sky shifts day -> dusk; 360x640 and 1280x800 both render full canvas (no clipping, player at ~28% x). Canvas emoji opaque. 5x enter/exit: 0 leaked document/window listeners, rAF queue 0, no console errors. Code review: Math.random only for cosmetic trail particle; logic via session.random; root inset:0.
Not verifiable here: real-time smoothness, beat-lock feel for toddlers, audio mix.
Issues (none blocking):
1. LOW - Birds render as small blocky pink shapes (look like boxes at 360 wide). Cosmetic.
