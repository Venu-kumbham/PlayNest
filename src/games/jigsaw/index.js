import manifest from './manifest.js';
import { flash, shake, bounce } from '../../lib/ui.js';

/** Inline SVG scenes drawn in a 100x100 viewBox (no ids, so they can be repeated per tile). */
export const SCENES = [
  {
    name: 'house',
    svg: `<rect width="100" height="100" fill="#8fd3ff"/><circle cx="82" cy="18" r="11" fill="#ffd43b"/><g stroke="#ffd43b" stroke-width="2.5" stroke-linecap="round"><path d="M82 2v-3M82 34v3M66 18h-3M98 18h3M71 7l-2-2M93 29l2 2M93 7l2-2M71 29l-2 2"/></g><ellipse cx="25" cy="20" rx="14" ry="6" fill="#fff"/><ellipse cx="34" cy="16" rx="9" ry="6" fill="#fff"/><rect y="72" width="100" height="28" fill="#69db7c"/><rect x="22" y="44" width="52" height="38" fill="#ffa94d"/><polygon points="16,46 48,18 80,46" fill="#f03e3e"/><rect x="42" y="60" width="14" height="22" fill="#845ef7"/><circle cx="53" cy="72" r="1.6" fill="#ffd43b"/><rect x="28" y="52" width="11" height="11" fill="#d0ebff" stroke="#fff" stroke-width="2"/><rect x="60" y="52" width="11" height="11" fill="#d0ebff" stroke="#fff" stroke-width="2"/><rect x="62" y="22" width="8" height="16" fill="#a0522d"/><circle cx="10" cy="76" r="8" fill="#2f9e44"/><rect x="9" y="80" width="2" height="12" fill="#8b5a2b"/><circle cx="90" cy="86" r="3" fill="#ff6b9d"/><circle cx="80" cy="90" r="3" fill="#ffd43b"/>`,
  },
  {
    name: 'rocket',
    svg: `<rect width="100" height="100" fill="#2b2d6e"/><g fill="#fff"><circle cx="10" cy="12" r="1.5"/><circle cx="30" cy="30" r="1"/><circle cx="85" cy="10" r="1.5"/><circle cx="70" cy="40" r="1"/><circle cx="15" cy="60" r="1.2"/><circle cx="90" cy="65" r="1.5"/><circle cx="50" cy="8" r="1"/></g><circle cx="80" cy="82" r="14" fill="#ffa94d"/><circle cx="75" cy="78" r="3" fill="#e8590c"/><circle cx="86" cy="88" r="2" fill="#e8590c"/><circle cx="18" cy="25" r="9" fill="#ffd43b"/><path d="M50 12c12 10 16 28 14 48H36c-2-20 2-38 14-48z" fill="#f1f3f5"/><path d="M50 12c6 5 10 11 12 18H38c2-7 6-13 12-18z" fill="#ff6b9d"/><circle cx="50" cy="42" r="7" fill="#4dabf7" stroke="#adb5bd" stroke-width="2.5"/><path d="M36 48L24 66l12-3zM64 48l12 18-12-3z" fill="#ff6b9d"/><rect x="42" y="60" width="16" height="5" fill="#868e96"/><path d="M42 65h16l-8 24z" fill="#ffa94d"/><path d="M45 65h10l-5 14z" fill="#ffd43b"/>`,
  },
  {
    name: 'fish tank',
    svg: `<rect width="100" height="100" fill="#74c0fc"/><rect y="0" width="100" height="10" fill="#a5d8ff"/><rect y="84" width="100" height="16" fill="#f4d58d"/><g fill="#51cf66"><path d="M8 84c-4-12 4-20 0-30 8 8 6 22 4 30z"/><path d="M92 84c4-14-4-22 0-34-8 10-6 24-4 34z"/></g><ellipse cx="40" cy="38" rx="17" ry="11" fill="#ffa94d"/><polygon points="55,38 70,26 70,50" fill="#ff8787"/><circle cx="31" cy="35" r="3.5" fill="#fff"/><circle cx="30" cy="35" r="1.6" fill="#333"/><path d="M36 30q6 8 0 16" stroke="#fff" stroke-width="2" fill="none"/><ellipse cx="68" cy="68" rx="12" ry="8" fill="#da77f2"/><polygon title="" points="56,68 46,60 46,76" fill="#9c36b5"/><circle cx="73" cy="66" r="2.5" fill="#fff"/><circle cx="73.5" cy="66" r="1.2" fill="#333"/><g fill="none" stroke="#fff" stroke-width="1.6"><circle cx="22" cy="24" r="3"/><circle cx="27" cy="14" r="2"/><circle cx="82" cy="40" r="3"/><circle cx="86" cy="28" r="2"/></g><circle cx="50" cy="90" r="5" fill="#ff6b9d"/><polygon points="14,90 20,80 26,90" fill="#845ef7"/>`,
  },
  {
    name: 'flower',
    svg: `<rect width="100" height="100" fill="#d0f4de"/><rect y="78" width="100" height="22" fill="#8ce99a"/><circle cx="85" cy="15" r="9" fill="#ffd43b"/><rect x="47" y="46" width="6" height="40" fill="#2f9e44"/><path d="M50 72c-16-2-22-12-22-20 14 0 22 8 22 20z" fill="#51cf66"/><path d="M50 62c14-2 20-10 20-18-12 0-20 6-20 18z" fill="#40c057"/><g fill="#ff6b9d"><circle cx="50" cy="22" r="11"/><circle cx="68" cy="34" r="11"/><circle cx="62" cy="54" r="0"/><circle cx="32" cy="34" r="11"/><circle cx="40" cy="12" r="0"/><circle cx="58" cy="12" r="0"/></g><g fill="#ff8fb7"><circle cx="38" cy="48" r="0"/></g><circle cx="38" cy="46" r="11" fill="#ff6b9d"/><circle cx="62" cy="46" r="11" fill="#ff6b9d"/><circle cx="50" cy="36" r="13" fill="#ffd43b"/><circle cx="46" cy="33" r="2" fill="#a0522d"/><circle cx="54" cy="33" r="2" fill="#a0522d"/><path d="M45 40q5 5 10 0" stroke="#a0522d" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="12" cy="86" r="4" fill="#a368f0"/><circle cx="22" cy="92" r="4" fill="#4dabf7"/><circle cx="84" cy="88" r="4" fill="#ffa94d"/>`,
  },
  {
    name: 'castle',
    svg: `<rect width="100" height="100" fill="#b197fc"/><rect y="78" width="100" height="22" fill="#69db7c"/><circle cx="15" cy="16" r="8" fill="#fff3bf"/><ellipse cx="78" cy="14" rx="14" ry="5" fill="#fff"/><rect x="14" y="36" width="18" height="46" fill="#ced4da"/><rect x="68" y="36" width="18" height="46" fill="#ced4da"/><rect x="30" y="46" width="40" height="36" fill="#dee2e6"/><polygon points="12,38 23,14 34,38" fill="#f03e3e"/><polygon points="66,38 77,14 88,38" fill="#f03e3e"/><g fill="#dee2e6"><rect x="30" y="40" width="6" height="8"/><rect x="42" y="40" width="6" height="8"/><rect x="52" y="40" width="6" height="8"/><rect x="64" y="40" width="6" height="8"/></g><path d="M42 82V64q8-12 16 0v18z" fill="#845ef7"/><rect x="19" y="50" width="8" height="12" rx="4" fill="#4c6ef5"/><rect x="73" y="50" width="8" height="12" rx="4" fill="#4c6ef5"/><rect x="22" y="6" width="1.8" height="9" fill="#555"/><polygon points="23.8,6 32,9 23.8,12" fill="#ffd43b"/><rect x="76" y="6" width="1.8" height="9" fill="#555"/><polygon points="77.8,6 86,9 77.8,12" fill="#ff6b9d"/>`,
  },
  {
    name: 'rainbow',
    svg: `<rect width="100" height="100" fill="#a5d8ff"/><rect y="74" width="100" height="26" fill="#8ce99a"/><g fill="none" stroke-width="7"><path d="M10 78a40 40 0 0 1 80 0" stroke="#fa5252"/><path d="M17 78a33 33 0 0 1 66 0" stroke="#ffa94d"/><path d="M24 78a26 26 0 0 1 52 0" stroke="#ffd43b"/><path d="M31 78a19 19 0 0 1 38 0" stroke="#51cf66"/><path d="M38 78a12 12 0 0 1 24 0" stroke="#4dabf7"/></g><g fill="#fff"><ellipse cx="12" cy="80" rx="12" ry="7"/><ellipse cx="24" cy="82" rx="10" ry="6"/><ellipse cx="88" cy="80" rx="12" ry="7"/><ellipse cx="76" cy="82" rx="10" ry="6"/></g><circle cx="86" cy="14" r="9" fill="#ffd43b"/><circle cx="20" cy="14" r="2" fill="#fff"/><g transform="translate(46 88)"><circle r="5" fill="#ff6b9d"/><circle cx="12" cy="3" r="4" fill="#a368f0"/><circle cx="-12" cy="3" r="4" fill="#ffd43b"/></g>`,
  },
];

