import manifest from './manifest.js';
import { shuffle, flash, shake, bounce, speak, stopSpeaking, h, BTN } from '../../lib/ui.js';

export const fmt = (hh, mm) => `${hh}:${String(mm).padStart(2, '0')}`;
const spoken = (hh, mm) =>
  mm === 0 ? `${hh} o'clock` : mm === 30 ? `half past ${hh}` : mm === 15 ? `quarter past ${hh}` : mm === 45 ? `quarter to ${(hh % 12) + 1}` : `${hh} ${mm}`;
export { spoken };

/** Pure logic. minuteMode: 'hour' | 'quarter' | 'five' */
export class Logic {
  constructor(random, minuteMode = 'hour', choiceCount = 3) {
    this.random = random;
    this.minuteMode = minuteMode;
    this.choiceCount = choiceCount;
    this.score = 0;
    this.last = '';
  }
  minutes() {
    if (this.minuteMode === 'hour') return [0];
    if (this.minuteMode === 'quarter') return [0, 15, 30, 45];
    return Array.from({ length: 12 }, (_, i) => i * 5);
  }
  nextRound() {
    const mins = this.minutes();
    let h12;
    let m;
    let label;
    let tries = 0;
    do {
      h12 = Math.floor(this.random() * 12) + 1;
      m = mins[Math.floor(this.random() * mins.length)];
      label = fmt(h12, m);
    } while (label === this.last && ++tries < 30);
    this.last = label;
    const set = new Set([label]);
    const pool = [];
    for (let hh = 1; hh <= 12; hh++) for (const mm of mins) if (fmt(hh, mm) !== label) pool.push([hh, mm]);
    // prefer confusable distractors: same minutes other hour, same hour other minutes
    const near = pool.filter(([hh, mm]) => mm === m || hh === h12);
    const ordered = [...shuffle(near.slice(), this.random), ...shuffle(pool.slice(), this.random)];
    for (const [hh, mm] of ordered) {
      if (set.size >= this.choiceCount) break;
      set.add(fmt(hh, mm));
    }
    return { hour: h12, minute: m, label, choices: shuffle([...set], this.random) };
  }
  correct() {
    this.score += 1;
    return this.score;
  }
}

export function clockSvg(hour, minute) {
  const ha = ((hour % 12) + minute / 60) * 30;
  const ma = minute * 6;
  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const a = (i * 6 * Math.PI) / 180;
    const big = i % 5 === 0;
    const r1 = big ? 84 : 88;
    ticks += `<line x1="${100 + Math.sin(a) * r1}" y1="${100 - Math.cos(a) * r1}" x2="${100 + Math.sin(a) * 93}" y2="${100 - Math.cos(a) * 93}" stroke="${big ? '#444' : '#aaa'}" stroke-width="${big ? 2.5 : 1.2}" stroke-linecap="round"/>`;
  }
  let nums = '';
  for (let n = 1; n <= 12; n++) {
    const a = (n * 30 * Math.PI) / 180;
    nums += `<text x="${100 + Math.sin(a) * 68}" y="${100 - Math.cos(a) * 68 + 7}" text-anchor="middle" font-size="20" font-weight="bold" font-family="inherit" fill="#444">${n}</text>`;
  }
  return `<svg viewBox="0 0 200 200" style="width:100%;height:100%;display:block" role="img" aria-label="clock">
    <circle cx="100" cy="100" r="97" fill="#fff" stroke="#ff6b9d" stroke-width="7"/>
    ${ticks}${nums}
    <line x1="100" y1="100" x2="100" y2="${100 - 42}" stroke="#ff6b9d" stroke-width="9" stroke-linecap="round" transform="rotate(${ha} 100 100)"/>
    <line x1="100" y1="100" x2="100" y2="${100 - 62}" stroke="#4dabf7" stroke-width="6" stroke-linecap="round" transform="rotate(${ma} 100 100)"/>
    <circle cx="100" cy="100" r="7" fill="#ffd43b" stroke="#444" stroke-width="2"/>
  </svg>`;
}

const COLORS = ['#a368f0', '#ffa94d', '#51cf66', '#4dabf7'];

class Game {
  manifest = manifest;
  timers = [];
  buttons = [];
  locked = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    const age = host.profile.age;
    const mode = age <= 6 ? 'hour' : age <= 8 ? 'quarter' : 'five';
    this.logic = new Logic(() => host.session.random(), mode, age <= 6 ? 3 : 4);
  }

  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  mount() {
    this.container.innerHTML = '';
    this.root = h(
      'div',
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.5vmin;padding:12px;box-sizing:border-box;overflow:hidden;'
    );
    this.prompt = h('div', 'font-size:clamp(1.3rem,5.5vmin,2.2rem);font-weight:bold;color:#444;text-align:center;', {
      text: 'What time is it?',
    });
    this.clockEl = h('div', 'width:min(60vw,40vh,340px);min-width:150px;aspect-ratio:1;filter:drop-shadow(0 6px 0 rgba(0,0,0,.15));');
    this.choicesEl = h('div', 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2.5vmin;width:min(94%,460px);');
    this.root.append(this.prompt, this.clockEl, this.choicesEl);
    this.container.appendChild(this.root);
    document.addEventListener('keydown', this.onKey);
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.cleanup());
    this.newRound();
  }

  newRound() {
    const r = (this.round = this.logic.nextRound());
    this.locked = false;
    this.clockEl.innerHTML = clockSvg(r.hour, r.minute);
    bounce(this.clockEl);
    this.choicesEl.innerHTML = '';
    this.buttons = [];
    r.choices.forEach((label, i) => {
      const el = h(
        'button',
        `${BTN}background:${COLORS[i % COLORS.length]};min-height:max(56px,13vmin);font-size:clamp(1.6rem,7vmin,2.8rem);padding:6px;`,
        { type: 'button', text: label }
      );
      el.addEventListener('click', () => this.answer(label, el));
      el.animate?.([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 260, delay: i * 70, fill: 'backwards' });
      this.buttons.push({ label, el, gone: false });
      this.choicesEl.appendChild(el);
    });
  }

  answer(label, el) {
    if (this.locked || !this.round) return;
    const b = this.buttons.find((x) => x.el === el);
    if (b?.gone) return;
    if (label === this.round.label) {
      this.locked = true;
      this.host.session.cheer();
      this.host.session.reportScore(this.logic.correct());
      el.style.background = '#51cf66';
      bounce(el);
      speak(spoken(this.round.hour, this.round.minute));
      this.later(() => this.newRound(), 1400);
    } else {
      this.host.audio.wrong();
      shake(el);
    }
  }

  hint() {
    if (this.locked || !this.round) return;
    const wrong = this.buttons.filter((x) => !x.gone && x.label !== this.round.label);
    if (wrong.length > 1) {
      const b = wrong[Math.floor(this.host.session.random() * wrong.length)];
      b.gone = true;
      b.el.style.opacity = '.25';
      b.el.style.pointerEvents = 'none';
      b.el.style.boxShadow = 'none';
    } else {
      const c = this.buttons.find((x) => x.label === this.round.label);
      if (c) flash(c.el);
    }
  }

  onKey = (e) => {
    if (e.repeat || this.locked) return;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= this.buttons.length) this.answer(this.buttons[n - 1].label, this.buttons[n - 1].el);
  };

  cleanup() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    document.removeEventListener('keydown', this.onKey);
    stopSpeaking();
  }

  destroy() {
    this.cleanup();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
