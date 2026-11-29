// The Game SDK: builds the `host` object handed to every game plugin.
//
// A game plugin is: { manifest, create() -> instance }
// instance: init({host, container}), mount(), update?(dtMs), destroy()
import { mulberry32, hashString } from './rng.js';
import { settings } from './settings.svelte.js';

export function createHost(opts) {
  const disposers = [];
  let ctx = null;
  const random = mulberry32(opts.seed ?? hashString(opts.gameId + ':' + Date.now()));

  function audioCtx() {
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, ms, type = 'sine', gain = 0.25) {
    if (!settings.sound) return;
    const a = audioCtx();
    if (!a) return;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + ms / 1000);
    osc.connect(g);
    g.connect(a.destination);
    osc.start();
    osc.stop(a.currentTime + ms / 1000);
  }

  function melody(notes, type = 'triangle') {
    if (!settings.sound) return;
    const a = audioCtx();
    if (!a) return;
    let t = a.currentTime;
    for (const [freq, dur] of notes) {
      const osc = a.createOscillator();
      const g = a.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(a.destination);
      osc.start(t);
      osc.stop(t + dur);
      t += dur;
    }
  }

  const host = {
    audio: {
      tone: (f, ms) => tone(f, ms),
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
    ctx?.close().catch(() => {});
    ctx = null;
  }

  return { host, dispose };
}
