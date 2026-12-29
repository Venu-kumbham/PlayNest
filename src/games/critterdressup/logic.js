// Pure logic for Critter Dress-Up Studio: catalog, selection, shuffle, gallery (max 6) and (de)serialisation.
export const CRITTERS = ['🐻', '🐰', '🐱', '🐶', '🦊', '🐼', '🐸', '🦁'];
export const HATS = ['none', '🎩', '👑', '🎓', '🧢', '👒', '🎀', '🌸', '⛑️'];
export const GLASSES = ['none', '🕶️', '👓', '🥽'];
export const OUTFITS = ['none', '👕', '🧥', '👗', '🦺', '🧣', '🎽', '🥋'];
export const BACKGROUNDS = [
  { id: 'meadow', name: 'Meadow', icon: '🌳', song: 'meadow', colors: ['#9be15d', '#e8ffd0'], deco: ['☁️', '🌷', '🦋', '☀️'] },
  { id: 'beach', name: 'Beach', icon: '🏖️', song: 'ocean', colors: ['#4dd0e1', '#fff1b8'], deco: ['🌴', '🐚', '🦀', '⛵'] },
  { id: 'space', name: 'Space', icon: '🚀', song: 'space', colors: ['#2b1b5e', '#6a3fc4'], deco: ['⭐', '🪐', '🌙', '✨'] },
  { id: 'candy', name: 'Candy Land', icon: '🍭', song: 'candy', colors: ['#ff9ecb', '#ffe0f0'], deco: ['🍬', '🧁', '🍩', '🍭'] },
  { id: 'disco', name: 'Party', icon: '🪩', song: 'disco', colors: ['#7b2ff7', '#f107a3'], deco: ['🪩', '🎉', '🎈', '🎶'] },
];
export const SLOTS = ['critter', 'hat', 'glasses', 'outfit', 'bg'];
export const MAX_GALLERY = 6;

const LISTS = {
  critter: CRITTERS, hat: HATS, glasses: GLASSES, outfit: OUTFITS, bg: BACKGROUNDS.map((b) => b.id),
};

/** Items offered per category: toddlers see fewer. */
export function optionsFor(slot, age = 6) {
  const all = LISTS[slot];
  if (!all) return [];
  const a = Number.isFinite(age) ? age : 6;
  if (a <= 4) return all.slice(0, slot === 'critter' ? 4 : slot === 'bg' ? 3 : 4);
  if (a <= 6) return all.slice(0, Math.min(all.length, slot === 'critter' ? 6 : 6));
  return all.slice();
}

export const bgById = (id) => BACKGROUNDS.find((b) => b.id === id) || BACKGROUNDS[0];

export function defaultOutfit() {
  return { critter: CRITTERS[0], hat: 'none', glasses: 'none', outfit: 'none', bg: 'meadow' };
}

/** Make an arbitrary object into a valid outfit (unknown values fall back to defaults). */
export function sanitize(o) {
  const d = defaultOutfit();
  if (!o || typeof o !== 'object') return d;
  for (const s of SLOTS) if (LISTS[s].includes(o[s])) d[s] = o[s];
  return d;
}

export class DressLogic {
  constructor(random = Math.random, age = 6) {
    this.random = random;
    this.age = age;
    this.cur = defaultOutfit();
    this.gallery = [];
  }
  options(slot) { return optionsFor(slot, this.age); }
  set(slot, value) {
    if (!LISTS[slot] || !LISTS[slot].includes(value)) return false;
    this.cur[slot] = value;
    return true;
  }
  /** Step to the next/previous option in a slot (wraps). */
  step(slot, dir = 1) {
    const opts = this.options(slot);
    let i = opts.indexOf(this.cur[slot]);
    if (i < 0) i = 0;
    const v = opts[(i + (dir < 0 ? -1 : 1) + opts.length) % opts.length];
    this.cur[slot] = v;
    return v;
  }
  shuffle() {
    for (const s of SLOTS) {
      const opts = this.options(s);
      this.cur[s] = opts[Math.floor(this.random() * opts.length) % opts.length];
    }
    return { ...this.cur };
  }
  /** Save current look to the front of the gallery (max 6; oldest drops off). Returns index 0. */
  save() {
    this.gallery.unshift({ ...this.cur });
    if (this.gallery.length > MAX_GALLERY) this.gallery.length = MAX_GALLERY;
    return 0;
  }
  remove(i) {
    if (!Number.isInteger(i) || i < 0 || i >= this.gallery.length) return false;
    this.gallery.splice(i, 1);
    return true;
  }
  load(i) {
    const o = this.gallery[i];
    if (!o) return false;
    this.cur = sanitize(o);
    return true;
  }
  serialize() { return { cur: { ...this.cur }, gallery: this.gallery.map((g) => ({ ...g })) }; }
  restore(data) {
    if (!data || typeof data !== 'object') return false;
    if (data.cur) this.cur = sanitize(data.cur);
    if (Array.isArray(data.gallery)) this.gallery = data.gallery.slice(0, MAX_GALLERY).map(sanitize);
    return true;
  }
}
