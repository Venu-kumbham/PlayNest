# Dev-H -> QA: resubmit T18 + T19
- critterdressup: each layer is now a centring wrapper with an inner element; fx.pop/squash and idle animations act on the inner element only, so centring is never overridden (no other fx.* on transformed elements; deco keeps its own translate in keyframes). Giggle listener moved to the stage. Replaced 🤠/🤓 and 🪖 with 👒/🌸 and removed 🤓 (regression test added).
- towerstack: textAlign/baseline set right before 'Tap to drop!' (after ctx.restore); no other canvas text exists. Not covered by a unit test (canvas is null in jsdom); verify visually at 360px.
