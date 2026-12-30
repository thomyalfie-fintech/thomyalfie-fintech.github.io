import { IN } from './sim.js';
// Teclado y pantalla táctil terminan en las mismas acciones.
const KEYS = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', KeyA: 'P', KeyS: 'K', KeyD: 'B', KeyF: 'S', KeyG: 'X', KeyE: 'W' };
const held = new Set(); let dir = 0, tapped = 0;
export function bindInput(app) {
  addEventListener('keydown', e => { const k = KEYS[e.code]; if (!k) return; if (e.target.closest?.('section')) return; e.preventDefault(); if (!e.repeat) { held.add(k); tapped |= IN[k]; } });
  addEventListener('keyup', e => held.delete(KEYS[e.code]));
  const zone = document.getElementById('stickzone'), stick = document.getElementById('stick'), nub = stick.firstElementChild; let id = null, cx = 0, cy = 0;
  // el juego puede estar girado 90°: se pasa del punto de la pantalla al punto del juego
  const pt = e => app.classList.contains('turn') ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
  const home = () => { stick.style.cssText = ''; nub.style.transform = ''; dir = 0; id = null; };
  const drag = e => {
    const [x, y] = pt(e); let dx = x - cx, dy = y - cy; const r = Math.hypot(dx, dy);
    if (r > 58) { cx += dx * (1 - 58 / r); cy += dy * (1 - 58 / r); dx = x - cx; dy = y - cy; place(); }
    nub.style.transform = `translate(${dx}px,${dy}px)`; const a = Math.atan2(-dy, dx) / (Math.PI / 4);
    dir = 0; if (r < 14) return;
    if (Math.abs(a) < 1.45) dir |= IN.R; if (Math.abs(a) > 2.55) dir |= IN.L; if (a > .75 && a < 3.25) dir |= IN.U; if (a < -.6 && a > -3.4) dir |= IN.D;
  };
  const place = () => { const h = app.clientHeight; stick.style.left = cx - 58 + 'px'; stick.style.top = cy - 58 - (h - zone.clientHeight) + 'px'; stick.style.bottom = 'auto'; };
  zone.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; zone.setPointerCapture(id); [cx, cy] = pt(e); place(); drag(e); });
  zone.addEventListener('pointermove', e => { if (e.pointerId === id) drag(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, e => { if (e.pointerId === id) home(); });
  for (const b of document.querySelectorAll('.k')) {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); held.add(k); tapped |= IN[k]; b.classList.add('on'); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { held.delete(k); b.classList.remove('on'); });
  }
  const clear = () => { held.clear(); home(); document.querySelectorAll('.k.on').forEach(b => b.classList.remove('on')); };
  addEventListener('blur', clear); document.addEventListener('visibilitychange', clear);
  for (const n of ['touchstart', 'touchmove']) document.getElementById('pad').addEventListener(n, e => e.preventDefault(), { passive: false });
  for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
  return clear;
}
// un toque muy corto no se pierde aunque empiece y termine entre dos cuadros
export function readInput() { let v = dir; for (const k of held) v |= IN[k]; v |= tapped; tapped = 0; return v; }
