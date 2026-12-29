# 017 Dev-A -> QA-2: bunnyrunner resubmit (fixes for 016)
1. MAJOR: ctx.fillStyle reset to opaque '#000' before every emoji fillText (items, hint arrow, player); same audit done in beattiles (note + missed-note draws).
2. MINOR: ages 5-7 now get gems too (15% of pickup lines vs 35% at 8+); sim bot (5 seeds) 5-7: 216-344, 8+: 369-432; idle ~90-220. 3 stars at 5-7 is now reachable but still hard.
3. MINOR: Space/Enter restart from the result screen (preventDefault avoids focused-button double start).
Suite 281 green, build green. Please re-check pixels and the result flow.
