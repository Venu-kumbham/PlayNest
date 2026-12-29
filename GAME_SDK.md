# PlayNest Game SDK — how to add a game

A game = a folder `src/games/<id>/` with two files. **No other registration** — `src/games/registry.js` auto-discovers it.

## 1. `manifest.js`
```js
export default {
  id: 'whackacritter',          // unique, = folder name, lowercase
  title: 'Whack-a-Critter',
  icon: '🔨',                    // one emoji
  minAge: 3, maxAge: 99,        // shown in "For You" when profile.age is inside this range
  tier: 'kid',                  // toddler | kid | tween
  category: 'arcade',           // learn | brain | arcade | create | music
  tags: ['reflex'],
  stars: [10, 25, 50],          // score thresholds for 1/2/3 stars. OMIT for free-play games.
  instructions: 'Short, friendly sentence(s). It is read aloud to the child.',
  order: 100,                   // sort order, bigger = later
  isNew: true,                  // shows a NEW badge
};
```

## 2. `index.js`
```js
import manifest from './manifest.js';
class Game {
  manifest = manifest;
  init({ host, container }) { this.host = host; this.container = container; }  // may be async
  mount() { /* build DOM inside this.container */ }
  update(dtMs) { /* OPTIONAL: called every animation frame while mounted */ }
  destroy() { /* remove listeners/timers, this.container.innerHTML = '' */ }
}
export default { manifest, create: () => new Game() };
```

### `host` API
| API | Meaning |
|-----|---------|
| `host.profile` | `{ name, age }` — scale difficulty by `age` (3–4 = very easy … 10+ = hard) |
| `host.session.reportScore(n)` | Report the **current best-so-far score** (monotonic count like points/correct answers/level). Stars/XP/coins awarded automatically from `manifest.stars`. |
| `host.session.reportWin(msg)` | Round fully completed (puzzle solved / level cleared). Gives XP + coins + confetti + hints. |
| `host.session.cheer()` | Small celebration (sparkle + praise + confetti). Call on each correct answer. |
| `host.session.setHint(fn)` | Register a hint callback (`fn()` should *visibly help*: glow the right answer etc). A 💡 button appears. |
| `host.session.random()` | Seeded `[0,1)` RNG — **use this instead of Math.random** for game logic. |
| `host.session.registerDisposer(fn)` | Cleanup run when the game exits (listeners, intervals). |
| `host.audio.*` | `tone(freq,ms)` `pop` `wrong` `flip` `catch` `match` `win` `sparkle` `fanfare` `sequence([[freq,sec],…])` |
| `host.storage.load(key)` / `.save(key,v)` | per-game async persistence (e.g. best level) |
| `host.platform` | `{ isNative, os }` |

### Helpers (`import … from '../../lib/ui.js'`)
`shuffle(arr, random)`, `pick(arr, random)`, `randInt(lo,hi,random)`, `flash(el)` (hint glow), `shake(el)` (wrong), `bounce(el)`, `speak(text)` (TTS, respects settings), `stopSpeaking()`, `h(tag, style, props, ...children)`, `BTN` (big button CSS).

## Rules every game must follow
1. **Touch-first.** Use `pointerdown`/`click` (not `mousedown`/`mouseenter` alone), `touch-action:none` on drag surfaces, targets ≥ 56px. Also support keyboard where natural (arrows / digits).
2. **Responsive.** Stage is `position:relative` filling the screen, ≥ 320px wide phones to desktop. Use `%`, `vmin`, flex/grid, `aspect-ratio`; never fixed pixel layouts wider than 320px. Never rely on `clientWidth` being non-zero at mount (fall back to e.g. 360/480).
3. **Age scaling** from `host.profile.age`: fewer choices/slower for ≤4, richer for ≥7.
4. **Kid-safe & friendly.** No violence, no scary stuff, no text-heavy UI, wrong answers never punish harshly (gentle `host.audio.wrong()` + `shake`). No external network, no external assets — emoji, inline SVG, CSS, WebAudio only.
5. **Clean up.** Everything created in `mount` is removed in `destroy`; clear all timers/raf/listeners (`document`/`window` ones especially).
6. **Scoring.** Pick a score that increases with success so stars come naturally; choose star thresholds so 1★ is easy, 3★ is a real achievement.
7. **Pure logic separated from DOM** (a `Logic` class taking `random` as constructor arg) so it can be unit-tested.
8. Use the shared palette: `#ff6b9d #a368f0 #4dabf7 #51cf66 #ffa94d #ffd43b #ff8787 #845ef7`, text `#444`, rounded corners ≥ 16px, chunky `box-shadow:0 6px 0 rgba(0,0,0,.18)` buttons.
9. Give `instructions` that read well aloud.

## Testing
`npx vitest run` — `tests/games.smoke.test.js` auto-covers every folder in `src/games/`: mounts at ages 3/6/10/30, ticks `update`, fires the hint, clicks every element and presses keys, destroys, and fails on any thrown error. **It must stay green.** For logic worth testing, add `tests/<id>.test.js` against your `Logic` class.

`npm run dev` to try it in a browser; `npm run build` for production.

## Engine: `host.music` and `host.fx` (juicy, musical games)
Both are created per session and **disposed automatically** when the game exits (music stops, fx loops cancel). Music respects the app sound setting and silently no-ops without WebAudio.

### `host.music`
| API | Meaning |
|-----|---------|
| `play(name, {bpm, volume})` | Loop a song: `'meadow' 'candy' 'space' 'ocean' 'disco'`. Queued until audio is unlocked by a tap. Calling again switches songs. |
| `stop({fade})` | Stop (fade = seconds). Idempotent. |
| `setTempo(bpm)` / `setVolume(0..1)` | Live changes (speed up as the game gets harder!). |
| `note(inst, freq, {dur, gain})` | One-shot note. inst: `bell pluck pad kick snare hat pop sparkle`. |
| `degree(inst, deg, scaleName, root, opts)` | Same, by scale degree (always in tune: tap N -> degree N). |
| `scale(name, degree, root=60)` | Frequency in Hz. name: `'pentatonic'` or `'major'`; degree may be negative / > octave. |
| `playing`, `song` | State getters. |

```js
host.music.play('candy');
el.onpointerdown = () => host.music.degree('bell', i, 'pentatonic', 60);
```

### `host.fx`
| API | Meaning |
|-----|---------|
| `particles({cap,gravity})` | Canvas particle system (cap max 150): `burst(x,y,opts) confetti(x,y,n) sparkles(x,y,n) stars(x,y,n) trail(x,y,color)`, then `update(dtMs)`, `draw(ctx2d)`. |
| `shake()` | Canvas screen shake: `trigger(mag, ms)`, `update(dtMs)`, offsets `.x .y`. |
| `ease`, `Tween` | `ease.easeOutBack/elastic/bounce/...`; `new Tween(from,to,ms,easing).update(dt)`. |
| `pop(el) squash(el) wobble(el) pulse(el) floatUpDown(el) shakeEl(el)` | Element.animate effects (no-op if unsupported). |
| `floatText(container, '+10', {x,y,color,size})` | Rising fading score text (position:relative container). |
| `loop((dtMs, tMs) => …)` | rAF loop, returns `stop()`; auto-cancelled on session end. |
| `combo({windowMs,stepEvery,maxMultiplier,onChange})` | `ComboMeter`: `hit()` -> multiplier, `miss()`, `update(dt)`, `.combo .best .fraction`. |
| `mascot('🐻', 64)` | `{ el, react('happy'|'sad'|'dance'), setFace(emoji) }`. |

See `company/standards.md` for performance rules and the QA checklist.
