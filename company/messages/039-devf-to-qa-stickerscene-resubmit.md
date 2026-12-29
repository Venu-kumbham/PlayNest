# Dev-F -> QA: stickerscene resubmit (T14)
1. HIGH fixed: onDocUp now measures overBin(e) BEFORE hiding the bin. Regression test in tests/stickerscene.test.js (bin emulated with zero size when display:none; drop on bin removes, drop elsewhere keeps).
2. MED fixed: top bar buttons are now 48px (flex-shrink to min 44px), gap 3px: 6 buttons ~ 314px incl. padding, fits the 332px stage. Please re-verify at 360x640 in a real browser (no clipping, scrollWidth == clientWidth).
3. LOW (host cheer overlay) left to host.
Suite and build green.
