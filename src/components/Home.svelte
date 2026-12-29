<script module>
  const lastView = { tab: 'suggested', cat: 'all' };
</script>

<script>
  import { games, CATEGORIES } from '../games/registry.js';
  import { profile } from '../lib/profile.svelte.js';
  import { progress, gameStars, bestScore, hasStars, level, levelProgress, totalStars } from '../lib/progress.svelte.js';
  import { avatarEmoji } from '../lib/cosmetics.svelte.js';
  import { hintPoints } from '../lib/hints.js';

  let { onPlay, onNav } = $props();

  // Remember the last tab/category while the app is open (Home is re-created after each game).
  let tab = $state(lastView.tab);
  let cat = $state(lastView.cat);
  $effect(() => {
    lastView.tab = tab;
    lastView.cat = cat;
  });

  const age = $derived(profile.current?.age ?? 5);
  const ageOk = (g) => age >= g.manifest.minAge && age <= g.manifest.maxAge;

  let query = $state('');
  const norm = (t) => String(t ?? '').toLowerCase();
  const haystack = (g) => norm([g.manifest.title, g.manifest.id, g.manifest.category, g.manifest.instructions, g.manifest.keywords?.join(' ')].join(' '));
  const searching = $derived(query.trim().length > 0);

  const list = $derived.by(() => {
    if (searching) {
      const words = norm(query).split(/\s+/).filter(Boolean);
      return games.filter((g) => { const h = haystack(g); return words.every((w) => h.includes(w)); });
    }
    const favs = profile.current?.favorites ?? [];
    let l = tab === 'favorites' ? games.filter((g) => favs.includes(g.manifest.id)) : tab === 'all' ? games : games.filter(ageOk);
    if (cat !== 'all') l = l.filter((g) => g.manifest.category === cat);
    return l;
  });

  // "Game of the day": stable per calendar day, age-appropriate.
  const daily = $derived.by(() => {
    const pool = games.filter(ageOk);
    if (!pool.length) return null;
    const d = new Date();
    const n = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate();
    return pool[n % pool.length];
  });

  const ageLabel = (g) => (g.manifest.maxAge >= 99 ? `Ages ${g.manifest.minAge}+` : `Ages ${g.manifest.minAge}–${g.manifest.maxAge}`);
  const starsText = (id) => '⭐'.repeat(gameStars(id)) + '☆'.repeat(3 - gameStars(id));
  const isFav = (id) => profile.current?.favorites.includes(id) ?? false;
</script>

<main class="screen">
  <header class="top">
    <h1>{avatarEmoji()} {profile.current.name}'s PlayNest</h1>
    <div class="actions">
      <button class="pill" onclick={() => onNav('shop')}>🛍️ Shop</button>
      <button class="pill" onclick={() => onNav('awards')}>🏆 Awards</button>
      <button class="pill" onclick={() => onNav('profile')}>👤 Profile</button>
    </div>
  </header>

  <div class="badges">
    <span class="badge">🏆 Lv {level()}</span>
    <span class="badge">⭐ {totalStars()}</span>
    <span class="badge">🪙 {progress.coins}</span>
    <span class="badge">🔥 {progress.streakCount}</span>
    <span class="badge">💡 {hintPoints()}</span>
  </div>
  <div class="levelbar" title="Progress to next level"><i style="width:{levelProgress() * 100}%"></i></div>

  {#if daily}
    <button class="dailybanner" onclick={() => onPlay(daily)}>
      <span class="big">{daily.manifest.icon}</span>
      <span>🎁 <b>Game of the day:</b> {daily.manifest.title}</span>
    </button>
  {/if}

  <div class="searchbar">
    <span aria-hidden="true">🔍</span>
    <input type="search" placeholder="Search games…" aria-label="Search games" bind:value={query} />
    {#if searching}<button class="clearq" aria-label="Clear search" onclick={() => (query = '')}>✕</button>{/if}
  </div>

  {#if !searching}
  <div class="tabs">
    <button class:active={tab === 'suggested'} onclick={() => (tab = 'suggested')}>✨ For You</button>
    <button class:active={tab === 'all'} onclick={() => (tab = 'all')}>📚 All Games</button>
    <button class:active={tab === 'favorites'} onclick={() => (tab = 'favorites')}>⭐ Favorites</button>
  </div>
  <div class="cats">
    {#each CATEGORIES as c (c.id)}
      <button class:active={cat === c.id} onclick={() => (cat = c.id)}>{c.label}</button>
    {/each}
  </div>
  {/if}

  {#if list.length === 0}
    <p class="empty">{searching ? `No games match “${query.trim()}”` : 'No games here yet — tap ⭐ on a game to add a favorite!'}</p>
  {:else if searching}
    <p class="empty">{list.length} game{list.length === 1 ? '' : 's'} found</p>
  {/if}

  <div class="grid">
    {#each list as g (g.manifest.id)}
      <button class="gamecard" onclick={() => onPlay(g)}>
        {#if isFav(g.manifest.id)}<div class="favmark" aria-label="Favorite">⭐</div>{/if}
        {#if g.manifest.isNew}<div class="newtag">NEW</div>{/if}
        <div class="icon">{g.manifest.icon}</div>
        <div class="title">{g.manifest.title}</div>
        {#if hasStars(g.manifest.id)}
          <div class="stars">{starsText(g.manifest.id)}</div>
          {#if bestScore(g.manifest.id) > 0}<div class="best">Best: {bestScore(g.manifest.id)}</div>{/if}
        {:else}
          <div class="freeplay">🎨 Free play</div>
        {/if}
        <div class="age">{ageLabel(g)}</div>
      </button>
    {/each}
  </div>
</main>
