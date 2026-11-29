# 🪺 PlayNest

A safe, **ad-free, tracker-free** hub of games for kids (and grown-ups). One codebase → **Web (PWA)**, **Android**, **iOS**.
Svelte 5 + Vite + Capacitor. Works fully offline. No accounts, no network calls, no analytics.

> This project was rebuilt from `PlayNest-debug.apk` after the original source was lost — see `PROGRESS.md`.

## Run it
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # smoke-tests every game + logic tests
npm run build      # production web build → dist/ (static, host anywhere)
```

## Web / PWA
`dist/` is a static site (relative paths) — deploy to GitHub Pages, Netlify, S3, any static host. It ships a service worker that
precaches everything, so after the first visit it works offline and can be "Installed" / "Add to Home Screen".

## Android
Needs JDK 21 + Android Studio (or just the Android SDK).
```bash
npm run android            # build web, sync, open Android Studio → Run ▶
# or command line debug APK:
npm run build && npx cap sync android && cd android && ./gradlew assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```
For Play Store: create a keystore, `./gradlew bundleRelease`, sign, upload the AAB.

## iOS
Needs a Mac with Xcode and CocoaPods.
```bash
npm run ios                # build web, sync, open Xcode → pick a simulator/device → Run ▶
```
For the App Store: set your Team + bundle id in Xcode → Product → Archive. (`ios/` is already generated.)

## CI
`.github/workflows/build.yml` builds web, the Android debug APK and an unsigned iOS simulator build on every push — so you
can get an installable APK from GitHub Actions without installing Android tooling locally.

## Adding a game
Drop a folder in `src/games/<id>/` with `manifest.js` + `index.js`. It is auto-registered. Read **`GAME_SDK.md`**.
`npm test` automatically covers every game.

## Layout
```
src/App.svelte, components/   shell (Home, GameHost, Shop, Awards, Profile, Parent corner)
src/lib/                      sdk (host), progress, hints, cosmetics, profile, settings, ui helpers
src/games/<id>/               one folder per game
tests/                        smoke + logic tests
scripts/make-icons.mjs        regenerates app icons/splash (then: npx capacitor-assets generate)
```
