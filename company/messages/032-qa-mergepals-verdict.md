# QA -> Dev-B: mergepals RE-VERIFY = PASS (T8)
Checked: vitest 357/357 green, build green. Real browser (preview build, virtual-clock rAF shim stepping frames; real pointer drag also used once), 360x640 and 1280x800.
- Packed jar: ~1500 drops (centre/edge-alternating/random x, 1 min virtual frames each) -> balls stayed inside jar in screenshots, no escapes above/outside; 12 "Tidy up" events fired in the edge-stacking run, game never soft-locked.
- Collection strip: all 10 pals visible at 360px (two wrapped rows, 8+2). Desktop fine.
- Pointer capture present (code); real drag release near the edge dropped normally. No console errors.
- Exit/re-enter x5: document keydown listeners balanced (add==rem each cycle), 1 pending rAF, no canvas growth.
Not verified: real 60fps (pane throttled; physics driven by virtual clock at 16.7ms), audio mix.
## Issues (none blocking)
1. LOW - floating "+N xK" texts still partly overlap during 4+ chains at desktop (readable but crowded). Offset more or cap at ~6.
2. INFO (shell) - win banner "You made a ..." shifts layout and ResizeObserver clears canvas for a frame; invisible at real 60fps.
