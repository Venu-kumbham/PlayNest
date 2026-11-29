<script>
  import { profile } from './lib/profile.svelte.js';
  import { cosmetics } from './lib/cosmetics.svelte.js';
  import { settings } from './lib/settings.svelte.js';
  import { touchStreak } from './lib/progress.svelte.js';
  import ProfileEditor from './components/ProfileEditor.svelte';
  import Home from './components/Home.svelte';
  import Shop from './components/Shop.svelte';
  import Awards from './components/Awards.svelte';
  import GameHost from './components/GameHost.svelte';

  let view = $state('home'); // home | profile | shop | awards | game
  let active = $state(null);
  let breakDue = $state(false);
  let playedMs = 0;

  $effect(() => {
    touchStreak();
  });
  $effect(() => {
    document.body.dataset.theme = cosmetics.theme;
  });

  // Parent-configured "time for a break" reminder (counts only while the app is visible).
  $effect(() => {
    const tick = 5000;
    const t = setInterval(() => {
      if (document.hidden || breakDue) return;
      playedMs += tick;
      const limit = (settings.breakMinutes ?? 0) * 60000;
      if (limit > 0 && playedMs >= limit) breakDue = true;
    }, tick);
    return () => clearInterval(t);
  });

  const goHome = () => {
    active = null;
    view = 'home';
  };
  const play = (entry) => {
    active = entry;
    view = 'game';
  };
  // Grants exactly 5 more minutes before the reminder fires again.
  const keepPlaying = () => {
    breakDue = false;
    playedMs = Math.max(0, (settings.breakMinutes ?? 0) * 60000 - 5 * 60000);
  };
  const takeBreak = () => {
    breakDue = false;
    playedMs = 0;
    goHome();
  };
</script>

{#if !profile.current}
  <ProfileEditor mode="welcome" />
{:else if view === 'profile'}
  <ProfileEditor mode="edit" onDone={goHome} />
{:else if view === 'shop'}
  <Shop onBack={goHome} />
{:else if view === 'awards'}
  <Awards onBack={goHome} />
{:else if view === 'game' && active}
  {#key active.manifest.id}
    <GameHost entry={active} onExit={goHome} />
  {/key}
{:else}
  <Home onPlay={play} onNav={(v) => (view = v)} />
{/if}

{#if breakDue}
  <div class="overlay" style="z-index:500">
    <div class="dialog">
      <h3>🌙 Time for a break!</h3>
      <p>You played so well, {profile.current?.name ?? 'friend'}! Stretch, drink some water and rest your eyes. 💧</p>
      <div class="row">
        <button class="leave" onclick={takeBreak}>Take a break</button>
        <button class="stay" onclick={keepPlaying}>5 more minutes</button>
      </div>
    </div>
  </div>
{/if}