export function gridSizeForAge(age) {
  if (age <= 5) return 2;
  if (age <= 9) return 3;
  return 4;
}

export class JigsawLogic {
  /** arr[position] = id of the tile (its home position) currently sitting at that position. */
  constructor(random, n) {
    this.random = random;
    this.n = n;
    this.size = n * n;
    this.arr = this.makeScrambled();
  }
  makeScrambled() {
    let a;
    do {
      a = Array.from({ length: this.size }, (_, i) => i);
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
    } while (a.every((v, i) => v === i));
    return a;
  }
  isCorrect(pos) {
    return this.arr[pos] === pos;
  }
  isSolved() {
    return this.arr.every((v, i) => v === i);
  }
  swap(a, b) {
    if (a === b) return false;
    [this.arr[a], this.arr[b]] = [this.arr[b], this.arr[a]];
    return true;
  }
  /** Places one wrong tile in its correct position by swapping. Returns [posA, posB] or null. */
  hintSwap() {
    const pos = this.arr.findIndex((v, i) => v !== i);
    if (pos < 0) return null;
    const j = this.arr.indexOf(pos);
    this.swap(pos, j);
    return [pos, j];
  }
}

class Game {
  manifest = manifest;
  timers = [];
  solved = 0;
  selected = -1;
  locked = false;

