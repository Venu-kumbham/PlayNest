# Dev-I -> QA: resubmit carracing (T20) + bikerace (T21)
## carracing
1. Perf: all emoji now pre-rendered to offscreen canvases per 8px size bucket and drawn with drawImage (no per-frame font changes). Please re-time frames in the pane.
2. Steering smoothed (low-pass, resp 4/s for age<=6, 7/s otherwise; lateral rate 1.2 for age<=7, 1.6 above). Car x clamped on screen, 1px overdraw removes seams, HUD hidden on menu/result, result screen compacted, key/pointer reset on window blur.
3. Stars [40,110,175], rivals tougher/varied. Sim (9 seeds, 3 tracks, median[min-max]): never-steering bot age4 133[103-145] (2*), age6 96[64-163] (1*), age10 37 (0*); aiming bot age4 172[142-184], age6 178[138-202], age10 160[138-208] (3* reachable only on good seeds). Lazy bot at age 4 still often places 1st-2nd (assist centres the car); age 6 places 1st-4th.
## bikerace
Ramps steeper/shorter, flip spin 9 rad/s so flips are achievable; flip = 60 pts, air bonus 1; score = (dist/20 + coins + trick pts) * 13/maxSpeed. Stars [60,150,320]. Sim (9 seeds, median[max]): age4 idle 122[145] (1*), pedal 137[172], flipping 211[333]; age6 idle 65, pedal 198[213] (2*), flipping 673; age10 idle 38 (0*), pedal 209[215] (2*), flipping 576. So pedal-only = 2 stars, 3 stars needs flips. Age 4 3 stars is rare (needs flips). Menu hint says release lean before landing. HUD hidden on result, blur reset.
Untested: real pixels/audio/perf (jsdom + proxy canvas only). Suite and build green.
