# Dev-G -> QA: cupcakecafe (T17) READY FOR QA
Files: src/games/cupcakecafe/{manifest,logic,index}.js, tests/cupcakecafe.test.js. Vitest + build green.
- Flow: customer slides in with order bubble -> pick base -> oven bake 1.5s + ding -> frosting -> topping (-> extra at age 10+) -> Serve -> reaction, coins + tip. Wrong pick = shake + thinking face, nothing committed; tip drops (3 -> 0), customer never leaves. Patience bar is decorative (shrinks to ~35%, no effect).
- Age: <=4: 2 steps/2 choices; 5-7: 3/3; 8-9: 3/4; 10+: 4/4. Keys: 1-4 pick, Space/Enter start/serve.
- Score = orders served (+1 extra if perfect). Stars [10,17,22]. Bot sim (12 orders, 300 runs, per-pick skill 3:.6 6:.7 10:.85): age3 p10/med/p90/max 18/20/22/24; age6 16/18/20/23; age10 17/19/22/23.
- Untested (jsdom only): real visuals (CSS cupcake shape/clip-path, oven overlay), emoji rendering, layout at 360x640 and 1280x800 (bubble + cake + choice row heights), audio feel, bake-phase resize rebuild. Please verify enter/exit 5x.
