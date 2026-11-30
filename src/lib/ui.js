// Small helpers games can import. Pure DOM / no framework so games stay portable.
import { settings } from './settings.svelte.js';

/** Fisher–Yates shuffle (in place) using the supplied random() */
export function shuffle(arr, random = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const pick = (arr, random = Math.random) => arr[Math.floor(random() * arr.length)];
export const randInt = (lo, hi, random = Math.random) => Math.floor(random() * (hi - lo + 1)) + lo;

/** Yellow glow used by hints */
export function flash(el) {
  el.animate(
    [
      { boxShadow: '0 0 0 0 rgba(255,212,59,0)' },
      { boxShadow: '0 0 0 10px rgba(255,212,59,0.95)' },
      { boxShadow: '0 0 0 0 rgba(255,212,59,0)' },
    ],
    { duration: 700, iterations: 3 },
  );
}

/** Gentle "no" wiggle */
export function shake(el) {
  el.animate(
    [{ transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(0)' }],
    { duration: 250 },
  );
}

/** Happy bounce */
export function bounce(el) {
  el.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }],
    { duration: 380, easing: 'ease-out' },
  );
}

/** Text-to-speech (respects the Voice setting). Uses the native engine inside the Android/iOS app
 *  (WebView has no reliable speechSynthesis), the browser engine on the web. */
const isNative = () => !!window.Capacitor?.isNativePlatform?.();
let nativeTts = null;
async function native() {
  nativeTts ??= (await import('@capacitor-community/text-to-speech')).TextToSpeech;
  return nativeTts;
}

export function speak(text, { rate = 0.95, pitch = 1.2 } = {}) {
  if (!settings.voice) return;
  if (isNative()) {
    native()
      .then(async (tts) => {
        await tts.stop().catch(() => {});
        await tts.speak({ text, lang: 'en-US', rate, pitch, volume: 1, category: 'ambient' });
      })
      .catch(() => {});
    return;
  }
  try {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = rate;
    u.pitch = pitch;
    window.speechSynthesis.speak(u);
  } catch {
    /* speech unavailable */
  }
}

export function stopSpeaking() {
  if (isNative()) {
    native().then((t) => t.stop()).catch(() => {});
    return;
  }
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* ignore */
  }
}

/** Create an element with inline style + children quickly. */
export function h(tag, style = '', props = {}, ...children) {
  const el = document.createElement(tag);
  if (style) el.style.cssText = style;
  for (const [k, v] of Object.entries(props)) {
    if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const c of children) if (c) el.append(c);
  return el;
}

/** Big friendly button style used by quiz-type games */
export const BTN =
  'font-family:inherit;font-weight:bold;border:none;border-radius:20px;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,0.18);touch-action:manipulation;';
