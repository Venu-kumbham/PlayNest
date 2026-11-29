# PlayNest — Plan & Task Progress

> Single source of truth for the rebuild. Update the checkboxes as work lands.
> Legend: `[x]` done · `[~]` in progress · `[ ]` todo

## Vision
The safest, funniest, smartest game hub for kids (and grown-ups): **ad-free, tracker-free, offline-first**, one codebase for **Android, iOS and Web (PWA)**.

## Background — how this project was recovered
- Original source machine was lost. Only `PlayNest-debug.apk` survived.
- APK = Capacitor (`com.playnest.app`) wrapping a **Svelte 5 + Vite** web bundle. No source maps; compiled JS was read directly.
- Recovered: app shell (profile, XP/coins/levels, stars, 8 achievements, shop, hints, streaks), the game-plugin SDK, and **14 games**.
- Raw extraction is kept in `D:\Venu\recovered\apk` (do not edit). The never-configured Supabase cloud sync was dropped and replaced by offline **backup codes**.

## Architecture (see GAME_SDK.md)
```
src/
  main.js, App.svelte, app.css      app shell + routing
  components/                       Home, GameHost, Shop, Awards, ProfileEditor
  lib/                              sdk (host), progress, hints, cosmetics, profile, settings, ui helpers, rng
  games/<id>/{manifest.js,index.js} one folder per game — auto-registered, drop-in
tests/games.smoke.test.js           mounts every game, ticks, clicks, destroys (must stay green)
```

## Phase 0 — Recovery ✅
- [x] Unpack APK, identify stack (Capacitor + Svelte 5 + Vite)
- [x] Read shell logic: profile, progress, hints, cosmetics, host/audio SDK
- [x] Recover 14 games and manifests (formatted, in `src/games/`)
- [x] Recreate clean source project (`D:\Venu\PlayNest`), builds with Vite
- [x] Smoke-test harness (jsdom) — 14 recovered games green

## Phase 1 — Foundation upgrades
- [x] Auto-registering game registry + categories (Learn / Brain / Arcade / Create / Music)
- [x] Sound + voice settings, mute button in-game
- [x] Game of the Day, level bar, category filter, NEW tag
- [x] More achievements (13), more themes (8) and avatars (12)
- [x] Offline backup/restore code (replaces cloud sync)
- [x] PWA: manifest, service worker, icons (installable on web/iOS/Android)
- [x] App icon + splash + native asset generation
- [x] Capacitor `android/` and `ios/` platforms added, `cap sync` verified
- [x] Touch/pointer audit on the 14 legacy games (all already work on touch: click / pointer / touch handlers present)
- [x] Parent corner: play-time reminder, reset progress (math-gated)
- [ ] Accessibility pass: contrast, focus, reduced motion, large tap targets

## Phase 2 — New games (all plug into the SDK; each must pass the smoke test)
Learn (ages 3–8)
- [x] Animal Sounds — who makes this sound?
- [x] Color Match — tap the thing that is the named color
- [x] Shadow Match — match the picture to its shadow
- [x] Spelling Bee — drag letters to spell the picture word
- [x] Clock Reader — learn to tell time
- [x] Compare It — more / less / bigger numbers
- [x] Make 10 (number bonds) and Mini-Sudoku 4×4/6×6 added beyond the original list
Brain (ages 4–99)
- [x] Odd One Out
- [x] What Comes Next? (patterns)
- [x] Jigsaw
- [x] Tic-Tac-Toe vs Computer
- [x] Tower of Hanoi
- [x] Lights Out
- [x] Kids Sudoku (4×4)
- [x] 2048
- [x] Rock-Paper-Scissors
- [x] Word Guess (hangman-lite)
Arcade (ages 3–99)
- [x] Whack-a-Critter
- [x] Flappy Bird-style "Fly Buddy"
- [x] Snake
- [x] Fruit Slice (swipe)
- [x] Star Catcher / Space Dodge
Create (ages 3–99)
- [x] Free Draw pad with brushes + stickers

## Phase 3 — Quality & ship
- [x] Browser verification: all 37 games opened in a real browser with zero runtime errors; phone-size visual check of the new games
- [x] Unit tests for new game logic (2048, tic-tac-toe AI, sudoku uniqueness, hanoi, lights-out, snake, etc.) — 201 tests green
- [ ] Android debug APK build instructions + verified `cap sync`
- [ ] iOS: project generated; needs a Mac + Xcode to archive (documented in README)
- [x] README with run/build/deploy for Web (static host), Android, iOS
- [x] GitHub Actions CI: web + Android debug APK + iOS simulator build (no local JDK/Android SDK on this PC)
- [ ] Put the project under git and push to a private remote (ask owner) so this never gets lost again

## Decisions log
| Date | Decision | Why |
|------|----------|-----|
| 2026-11-29 | Keep Svelte 5 + Vite + Capacitor | Same stack as original; one codebase → web, Android, iOS |
| 2026-11-29 | Games stay framework-free DOM plugins | Portable, tiny chunks, lazy-loaded; matches the 14 recovered games |
| 2026-11-29 | Drop Supabase, add backup codes | Cloud sync was never configured; offline-first and no account is safer for kids |
| 2026-11-29 | Zero analytics | Kids' app: ad-free, tracker-free |

## QA log
- 2026-11-29: Found + fixed stale service-worker bug (old page lost its game chunks after a redeploy) → pages are network-first and the app reloads once when a new worker takes over. Verified across two simulated redeploys.
- 2026-11-29: Home remembers last tab/category; caption bubble shortened so it stops covering controls.

## Next ideas (backlog)
- [ ] Gentle level/difficulty progression inside games using stored best level
- [ ] More languages (Spanish, Hindi, Telugu) for prompts + voice
- [ ] Drag support for Spelling Bee / Hanoi (currently tap-only)
- [ ] More game packs: Dino Run, Bubble Shooter, Word Search, Math Race, Connect Four, Memory levels
- [ ] Haptics + native share via Capacitor plugins
- [ ] Unit tests for the 14 recovered games (logic is embedded in their classes)
