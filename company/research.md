# PlayNest Market Research (T1) - Researcher

Scope: kid-safe, offline, emoji/SVG/CSS/WebAudio-only games, ages 3-12. Existing 37 games are mostly static puzzles/quizzes (plus piano, balloons, fruitslice, snake, spacedodge, flybuddy). Gaps: rhythm, runners, merge, pets, sandbox/toy play, combo-driven arcade, drum/loop makers.

## Key findings (evidence)
- Kids' games and puzzle/merge/arcade/party genres are growing; merge games +74% YoY revenue in H1 2026. Puzzle is the most-played genre for 8+ (ESA 2026). https://www.pocketgamer.biz/h1-2026-genre-analysis-strategy-stumbles-rpgs-fall-and-puzzle-revenue-ramps-up/
- Sago Mini / Toca Boca: "a toy, not a game" - no fail states, no timers, cause-and-effect, kids author their own story, characters react to every tap. https://sagomini.com/article/whats-open-ended-play/ , https://sagomini.com/our-story/
- Poki/CrazyGames top casual: merge (Slime Tower Merge, Merge Summer), pop-it/fidget (Pop It Master, Pop Us!), slime/ASMR "relaxing" tag, bubble/tile matching. https://poki.com , https://www.crazygames.com/t/relaxing/4 , https://say.games/en/simulation/pop-us
- "Juice" = generous feedback for every input: particles, squash/stretch, sound on every action, restrained screenshake. Particles + juicy text measurably improve experience. https://www.gameanalytics.com/blog/squeezing-more-juice-out-of-your-game-design , https://arxiv.org/pdf/2011.09201 , https://www.gamedeveloper.com/design/3-game-juice-techniques-from-slime-road
- Safety: studies of kids' apps flag lost-streak penalties, fake countdowns, stickers used as re-engagement lures, daily-reward guilt, hidden sales. We copy the fun, drop the manipulation. https://www.michiganmedicine.org/health-tech/design-tricks-commonly-used-to-monetize-young-childrens-app-use , https://www.uow.edu.au/media/2024/the-design-tricks-keeping-your-kids-hooked-on-games-and-apps.php , https://arxiv.org/pdf/2512.17819
- Caveat: no reliable public age-3-12 playtime data found; picks below combine genre-trend data with design-principle sources.

## Top 12 concepts (priority order; all emoji/SVG/CSS/WebAudio, touch-first)

### 1. Beat Tiles (rhythm tapper) - M, ages 5-12
Pitch: Piano-Tiles style. Tap glowing lanes as emoji notes fall in time to a looping WebAudio melody; every hit plays the next melody note so the kid "performs" the song.
Loop: notes scroll -> tap in lane -> hit = note + burst, combo grows -> song ends with star rating. 3 built-in songs (twinkle, ode to joy, original chiptune).
Music/anim: scheduled WebAudio lookahead clock; background pulses on beat; combo multiplies particle size; mascot dances.
Controls: tap 4 lanes (large hit zones). Misses are soft (note just plays quieter), no game-over.

### 2. Drum Jam Pad (music maker) - S/M, ages 3-12
Pitch: 8 animal-themed pads (kick, snare, hat, clap, bass, chime, etc.) over a looping backing beat; record a 4-bar loop and play it back with dancing characters.
Loop: tap pads -> instant synth sounds + pad squash -> record/loop layers -> mascots dance to your beat.
Music/anim: synthesized drums (noise + oscillators), tempo slider (bunny/turtle), visualizer bars.
Controls: multitouch pads, 1 record button.

### 3. Bunny Runner (endless runner) - M, ages 5-12
Pitch: Subway-Surfer-lite. Emoji critter auto-runs on a 3-lane parallax track, swipe to switch lanes/jump, collect carrots and gems.
Loop: run -> dodge -> collect -> speed up -> "oops" bounce (no death screen) -> stickers per milestone.
Music/anim: bass-line tempo rises with speed; parallax layers; squash/stretch on jump; coin arpeggio rises in pitch with combo.
Controls: swipe left/right/up, or tap left/right half.

### 4. Merge Pals (merge/evolve) - M, ages 5-12
Pitch: Drop and merge matching creatures (egg -> chick -> chicken -> ... -> dragon) in a jar, 2048/Suika feel with simple physics.
Loop: drop piece -> collide -> merge with pop + chime -> chain reactions -> unlock new creature in a collection book.
Music/anim: merge notes climb a pentatonic scale by tier; jelly-wobble CSS; confetti on new creature. No fail: gentle "jar full" reset keeps the collection.
Controls: drag to aim, release to drop.

### 5. Pop-It Playground (fidget/ASMR) - S, ages 3-9
Pitch: Colorful silicone pop-it boards (heart, rainbow, star, unicorn shapes). Each bubble pops with a squishy sound and flips; clear the board for a fireworks reward and next shape.
Loop: pop bubbles -> sound pitch varies by position -> board cleared -> new board / "pop-a-melody" mode where bubbles map to a song.
Music/anim: pitch-mapped pops, CSS 3D flip, ripple haptic-like animation, optional calm mode.
Controls: tap or drag-swipe across bubbles.

### 6. Pet Pal (Tamagotchi-like care) - M, ages 3-9
Pitch: Hatch an egg, feed, wash, play, and tuck in a pet that reacts to everything. Mini-games inside (catch food, bubble bath).
Loop: tap care icons -> pet animates + sound -> pet grows/changes outfits -> room decorations collected.
Music/anim: pet "sings" back notes when petted; idle animations (blink, yawn, wobble); day/night lullaby.
Safety rule: pet never gets sick or dies; state stored locally; no guilt notifications.
Controls: tap, drag food/soap.

