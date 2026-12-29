// Shared Web Audio engine. One AudioContext for the whole app.
// Android WebView / iOS Safari start the context "suspended" and only let it resume from a real
// user gesture (touchend / click / key – NOT touchstart). We unlock on the first gesture anywhere,
// and any sound requested while still suspended waits for the resume instead of being lost.
let ctx = null;
let master = null;
let unlocked = false;

function ensure() {
  if (ctx) return ctx;
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

function unlock() {
  const a = ensure();
  if (!a) return;
  if (a.state !== 'running') a.resume?.().catch(() => {});
  if (!unlocked) {
    try {
      // A silent one-sample buffer fully unlocks iOS.
      const src = a.createBufferSource();
      src.buffer = a.createBuffer(1, 1, 22050);
      src.connect(a.destination);
      src.start(0);
      unlocked = true;
    } catch { /* ignore */ }
  }
}

export function installAudioUnlock() {
  if (typeof window === 'undefined') return;
  for (const ev of ['touchend', 'pointerup', 'mouseup', 'click', 'keydown'])
    window.addEventListener(ev, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ctx && ctx.state !== 'running') ctx.resume?.().catch(() => {});
  });
}

/** Run fn(audioContext, outputNode) as soon as the context is running. */
function whenReady(fn) {
  const a = ensure();
  if (!a) return;
  if (a.state === 'running') return fn(a, master);
  a.resume?.().then(() => a.state === 'running' && fn(a, master)).catch(() => {});
}

export function playTone(freq, ms, type = 'sine', gain = 0.25) {
  whenReady((a, out) => {
    const t = a.currentTime;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + ms / 1000 + 0.02);
  });
}

export function playMelody(notes, type = 'triangle') {
  whenReady((a, out) => {
    let t = a.currentTime;
    for (const [freq, dur] of notes) {
      const osc = a.createOscillator();
      const g = a.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + dur + 0.02);
      t += dur;
    }
  });
}

/** A warmer, piano-like note: a few decaying harmonics with a quick attack. */
export function playPiano(freq, sustainMs = 1400) {
  whenReady((a, out) => {
    const t = a.currentTime;
    const dur = sustainMs / 1000;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(out);
    [[1, 1], [2, 0.45], [3, 0.2], [4, 0.1], [6, 0.04]].forEach(([mult, amp]) => {
      const o = a.createOscillator();
      const og = a.createGain();
      o.type = 'sine';
      o.frequency.value = freq * mult;
      og.gain.setValueAtTime(amp, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + dur / (1 + mult * 0.35));
      o.connect(og);
      og.connect(g);
      o.start(t);
      o.stop(t + dur + 0.02);
    });
  });
}

/** Engine hooks (used by music.js): run fn(ctx, out) once the context is running. */
export const withAudio = whenReady;

/** Returns { a, out } if the context is currently running, else null (and nudges it to resume). */
export function getAudio() {
  const a = ensure();
  if (!a) return null;
  if (a.state === 'running') return { a, out: master };
  a.resume?.().catch(() => {});
  return null;
}
