// Music engine: looping background songs + pitched instrument notes, WebAudio only.
// Built on the shared AudioContext in audio.js. Silent no-op when there is no AudioContext (jsdom).
import { getAudio, withAudio } from './audio.js';

// ---------- pure helpers (unit-tested) ----------
export const SCALES = {
  pentatonic: [0, 2, 4, 7, 9],
  major: [0, 2, 4, 5, 7, 9, 11],
};

export const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Frequency (Hz) of scale `degree` (0 = root, may be negative or exceed the octave). root = MIDI note (60 = C4). */
export function scale(name, degree, root = 60) {
  const s = SCALES[name] || SCALES.pentatonic;
  const d = Math.round(degree);
  const oct = Math.floor(d / s.length);
  const idx = ((d % s.length) + s.length) % s.length;
  return midiToFreq(root + oct * 12 + s[idx]);
}

/** Seconds per step (a step = a 16th note). */
export const stepSeconds = (bpm) => 60 / Math.max(30, bpm) / 4;

/**
 * Lookahead scheduler core. state = { nextTime, step, bpm, length }.
 * Returns [{ time, step }] for every step that starts before now+lookahead and advances state.
 */
export function stepsDue(state, now, lookahead = 0.15) {
  const out = [];
  if (state.nextTime == null || state.nextTime < now - 0.5) state.nextTime = now + 0.05; // first run or stalled tab
  while (state.nextTime < now + lookahead) {
    out.push({ time: state.nextTime, step: state.step });
    state.step = (state.step + 1) % state.length;
    state.nextTime += stepSeconds(state.bpm);
  }
  return out;
}

// ---------- songs ----------
// 32 steps (2 bars of 16ths). melody/bass entries = scale degree or null (rest). drums = step indexes.
const rep = (arr) => [...arr, ...arr];
export const SONGS = {
  meadow: {
    bpm: 100, scale: 'pentatonic', root: 60,
    melody: { inst: 'pluck', gain: 0.5, notes: [0, null, 2, null, 4, null, 2, null, 1, null, 3, null, 4, null, null, null, 4, null, 5, null, 4, null, 2, null, 3, null, 1, null, 0, null, null, null] },
    bass: { inst: 'pad', gain: 0.4, root: 36, notes: rep([0, null, null, null, null, null, null, null, 2, null, null, null, null, null, null, null]) },
    kick: [0, 8, 16, 24], snare: [], hat: [4, 12, 20, 28],
  },
  candy: {
    bpm: 128, scale: 'major', root: 64,
    melody: { inst: 'bell', gain: 0.45, notes: [4, null, 2, 4, null, 7, null, 4, 5, null, 4, 2, null, 0, null, null, 4, null, 2, 4, null, 7, null, 9, 8, null, 7, 4, null, 2, null, null] },
    bass: { inst: 'pluck', gain: 0.4, root: 40, notes: rep([0, null, 0, null, 4, null, 4, null, 3, null, 3, null, 4, null, 4, null]) },
    kick: [0, 8, 16, 24], snare: [12, 28], hat: [2, 6, 10, 14, 18, 22, 26, 30],
  },
  space: {
    bpm: 90, scale: 'pentatonic', root: 57,
    melody: { inst: 'sparkle', gain: 0.35, notes: [7, null, null, 5, null, null, 4, null, 2, null, null, null, 0, null, null, null, 2, null, null, 4, null, null, 7, null, 9, null, null, null, 7, null, null, null] },
    bass: { inst: 'pad', gain: 0.45, root: 33, notes: rep([0, null, null, null, null, null, null, null, 3, null, null, null, null, null, null, null]) },
    kick: [0, 16], snare: [], hat: [8, 24],
  },
  ocean: {
    bpm: 84, scale: 'major', root: 62,
    melody: { inst: 'bell', gain: 0.4, notes: [0, null, 2, null, 4, null, 7, null, 4, null, 2, null, 0, null, null, null, 2, null, 4, null, 5, null, 4, null, 2, null, 0, null, -1, null, null, null] },
    bass: { inst: 'pad', gain: 0.45, root: 38, notes: rep([0, null, null, null, 4, null, null, null, 3, null, null, null, 4, null, null, null]) },
    kick: [0, 12, 16, 28], snare: [], hat: [6, 14, 22, 30],
  },
  disco: {
    bpm: 118, scale: 'pentatonic', root: 62,
    melody: { inst: 'pluck', gain: 0.5, notes: [0, null, 4, null, 5, 4, null, 2, 0, null, 4, null, 7, 5, null, 4, 0, null, 4, null, 5, 4, null, 2, 5, null, 7, null, 9, 7, null, null] },
    bass: { inst: 'pluck', gain: 0.5, root: 38, notes: rep([0, null, 0, 5, null, 0, null, 0, 0, null, 0, 5, null, 3, null, 2]) },
    kick: [0, 4, 8, 12, 16, 20, 24, 28], snare: [8, 24], hat: [2, 6, 10, 14, 18, 22, 26, 30],
  },
};
export const SONG_NAMES = Object.keys(SONGS);
export const INSTRUMENTS = ['bell', 'pluck', 'pad', 'kick', 'snare', 'hat', 'pop', 'sparkle'];

