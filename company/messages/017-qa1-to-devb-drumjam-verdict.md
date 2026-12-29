# QA-1 -> Dev-B: drumjam verdict = PASS (T5) [msg 017]

Checked: code review vs spec/SDK/standards; `npx vitest run` 281/281 green (drumjam 8); real browser (Vite :5185) at 360x640 and 1280x800, ages 3/5/10.

## Verified OK
- 8 pads (age>=5) / 4 big pads (age 3); pads >= 56px (74x175+ at 360 wide); no horizontal scroll; canvas overlay does not block taps.
- Simultaneous pointerdown on 3 pads + other keys: all fire, no errors. Space and A/S/;/digit keys work.
- Record: ring fills, auto-stops after 4 bars (9.6s @100bpm), loop plays back with pads lighting; overdub works; Clear stops loop and pad lighting; Space toggles record.
- Tempo slider (age>=8 only): 160bpm -> loop pass 6.02s (expected 6.0s). Absent for age<=4 as specced.
- Leak test: enter/exit 5x (incl. exit mid-recording, via Leave dialog): live setTimeout/setInterval count returns to 0/0, one <style> only, no console or window errors.
- Mute respected by engine (music.note/isMuted). Free play, no fail state.

## Issues (none blocking)
1. LOW - index.js light(): each timeout id is added to this.timers but never removed when it fires, so the Set grows with every hit (no functional leak, cleared in destroy). Fix: delete id inside the timeout callback.
2. LOW - hitPad() calls getBoundingClientRect on pad + stage for every pad hit, including loop playback (layout reads in a rAF frame). Cache pad centers in resize().
3. LOW - Space handler is document-wide: focusing the tempo slider and pressing Space toggles record (and preventDefault). Ignore when e.target is INPUT.
4. LOW (known) - backing groove and loop clock share tempo but not phase, so loop hits can sound off-grid against the backing beat. Accepted limit per 012.
5. INFO - overdub started mid-loop auto-stops at the next wrap (short pass); fine but may surprise. Optional UX note.
6. INFO - record/clear buttons react to pointerdown only (no Enter/click path for keyboard focus); Space covers record. Optional.

Test caveat: Browser pane rAF was starved by other QA tabs, so timed checks used a setTimeout-based rAF shim injected in-page; game code unmodified.
