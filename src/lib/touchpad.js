// Collapsible on-screen controller for touch games, grouped together on ONE side of the screen.
// buttons: [{ label, aria, key, tap?, color? }]. Hold buttons sit in a row; `tap` buttons sit in a row above them.
// onChange(key, isDown) fires on press and release. The collapsed state is remembered while the app is open.
let collapsed = false;

export function createTouchpad(root, buttons, onChange, { side = 'right', size = 104 } = {}) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:absolute;left:0;right:0;bottom:0;height:0;pointer-events:none;z-index:6;';
  const box = document.createElement('div');
  box.style.cssText = `position:absolute;${side}:14px;bottom:58px;display:flex;flex-direction:column;align-items:${side === 'right' ? 'flex-end' : 'flex-start'};gap:12px;pointer-events:none;`;
  const tapRow = document.createElement('div');
  const holdRow = document.createElement('div');
  tapRow.style.cssText = holdRow.style.cssText = 'display:flex;gap:14px;pointer-events:none;';
  box.append(tapRow, holdRow);
  wrap.appendChild(box);

  const toggle = document.createElement('button');
  toggle.style.cssText = `position:absolute;${side}:14px;bottom:10px;pointer-events:auto;border:0;border-radius:18px;padding:8px 16px;font:800 16px system-ui,sans-serif;background:rgba(0,0,0,.42);color:#fff;cursor:pointer;touch-action:manipulation;min-height:42px;`;
  wrap.appendChild(toggle);

  const down = new Set();
  const press = (key, on) => { if (on === down.has(key)) return; on ? down.add(key) : down.delete(key); onChange(key, on); };
  const els = new Map();

  for (const b of buttons) {
    const el = document.createElement('button');
    el.textContent = b.label;
    el.setAttribute('aria-label', b.aria || b.label);
    const idle = b.color || 'rgba(0,0,0,.4)';
    const d = `clamp(${Math.round(size * 0.5)}px, ${b.tap ? 14 : 16}vw, ${b.tap ? Math.round(size * 0.9) : size}px)`;
    el.style.cssText = `width:${d};height:${d};border-radius:${b.tap ? '28px' : '50%'};border:4px solid rgba(255,255,255,.8);background:${idle};color:#fff;font:900 clamp(24px,6.5vw,${Math.round(size * 0.42)}px) system-ui,sans-serif;pointer-events:auto;touch-action:none;user-select:none;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;box-shadow:0 5px 0 rgba(0,0,0,.25);`;
    const on = (e) => { e.preventDefault?.(); e.stopPropagation?.(); try { el.setPointerCapture?.(e.pointerId); } catch (_) { /* ignore */ } el.style.filter = 'brightness(1.5)'; press(b.key, true); if (b.tap) setTimeout(() => press(b.key, false), 0); };
    const off = (e) => { e.stopPropagation?.(); el.style.filter = ''; press(b.key, false); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
    (b.tap ? tapRow : holdRow).appendChild(el);
    els.set(b.key, el);
  }

  const render = () => {
    box.style.display = collapsed ? 'none' : 'flex';
    toggle.textContent = collapsed ? '🎮 Show controls' : '🎮 Hide';
    toggle.setAttribute('aria-expanded', String(!collapsed));
    if (collapsed) for (const k of [...down]) press(k, false);
  };
  toggle.addEventListener('pointerdown', (e) => e.stopPropagation?.());
  toggle.addEventListener('click', () => { collapsed = !collapsed; render(); });
  render();
  root.appendChild(wrap);

  return {
    el: wrap,
    /** Show/hide the on-screen glow of a button (e.g. dim boost when none is stocked). */
    setEnabled(key, v) { const e = els.get(key); if (e) { e.style.opacity = v ? '1' : '0.45'; } },
    setLabel(key, text) { const e = els.get(key); if (e && e.textContent !== text) e.textContent = text; },
    setVisible(v) { wrap.style.display = v ? 'block' : 'none'; if (!v) for (const k of [...down]) press(k, false); },
    destroy() { wrap.remove(); },
  };
}
