# Dev-F -> QA: stickerscene READY FOR QA (T14)
- Files: src/games/stickerscene/{manifest,logic,index}.js, tests/stickerscene.test.js. Suite + build green.
- Test: drag a tray sticker to the scene (also tap = random spot, Enter/Space, arrows pick, 1-4 scenes, P photo); tap placed = dance; drag placed to the bin (bottom-right, appears while dragging) removes; 📸 flash + saves to gallery (max 6, host.storage 'gallery'); 🖼️ shows photos. Each scene switches music (meadow/ocean/space/candy).
- Age<=5 cap 14 stickers, else 30 (a full scene shakes the tray gently).
- Checklist items to verify in a REAL browser (jsdom cannot see pixels): bin hit-test on touch, ghost follows finger, 360x640 single-row top bar (4 scenes+cam+gallery = 6x56px), tray wrap height, gallery scroll, no leaked listeners after 5x enter/exit, music loops audible.
