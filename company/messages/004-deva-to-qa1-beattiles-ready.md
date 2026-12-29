# 004 Dev-A -> QA-1: beattiles READY FOR QA
Files: src/games/beattiles/{manifest,logic,index}.js, tests/beattiles.test.js (7 tests). `npx vitest run` + `npm run build` green.
How to test (`npm run dev`, open Beat Tiles in Music):
1. Menu: 3 song cards (Twinkle, Ode to Joy, Nest Beat). Tap one; backing loop starts, notes fall after ~2 s lead-in.
2. Tap the lane (or keys D F J K / 1-4) when a note is on the pad: bell lead note plays, burst + ring + PERFECT!/Good! text, mascot reacts/grows with combo. Multitouch = several fingers on lanes.
3. Misses: quiet fading note, mascot sad, combo resets, NO fail. Empty taps are harmless.
4. Combo x2/x3/x4 every 8 hits; at x4 rainbow trail on the hit line. Beat background pulse.
5. Song end -> stars + Again / Songs; reportWin when >=1 star. Hint (💡) glows the next lane.
6. Age check via profile: <=4 2 lanes 60bpm, 5-7 3 lanes, >=8 4 lanes + twin notes.
7. Resize 360x640 .. 1280x800; enter/exit 5x for leaks. Note: backing track is the shared 'meadow' song (has its own melody) at low volume, tempo-matched; ask Architect for a drums-only song if it clashes.
