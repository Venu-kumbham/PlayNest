<script>
  import { onMount } from 'svelte';
  import { createHost } from '../lib/sdk.js';
  import { profile, toggleFavorite } from '../lib/profile.svelte.js';
  import { settings, toggleSetting } from '../lib/settings.svelte.js';
  import { recordScore, recordWin } from '../lib/progress.svelte.js';
  import { hintPoints, msUntilNextHint, cooldownLeft, canUseHint, useHint, grantHints } from '../lib/hints.js';
  import { speak, stopSpeaking } from '../lib/ui.js';

  let { entry, onExit } = $props();
  // svelte-ignore state_referenced_locally
  const m = entry.manifest; // GameHost is re-created per game via {#key}

  let container;
  let canvas;
  let score = $state(0);
  let winMsg = $state('');
  let finished = $state(false);
  let confirmLeave = $state(false);
  let hintFn = $state(null);
  let hintLabel = $state('💡 Hint');
  let hintEnabled = $state(false);
  let flashMsg = $state('');
  let caption = $state('');
  let loadError = $state('');
  let host = null;
  let confettiRaf = 0;
  let captionTimer, flashTimer;

  const isFav = $derived(profile.current?.favorites.includes(m.id) ?? false);
  const mmss = (ms) => {
    const s = Math.ceil(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  function showFlash(text) {
    flashMsg = text;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => (flashMsg = ''), 2200);
  }

  function refreshHint() {
    if (!hintFn) { hintEnabled = false; return; }
    const pts = hintPoints();
    const wait = cooldownLeft();
    if (pts <= 0) { hintEnabled = false; hintLabel = `💡 +1 in ${mmss(msUntilNextHint())}`; }
    else if (wait > 0) { hintEnabled = false; hintLabel = `💡 Wait ${mmss(wait)}`; }
    else { hintEnabled = true; hintLabel = `💡 Hint (${pts})`; }
  }

  function doHint() {
    if (!hintFn || !canUseHint() || !useHint()) return;
    host?.host.audio.sparkle();
    hintFn();
    refreshHint();
  }

  function say(text) {
    caption = text;
    speak(text);
    clearTimeout(captionTimer);
    captionTimer = setTimeout(() => (caption = ''), Math.max(2200, text.length * 55));
  }

  const PRAISE = ['Good job!', 'Yay!', 'Well done!', 'Nice!', 'Great!', 'Awesome!', 'Woohoo!', 'You got it!', 'Super!'];

  function confetti(count, originY) {
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#ff6b9d', '#a368f0', '#4dabf7', '#51cf66', '#ffa94d', '#ffd43b'];
    const bits = Array.from({ length: count }, () => ({
      x: canvas.width / 2, y: canvas.height * originY,
      vx: (Math.random() - 0.5) * 13, vy: Math.random() * -12 - 2, g: 0.3,
      size: 6 + Math.random() * 8, color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 0.4,
    }));
    let frames = 0;
    const step = () => {
      frames++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const b of bits) {
        b.vy += b.g; b.x += b.vx; b.y += b.vy; b.rot += b.vrot;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
        ctx.fillStyle = b.color; ctx.fillRect(-b.size / 2, -b.size / 2, b.size, b.size * 0.6);
        ctx.restore();
      }
      if (frames < 150) confettiRaf = requestAnimationFrame(step);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    cancelAnimationFrame(confettiRaf);
    confettiRaf = requestAnimationFrame(step);
  }

  function howTo() {
    if (m.instructions) say(m.instructions);
  }

  function tryExit() {
    if (finished || score <= 0) onExit();
    else confirmLeave = true;
  }

  onMount(() => {
    let alive = true;
    let raf = 0;
    let last = 0;
    let instance = null;
    const tick = (t) => {
      if (!alive || !instance) return;
      const dt = last ? t - last : 16;
      last = t;
      instance.update?.(dt);
      raf = requestAnimationFrame(tick);
    };

    (async () => {
      try {
        const plugin = (await entry.load()).default;
        if (!alive) return;
        const cap = window.Capacitor;
        host = createHost({
          gameId: m.id,
          profile: profile.current ?? { name: 'Friend', age: 5 },
          platform: { isNative: !!cap?.isNativePlatform?.(), os: cap?.getPlatform?.() ?? 'web' },
          onScore: (n) => {
            score = n;
            const r = recordScore(m.id, n);
            if (r.gainedStars > 0) { host?.host.audio.fanfare(); confetti(90, 0.4); showFlash('⭐ New Star!'); }
            else if (r.newAchievements.length) { confetti(60, 0.4); showFlash(`${r.newAchievements[0].icon} ${r.newAchievements[0].title}!`); }
          },
          onWin: (msg) => {
            winMsg = msg ?? 'You win!';
            finished = true;
            grantHints(3);
            confetti(150, 0.5);
            say(winMsg);
            refreshHint();
            const r = recordWin(m.id);
            if (r.newAchievements.length) showFlash(`${r.newAchievements[0].icon} ${r.newAchievements[0].title}!`);
          },
          onCheer: () => { say(PRAISE[Math.floor(Math.random() * PRAISE.length)]); confetti(22, 0.35); },
          onHint: (fn) => { hintFn = fn; refreshHint(); },
        });
        instance = plugin.create();
        await instance.init({ host: host.host, container });
        if (!alive) return;
        instance.mount();
        if (m.instructions) say(m.instructions);
        if (instance.update) raf = requestAnimationFrame(tick);
      } catch (err) {
        console.error('Game failed to start', err);
        loadError = 'Oops! This game could not start. Please go back and try again.';
      }
    })();

    const timer = setInterval(refreshHint, 1000);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(confettiRaf);
      clearTimeout(captionTimer);
      clearTimeout(flashTimer);
      clearInterval(timer);
      stopSpeaking();
      try { instance?.destroy(); } catch { /* ignore */ }
      host?.dispose();
    };
  });
</script>

<div class="gamehost">
  <header>
    <button class="hbtn back" onclick={tryExit}>⬅ Back</button>
    <h2>{m.icon} {m.title}</h2>
    {#if m.stars}<span class="scorepill">⭐ {score}</span>{/if}
    <button class="favbtn" class:on={isFav} onclick={() => toggleFavorite(m.id)} aria-label="Toggle favorite" title={isFav ? 'Remove from favorites' : 'Add to favorites'}>{isFav ? '⭐' : '☆'}</button>
    <button class="hbtn mute" onclick={() => toggleSetting('sound')} aria-label="Toggle sound">{settings.sound ? '🔊' : '🔇'}</button>
    {#if hintFn}
      <button class="hbtn hint" disabled={!hintEnabled} onclick={doHint}>{hintLabel}</button>
    {/if}
    {#if m.instructions}<button class="hbtn howto" onclick={howTo}>🗣 How to Play</button>{/if}
  </header>

  {#if winMsg}<div class="winmsg">{winMsg} 🎉</div>{/if}
  {#if loadError}<div class="loading">{loadError}</div>{/if}
  <div class="stage" bind:this={container}></div>
  {#if flashMsg}<div class="flash">{flashMsg}</div>{/if}
  {#if caption}<div class="caption">{caption}</div>{/if}
  {#if confirmLeave}
    <div class="overlay">
      <div class="dialog">
        <h3>Leave the game?</h3>
        <p>Your best score is already saved.</p>
        <div class="row">
          <button class="stay" onclick={() => (confirmLeave = false)}>Keep Playing</button>
          <button class="leave" onclick={onExit}>Leave</button>
        </div>
      </div>
    </div>
  {/if}
</div>
<canvas class="confetti" bind:this={canvas}></canvas>
