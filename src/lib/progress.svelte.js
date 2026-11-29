// XP / coins / stars / achievements / streaks. Persisted locally.
import { starThresholds, games } from '../games/registry.js';

export const XP_PER_STAR = 20;
export const COINS_PER_STAR = 10;
export const XP_PER_WIN = 15;
export const COINS_PER_WIN = 5;
export const XP_PER_LEVEL = 100;

export const ACHIEVEMENTS = [
  { id: 'first-play', icon: '🎮', title: 'First Play', description: 'Play your first game.' },
  { id: 'star-3', icon: '⭐', title: 'Star Collector', description: 'Earn 3 stars in total.' },
  { id: 'star-10', icon: '🌟', title: 'Star Hoarder', description: 'Earn 10 stars in total.' },
  { id: 'star-30', icon: '💫', title: 'Galaxy Brain', description: 'Earn 30 stars in total.' },
  { id: 'triple', icon: '🏆', title: 'Perfect!', description: 'Get all 3 stars in one game.' },
  { id: 'win-5', icon: '🥇', title: 'Champion', description: 'Win 5 games.' },
  { id: 'win-25', icon: '👑', title: 'Legend', description: 'Win 25 games.' },
  { id: 'explorer', icon: '🧭', title: 'Explorer', description: 'Play 5 different games.' },
  { id: 'explorer-15', icon: '🗺️', title: 'World Traveller', description: 'Play 15 different games.' },
  { id: 'streak-3', icon: '🔥', title: 'On Fire', description: 'Play 3 days in a row.' },
  { id: 'streak-7', icon: '🌋', title: 'Unstoppable', description: 'Play 7 days in a row.' },
  { id: 'coins-100', icon: '🪙', title: 'Rich!', description: 'Collect 100 coins.' },
  { id: 'level-5', icon: '🚀', title: 'Rising Star', description: 'Reach level 5.' },
];

const KEY = 'playnest_progress';

function load() {
  const base = { best: {}, xp: 0, coins: 0, wins: 0, played: [], achievements: [], streakCount: 0, streakLastDay: '' };
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...base, ...JSON.parse(raw) } : base;
  } catch {
    return base;
  }
}

export const progress = $state(load());

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* ignore */
  }
}

export function starsFor(gameId, score) {
  const t = starThresholds(gameId);
  return t ? t.reduce((n, th) => n + (score >= th ? 1 : 0), 0) : 0;
}
export const gameStars = (id) => starsFor(id, progress.best[id] ?? 0);
export const totalStars = () => games.reduce((n, g) => n + gameStars(g.manifest.id), 0);
export const bestScore = (id) => progress.best[id] ?? 0;
export const level = () => Math.floor(progress.xp / XP_PER_LEVEL) + 1;
export const levelProgress = () => (progress.xp % XP_PER_LEVEL) / XP_PER_LEVEL;
export const hasStars = (id) => !!starThresholds(id);

export function spendCoins(n) {
  if (progress.coins < n) return false;
  progress.coins -= n;
  save();
  return true;
}

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const award = (xp, coins) => {
  progress.xp += xp;
  progress.coins += coins;
};

function checkAchievements() {
  const have = new Set(progress.achievements);
  const stars = totalStars();
  const cond = {
    'first-play': progress.played.length >= 1,
    'star-3': stars >= 3,
    'star-10': stars >= 10,
    'star-30': stars >= 30,
    triple: games.some((g) => gameStars(g.manifest.id) >= 3),
    'win-5': progress.wins >= 5,
    'win-25': progress.wins >= 25,
    explorer: progress.played.length >= 5,
    'explorer-15': progress.played.length >= 15,
    'streak-3': progress.streakCount >= 3,
    'streak-7': progress.streakCount >= 7,
    'coins-100': progress.coins >= 100,
    'level-5': level() >= 5,
  };
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (cond[a.id] && !have.has(a.id)) {
      progress.achievements.push(a.id);
      fresh.push(a);
    }
  }
  return fresh;
}

export function recordScore(gameId, score) {
  if (!progress.played.includes(gameId)) progress.played.push(gameId);
  const prev = progress.best[gameId] ?? 0;
  let gained = 0;
  if (score > prev) {
    const before = starsFor(gameId, prev);
    const after = starsFor(gameId, score);
    progress.best[gameId] = score;
    gained = Math.max(0, after - before);
    if (gained > 0) award(gained * XP_PER_STAR, gained * COINS_PER_STAR);
  }
  const newAchievements = checkAchievements();
  save();
  return { gainedStars: gained, newAchievements };
}

export function recordWin(gameId) {
  if (!progress.played.includes(gameId)) progress.played.push(gameId);
  progress.wins += 1;
  award(XP_PER_WIN, COINS_PER_WIN);
  const newAchievements = checkAchievements();
  save();
  return { newAchievements };
}

export function touchStreak() {
  const today = dayKey(new Date());
  if (progress.streakLastDay === today) return;
  const yesterday = dayKey(new Date(Date.now() - 864e5));
  progress.streakCount = progress.streakLastDay === yesterday ? progress.streakCount + 1 : 1;
  progress.streakLastDay = today;
  checkAchievements();
  save();
}

// ---- Backup / restore (offline replacement for the never-configured cloud sync) ----
const BACKUP_KEYS = [
  'playnest_profile',
  'playnest_progress',
  'playnest_cosmetics',
  'playnest_settings',
  'playnest_hint_points',
  'playnest_hint_regen',
  'playnest_hint_lastused',
];

export function exportBackup() {
  const data = {};
  for (const k of BACKUP_KEYS) {
    const v = localStorage.getItem(k);
    if (v !== null) data[k] = v;
  }
  return btoa(unescape(encodeURIComponent(JSON.stringify({ v: 2, data }))));
}

export function importBackup(code) {
  try {
    const obj = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
    if (!obj?.data) return false;
    for (const k of BACKUP_KEYS) if (typeof obj.data[k] === 'string') localStorage.setItem(k, obj.data[k]);
    return true;
  } catch {
    return false;
  }
}