  init({ host, container }) {
    this.host = host;
    this.container = container;
    this.n = gridSizeForAge(host.profile?.age ?? 6);
    this.order = [];
    for (let i = 0; i < SCENES.length; i++) this.order.push(i);
    for (let i = this.order.length - 1; i > 0; i--) {
      const j = Math.floor(host.session.random() * (i + 1));
      [this.order[i], this.order[j]] = [this.order[j], this.order[i]];
    }
  }

  mount() {
    const c = this.container;
    c.innerHTML = '';
    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:relative;width:100%;height:100%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:12px;overflow:auto;';
    const top = document.createElement('div');
    top.style.cssText = 'display:flex;align-items:center;gap:14px;';
    this.badge = document.createElement('div');
    this.badge.style.cssText =
      'font-size:1.6rem;font-weight:bold;color:#444;background:#fff;border-radius:20px;padding:6px 18px;box-shadow:0 4px 0 rgba(0,0,0,.12);';
    this.preview = document.createElement('div');
    this.preview.style.cssText =
      'width:clamp(48px,12vmin,80px);aspect-ratio:1;border-radius:12px;overflow:hidden;border:3px solid #fff;box-shadow:0 4px 0 rgba(0,0,0,.18);';
    top.append(this.badge, this.preview);
    this.board = document.createElement('div');
    this.root.append(top, this.board);
    c.appendChild(this.root);
    this.host.session.setHint(() => this.hint());
    this.host.session.registerDisposer(() => this.clearTimers());
    this.newPuzzle();
  }

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
  later(fn, ms) {
    this.timers.push(setTimeout(fn, ms));
  }

