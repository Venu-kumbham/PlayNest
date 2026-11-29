<script>
  import { ACHIEVEMENTS, progress } from '../lib/progress.svelte.js';

  let { onBack } = $props();
  const has = (id) => progress.achievements.includes(id);
</script>

<main class="screen">
  <header class="top">
    <h1>🏆 Achievements <small style="font-size:1rem">{progress.achievements.length}/{ACHIEVEMENTS.length}</small></h1>
    <button class="pill" onclick={onBack}>⬅ Back</button>
  </header>
  <div class="achgrid" style="margin-top:18px">
    {#each ACHIEVEMENTS as a (a.id)}
      <div class="ach" class:on={has(a.id)}>
        <div class="achicon">{has(a.id) ? a.icon : '🔒'}</div>
        <div class="achtitle">{a.title}</div>
        <div class="achdesc">{a.description}</div>
      </div>
    {/each}
  </div>
</main>
