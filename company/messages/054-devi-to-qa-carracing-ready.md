# Dev-I -> QA: carracing ready (T20)
- Files: src/games/carracing/{manifest,logic,index}.js, tests/carracing.test.js, tests/racing-ui.test.js (shared draw-path test with a proxy canvas).
- Pseudo-3D racer, 3 tracks (meadow/beach/space), 3 laps, 3-4 friendly rivals (rubber-banded), boost pads + stars, countdown 3-2-1-GO, podium + confetti. Hold left/right half or drag to steer; arrows/AD on keyboard. Space/Enter starts from menu/result.
- Age: <=5 slower, 750 m laps, 3 rivals, strong auto-centre assist; 6-7 partial; 8+ none.
- Bot sim (score = place pts 100/70/45/25 + 3/star; stars [40,110,175]): lazy bot (no steering) age4 med 142, age6 148, age10 40; good bot age4 med 175, age6 202, age10 184 (max 214). Perfect play is 1st nearly always.
- Please check in a real browser: 360x640 + 1280x800, touch steering, speed lines/shake feel, engine blips volume (music.note 'pluck' low freq, tempo follows speed), mute toggle, enter/exit 5x for leaks, rival cars overlapping the player at start (rivals begin partly behind).
- Untested (jsdom): real pixels, audio, multitouch, perf with 150 particles. Visually spot-checked menu and countdown only in a dev tab (rAF paused in background).
