// Sticker Scene pure logic: scenes, placed stickers, gallery. No DOM. Positions are normalised 0..1.
export const MAX_PHOTOS = 6;
export const ANIMS = ['bob', 'spin', 'wiggle', 'twinkle'];

const mk = (list) => list.map((e, i) => ({ e, anim: ANIMS[i % ANIMS.length], deg: i % 8 }));

export const SCENES = [
  { id: 'meadow', name: 'Meadow', icon: '🌳', song: 'meadow', bg: 'linear-gradient(#8ed1fc 0%,#c9f0ff 52%,#8fd36b 52%,#5fb24a 100%)',
    decor: ['☁️', '☁️', '☀️'], stickers: mk(['🌻', '🌼', '🌷', '🦋', '🐝', '🐞', '🐰', '🐿️', '🍄', '🌈']) },
  { id: 'ocean', name: 'Ocean', icon: '🌊', song: 'ocean', bg: 'linear-gradient(#bdeeff 0%,#4dabf7 35%,#1c5fa8 100%)',
    decor: ['🫧', '🫧', '🫧'], stickers: mk(['🐠', '🐟', '🐙', '🦀', '🐢', '🐳', '🐬', '🐚', '🦑', '⚓']) },
  { id: 'space', name: 'Space', icon: '🪐', song: 'space', bg: 'radial-gradient(circle at 30% 20%,#4b3a8f,#1a1445 70%)',
    decor: ['✨', '⭐', '✨', '🌟'], stickers: mk(['🚀', '🛸', '🌟', '🌙', '🪐', '☄️', '👽', '🌍', '⭐', '🔭']) },
  { id: 'party', name: 'Party', icon: '🎉', song: 'candy', bg: 'linear-gradient(135deg,#ffd6e8,#e5d4ff 50%,#cfe8ff)',
    decor: ['🎊', '🎈', '🎊'], stickers: mk(['🎈', '🎂', '🎁', '🎉', '🥳', '🎸', '🍭', '🎺', '🎠', '🎵']) },
];
export const SCENE_IDS = SCENES.map((s) => s.id);
export const sceneById = (id) => SCENES.find((s) => s.id === id) || SCENES[0];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : (lo + hi) / 2));

export class StickerLogic {
  constructor(random = Math.random, age = 6) {
    this.random = random;
    this.age = age;
    this.max = age <= 5 ? 14 : 30;
    this.scene = 'meadow';
    this.items = Object.fromEntries(SCENE_IDS.map((id) => [id, []]));
    this.gallery = [];
    this.nextId = 1;
  }
  get current() { return this.items[this.scene]; }
  get def() { return sceneById(this.scene); }
  setScene(id) { if (!SCENE_IDS.includes(id)) return false; this.scene = id; return true; }
  randomSpot() { return { x: 0.12 + this.random() * 0.76, y: 0.15 + this.random() * 0.7 }; }
  /** Place sticker index k of the current scene. Returns the item, or null if the scene is full / bad index. */
  place(k, x, y) {
    const list = this.current;
    if (!Number.isInteger(k) || k < 0 || k >= this.def.stickers.length) return null;
    if (list.length >= this.max) return null;
    const it = { id: this.nextId++, k, x: clamp(x, 0.04, 0.96), y: clamp(y, 0.04, 0.96), dances: 0 };
    list.push(it);
    return it;
  }
  find(id) { return this.current.find((i) => i.id === id) || null; }
  move(id, x, y) { const it = this.find(id); if (!it) return false; it.x = clamp(x, 0.04, 0.96); it.y = clamp(y, 0.04, 0.96); return true; }
  remove(id) { const l = this.current; const i = l.findIndex((s) => s.id === id); if (i < 0) return false; l.splice(i, 1); return true; }
  dance(id) { const it = this.find(id); if (!it) return false; it.dances++; return true; }
  clear() { this.current.length = 0; }
  /** Save the current scene as a photo (null if empty). Keeps the newest MAX_PHOTOS. */
  photo() {
    if (!this.current.length) return null;
    const p = { scene: this.scene, items: this.current.map(({ k, x, y }) => ({ k, x, y })) };
    this.gallery.push(p);
    while (this.gallery.length > MAX_PHOTOS) this.gallery.shift();
    return p;
  }
  serializeGallery() { return JSON.parse(JSON.stringify(this.gallery)); }
  restoreGallery(data) {
    this.gallery = [];
    if (!Array.isArray(data)) return;
    for (const p of data) {
      if (!p || !SCENE_IDS.includes(p.scene) || !Array.isArray(p.items)) continue;
      const items = p.items.filter((i) => i && Number.isInteger(i.k) && i.k >= 0 && i.k < 10).slice(0, 30)
        .map((i) => ({ k: i.k, x: clamp(i.x, 0.04, 0.96), y: clamp(i.y, 0.04, 0.96) }));
      this.gallery.push({ scene: p.scene, items });
    }
    this.gallery = this.gallery.slice(-MAX_PHOTOS);
  }
}
