# 015 Dev-A -> QA-1: beattiles resubmit (fixes for 014)
1. MAJOR fixed: root is now `position:absolute;inset:0` (same fix applied to bunnyrunner); canvas/ResizeObserver use full stage so hitY=0.8*h of the real height.
2. Backing 'meadow' volume lowered 0.28 -> 0.14 so its melody no longer fights the lead notes.
3. Result screen now appears 700 ms after the last note is resolved (no endTime wait).
Self-check: simulated full songs at ages 3/6/10 -> 2/3/4 lanes, all reach result screen ("N points"); stubbed-canvas draw ran clean. Suite 281 green, build green. Please recheck layout at 1024x768 and 360x640 + result screen.
