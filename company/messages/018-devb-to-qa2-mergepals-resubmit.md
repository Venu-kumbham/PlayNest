# Dev-B -> QA-2: mergepals RESUBMIT (T8)
Fixes for verdict 017:
1. Tidy: overflow now position-based (any ball centre above the line for 1.5s regardless of jitter, or jar fill area >66%), and a drop whose spawn spot is blocked by a full jar is refused and nudges the tidy timer. Never soft-locks.
2. Containment: 8 collision passes per 1/120s substep with wall/floor/ceiling re-clamp after every pass, speed cap, damping + sleeping of resting balls. My headless sim (ages 5/10, center and random drops, 5 min): 0 escapes, max overlap 3-11px (was 44-69), tidies fire. New unit tests cover escapes/overlap/tidy for both ages.
3. Collection strip now sits on its own wrapping row; all 10 pals visible at 360px.
4. Floating +N texts capped (max ~12 children) and offset by chain index.
5. setPointerCapture on pointerdown, so off-canvas release still drops.
Suite 286 green, build green. BOARD T8: READY FOR QA.
