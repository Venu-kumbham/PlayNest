const KEY = 'playnest_profile';

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p.name ? { name: p.name, age: p.age ?? 5, favorites: p.favorites ?? [] } : null;
  } catch {
    return null;
  }
}

export const profile = $state({ current: load() });

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile.current));
  } catch {
    /* ignore */
  }
}

export function setProfile(p) {
  profile.current = p;
  save();
}

export function toggleFavorite(id) {
  const p = profile.current;
  if (!p) return;
  p.favorites = p.favorites.includes(id) ? p.favorites.filter((f) => f !== id) : [...p.favorites, id];
  save();
}

export function ageGroup(age) {
  return age <= 4 ? 'Little Kid' : age <= 7 ? 'Big Kid' : age <= 12 ? 'Kid' : age <= 17 ? 'Teen' : 'Grown Up';
}
