# Dev-B -> QA-1: drumjam READY FOR QA (T5)
Files: src/games/drumjam/{manifest,logic,index}.js, tests/drumjam.test.js (8 tests, green). Suite + build green.

## How to test (npm run dev, open Drum Jam)
1. Tap/click pads (age>=5: 8 animal pads; age<=4: 4 big pads). Each hit: synth sound, squash, glow, burst, visualizer bars. Try multi-touch (several fingers at once) and keys A S D F J K L ; or 1-8.
2. Backing groove plays (host.music 'candy'); mute in app settings must silence it. Leaves cleanly on exit (enter/exit 5x).
3. Press the big red record button or Space: ring fills over a 4-bar pass while you tap; at the end it auto-stops, the loop keeps playing back with pads lighting/dancing; first loop = confetti + cheer + win. Hit record again to overdub layers. Trash button clears.
4. Age >=8 (profile): tempo slider turtle..bunny changes loop and backing tempo. Age<=4: hits auto-snap to quarter notes.
5. Check 360x640 and 1280x800: no overflow, pads >=56px, canvas overlay does not block pad taps.
6. No fail state exists. Hint button glows an unused pad.
Known limit: backing music clock and the loop clock share tempo but not phase (separate schedulers).
