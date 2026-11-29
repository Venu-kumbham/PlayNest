import { progress, spendCoins } from './progress.svelte.js';

export const THEMES = [
  { id: 'default', name: 'Rainbow', preview: '🌈', cost: 0 },
  { id: 'ocean', name: 'Ocean', preview: '🌊', cost: 30 },
  { id: 'sunset', name: 'Sunset', preview: '🌅', cost: 30 },
  { id: 'candy', name: 'Candy', preview: '🍭', cost: 50 },
  { id: 'forest', name: 'Forest', preview: '🌲', cost: 50 },
  { id: 'night', name: 'Night', preview: '🌙', cost: 80 },
  { id: 'galaxy', name: 'Galaxy', preview: '🪐', cost: 100 },
  { id: 'bubblegum', name: 'Bubblegum', preview: '🫧', cost: 120 },
];

export const AVATARS = [
  { id: 'fox', name: 'Fox', preview: '🦊', cost: 0 },
  { id: 'cat', name: 'Cat', preview: '🐱', cost: 0 },
  { id: 'dog', name: 'Dog', preview: '🐶', cost: 20 },
  { id: 'panda', name: 'Panda', preview: '🐼', cost: 40 },
  { id: 'unicorn', name: 'Unicorn', preview: '🦄', cost: 40 },
  { id: 'tiger', name: 'Tiger', preview: '🐯', cost: 60 },
  { id: 'rocket', name: 'Rocket', preview: '🚀', cost: 60 },
  { id: 'star', name: 'Star', preview: '🌟', cost: 80 },
  { id: 'dino', name: 'Dino', preview: '🦖', cost: 90 },
  { id: 'robot', name: 'Robot', preview: '🤖', cost: 100 },
  { id: 'dragon', name: 'Dragon', preview: '🐲', cost: 150 },
  { id: 'alien', name: 'Alien', preview: '👽', cost: 150 },
];

const KEY = 'playnest_cosmetics';

function load() {
  const base = { owned: [], theme: 'default', avatar: 'fox' };
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...base, ...JSON.parse(raw) } : base;
  } catch {
    return base;
  }
}

export const cosmetics = $state(load());

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cosmetics));
  } catch {
    /* ignore */
  }
}

const find = (id) => THEMES.find((t) => t.id === id) ?? AVATARS.find((a) => a.id === id);

export function owns(id) {
  const item = find(id);
  return !!item && (item.cost === 0 || cosmetics.owned.includes(id));
}

export function buy(id) {
  const item = find(id);
  if (!item || owns(id) || !spendCoins(item.cost)) return false;
  cosmetics.owned.push(id);
  save();
  return true;
}

export function useTheme(id) {
  if (owns(id)) {
    cosmetics.theme = id;
    save();
  }
}

export function useAvatar(id) {
  if (owns(id)) {
    cosmetics.avatar = id;
    save();
  }
}

export const avatarEmoji = () => AVATARS.find((a) => a.id === cosmetics.avatar)?.preview ?? '🦊';
export { progress };
