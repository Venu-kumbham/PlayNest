import manifest from './manifest.js';
import { flash, shake, bounce } from '../../lib/ui.js';

const SYMBOL_SETS = [
  ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠'],
  ['⭐', '❤️', '🔷', '🔺', '🟩', '🌙'],
  ['🐶', '🐱', '🐸', '🐰', '🐥', '🐻'],
  ['🍎', '🍌', '🍇', '🍓', '🍊', '🍉'],
];

/** Repeating unit templates (indices into a symbol list). */
const UNITS = {
  AB: [0, 1],
  AAB: [0, 0, 1],
  ABB: [0, 1, 1],
  ABC: [0, 1, 2],
  AABB: [0, 0, 1, 1],
  ABAC: [0, 1, 0, 2],
};

export class PatternLogic {
  constructor(random) {
    this.random = random;
  }
  _pick(arr) {
    return arr[Math.floor(this.random() * arr.length)];
  }
  _shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  kindsForAge(age) {
    if (age <= 4) return ['AB'];
    if (age <= 5) return ['AB', 'AAB', 'ABB', 'ABC'];
    if (age <= 7) return ['AB', 'AAB', 'ABB', 'ABC', 'AABB', 'grow'];
    // age >= 8: mostly numeric
    return ['add', 'add', 'mul', 'square', 'fib', 'AAB', 'ABC', 'AABB', 'ABAC', 'grow', 'dec'];
  }
  /** Build a question. level (0..) nudges difficulty slightly. */
  makeQuestion(age, level = 0) {
    const kind = this._pick(this.kindsForAge(age));
    let seq, answer, pool;
    if (UNITS[kind]) {
      const set = this._shuffle(this._pick(SYMBOL_SETS).slice());
      const unit = UNITS[kind].map((i) => set[i]);
      const p = unit.length;
      const shown = p === 2 ? 5 : Math.min(7, p * 2 - 1);
      seq = Array.from({ length: shown }, (_, i) => unit[i % p]);
      answer = unit[shown % p];
      pool = set;
    } else if (kind === 'grow') {
      const sym = this._pick(this._pick(SYMBOL_SETS));
      const len = 3 + (level > 6 ? 1 : 0);
      seq = Array.from({ length: len }, (_, i) => sym.repeat(i + 1));
      answer = sym.repeat(len + 1);
      pool = [sym.repeat(len), sym.repeat(len + 2), sym.repeat(Math.max(1, len - 1)), sym.repeat(len + 3)];
    } else {
      const nums = this._numeric(kind);
      seq = nums.seq.map(String);
      answer = String(nums.answer);
      pool = nums.distractors.map(String);
    }
    const optionCount = age <= 5 ? 3 : 4;
    const options = this._options(answer, pool, optionCount, kind);
    return { kind, seq, answer, options };
  }
  _numeric(kind) {
    const r = (lo, hi) => lo + Math.floor(this.random() * (hi - lo + 1));
    let seq = [],
      step = 1,
      answer;
    if (kind === 'add') {
      step = r(2, 9);
      const start = r(1, 12);
      seq = Array.from({ length: 5 }, (_, i) => start + step * i);
      answer = start + step * 5;
    } else if (kind === 'dec') {
      step = r(2, 7);
      const start = 40 + r(0, 30);
      seq = Array.from({ length: 5 }, (_, i) => start - step * i);
      answer = start - step * 5;
    } else if (kind === 'mul') {
      const m = r(2, 3);
      const start = m === 2 ? r(1, 3) : 1;
      seq = Array.from({ length: 4 }, (_, i) => start * m ** i);
      answer = start * m ** 4;
      step = answer / m;
    } else if (kind === 'square') {
      const s = r(1, 3);
      seq = Array.from({ length: 4 }, (_, i) => (s + i) ** 2);
      answer = (s + 4) ** 2;
      step = 2 * (s + 3) + 1;
    } else {
      // fib
      const a = r(1, 3),
        b = r(1, 3);
      seq = [a, b];
      while (seq.length < 6) seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
      answer = seq[seq.length - 1] + seq[seq.length - 2];
      step = seq[seq.length - 1];
    }
    const distractors = [answer + 1, answer - 1, answer + step, answer - step, answer + 2, answer - 2, answer + 10, answer * 2]
      .filter((v) => v > 0 && v !== answer);
    return { seq, answer, distractors };
  }
  _options(answer, pool, count, kind) {
    const opts = [answer];
    const cands = this._shuffle(pool.filter((p) => p !== answer));
    for (const c of cands) {
      if (opts.length >= count) break;
      if (!opts.includes(c)) opts.push(c);
    }
    // fallback fill (guarantees uniqueness)
    let n = 1;
    while (opts.length < count) {
      const filler = /^\d+$/.test(answer) ? String(Number(answer) + 10 + n) : answer + '✨'.repeat(n);
      if (!opts.includes(filler)) opts.push(filler);
      n++;
    }
    return this._shuffle(opts);
  }
}