### 7. Bubble Pop Pals (bubble shooter) - M, ages 5-12
Pitch: Aim and shoot colored bubbles/animals to match 3+; pops cascade with sparkles; rescue baby animals trapped in the top bubbles.
Loop: aim -> shoot -> match -> chain drop -> free animal -> level end sticker.
Music/anim: each pop a note in a scale so chains play a tune; wobble physics on the grid; confetti on rescue.
Controls: drag to aim, release to shoot.

### 8. Slime Lab (sensory sandbox) - S, ages 3-10
Pitch: Mix colors, add glitter/charms, stretch, squish and poke a gooey SVG blob with squelch sounds. Satisfying toy, no goal.
Loop: pick base color -> add mix-ins -> squish/stretch (spring physics blob) -> save to a "shelf".
Music/anim: metaball-like goo via SVG filter, pitch of squelch follows stretch, sparkle bursts.
Controls: drag, pinch not required, tap buttons.

### 9. Dance Party Mix (beat dance) - M, ages 4-10
Pitch: A mascot dances on a stage. Arrows/emoji cues scroll in time with a groovy loop; tap in time to unlock new moves, outfits, and light shows.
Loop: watch cue -> tap on beat -> mascot performs move -> combo -> disco lights/confetti -> new costume.
Music/anim: 4 genre loops (pop, funk, chill, electro) built from WebAudio sequencer; stage lights sync to beat.
Controls: tap 3-4 big buttons. Forgiving timing window for young kids.

### 10. Cupcake Café (cooking/serving) - M, ages 4-9
Pitch: Customers order via emoji bubbles; kid bakes (mix, bake, frost, sprinkle) and serves. Each step is a mini tap/drag toy with sound.
Loop: order -> assemble with drag steps -> serve -> customer reacts + coins -> unlock toppings/décor.
Music/anim: sizzle/ding/whisk synth sounds, jaunty café loop, customer emoji expressions, sprinkle particles.
Controls: drag and tap; no timer pressure in default mode.

### 11. Tower Stack Bounce (timing stacker) - S, ages 6-12
Pitch: Slide blocks back and forth and tap to stack; perfect drops chime and glow, tower sways and the sky changes from day to space.
Loop: tap to drop -> trim overhang -> perfect streak widens blocks -> height milestones unlock sky themes.
Music/anim: each perfect plays the next note of a rising melody; camera follow with ease; stars and planets parallax.
Controls: single tap anywhere.

### 12. Critter Dress-Up Studio (dress-up/creator) - S/M, ages 3-9
Pitch: Mix and match hats, glasses, outfits, backgrounds on animal characters, then make them dance in a tiny photo/stage scene. Toca-style open-ended toy.
Loop: pick character -> drag items -> react animation per item -> "strike a pose" with sparkle + sound -> save outfit to wardrobe.
Music/anim: each item has a signature sound; character squashes on dress; background music changes with scene.
Controls: tap/drag; undo is one big button.

Honorable mentions: Flappy-style glider ("Flappy Bee"), balloon rhythm pop, idle bakery clicker (only without timers/prestige), color-by-sound painting with particle brush, memory match with animal cheers.

## Cross-cutting engagement mechanics (for Architect's fx.js / music.js)
1. Juice kit: particle burst, confetti, floating "Yay!"/onomatopoeia text, squash/stretch helper, soft screenshake (rare), easing/spring tween, haptic-style ripple. Every tap must give sound + motion within 100 ms. (GameAnalytics, arXiv 2011.09201)
2. Music engine: shared WebAudio scheduler (lookahead clock), scale/pentatonic helper so any tap sounds pleasant, drum synth, loop player, master mute and volume, autoplay-unlock on first tap. Notes in a pentatonic scale never clash.
3. Combo meter that is positive-only: grows with success, decays gently, never punishes; rising pitch/size reward.
4. Mascot reactions: one shared emoji mascot component with idle, cheer, oops, dance states; narrates with tiny sounds, not text.
5. Collectible stickers/stars: earned for play milestones (not for daily visits), stored in localStorage, viewable in a sticker book on the hub. Everything unlockable by playing once; nothing time-gated.
6. Streaks: avoid lose-your-streak mechanics. Use "play count" and "best ever" instead. (UOW, Michigan Medicine references above)
7. No fail walls: soft "oops" retry, adaptive difficulty (easier after 2 misses), always finish a round with a celebration.
8. Open-ended modes: each game has a "free play / no score" mode (Sago Mini principle).
9. Session pacing: natural endpoints (rounds ~1-3 min), gentle "take a break" mascot yawn after long play; no autoplay-next-level traps, no fake timers, no purchase prompts, no external links.
10. Accessibility: big hit targets (>=64px), reduced-motion and sound-off respect, color + shape cues, multitouch where relevant.
11. Visual polish: consistent pastel gradient themes per game, parallax backdrops, CSS-only animated idle characters.

## Suggested build order (for CEO)
Wave 1 (highest wow, shared engine reuse): Beat Tiles, Drum Jam Pad, Pop-It Playground, Bunny Runner, Merge Pals.
Wave 2: Bubble Pop Pals, Slime Lab, Tower Stack Bounce, Dance Party Mix.
Wave 3: Pet Pal, Cupcake Café, Critter Dress-Up Studio.

Sources: URLs listed inline above.
