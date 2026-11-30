import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { installAudioUnlock } from './lib/audio.js';

installAudioUnlock();

mount(App, { target: document.getElementById('app') });

// Offline support for the web/PWA build (skipped inside the native Capacitor shell).
if (
  import.meta.env.PROD &&
  'serviceWorker' in navigator &&
  !window.Capacitor?.isNativePlatform?.() &&
  location.protocol.startsWith('http')
) {
  // If a new service worker takes over a page that was already open, that page's old chunks are gone:
  // reload once so it runs the new build. (Skipped on the very first install, when there is no controller yet.)
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloading) {
      reloading = true;
      location.reload();
    }
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
