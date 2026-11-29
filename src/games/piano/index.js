// Recovered from PlayNest-debug.apk (formatted). Logic is original; see PROGRESS.md.
import manifest from './manifest.js';
var t = [
    { note: `C`, freq: 261.63, color: `#ff6b9d` },
    { note: `D`, freq: 293.66, color: `#ffa94d` },
    { note: `E`, freq: 329.63, color: `#ffd43b` },
    { note: `F`, freq: 349.23, color: `#51cf66` },
    { note: `G`, freq: 392, color: `#4dabf7` },
    { note: `A`, freq: 440, color: `#a368f0` },
    { note: `B`, freq: 493.88, color: `#f783ac` },
    { note: `C²`, freq: 523.25, color: `#ff8787` },
  ],
  n = `asdfghjk`,
  r = class {
    manifest = manifest;
    host;
    container;
    pressFns = [];
    releaseFns = [];
    down = new Set();
    init(e) {
      ((this.host = e.host), (this.container = e.container));
    }
    mount() {
      this.container.innerHTML = ``;
      let e = document.createElement(`div`);
      ((e.style.cssText = `position:absolute;inset:16px;display:flex;gap:10px;`),
        (this.pressFns = []),
        (this.releaseFns = []),
        t.forEach((t, r) => {
          let i = document.createElement(`button`),
            a = n[r] ? n[r].toUpperCase() : ``;
          ((i.innerHTML = `${t.note}<span style="font-size:0.9rem;opacity:0.7;display:block">${a}</span>`),
            (i.style.cssText = `flex:1;border:none;border-radius:0 0 18px 18px;background:${t.color};color:#fff;font-family:inherit;font-size:1.8rem;font-weight:bold;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:24px;box-shadow:0 8px 0 rgba(0,0,0,0.18);transition:transform 0.05s ease;`));
          let o = () => {
              (this.host.audio.tone(t.freq, 500),
                (i.style.transform = `translateY(6px)`),
                (i.style.boxShadow = `0 2px 0 rgba(0,0,0,0.18)`));
            },
            s = () => {
              ((i.style.transform = `translateY(0)`), (i.style.boxShadow = `0 8px 0 rgba(0,0,0,0.18)`));
            };
          (this.pressFns.push(o),
            this.releaseFns.push(s),
            i.addEventListener(`mousedown`, o),
            i.addEventListener(`mouseup`, s),
            i.addEventListener(`mouseleave`, s),
            i.addEventListener(
              `touchstart`,
              (e) => {
                (e.preventDefault(), o());
              },
              { passive: !1 },
            ),
            i.addEventListener(
              `touchend`,
              (e) => {
                (e.preventDefault(), s());
              },
              { passive: !1 },
            ),
            e.appendChild(i));
        }),
        this.container.appendChild(e),
        document.addEventListener(`keydown`, this.onKeyDown),
        document.addEventListener(`keyup`, this.onKeyUp),
        this.host.session.registerDisposer(() => this.removeKeyListeners()));
    }
    onKeyDown = (e) => {
      if (e.repeat) return;
      let t = n.indexOf(e.key.toLowerCase());
      t >= 0 &&
        t < this.pressFns.length &&
        !this.down.has(e.key.toLowerCase()) &&
        (this.down.add(e.key.toLowerCase()), this.pressFns[t]());
    };
    onKeyUp = (e) => {
      let t = e.key.toLowerCase(),
        r = n.indexOf(t);
      r >= 0 && r < this.releaseFns.length && (this.down.delete(t), this.releaseFns[r]());
    };
    removeKeyListeners() {
      (document.removeEventListener(`keydown`, this.onKeyDown),
        document.removeEventListener(`keyup`, this.onKeyUp),
        this.down.clear());
    }
    destroy() {
      (this.removeKeyListeners(), (this.container.innerHTML = ``));
    }
  },
  i = { manifest, create: () => new r() };
export { i as default };