  svgFor(scene, viewBox) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="none" style="display:block;width:100%;height:100%;pointer-events:none">${scene.svg}</svg>`;
  }

  newPuzzle() {
    this.locked = false;
    this.selected = -1;
    this.scene = SCENES[this.order[this.solved % this.order.length]];
    this.logic = new JigsawLogic(() => this.host.session.random(), this.n);
    this.badge.textContent = `🧩 ${this.solved}`;
    this.preview.innerHTML = this.svgFor(this.scene, '0 0 100 100');
    const n = this.n;
    this.board.style.cssText = `display:grid;grid-template-columns:repeat(${n},1fr);gap:4px;width:min(94%,66vh,540px);aspect-ratio:1;background:#fff;padding:4px;border-radius:20px;box-shadow:0 6px 0 rgba(0,0,0,.18);box-sizing:border-box;`;
    this.board.innerHTML = '';
    this.tiles = [];
    for (let pos = 0; pos < n * n; pos++) {
      const b = document.createElement('button');
      b.setAttribute('aria-label', 'puzzle piece');
      b.style.cssText =
        'padding:0;margin:0;border:3px solid transparent;border-radius:10px;overflow:hidden;cursor:pointer;background:#eee;touch-action:manipulation;position:relative;min-width:0;min-height:0;transition:transform .15s;';
      b.addEventListener('click', () => this.onTap(pos));
      this.board.appendChild(b);
      this.tiles.push(b);
    }
    this.render();
  }

  render() {
    const n = this.n;
    this.tiles.forEach((b, pos) => {
      const id = this.logic.arr[pos];
      if (b.dataset.id !== String(id)) {
        const cx = (id % n) * (100 / n);
        const cy = Math.floor(id / n) * (100 / n);
        b.innerHTML = this.svgFor(this.scene, `${cx} ${cy} ${100 / n} ${100 / n}`);
        b.dataset.id = String(id);
      }
      const ok = this.logic.isCorrect(pos);
      b.style.borderColor = ok ? '#51cf66' : this.selected === pos ? '#ffd43b' : 'transparent';
      b.style.transform = this.selected === pos ? 'scale(1.06)' : 'none';
      b.style.zIndex = this.selected === pos ? '2' : '0';
      b.style.boxShadow = this.selected === pos ? '0 0 0 4px rgba(255,212,59,.8)' : 'none';
    });
  }

  onTap(pos) {
    if (this.locked) return;
    if (this.selected < 0) {
      if (this.logic.isCorrect(pos)) {
        this.host.audio.wrong?.();
        shake(this.tiles[pos]);
        return;
      }
      this.selected = pos;
      this.host.audio.pop?.();
      this.render();
      return;
    }
    if (this.selected === pos) {
      this.selected = -1;
      this.render();
      return;
    }
    const a = this.selected;
    this.selected = -1;
    const before = this.logic.arr.filter((v, i) => v === i).length;
    this.logic.swap(a, pos);
    this.host.audio.flip?.();
    this.render();
    bounce(this.tiles[pos]);
    this.afterMove(before);
  }

  afterMove(before) {
    const after = this.logic.arr.filter((v, i) => v === i).length;
    if (this.logic.isSolved()) return this.complete();
    if (after > before) this.host.session.cheer();
  }

  complete() {
    this.locked = true;
    this.solved += 1;
    this.tiles.forEach((b) => {
      b.style.borderColor = 'transparent';
      b.style.borderRadius = '0';
    });
    this.board.style.gap = '0';
    this.board.style.padding = '0';
    bounce(this.board);
    this.host.audio.win?.();
    this.host.session.reportScore(this.solved);
    this.host.session.reportWin('You finished the picture!');
    this.badge.textContent = `🧩 ${this.solved}`;
    this.later(() => this.newPuzzle(), 2200);
  }

  hint() {
    if (this.locked) return;
    const before = this.logic.arr.filter((v, i) => v === i).length;
    const r = this.logic.hintSwap();
    if (!r) return;
    this.selected = -1;
    this.render();
    flash(this.tiles[r[0]]);
    this.afterMove(before);
  }

  destroy() {
    this.clearTimers();
    this.container.innerHTML = '';
  }
}

export default { manifest, create: () => new Game() };
