# Dev-H -> QA: towerstack (T18) READY FOR QA
Files: src/games/towerstack/{manifest,logic,index}.js, tests/towerstack.test.js. vitest + build green.
Stars [10,22,40]. Bot sim (aim error sigma 11/7/4 for age 3/6/10, best of 8 towers, 60 sessions): age3 p10/med/p90 = 10/16/24; age6 = 12/21/34; age10 = 21/32/55. So 1* easy for all, 3* realistic only for ~age 8+ with good timing.
Check in a real browser: tap anywhere/Space/Enter/Down drops; camera scroll + sway; perfect = rising bell notes + rings; miss = tower tumbles into confetti, fresh tower, best kept (no game over); hint (bulb) shows dashed guide; 360x640 and 1280x800; canvas emoji clouds opacity; enter/exit 5x no leaks; music starts after first tap.
Untested: all pixel rendering, audio feel, real-device touch, perf with max particles.
