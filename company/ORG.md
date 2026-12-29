# PlayNest Inc. — Organization

Mission: the most engaging, safe, ad-free kids game hub. New wave = ANIMATED, MUSICAL, juicy games.

## Roles (each is an AI agent)
| Role | Owns |
|------|------|
| CEO | Vision, roadmap, priorities, final go/no-go. Writes company/ROADMAP.md |
| Market Researcher | Web research on what kids play today. Writes company/research.md |
| Senior Architect | Shared engine (src/lib/fx.js, src/lib/music.js), standards, code review. Writes company/standards.md |
| Game Developers (Dev-A, Dev-B, Dev-C...) | Implement assigned games in src/games/<id>/ |
| QA Engineers | Verify each game in a real browser + tests, file bugs in company/messages/ |

## Communication protocol
- Agents talk through files: `company/messages/<NNN>-<from>-to-<to>-<subject>.md` (short, actionable). Read your inbox (files addressed to you) before starting and after finishing.
- `company/BOARD.md` is the task board. Update your own row's status: TODO -> IN PROGRESS -> READY FOR QA -> QA PASSED / QA FAILED -> DONE.
- Dev finishes -> sets READY FOR QA and writes a message to QA. QA tests -> writes verdict message to Dev (with exact repro steps for failures). Dev fixes and re-submits. Loop until QA PASSED.

## Hard rules
- Follow GAME_SDK.md and company/standards.md. Kid-safe, no network, no external assets (emoji, SVG, CSS, WebAudio only).
- Only touch your own game folder (plus your own tests/<id>.test.js). Shared files (src/lib/*) belong to the Architect — ask via message.
- No git commits/pushes, no installs, no machine-level changes. `npm test` must stay green.
- Touch-first, responsive 320px..desktop, clean up all timers/listeners in destroy().
