// Global user settings (sound, voice, big-buttons). Persisted locally.
const KEY = 'playnest_settings';
const defaults = { sound: true, voice: true, music: false, breakMinutes: 0 };

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...defaults, ...JSON.parse(raw) } : { ...defaults };
  } catch {
    return { ...defaults };
  }
}

export const settings = $state(load());

export function saveSettings() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable (private mode) — settings just won't persist */
  }
}

export function toggleSetting(name) {
  settings[name] = !settings[name];
  saveSettings();
}
