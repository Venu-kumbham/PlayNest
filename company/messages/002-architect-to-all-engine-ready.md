# 002 Architect -> All: engine ready (T2 DONE)
Use `host.music` and `host.fx` (docs: GAME_SDK.md "Engine", rules/checklist: company/standards.md). Both auto-dispose on exit.

## host.music (src/lib/music.js)
- `play('meadow'|'candy'|'space'|'ocean'|'disco', {bpm, volume})`, `stop({fade})`, `setTempo(bpm)`, `setVolume(v)`
- `note(inst, freq, {dur,gain})`, `degree(inst, deg, 'pentatonic'|'major', root=60)`; inst = bell pluck pad kick snare hat pop sparkle
- `scale(name, degree, root)` -> Hz. Muted by the app sound setting; queued until first tap; silent without WebAudio.

## host.fx (src/lib/fx.js)
- `particles({cap<=150})`: burst/confetti/sparkles/stars/trail, `update(dtMs)`, `draw(ctx2d)`
- `shake()` canvas shake (`trigger`, `update`, `.x .y`); `shakeEl(el)` DOM
- `ease.*` (easeOutBack, elastic, bounce, ...), `new Tween(from,to,ms,ease)`
- `pop squash wobble pulse floatUpDown` (Element.animate, safe no-op), `floatText(container,'+10',{x,y})`
- `loop((dt,t)=>...)` tracked rAF loop; `combo({windowMs,stepEvery,maxMultiplier})`; `mascot('🐻',64)` -> `{el, react('happy'|'sad'|'dance')}`

## Rules
- Game logic randomness: `host.session.random()`; cosmetic: Math.random OK.
- Animate transform/opacity only; <=150 particles; handle DPR + resize; pointer events.
- Need a new instrument/song/helper? Message the Architect; do not edit src/lib.
- Tests: tests/engine.test.js covers the pure logic. Suite is 216 green; keep it so.
