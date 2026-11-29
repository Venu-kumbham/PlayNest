import manifest from './manifest.js';
import { shake, bounce } from '../../lib/ui.js';

export const MOVES = ['rock', 'paper', 'scissors'];
export const EMOJI = { rock: '✊', paper: '✋', scissors: '✌️' };
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

/** 1 = a wins, -1 = b wins, 0 = draw */
export function outcome(a, b) {
  if (a === b) return 0;
  return BEATS[a] === b ? 1 : -1;
}

/** The move that beats `m`. */
export const counterOf = (m) => MOVES.find((x) => BEATS[x] === m);

export class RpsLogic {
  constructor(random, age = 6, goal = 3) {
    this.random = random;
    this.age = age;
    this.goal = goal;
    this.history = [];
    this.you = 0;
    this.cpu = 0;
  }

  mostFrequent() {
    if (!this.history.length) return null;
    const counts = { rock: 0, paper: 0, scissors: 0 };
    this.history.forEach((m) => counts[m]++);
    let best = MOVES[0];
    for (const m of MOVES) if (counts[m] > counts[best]) best = m;
    return best;
  }

  computerPick() {
    if (this.age >= 10 && this.history.length >= 2 && this.random() < 0.4) {
      return counterOf(this.mostFrequent());
    }
    return MOVES[Math.floor(this.random() * 3)];
  }

  /** Play one round. Draws do not count. */
  play(player, cpuMove = this.computerPick()) {
    const result = outcome(player, cpuMove);
    this.history.push(player);
    if (result === 1) this.you++;
    else if (result === -1) this.cpu++;
    return { cpu: cpuMove, result };
  }

  get over() {
    return this.you >= this.goal || this.cpu >= this.goal;
  }
  get playerWon() {
    return this.you >= this.goal;
  }
  resetMatch() {
    this.you = 0;
    this.cpu = 0;
  }
}

const COLORS = { rock: '#ff6b9d', paper: '#4dabf7', scissors: '#51cf66' };

