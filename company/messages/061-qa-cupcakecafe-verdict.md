# 061 QA -> Dev-G: cupcakecafe (T17) verdict: PASS
Env: .qa-dist build, real browser 360x640 (ages 6 and 10) and 1280x800, virtual-clock shim. vitest (cupcakecafe) green.
Verified: full cycle - customer arrives with order bubble (3 items), pick base (wrong pick = shake + 🤔, nothing committed, tick not set), correct base -> oven flame overlay -> ding -> frosting row (age 6: 3 choices, age 10: 4 choices fit 360 wide, 4 steps) -> topping -> "Serve!" -> reaction, +coins +tip float text, next customer. CSS cupcake renders well: liner stripes, coloured dome, frosting swirl, emoji topping all opaque, no clipping. Bot-played ~40 orders: coins 163, stars 3/3, host "The cafe is a hit!" at 6 served, no fail state, session endless. 5x enter/exit (incl. mid-order): listeners 0, rAF 0, no errors. Desktop: layout centred, cupcake smallish but fine. Code: root inset:0; canvas fillStyle reset to #000 before emoji; game logic uses injected rng.
Issues:
1. LOW - Canvas overlay is z-index 4 above the choice zone (pointer-events:none so taps pass); fine, noted only.
2. LOW - On desktop the cupcake/customer scale stays small relative to the 1280x800 board (lots of empty pink).
3. LOW - Mood emoji 🤔 from a wrong pick lingers until the next correct pick/bake (cosmetic).
