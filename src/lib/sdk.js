// The Game SDK: builds the `host` object handed to every game plugin.
//
// A game plugin is: { manifest, create() -> instance }
// instance: init({host, container}), mount(), update?(dtMs), destroy()
import { mulberry32, hashString } from './rng.js';
import { settings } from './settings.svelte.js';
import { playTone, playMelody, playPiano } from './audio.js';
import { createMusic } from './music.js';
import { createFx } from './fx.js';

export function createHost(opts) {
  const disposers = [];
  const random = mulberry32(opts.seed ?? hashString(opts.gameId + ':' + Date.now()));

  const tone = (freq, ms, type = 'sine', gain = 0.25) => settings.sound && playTone(freq, ms, type, gain);
  const melody = (notes, type = 'triangle') => settings.sound && playMelody(notes, type);

  const music = createMusic({ isMuted: () => !settings.sound });
  const fx = createFx();
  disposers.push(() => music.destroy(), () => fx.dispose());

  const host = {
    music,
    fx,
    audio: {
      tone: (f, ms) => tone(f, ms),
      piano: (f, ms) => settings.sound && playPiano(f, ms),
      sequence: (notes) => melody(notes),
      pop: () => tone(660, 120, 'triangle', 0.3),
      match: () => melody([[659, 0.1], [880, 0.14]]),
      wrong: () => tone(160, 300, 'sawtooth', 0.25),
      flip: () => tone(420, 80, 'sine', 0.2),
      catch: () => melody([[523, 0.08], [784, 0.12]]),
      win: () => melody([[523, 0.15], [659, 0.15], [784, 0.15], [1046, 0.3]]),
      sparkle: () => melody([[988, 0.07], [1318, 0.07], [1760, 0.12]], 'sine'),
      fanfare: () =>
        melody([[523, 0.12], [523, 0.12], [523, 0.12], [659, 0.25], [587, 0.12], [659, 0.12], [784, 0.4]]),
    },
    storage: {
      async load(key) {
        try {
          const raw = localStorage.getItem(`g:${opts.gameId}:${key}`);
          return raw ? JSON.parse(raw) : null;
        } catch {
          return null;
        }
      },
      async save(key, value) {
        try {
          localStorage.setItem(`g:${opts.gameId}:${key}`, JSON.stringify(value));
        } catch {
          /* ignore */
        }
      },
    },
    analytics: { event: () => {} }, // intentionally a no-op: PlayNest is ad-free & tracker-free
    log: {
      info: (...a) => console.info('[game]', ...a),
      warn: (...a) => console.warn('[game]', ...a),
      error: (...a) => console.error('[game]', ...a),
    },
    platform: opts.platform ?? { isNative: false, os: 'web' },
    profile: opts.profile,
    session: {
      reportScore: (n) => opts.onScore?.(n),
      reportWin: (msg) => opts.onWin?.(msg),
      cheer: () => {
        host.audio.sparkle();
        opts.onCheer?.();
      },
      setHint: (fn) => opts.onHint?.(fn),
      random: () => random(),
      registerDisposer: (fn) => disposers.push(fn),
    },
  };

  function dispose() {
    for (const d of disposers.splice(0)) {
      try {
        d();
      } catch {
        /* ignore */
      }
    }
  }

  return { host, dispose };
}