// ---------- voices ----------
const noiseCache = new WeakMap();
function noiseBuffer(a) {
  let b = noiseCache.get(a);
  if (!b) {
    b = a.createBuffer(1, Math.floor(a.sampleRate * 0.4), a.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(a, b);
  }
  return b;
}

function env(g, t, peak, attack, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function osc(a, out, type, freq, t, dur, peak, attack = 0.005, endFreq) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  env(g, t, peak, attack, dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(a, out, t, dur, peak, hp) {
  const s = a.createBufferSource();
  s.buffer = noiseBuffer(a);
  const f = a.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = a.createGain();
  env(g, t, peak, 0.002, dur);
  s.connect(f);
  f.connect(g);
  g.connect(out);
  s.start(t);
  s.stop(t + dur + 0.05);
}

/** Schedule one instrument voice at audio time t. */
function voice(a, out, inst, freq, t, gain = 0.4, dur) {
  switch (inst) {
    case 'bell':
      osc(a, out, 'sine', freq, t, dur || 0.9, gain * 0.7);
      osc(a, out, 'sine', freq * 2.76, t, (dur || 0.9) * 0.5, gain * 0.25);
      break;
    case 'pluck':
      osc(a, out, 'triangle', freq, t, dur || 0.3, gain, 0.004);
      osc(a, out, 'square', freq, t, (dur || 0.3) * 0.5, gain * 0.12, 0.004);
      break;
    case 'pad':
      osc(a, out, 'sine', freq, t, dur || 0.9, gain, 0.08);
      osc(a, out, 'triangle', freq * 1.005, t, dur || 0.9, gain * 0.5, 0.08);
      break;
    case 'sparkle':
      osc(a, out, 'sine', freq * 2, t, dur || 0.5, gain * 0.5);
      osc(a, out, 'sine', freq * 3, t + 0.05, (dur || 0.5) * 0.7, gain * 0.3);
      break;
    case 'pop':
      osc(a, out, 'sine', freq * 1.6, t, dur || 0.12, gain, 0.003, freq * 0.6);
      break;
    case 'kick':
      osc(a, out, 'sine', 150, t, 0.22, gain * 1.6, 0.002, 40);
      break;
    case 'snare':
      noise(a, out, t, 0.14, gain * 0.8, 1500);
      osc(a, out, 'triangle', 190, t, 0.09, gain * 0.5, 0.002, 120);
      break;
    case 'hat':
      noise(a, out, t, 0.05, gain * 0.35, 7000);
      break;
    default:
      osc(a, out, 'sine', freq, t, dur || 0.3, gain);
  }
}

// ---------- engine ----------
/**
 * createMusic({ isMuted }) -> player. One per game session; destroy() is idempotent.
 * isMuted: () => boolean, so this file does not depend on app settings.
 */
export function createMusic({ isMuted = () => false } = {}) {
  let timer = null;
  let song = null;
  let state = null;
  let bus = null; // { a, g } song gain bus (created lazily when audio is running)
  let volume = 0.6;
  let destroyed = false;
  let fadeStop = null;

  function ensureBus(a, out) {
    if (bus && bus.a === a) return bus;
    const g = a.createGain();
    g.gain.value = volume;
    g.connect(out);
    bus = { a, g };
    return bus;
  }

  function tick() {
    if (!song || destroyed) return;
    const au = getAudio();
    if (!au) return; // not unlocked yet: stay queued
    if (isMuted()) {
      state.nextTime = null;
      return;
    }
    const { a, out } = au;
    const b = ensureBus(a, out);
    for (const { time, step } of stepsDue(state, a.currentTime)) playStep(a, b.g, time, step);
  }

  function playStep(a, out, t, step) {
    const s = song;
    for (const k of ['melody', 'bass']) {
      const tr = s[k];
      const deg = tr.notes[step];
      if (deg == null) continue;
      const freq = k === 'bass' ? scale(s.scale, deg, tr.root) : scale(s.scale, deg, s.root);
      voice(a, out, tr.inst, freq, t, tr.gain, k === 'bass' ? stepSeconds(state.bpm) * 3 : undefined);
    }
    if (s.kick.includes(step)) voice(a, out, 'kick', 0, t, 0.35);
    if (s.snare.includes(step)) voice(a, out, 'snare', 0, t, 0.3);
    if (s.hat.includes(step)) voice(a, out, 'hat', 0, t, 0.3);
  }

  function clearTimer() {
    if (timer) clearInterval(timer);
    timer = null;
    if (fadeStop) clearTimeout(fadeStop);
    fadeStop = null;
  }

  const api = {
    songs: SONG_NAMES,
    get playing() { return !!song; },
    get song() { return song ? song.name : null; },
    /** Start (or switch to) a looping song. opts: { bpm, volume }. Safe before audio unlock (queued). */
    play(name = 'meadow', opts = {}) {
      if (destroyed) return;
      const def = SONGS[name] || SONGS.meadow;
      clearTimer();
      song = { ...def, name: SONGS[name] ? name : 'meadow' };
      state = { nextTime: null, step: 0, bpm: opts.bpm || def.bpm, length: 32 };
      if (opts.volume != null) volume = opts.volume;
      if (bus) {
        try { bus.g.gain.cancelScheduledValues(0); } catch { /* ignore */ }
        bus.g.gain.value = volume;
      }
      timer = setInterval(tick, 50);
      tick();
    },
    /** Stop the song. opts.fade = seconds of fade-out. Idempotent. */
    stop(opts = {}) {
      if (!song) return;
      const fade = opts.fade || 0;
      if (fade > 0 && bus) {
        const { a, g } = bus;
        try {
          g.gain.cancelScheduledValues(a.currentTime);
          g.gain.setValueAtTime(g.gain.value, a.currentTime);
          g.gain.linearRampToValueAtTime(0.0001, a.currentTime + fade);
        } catch { /* ignore */ }
        song = null; // stop scheduling new notes immediately
        if (timer) clearInterval(timer);
        timer = null;
        fadeStop = setTimeout(() => {
          fadeStop = null;
          if (bus) bus.g.gain.value = volume;
        }, fade * 1000 + 50);
        return;
      }
      song = null;
      clearTimer();
    },
    setTempo(bpm) {
      if (state) state.bpm = Math.min(220, Math.max(40, bpm));
    },
    setVolume(v) {
      volume = Math.min(1, Math.max(0, v));
      if (bus) bus.g.gain.value = volume;
    },
    /** One-shot pitched note. inst: bell|pluck|pad|kick|snare|hat|pop|sparkle. opts: { dur, gain }. */
    note(inst, freq = 440, opts = {}) {
      if (destroyed || isMuted()) return;
      withAudio((a, out) => voice(a, out, inst, freq, a.currentTime, opts.gain ?? 0.4, opts.dur));
    },
    /** Note by scale degree: music.degree('bell', 3, 'pentatonic', 60). */
    degree(inst, deg, scaleName = 'pentatonic', root = 60, opts) {
      api.note(inst, scale(scaleName, deg, root), opts);
    },
    scale,
    destroy() {
      if (destroyed) return;
      api.stop();
      clearTimer();
      destroyed = true;
      if (bus) {
        try { bus.g.disconnect(); } catch { /* ignore */ }
        bus = null;
      }
    },
  };
  return api;
}
