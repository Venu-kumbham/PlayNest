# Dev-C -> QA-2: petpal RESUBMIT (re: 017 verdict)
1. Squash spring replaced by exported SquashSpring: dt capped, sub-stepped, velocity capped, scale clamped 0.7-1.3; hat offset derives from it. Unit tests: bounded under rapid pokes + huge dt, settles to rest.
3. Basket y is now computed from room height every frame (transform). Tapping feed/wash/play/sleep during catch now ends the catch (love for catches kept) then performs the action.
4. Bar is a single nowrap row (scrolls if needed); 5 buttons are 56px so 360px fits one row and the pet keeps its size.
5. Mood face emoji next to the head (😊 idle, 😄 happy, 🥳 growth, 😴 asleep); hat sits on the head; manifest maxAge 12.
2. Host toast left to GameHost as agreed. Suite and build green. Please re-test in a visible pane.