const isNum = (s) => /^\d+$/.test(s);

class Game {
  manifest = manifest;
  timers = [];
  score = 0;
  locked = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.age = host.profile?.age ?? 6;
    this.logic = new PatternLogic(() => host.session.random());
  }

  mount() {
    const c = this.container;
    c.innerHTML = '';
    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:relative;width:100%;height:100%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(14px,4vmin,34px);padding:12px;overflow:auto;';
    this.badge = document.createElement('div');
    this.badge.style.cssText =
      'font-size:1.6rem;font-weight:bold;color:#444;background:#fff;border-radius:20px;padding:6px 18px;box-shadow:0 4px 0 rgba(0,0,0,.12);';
    this.seqEl = document.createElement('div');
    this.seqEl.style.cssText =
      'display:flex;flex-wrap:wrap;gap:clamp(6px,1.6vmin,14px);justify-content:center;align-items:center;width:min(96%,640px);';
    this.optEl = document.createElement('div');
    this.optEl.style.cssText =
      'display:flex;flex-wrap:wrap;gap:clamp(10px,2.4vmin,22px);justify-content:center;width:min(96%,640px);';
    this.root.append(this.badge, this.seqEl, this.optEl);
    c.appendChild(this.root);
    this.hintsUsed = 0;
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.clearTimers());
    this.newQuestion();
  }

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  tile(text, big) {
    const num = isNum(text);
    const long = !num && [...text].length > 2;
    const size = long ? 'min(7vmin,2.2rem)' : num ? 'min(8vmin,2.4rem)' : big ? 'min(12vmin,3.4rem)' : 'min(10vmin,3rem)';
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = `display:flex;align-items:center;justify-content:center;min-width:clamp(46px,12vmin,80px);height:clamp(46px,12vmin,80px);padding:0 6px;box-sizing:border-box;font-size:${size};font-weight:bold;color:#444;background:#fff;border-radius:18px;box-shadow:0 5px 0 rgba(0,0,0,.15);`;
    return el;
  }

  newQuestion() {
    this.locked = false;
    this.q = this.logic.makeQuestion(this.age, this.score);
    this.hintsUsed = 0;
    this.badge.textContent = `🔮 ${this.score}`;
    this.seqEl.innerHTML = '';
    this.q.seq.forEach((s, i) => {
      const t = this.tile(s);
      t.animate?.([{ transform: 'translateY(-14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], {
        duration: 260,
        delay: i * 50,
        fill: 'backwards',
      });
      this.seqEl.appendChild(t);
    });
    this.slot = this.tile('?');
    this.slot.style.background = '#fff3bf';
    this.slot.style.border = '4px dashed #ffa94d';
    this.slot.style.color = '#ffa94d';
    this.seqEl.appendChild(this.slot);
    this.optEl.innerHTML = '';
    const colors = ['#ff6b9d', '#a368f0', '#4dabf7', '#51cf66'];
    this.optBtns = this.q.options.map((opt, i) => {
      const b = document.createElement('button');
      b.textContent = opt;
      const num = isNum(opt);
      const long = !num && [...opt].length > 2;
      b.style.cssText = `min-width:clamp(64px,18vmin,110px);height:clamp(64px,18vmin,110px);padding:0 8px;font-family:inherit;font-weight:bold;font-size:${long ? 'min(8vmin,2.4rem)' : num ? 'min(9vmin,2.8rem)' : 'min(12vmin,3.6rem)'};border:none;border-radius:22px;cursor:pointer;color:#fff;background:${num ? colors[i % 4] : '#fff'};box-shadow:0 6px 0 rgba(0,0,0,.18);touch-action:manipulation;transition:opacity .2s;`;
      b.addEventListener('click', () => this.onPick(i));
      this.optEl.appendChild(b);
      return b;
    });
  }

  onPick(i) {
    if (this.locked) return;
    const btn = this.optBtns[i];
    if (btn.disabled) return;
    if (this.q.options[i] === this.q.answer) {
      this.locked = true;
      this.score += 1;
      this.slot.textContent = this.q.answer;
      this.slot.style.border = 'none';
      this.slot.style.background = '#b2f2bb';
      this.slot.style.color = '#444';
      bounce(this.slot);
      this.host.audio.match?.();
      this.host.session.cheer();
      this.host.session.reportScore(this.score);
      this.badge.textContent = `🔮 ${this.score}`;
      this.later(() => this.newQuestion(), 1000);
    } else {
      this.host.audio.wrong?.();
      shake(btn);
    }
  }

  hint() {
    if (this.locked) return;
    const right = this.optBtns.findIndex((_, i) => this.q.options[i] === this.q.answer);
    const wrong = this.optBtns.filter((b, i) => i !== right && !b.disabled);
    this.hintsUsed++;
    if (wrong.length > 1) {
      const b = wrong[0];
      b.disabled = true;
      b.style.opacity = '0.25';
    } else {
      flash(this.optBtns[right]);
    }
    flash(this.slot);
  }

  destroy() {
    this.clearTimers();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
