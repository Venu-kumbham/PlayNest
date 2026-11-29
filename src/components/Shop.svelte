<script>
  import { THEMES, AVATARS, cosmetics, owns, buy, useTheme, useAvatar } from '../lib/cosmetics.svelte.js';
  import { progress } from '../lib/progress.svelte.js';

  let { onBack } = $props();
</script>

<main class="screen">
  <header class="top">
    <h1>🛍️ Shop</h1>
    <div class="actions"><span class="badge">🪙 {progress.coins}</span><button class="pill" onclick={onBack}>⬅ Back</button></div>
  </header>

  {#each [{ title: '🎨 Themes', items: THEMES, current: () => cosmetics.theme, use: useTheme }, { title: '😀 Avatars', items: AVATARS, current: () => cosmetics.avatar, use: useAvatar }] as sec (sec.title)}
    <h2 class="shoph">{sec.title}</h2>
    <div class="shopgrid">
      {#each sec.items as item (item.id)}
        <div class="shopitem" class:sel={sec.current() === item.id}>
          <div class="shopprev">{item.preview}</div>
          <div class="shopname">{item.name}</div>
          {#if owns(item.id)}
            <button class="shopbtn" disabled={sec.current() === item.id} onclick={() => sec.use(item.id)}>{sec.current() === item.id ? 'Selected ✓' : 'Use'}</button>
          {:else}
            <button class="shopbtn buy" onclick={() => buy(item.id)}>🪙 {item.cost}</button>
          {/if}
        </div>
      {/each}
    </div>
  {/each}
</main>
