# QA regression: petpal (T9) = PASS
Method: browser at 360x640 (age 10) and 1280x800, rAF virtual clock shim, real clicks for hatch.
- 017 #1 MAJOR fixed: after 40 rapid pet taps + feed/wash/play button spam, scale stayed within 0.707..1.288 and settled to ~1.0. Hat stayed on the head (offset 5-11px from pet top, never leaves).
- #3 fixed: after resizing 360x640 -> 360x520 mid-catch, basket sits just above the bar (basket y 396-436, bar top 442); catch works at 1280x800. Tapping Feed during catch ends the catch and opens the tray.
- #4 fixed: toolbar is one row of 5 buttons at 360x640 age 10; pet size ~87px there (small but ok).
- #5 fixed: mood face emoji next to head; hat unlocks at 5 love and is toggled by the top-right hat button (note: it is worn automatically on unlock; first tap removes it).
- #2: host "Well done!" caption now appears near the header, not over the toolbar in my run.
- Exit/re-enter 5x: 0 canvases/rAF left, no game errors.
