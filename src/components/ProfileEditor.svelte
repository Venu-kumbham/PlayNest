<script>
  import { profile, setProfile, toggleFavorite, ageGroup } from '../lib/profile.svelte.js';
  import { settings, toggleSetting } from '../lib/settings.svelte.js';
  import { exportBackup, importBackup } from '../lib/progress.svelte.js';
  import { games } from '../games/registry.js';
  import ParentCorner from './ParentCorner.svelte';

  // mode: 'welcome' (first run) | 'edit'
  let { mode = 'edit', onDone } = $props();

  let name = $state(profile.current?.name ?? '');
  let age = $state(profile.current?.age ?? 5);
  let backupText = $state('');
  let status = $state('');
  let showParent = $state(false);

  function save() {
    setProfile({ name: name.trim() || 'Friend', age, favorites: profile.current?.favorites ?? [] });
    onDone?.();
  }

  async function doExport() {
    backupText = exportBackup();
    try {
      await navigator.clipboard.writeText(backupText);
      status = 'Backup code copied! Keep it somewhere safe.';
    } catch {
      status = 'Copy the code below and keep it somewhere safe.';
    }
  }

  function doImport() {
    if (importBackup(backupText)) location.reload();
    else status = 'That code does not look right.';
  }
</script>

<main class="center-screen">
  <div class="card">
    <h1>{mode === 'welcome' ? '🎮 Welcome!' : '👤 Profile'}</h1>

    <label class="fl" for="pname">{mode === 'welcome' ? "What's your name?" : 'Name'}</label>
    <input id="pname" type="text" maxlength="14" placeholder="Type your name" bind:value={name} />

    <span class="fl-title">{mode === 'welcome' ? 'How old are you?' : 'Age'}</span>
    <div class="stepper">
      <button aria-label="Younger" onclick={() => (age = Math.max(2, age - 1))}>−</button>
      <div class="agebox"><strong>{age}</strong><small>{ageGroup(age)}</small></div>
      <button aria-label="Older" onclick={() => (age = Math.min(99, age + 1))}>+</button>
    </div>

    {#if mode === 'edit'}
      <span class="fl-title">Favorite games (tap to ⭐)</span>
      <div class="chips">
        {#each games as g (g.manifest.id)}
          {@const on = profile.current?.favorites.includes(g.manifest.id)}
          <button class="chip" class:on onclick={() => toggleFavorite(g.manifest.id)}>{on ? '⭐' : '☆'} {g.manifest.icon} {g.manifest.title}</button>
        {/each}
      </div>

      <span class="fl-title">Settings</span>
      <div class="toggle">🔊 Sound effects <button class="switch" class:on={settings.sound} aria-label="Sound" onclick={() => toggleSetting('sound')}></button></div>
      <div class="toggle">🗣 Voice helper <button class="switch" class:on={settings.voice} aria-label="Voice" onclick={() => toggleSetting('voice')}></button></div>

      <span class="fl-title">💾 Backup &amp; restore</span>
      <p class="note">Move your stars and coins to another device with a backup code. No account needed.</p>
      <div class="row">
        <button class="shopbtn" onclick={doExport}>Create code</button>
        <button class="shopbtn buy" onclick={doImport}>Restore from code</button>
      </div>
      <textarea bind:value={backupText} placeholder="Paste a backup code here to restore"></textarea>
      {#if status}<p class="note">{status}</p>{/if}

      <div class="row" style="margin-top:14px"><button class="chip" onclick={() => (showParent = true)}>👪 Parent corner</button></div>
    {/if}

    <button class="cta" onclick={save}>{mode === 'welcome' ? "Let's Play! ▶" : 'Save ✓'}</button>
  </div>
</main>

{#if showParent}<ParentCorner onClose={() => (showParent = false)} />{/if}
