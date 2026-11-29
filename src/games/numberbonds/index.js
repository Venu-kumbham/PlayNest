import manifest from './manifest.js';
import { shake, flash } from '../../lib/ui.js';

export class BondLogic {
  constructor(random, age = 6) {
    this.random = random;
    this.age = age;
  }

  ri(lo, hi) {
    return Math.floor(this.random() * (hi - lo + 1)) + lo;
  }

  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /** @returns {{target:number, given:number, answer:number, choices:number[], step:number}} */
  next() {
    const age = this.age;
    let target;
    let step = 1;
    if (age <= 6) target = 10;
    else if (age <= 9) target = this.random() < 0.5 ? 10 : 20;
    else {
      target = this.ri(3, 10) * 10;
      step = 10;
    }
    const given = step === 10 ? this.ri(1, target / 10 - 1) * 10 : this.ri(1, target - 1);
    const answer = target - given;
    const count = age <= 6 ? 3 : 4;
    const pool = [];
    for (let v = 0; v <= target; v += step) if (v !== answer) pool.push(v);
    // prefer near-misses (+-1/+-2 steps) first, then anything
    const near = pool.filter((v) => Math.abs(v - answer) <= 2 * step);
    const far = pool.filter((v) => Math.abs(v - answer) > 2 * step);
    const distract = [...this.shuffle(near), ...this.shuffle(far)].slice(0, count - 1);
    return { target, given, answer, step, choices: this.shuffle([answer, ...distract]) };
  }
}

const COLORS = ['#ff6b9d', '#4dabf7', '#51cf66', '#ffa94d'];

class Game {
  manifest = manifest;
  timers = [];
  score = 0;
  locked = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.age = host.profile.age;
    this.logic = new BondLogic(() => host.session.random(), this.age);
  }

  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  mount() {
    this.container.innerHTML = '';
    const root = document.createElement('div');
    root.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;gap:8px;padding:12px;box-sizing:border-box;overflow:hidden;';
    this.eqEl = document.createElement('div');
    this.eqEl.style.cssText = 'font-size:clamp(1.4rem,5vmin,2.4rem);font-weight:bold;color:#444;text-align:center;';
    this.bondEl = document.createElement('div');
    this.bondEl.style.cssText = 'width:min(64vw,34vh,320px);';
    this.frameEl = document.createElement('div');
    this.choicesEl = document.createElement('div');
    this.choicesEl.style.cssText = 'display:flex;gap:2.5vmin;justify-content:center;flex-wrap:wrap;width:min(96vw,560px);';
    root.append(this.eqEl, this.bondEl, this.frameEl, this.choicesEl);
    this.container.appendChild(root);
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.cleanup());
    this.newRound();
  }

  cleanup() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  circle(cx, cy, fill, text, id) {
    return `<circle cx="${cx}" cy="${cy}" r="30" fill="${fill}" stroke="rgba(0,0,0,0.15)" stroke-width="3"/><text ${id ? `id="${id}"` : ''} x="${cx}" y="${cy + 11}" text-anchor="middle" font-size="${String(text).length > 2 ? 24 : 32}" font-weight="bold" fill="#fff" font-family="inherit">${text}</text>`;
  }

  newRound() {
    this.locked = false;
    const q = (this.q = this.logic.next());
    this.eqEl.textContent = `${q.given} + ? = ${q.target}`;
    this.bondEl.innerHTML = `<svg viewBox="0 0 220 160" style="width:100%;height:auto;display:block" aria-hidden="true">
      <line x1="110" y1="62" x2="52" y2="98" stroke="#adb5bd" stroke-width="5" stroke-linecap="round"/>
      <line x1="110" y1="62" x2="168" y2="98" stroke="#adb5bd" stroke-width="5" stroke-linecap="round"/>
      ${this.circle(110, 34, '#a368f0', q.target)}
      ${this.circle(48, 126, '#4dabf7', q.given)}
      ${this.circle(172, 126, '#ffa94d', '?', 'nb-q')}
    </svg>`;
    this.qEl = this.bondEl.querySelector('#nb-q');
    this.buildFrame(q);
    this.choicesEl.innerHTML = '';
    this.buttons = [];
    q.choices.forEach((v, i) => {
      const b = document.createElement('button');
      b.textContent = String(v);
      b.style.cssText = `font-family:inherit;font-weight:bold;border:none;border-radius:50%;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,0.18);touch-action:manipulation;background:${COLORS[i % 4]};width:min(21vw,96px);height:min(21vw,96px);min-width:64px;min-height:64px;font-size:min(8vw,2.1rem);`;
      b.addEventListener('click', () => this.answer(v, b));
      this.choicesEl.appendChild(b);
      this.buttons.push({ v, b });
    });
  }

  buildFrame(q) {
    this.frameEl.innerHTML = '';
    this.dots = [];
    if (!(this.age <= 6 && q.target === 10)) return;
    const f = document.createElement('div');
    f.style.cssText =
      'display:grid;grid-template-columns:repeat(5,1fr);gap:6px;width:min(60vw,26vh,260px);padding:8px;background:#fff;border-radius:16px;box-shadow:0 5px 0 rgba(0,0,0,0.12);';
    for (let i = 0; i < 10; i++) {
      const d = document.createElement('div');
      const filled = i < q.given;
      d.style.cssText = `aspect-ratio:1;border-radius:50%;box-sizing:border-box;border:3px solid ${filled ? '#4dabf7' : '#ffd8a8'};background:${filled ? '#4dabf7' : 'transparent'};transition:background .3s;`;
      f.appendChild(d);
      this.dots.push(d);
    }
    this.frameEl.appendChild(f);
  }

  answer(v, b) {
    if (this.locked || b.disabled) return;
    if (v === this.q.answer) {
      this.locked = true;
      this.host.session.cheer();
      this.score++;
      this.host.session.reportScore(this.score);
      b.style.background = '#2f9e44';
      if (this.qEl) {
        this.qEl.textContent = String(v);
        this.qEl.previousElementSibling?.setAttribute('fill', '#51cf66');
      }
      this.eqEl.textContent = `${this.q.given} + ${v} = ${this.q.target}`;
      this.dots.forEach((d, i) => {
        if (i >= this.q.given) {
          d.style.background = '#ffa94d';
          d.style.borderColor = '#ffa94d';
        }
      });
      this.later(() => this.newRound(), 1300);
    } else {
      this.host.audio.wrong?.();
      shake(b);
      b.disabled = true;
      b.style.opacity = '0.35';
    }
  }

  hint() {
    if (this.locked) return;
    const live = this.buttons.filter((x) => x.v !== this.q.answer && !x.b.disabled);
    if (!live.length) return;
    const pickOne = live[Math.floor(this.host.session.random() * live.length)];
    pickOne.b.disabled = true;
    pickOne.b.style.opacity = '0.2';
    const right = this.buttons.find((x) => x.v === this.q.answer);
    if (live.length === 1 && right) flash(right.b);
  }

  destroy() {
    this.cleanup();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
