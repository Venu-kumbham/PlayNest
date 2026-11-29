// Hint "energy": starts at 3, max 5, +1 every 3 min, 20s cooldown between uses.
// Winning a game grants +3. (Recovered behaviour from the original build.)
const POINTS = 'playnest_hint_points';
const REGEN = 'playnest_hint_regen';
const LASTUSED = 'playnest_hint_lastused';
const START = 3;
const MAX = 5;
const REGEN_MS = 180 * 1000;
const COOLDOWN_MS = 20 * 1000;

const now = () => Date.now();

function get(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : parseInt(v, 10);
  } catch {
    return fallback;
  }
}
function set(key, v) {
  try {
    localStorage.setItem(key, String(v));
  } catch {
    /* ignore */
  }
}

if (get(POINTS, -1) < 0) {
  set(POINTS, START);
  set(REGEN, now());
}

export function hintPoints() {
  let p = get(POINTS, START);
  if (p >= MAX) {
    set(REGEN, now());
    return p;
  }
  const last = get(REGEN, now());
  const gained = Math.floor((now() - last) / REGEN_MS);
  if (gained > 0) {
    p = Math.min(MAX, p + gained);
    set(POINTS, p);
    set(REGEN, last + gained * REGEN_MS);
  }
  return p;
}

export function msUntilNextHint() {
  if (hintPoints() >= MAX) return 0;
  const last = get(REGEN, now());
  return Math.max(0, REGEN_MS - ((now() - last) % REGEN_MS));
}

export const cooldownLeft = () => Math.max(0, COOLDOWN_MS - (now() - get(LASTUSED, 0)));
export const canUseHint = () => hintPoints() > 0 && cooldownLeft() === 0;

export function useHint() {
  if (!canUseHint()) return false;
  const p = hintPoints();
  if (p >= MAX) set(REGEN, now());
  set(POINTS, p - 1);
  set(LASTUSED, now());
  return true;
}

export const grantHints = (n) => set(POINTS, Math.min(MAX, hintPoints() + n));
