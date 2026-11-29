// Auto-discovers games: every folder in src/games/<id>/ with a manifest.js and index.js.
// Adding a game = drop a folder. No other registration needed.
const manifests = import.meta.glob('./*/manifest.js', { eager: true, import: 'default' });
const loaders = import.meta.glob('./*/index.js');

export const games = Object.entries(manifests)
  .map(([path, manifest]) => {
    const dir = path.replace('/manifest.js', '');
    return { manifest, load: loaders[`${dir}/index.js`] };
  })
  .filter((g) => g.load)
  .sort((a, b) => (a.manifest.order ?? 999) - (b.manifest.order ?? 999));

export const CATEGORIES = [
  { id: 'all', label: '📚 All' },
  { id: 'learn', label: '🔤 Learn' },
  { id: 'brain', label: '🧠 Brain' },
  { id: 'arcade', label: '🕹️ Arcade' },
  { id: 'create', label: '🎨 Create' },
  { id: 'music', label: '🎵 Music' },
];

export const getGame = (id) => games.find((g) => g.manifest.id === id);
export const starThresholds = (id) => getGame(id)?.manifest.stars ?? null;
