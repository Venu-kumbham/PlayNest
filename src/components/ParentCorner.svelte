<script>
  import { settings, saveSettings } from '../lib/settings.svelte.js';

  let { onClose } = $props();

  // Simple math gate that young children can't pass (keeps settings/reset away from little fingers).
  const a = 6 + Math.floor(Math.random() * 4);
  const b = 6 + Math.floor(Math.random() * 4);
  let answer = $state('');
  let unlocked = $state(false);
  let wrong = $state(false);
  let confirmReset = $state(false);

  function check() {
    if (parseInt(answer, 10) === a * b) unlocked = true;
    else {
      wrong = true;
      answer = '';
    }
  }

  function setBreak(min) {
    settings.breakMinutes = min;
    saveSettings();
  }

  function resetAll() {
    if (!confirmReset) {
      confirmReset = true;
      return;
    }
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith('playnest_') || k.startsWith('g:')) localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
    location.reload();
  }
</script>

<div class="overlay">
  <div class="dialog" style="max-width:420px;width:92vw">
    <h3>👪 Parent corner</h3>
    {#if !unlocked}
      <p>Grown-ups only! What is <b>{a} × {b}</b>?</p>
      <input
        type="text"
        inputmode="numeric"
        style="width:100%;font-size:1.6rem;text-align:center;border:4px solid #4dabf7;border-radius:14px;padding:8px"
        bind:value={answer}
        onkeydown={(e) => e.key === 'Enter' && check()}
        aria-label="Answer"
      />
      {#if wrong}<p class="note">Not quite — try again.</p>{/if}
      <div class="row">
        <button class="stay" onclick={check}>Unlock</button>
        <button class="leave" onclick={onClose}>Close</button>
      </div>
    {:else}
      <p class="fl-title">⏰ Break reminder</p>
      <div class="chips">
        {#each [0, 15, 30, 45, 60] as m (m)}
          <button class="chip" class:on={(settings.breakMinutes ?? 0) === m} onclick={() => setBreak(m)}>{m === 0 ? 'Off' : `${m} min`}</button>
        {/each}
      </div>
      <p class="note">A friendly "time for a break" appears after this much play.</p>
      <p class="fl-title">🗑️ Reset</p>
      <button class="shopbtn buy" onclick={resetAll}>{confirmReset ? 'Tap again to erase everything' : 'Reset all progress'}</button>
      <p class="note">PlayNest never collects data. Everything is stored on this device only.</p>
      <div class="row"><button class="stay" onclick={onClose}>Done</button></div>
    {/if}
  </div>
</div>