class Game {
  manifest = manifest;
  timers = [];
  busy = false;
  matches = 0;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.logic = new RpsLogic(() => host.session.random(), host.profile.age);
  }

  beep(f, ms) {
    try {
      this.host.audio.tone(f, ms);
    } catch {
      /* ignore */
    }
  }

  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  mount() {
    this.container.innerHTML = '';
    const root = document.createElement('div');
    root.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-around;gap:10px;padding:14px;box-sizing:border-box;overflow:hidden;';
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText =
      'font-size:clamp(1.2rem,4.5vmin,2rem);font-weight:bold;color:#444;background:#fff3bf;border-radius:18px;padding:8px 22px;box-shadow:0 5px 0 rgba(0,0,0,0.12);';

    const arena = document.createElement('div');
    arena.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:6vmin;width:100%;';
    const side = (label) => {
      const w = document.createElement('div');
      w.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;font-weight:bold;color:#666;';
      const e = document.createElement('div');
      e.style.cssText = 'font-size:min(24vw,18vh);line-height:1.1;';
      e.textContent = '❔';
      const l = document.createElement('div');
      l.textContent = label;
      w.append(e, l);
      arena.appendChild(w);
      return e;
    };
    this.youEl = side('You');
    this.cpuEl = side('Me 🤖');
    this.msgEl = document.createElement('div');
    this.msgEl.style.cssText =
      'font-size:clamp(1.3rem,5vmin,2.4rem);font-weight:bold;color:#a368f0;min-height:1.4em;text-align:center;';

    this.btnRow = document.createElement('div');
    this.btnRow.style.cssText = 'display:flex;gap:2.5vmin;justify-content:center;width:100%;';
    this.btns = {};
    for (const m of MOVES) {
      const b = document.createElement('button');
      b.textContent = EMOJI[m];
      b.setAttribute('aria-label', m);
      b.style.cssText = `font-family:inherit;border:none;border-radius:24px;cursor:pointer;background:${COLORS[m]};box-shadow:0 7px 0 rgba(0,0,0,0.2);touch-action:manipulation;width:min(27vw,130px);height:min(27vw,130px);font-size:min(15vw,70px);`;
      b.addEventListener('click', () => this.choose(m));
      this.btnRow.appendChild(b);
      this.btns[m] = b;
    }

    this.overlay = document.createElement('div');
    this.overlay.style.cssText =
      'position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:rgba(255,255,255,0.9);z-index:5;text-align:center;padding:20px;';

    root.append(this.scoreEl, arena, this.msgEl, this.btnRow, this.overlay);
    this.container.appendChild(root);
    document.addEventListener('keydown', this.onKey);
    this.host.session.registerDisposer(() => this.cleanup());
    this.msgEl.textContent = 'Pick one! First to 3 wins!';
    this.renderScore();
  }

  cleanup() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    document.removeEventListener('keydown', this.onKey);
  }

  renderScore() {
    this.scoreEl.textContent = `You ${this.logic.you}  –  ${this.logic.cpu} Me`;
  }

  setBusy(v) {
    this.busy = v;
    for (const b of Object.values(this.btns)) {
      b.disabled = v;
      b.style.opacity = v ? '0.6' : '1';
    }
  }

  choose(m) {
    if (this.busy) return;
    this.setBusy(true);
    this.btns[m].style.opacity = '1';
    bounce(this.btns[m]);
    this.youEl.textContent = '✊';
    this.cpuEl.textContent = '✊';
    const shakeFist = (el) =>
      el.animate?.([{ transform: 'translateY(0)' }, { transform: 'translateY(-14px)' }, { transform: 'translateY(0)' }], {
        duration: 380,
      });
    const steps = [
      [0, 'Rock…', 330],
      [450, 'Paper…', 392],
      [900, 'Scissors…', 440],
    ];
    for (const [t, text, f] of steps) {
      this.later(() => {
        this.msgEl.textContent = text;
        this.beep(f, 120);
        shakeFist(this.youEl);
        shakeFist(this.cpuEl);
      }, t);
    }
    this.later(() => this.reveal(m), 1350);
  }

  reveal(m) {
    this.msgEl.textContent = 'SHOOT!';
    this.beep(660, 260);
    const r = this.logic.play(m);
    this.youEl.textContent = EMOJI[m];
    this.cpuEl.textContent = EMOJI[r.cpu];
    bounce(this.youEl);
    bounce(this.cpuEl);
    this.renderScore();
    this.later(() => {
      if (r.result === 0) {
        this.msgEl.textContent = "It's a draw! Again!";
        this.host.audio.flip?.();
      } else if (r.result === 1) {
        this.msgEl.textContent = 'You win this round! 🎉';
        this.host.session.cheer();
      } else {
        this.msgEl.textContent = 'I win this one! 😄';
        this.host.audio.pop?.();
        shake(this.cpuEl);
      }
    }, 450);
    this.later(() => {
      if (this.logic.over) return this.matchEnd();
      this.youEl.textContent = '❔';
      this.cpuEl.textContent = '❔';
      this.msgEl.textContent = 'Pick one!';
      this.setBusy(false);
    }, 1900);
  }

  matchEnd() {
    const won = this.logic.playerWon;
    if (won) {
      this.matches++;
      this.host.session.reportWin('You won the match!');
      this.host.session.reportScore(this.matches);
    }
    const o = this.overlay;
    o.innerHTML = '';
    o.style.display = 'flex';
    const t = document.createElement('div');
    t.style.cssText = 'font-size:clamp(1.6rem,7vmin,2.6rem);font-weight:bold;color:#a368f0;';
    t.textContent = won ? '🏆 You won the match! 🏆' : 'Good game! Want a rematch? 🤝';
    const b = document.createElement('button');
    b.textContent = won ? 'Play again' : 'Rematch';
    b.style.cssText =
      'font-family:inherit;font-weight:bold;border:none;border-radius:20px;color:#fff;cursor:pointer;box-shadow:0 6px 0 rgba(0,0,0,0.18);padding:0 30px;min-height:62px;font-size:1.4rem;background:#51cf66;touch-action:manipulation;';
    b.addEventListener('click', () => {
      this.logic.resetMatch();
      o.style.display = 'none';
      this.youEl.textContent = '❔';
      this.cpuEl.textContent = '❔';
      this.msgEl.textContent = 'Pick one! First to 3 wins!';
      this.renderScore();
      this.setBusy(false);
    });
    o.append(t, b);
  }

  onKey = (e) => {
    const m = { 1: 'rock', 2: 'paper', 3: 'scissors', r: 'rock', p: 'paper', s: 'scissors' }[e.key?.toLowerCase()];
    if (m && !e.repeat && this.overlay.style.display === 'none') this.choose(m);
  };

  destroy() {
    this.cleanup();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
