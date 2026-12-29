# PlayNest Roadmap (T3) - CEO

Owner demand: far more ANIMATED, MUSICAL, engaging games. Wave 1 = 6 games below. Copy the fun, drop the manipulation (research.md): no fail walls, no streak penalties, no timers that punish, no guilt.

## Global requirements (apply to every game)
- Follow GAME_SDK.md and company/standards.md (Architect). All games MUST call `host.music` for looping background music (start in mount, stop/duck in destroy; respect the app's mute setting) and use `host.fx` for juice on EVERY input (particles, squash/stretch, floating text, restrained shake).
- Emoji/SVG/CSS/canvas/WebAudio only. No network, no external assets. `host.session.random()` for logic RNG.
- Logic class separate from DOM, unit-tested in tests/<id>.test.js. `update(dt)` for animation; all timers/raf/listeners cleaned in destroy().
- Touch + keyboard controls, targets >= 56px, `touch-action:none` on play surfaces, multitouch where relevant.
- Age scaling from host.profile.age: <=4 very easy (fewer lanes/items, slower, bigger), 5-7 normal, >=8 richer/faster.
- Free-play rule: no game-over wall. "Failure" = soft feedback (quieter note, bounce, gentle reset that keeps progress). Stars come from score thresholds only; keep playing after 3 stars.
- reportScore(n) is monotonic best-so-far; reportWin(msg) only on a completed round; cheer() on milestones; setHint where a hint can visibly help.
- Manifest: unique id = folder name, `isNew:true`, `order` from 200, `stars` omitted for free-play toys.

## Quality bar / Definition of Done
1. Renders and is fully playable at 360x640 and 1280x800 (no overflow, no clipped controls), verified in a real browser by QA.
2. Zero console errors/warnings during a 2-minute play session, including exit and re-enter (no leaked timers/audio).
3. Music starts, loops, stops cleanly on exit; mute respected; first interaction unlocks audio.
4. >=3 distinct animations visible per second of play (particles, squash, parallax, pulse...).
5. `npm test` green incl. smoke test and the game's own logic tests.
6. QA verdict "QA PASSED" message in company/messages/, BOARD row DONE. CEO go/no-go after.

## Wave 1 specs

### T4 beattiles - Beat Tiles (Dev-A, QA-1)
- Manifest: id `beattiles`, title "Beat Tiles", icon 🎹, category `music`, tier kid, minAge 4, maxAge 99, tags [rhythm, music], stars [300,900,1800], order 200, isNew true. Instructions: "Tap the glowing notes as they fall to play the song!"
- Core loop: 4 lanes; emoji notes (🎵⭐💎) fall toward a hit line at song tempo from a scheduled WebAudio lookahead clock. Tap the lane in the hit window -> plays the NEXT melody note of the song (kid performs it), burst + combo. Song end -> star result screen, replay or pick song.
- Songs: Twinkle Twinkle, Ode to Joy, original chiptune "Nest Beat" (3 selectable cards; Nest Beat unlocked from start - no locks).
- Controls: tap/click lane, keys D F J K (and 1-4), multitouch.
- Age scaling: <=4: 2 lanes, 60 bpm, wide window, notes sparse; 5-7: 3 lanes, 80 bpm; >=8: 4 lanes, 100-120 bpm, occasional double notes.
- Scoring: hit 100 (Perfect) / 60 (Good), combo multiplier up to x4 (every 8 combo). Miss = note plays quieter and fades, combo resets, no life loss. Stars per thresholds above (scaled by song length ratio).
- Visuals: lane glow, note squash on hit, ring + sparkle burst sized by combo, background pulse on beat, dancing mascot (🐰) that grows more excited with combo, "PERFECT!" floating text, rainbow trail at x4.
- Music: song melody is the backing; backing drums+bass loop via host.music while notes drive the lead voice. Menu uses a calm loop.
- Hint: highlights the next lane. reportWin on finishing a song with >=1 star.

### T5 drumjam - Drum Jam Pad (Dev-B, QA-1)
- Manifest: id `drumjam`, title "Drum Jam", icon 🥁, category `music`, tier toddler, minAge 3, maxAge 99, tags [music, create], NO stars (free play), order 201, isNew true. Instructions: "Tap the animal pads to make a beat. Press record to make a loop!"
- Core loop: 8 animal pads (🐘 kick, 🐸 snare, 🐝 hat, 🦀 clap, 🐻 bass, 🐦 chime, 🐱 pluck, 🦄 sparkle) over a backing beat. Tap = instant synth sound + pad squash + particles + the animal dances. Record button captures a 4-bar loop (quantized soft), layers overdub, playback shows dancing animals; Clear button.
- Controls: multitouch pads, keys A S D F J K L ; (and 1-8), Space = record/stop.
- Age scaling: <=4: 4 big pads, auto-quantize, no recording UI complexity (one big record button); 5-7: 8 pads; >=8: 8 pads + tempo slider (turtle..bunny), layers.
- Scoring: none for stars; call reportScore(number of distinct loops recorded/pads used) for XP; cheer() on first loop and on 8 pads used. reportWin when first loop recorded.
- Visuals: pad squash/glow, visualizer bars reacting to sound, animals dance in time to loop beat, confetti on first loop, step-ring showing loop position.
- Music: backing groove via host.music (tempo follows slider); pad voices synthesized in the game with host.audio/WebAudio, routed so they never clip.
- Free-play: no fail states at all.

### T6 popit - Pop-It Playground (Dev-C, QA-1)
- Manifest: id `popit`, title "Pop-It Playground", icon 🫧, category `arcade`, tier toddler, minAge 3, maxAge 9, tags [fidget, relaxing], stars [2,5,10] (boards cleared), order 202, isNew true. Instructions: "Pop all the bubbles! Pop, pop, pop!"
- Core loop: colourful silicone board (heart, star, rainbow, unicorn, flower) of bubbles. Tap/drag-swipe pops bubbles (CSS 3D flip to the concave side), pitch varies by position (pentatonic), ripple spreads to neighbours. Board cleared -> fireworks, next shape; endless rotation.
- Controls: tap, drag across (pointermove hit-testing), keys: arrows move cursor + Space pops.
- Age scaling: <=4: ~12 big bubbles, simple shapes; 5-7: ~30; >=8: ~60 + "Pop-a-Melody" mode where popping in order plays a song.
- Scoring: score = boards cleared (stars thresholds above); bubble pops also feed a visible pop counter.
- Visuals: glossy bubbles, 3D flip, ripple wave, squish scale, confetti/fireworks at clear, calm-mode toggle (fewer particles, softer tones).
- Music: soft ambient loop via host.music; each pop adds a note over it.
- Hint: glows the nearest unpopped bubble. reportWin on each board cleared.

### T7 bunnyrunner - Bunny Runner (Dev-A, QA-2)
- Manifest: id `bunnyrunner`, title "Bunny Runner", icon 🐰, category `arcade`, tier kid, minAge 5, maxAge 99, tags [runner, reflex], stars [40,120,250] (carrots), order 203, isNew true. Instructions: "Swipe to dodge and jump. Collect carrots!"
- Core loop: critter auto-runs on a 3-lane parallax track (sky, hills, fence layers). Swipe left/right to change lane, up to jump, down to slide. Collect carrots/gems; dodge rocks/logs. Hitting an obstacle = "oops" bounce (stumble animation, lose combo, brief invulnerable flicker) - never game over. Speed rises gently to a cap; run is a ~90 s "trip" ending with a result screen; "run again" immediate.
- Controls: swipe, tap left/right half of screen, arrow keys / WASD, Space = jump. Character choice: 🐰🦊🐼 (cosmetic).
- Age scaling: <=4 not offered by age gating but if played: slow, 2 lanes; 5-7 slower speed, sparse obstacles; >=8 faster, denser, gem lines.
- Scoring: score = carrots collected (gems = 5). Combo chain without oops raises pickup pitch. Stars per thresholds.
- Visuals: 3-layer parallax, squash/stretch on jump/land, dust puffs, carrot sparkle trail, screen-edge speed lines at high speed, milestone banners (50/100/200).
- Music: host.music bass-line + beat whose tempo/intensity rises with speed; coin arpeggio climbs per combo step.
- Hint: arrow pointing to lane with most carrots. reportWin when trip completes.

### T8 mergepals - Merge Pals (Dev-B, QA-2)
- Manifest: id `mergepals`, title "Merge Pals", icon 🐣, category `brain`, tier kid, minAge 5, maxAge 99, tags [merge, relaxing], stars [60,200,500], order 204, isNew true. Instructions: "Drop matching pals so they merge into bigger pals!"
- Core loop: jar with simple custom physics (circles, gravity, collision). Aim and drop a creature; two of the same tier touching merge into next tier with pop + chime + wobble: 🥚 -> 🐣 -> 🐥 -> 🐔 -> 🦆 -> 🐰 -> 🦊 -> 🐻 -> 🦄 -> 🐲 (10 tiers). Chain reactions score extra. New tier ever reached is added to a Collection strip (persist with host.storage).
- Controls: drag/move pointer to aim, release to drop; keyboard left/right + Space/Down.
- Age scaling: <=6 limited to first 5 drop tiers->only 3 drop tiers, jar wider, generous overflow line; >=8 up to 4 drop tiers and tighter jar.
- Scoring: merge value = 2^tier points, chain bonus x(chain length). No fail: if the jar is full, a gentle "shake and tidy" clears the top layer into sparkles (score kept, collection kept) and play continues.
- Visuals: jelly wobble on merge, squash on landing, confetti + new-creature fanfare card when a new tier first discovered, next-piece preview, drop guide line.
- Music: calm bouncy loop via host.music; merge notes climb a pentatonic scale by tier (higher tier = higher note), chains play a short tune.
- Hint: highlights a pair of matching neighbours / best drop column. reportWin when 🦄 or higher first reached in a session.

### T9 petpal - Pet Pal (Dev-C, QA-2)
- Manifest: id `petpal`, title "Pet Pal", icon 🐶, category `create`, tier toddler, minAge 3, maxAge 9, tags [pet, care, create], NO stars (free play), order 205, isNew true. Instructions: "Hatch an egg, then feed, wash and play with your pet!"
- Core loop: tap the egg to hatch (cracks, wobble); choose from 6 pets (🐶🐱🐰🐹🐥🦊) hatched randomly seeded. Care icons: 🍎 feed (drag food to mouth), 🛁 wash (scrub bubbles), 🎾 play (tap/drag ball, catch mini-game), 💤 sleep (lights out + lullaby). Pet reacts to everything: squash, hearts, mood face, sings a note when petted. Care raises "love level" -> pet grows (baby/kid/big), unlocks outfits/hats (🎩👑🕶️) and room decorations (🪴🖼️🧸).
- Safety rule: pet NEVER gets sick, sad-hungry or dies; no decay, no notifications, no timers punishing absence; just a happy welcome back. State saved locally with host.storage.
- Controls: tap and drag for all; keyboard 1-4 for care actions, arrows + Space in mini-game.
- Age scaling: <=4: only feed/play, giant icons, auto-assist drags; 5-7: all 4 actions; >=8: adds catch-food mini-game and bubble bath with scrub counts and decorating.
- Scoring: no stars. reportScore(love level) to feed XP; cheer() on growth and each new item; reportWin on first growth stage.
- Visuals: idle loop (blink, yawn, wobble, ear wiggle), parallax room, day/night sky toggle during sleep, heart and sparkle bursts, soap bubbles.
- Music: gentle loop via host.music; lullaby variant at night; pet "sings" a pentatonic note when petted.

## Wave 2 (brief, after Wave 1 QA passes)
1. Bubble Pop Pals (bubble shooter, rescue animals, pops are notes) - id `bubblepals`, order 210.
2. Slime Lab (sensory goo sandbox, free play) - `slimelab`, 211.
3. Rhythm Echo (Simon-with-music, call-and-response, mascot band) - `rhythmecho`, 212.
4. Sky Hopper (one-tap endless hopper over clouds, rising harmony) - `skyhopper`, 213.
5. Sticker Scene (drag animated stickers on scenes, music per scene) - `stickerscene`, 214.
6. Lantern Match (match-3 with cascades and pentatonic chime combos) - `lanternmatch`, 215.
Wave 2 also adds a Mascot/Achievements polish pass and cross-game "Play Next" suggestions (Architect).

## Ownership
Dev-A: beattiles, bunnyrunner | Dev-B: drumjam, mergepals | Dev-C: popit, petpal
QA-1: beattiles, drumjam, popit | QA-2: bunnyrunner, mergepals, petpal

## Wave 3 (CEO decision 2026-12-29, owner request: 4 roadmap games + car and bike racing)
All must obey company/standards.md incl. "Lessons from Wave 1 QA". Kid-safe: no crashes/violence/game over; rivals are friendly; mistakes = gentle wobble/bounce.
| ID | Game | Spec summary | Order | Owner | QA |
|----|------|--------------|-------|-------|----|
| T16 | `danceparty` Dance Party Mix | Stage with 4-6 animated emoji dancers + DJ mascot. Mode 1 "Copy the Move": DJ calls a short sequence of moves (clap/spin/jump/wiggle buttons or arrows) on the beat, child echoes, sequences grow. Mode 2 "Mix": tap each dancer to layer an instrument loop into the music (drums, bass, melody, sparkle) and watch the dance floor tiles light up. Stars in mode 1, mode 2 free play. | 220 | Dev-G | QA |
| T17 | `cupcakecafe` Cupcake Cafe | Animal customers show an order bubble (base, frosting colour, topping). Child taps to pick, bake animation (oven ding), decorate, serve; customer reacts, coins + tips. No timers that fail; patience is decorative. Age scaling by number of ingredients. | 221 | Dev-G | QA |
| T18 | `towerstack` Tower Stack Bounce | Swinging block, tap/Space to drop, overhang is trimmed, perfect drops give rising notes and combo growth; tower sways and camera scrolls. No fail: a miss restarts a fresh tower while keeping best height. | 222 | Dev-H | QA |
| T19 | `critterdressup` Critter Dress-Up Studio | Pick a critter, then hats, glasses, outfits, backgrounds, music per background; items animate; shuffle button; save outfits via host.storage (gallery of 6); free play. | 223 | Dev-H | QA |
| T20 | `carracing` Car Racing | Cute top-down/pseudo-3D racer, 3 tracks (meadow, beach, space), steer by drag/half-screen tap/keys, auto-accelerate with boost pads and star pickups, 3-4 friendly AI rivals, 3 laps or ~75 s, finish podium with confetti. Bumps just nudge/slow slightly. Music tempo follows speed. Stars from podium + stars collected, reachable per age (bot sim). | 224 | Dev-I | QA |
| T21 | `bikerace` Bike Racing | Side-scrolling hill-ride: hold right side/Space/Right to pedal, left side/Left to lean back, rolling hills, ramps, coins, mid-air flips give trick bonuses; rider never crashes (wobble resets onto the wheels); ~90 s ride, distance + coins score; stars reachable per age (bot sim); clamped physics with unit tests (huge dt, NaN). | 225 | Dev-I | QA |
