// Collapsible on-screen controller for touch games. buttons: [{ label, aria, key }]; onChange(key, isDown).
// Returns { el, setVisible(bool), destroy() }. The collapsed state is remembered while the app is open.
let collapsed = false;

export function createTouchpad(root, buttons, onChange) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:absolute;left:0;right:0;bottom:0;height:0;pointer-events:none;z-index:6;';
  const toggle = document.createElement('button');
  toggle.style.cssText = 'position:absolute;left:50%;bottom:8px;transform:translateX(-50%);pointer-events:auto;border:0;border-radius:16px;padding:6px 14px;font:800 15px system-ui,sans-serif;background:rgba(0,0,0,.38);color:#fff;cursor:pointer;touch-action:manipulation;min-height:36px;';
  const pads = [];
  const down = new Set();
  const press = (key, on) => { if (on === down.has(key)) return; on ? down.add(key) : down.delete(key); onChange(key, on); };

  buttons.forEach((b, i) => {
    const el = document.createElement('button');
    el.textContent = b.label;
    el.setAttribute('aria-label', b.aria || b.label);
    const side = buttons.length === 1 ? 'right' : i === 0 ? 'left' : 'right';
    el.style.cssText = `position:absolute;${side}:12px;bottom:52px;width:84px;height:84px;border-radius:50%;border:4px solid rgba(255,255,255,.7);background:rgba(0,0,0,.35);color:#fff;font:900 34px system-ui,sans-serif;pointer-events:auto;touch-action:none;user-select:none;cursor:pointer;`;
    const on = (e) => { e.preventDefault?.(); e.stopPropagation?.(); try { el.setPointerCapture?.(e.pointerId); } catch (_) { /* ignore */ } el.style.background = 'rgba(255,255,255,.45)'; press(b.key, true); };
    const off = (e) => { e.stopPropagation?.(); el.style.background = 'rgba(0,0,0,.35)'; press(b.key, false); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
    wrap.appendChild(el);
    pads.push(el);
  });
  wrap.appendChild(toggle);

  const render = () => {
    for (const p of pads) p.style.display = collapsed ? 'none' : 'block';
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
    setVisible(v) { wrap.style.display = v ? 'block' : 'none'; if (!v) for (const k of [...down]) press(k, false); },
    destroy() { wrap.remove(); },
  };
}
