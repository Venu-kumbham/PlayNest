// Piano — a real-looking two-octave keyboard (C4–C6) with white + black keys.
// Multi-touch, glide across keys, computer keyboard too. Uses a warm piano-like tone.
import manifest from './manifest.js';

const WHITE = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const BLACK_AFTER = new Set(['C', 'D', 'F', 'G', 'A']); // white keys followed by a black key
const WHITE_COUNT = 15; // C4 … C6
// Standard "piano on a computer keyboard" layout, starting at C4.
const KEYMAP = 'a w s e d f t g y h u j k o l p ;'.split(' ');

const midiFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

function buildKeys() {
  const keys = [];
  for (let i = 0; i < WHITE_COUNT; i++) {
    const name = WHITE[i % 7];
    const oct = 4 + Math.floor(i / 7);
    keys.push({ kind: 'white', i, label: name + oct, name, midi: 12 * (oct + 1) + SEMI[name] });
    if (i < WHITE_COUNT - 1 && BLACK_AFTER.has(name)) {
      keys.push({ kind: 'black', i, label: name + '#' + oct, name: name + '#', midi: 12 * (oct + 1) + SEMI[name] + 1 });
    }
  }
  // Attach computer-keyboard letters in pitch order.
  [...keys].sort((a, b) => a.midi - b.midi).forEach((k, n) => (k.hot = KEYMAP[n] ?? ''));
  return keys;
}

class PianoGame {
  manifest = manifest;
  host = null;
  container = null;
  els = new Map();
  keys = buildKeys();
  down = new Set();

  init({ host, container }) {
    this.host = host;
    this.container = container;
  }

  mount() {
    const c = this.container;
    c.innerHTML = '';
    c.style.display = 'flex';
    c.style.alignItems = 'center';
    c.style.justifyContent = 'center';

    // Wooden piano body: fixed proportions, never full screen.
    const body = document.createElement('div');
    body.style.cssText =
      'width:min(96%,1100px);height:min(58vh,calc(min(96vw,1100px) * 0.42));background:linear-gradient(#3b2418,#24150d);' +
      'border-radius:16px 16px 10px 10px;padding:3.5% 2.2% 2.2%;box-shadow:0 14px 30px rgba(0,0,0,.35);' +
      'display:flex;flex-direction:column;box-sizing:border-box;touch-action:none;';

    // Red felt strip above the keys.
    const felt = document.createElement('div');
    felt.style.cssText = 'height:3.5%;min-height:5px;background:#8e1b1b;border-radius:3px 3px 0 0;margin-bottom:0;flex:none;';
    body.appendChild(felt);

    const bed = document.createElement('div');
    bed.style.cssText = 'position:relative;flex:1;display:flex;background:#111;gap:0;border-radius:0 0 8px 8px;overflow:hidden;';
    body.appendChild(bed);

    const wpct = 100 / WHITE_COUNT;
    for (const k of this.keys.filter((k) => k.kind === 'white')) {
      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', 'Piano key ' + k.label);
      el.style.cssText =
        `flex:1;position:relative;border:1px solid #bbb;border-top:none;border-radius:0 0 8px 8px;` +
        `background:linear-gradient(#fdfdfd,#e9e6df);cursor:pointer;touch-action:none;padding:0;` +
        `display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;padding-bottom:6%;` +
        `font-family:inherit;color:#555;font-weight:bold;font-size:clamp(.65rem,1.6vw,1.1rem);box-shadow:inset 0 -6px 0 rgba(0,0,0,.08);`;
      el.innerHTML = `<span>${k.name}</span><span style="font-size:.7em;opacity:.55">${k.hot ? k.hot.toUpperCase() : ''}</span>`;
      this.wire(el, k);
      bed.appendChild(el);
    }
    for (const k of this.keys.filter((k) => k.kind === 'black')) {
      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', 'Piano key ' + k.label);
      const bw = wpct * 0.6;
      el.style.cssText =
        `position:absolute;top:0;height:62%;width:${bw}%;left:${(k.i + 1) * wpct - bw / 2}%;z-index:2;` +
        `border:none;border-radius:0 0 6px 6px;background:linear-gradient(#444,#0d0d0d 85%);cursor:pointer;touch-action:none;padding:0;` +
        `box-shadow:0 5px 6px rgba(0,0,0,.5),inset 0 -5px 0 rgba(255,255,255,.08);color:#aaa;font-size:.7rem;font-family:inherit;` +
        `display:flex;align-items:flex-end;justify-content:center;padding-bottom:6px;`;
      el.textContent = k.hot ? k.hot.toUpperCase() : '';
      this.wire(el, k);
      bed.appendChild(el);
    }
    c.appendChild(body);

    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);
    this.host.session.registerDisposer(() => this.removeKeyListeners());
  }

  wire(el, k) {
    this.els.set(k.midi, { el, k });
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { el.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      this.press(k);
    });
    el.addEventListener('pointerenter', (e) => { if (e.buttons > 0) this.press(k); }); // glide with mouse/pen
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => this.release(k));
  }

  press(k) {
    if (this.down.has(k.midi)) return;
    this.down.add(k.midi);
    this.host.audio.piano(midiFreq(k.midi), 1600);
    const { el } = this.els.get(k.midi);
    if (k.kind === 'white') el.style.background = 'linear-gradient(#ffe29a,#f5c24a)';
    else el.style.background = 'linear-gradient(#777,#222)';
    el.style.transform = 'translateY(2px)';
  }

  release(k) {
    if (!this.down.delete(k.midi)) return;
    const { el } = this.els.get(k.midi);
    el.style.background = k.kind === 'white' ? 'linear-gradient(#fdfdfd,#e9e6df)' : 'linear-gradient(#444,#0d0d0d 85%)';
    el.style.transform = '';
  }

  onKeyDown = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey) return;
    const k = this.keys.find((x) => x.hot && x.hot === e.key.toLowerCase());
    if (k) this.press(k);
  };
  onKeyUp = (e) => {
    const k = this.keys.find((x) => x.hot && x.hot === e.key.toLowerCase());
    if (k) this.release(k);
  };
  removeKeyListeners() {
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);
    this.down.clear();
  }
  destroy() {
    this.removeKeyListeners();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new PianoGame() };
