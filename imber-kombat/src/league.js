// Talks to the tournament service (server/). Every action is signed with the player's own key.
import { save } from './save.js';
import { sign } from './net.js';
const port = /[?&]league=(\d+)/.exec(location.search), LOCAL = ['127.0.0.1', 'localhost'].includes(location.hostname);
const BASE = port && LOCAL ? `http://127.0.0.1:${+port[1]}/api/` : 'https://imber-league.higgsfield.app/api/';
let skew = 0; export const now = () => Date.now() + skew;
const OFF = 'No connection with the tournament. Check your internet and try again.';
async function call(op, init) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); let r, d;
  try { r = await fetch(BASE + op, { cache: 'no-store', signal: c.signal, ...init }); d = await r.json(); } catch { throw new Error(OFF); } finally { clearTimeout(t); }
  if (typeof d?.now === 'number') skew = d.now - Date.now(); return [r, d];
}
export async function getState() { const [r, d] = await call('state'); if (!r.ok) throw new Error(d.error || OFF); return d; }
export async function post(op, data = {}) {
  const body = JSON.stringify(data);
  for (let n = 0; ; n++) {
    const ts = now(), sig = await sign(save.me, save.key, `imber-league|${op}|${ts}|${body}`), [r, d] = await call(op, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: save.me, ts, body, sig }) });
    if (r.status === 409 && !n) continue; // this phone's clock was off: try again with the server's
    if (!r.ok) throw new Error(d.error || OFF); return d;
  }
}

/* ---------- notifications ---------- */
const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
// 'home' = an iPhone that has to add the game to its home screen first
export function pushState() { if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return iPhone ? 'home' : 'never'; return Notification.permission === 'denied' ? 'blocked' : Notification.permission === 'granted' && localStorage.getItem('ik-push') === save.me ? 'on' : 'off'; }
export async function pushOn(key, silent) {
  if (!silent && await Notification.requestPermission() !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready, k = b64(key); let sub = await reg.pushManager.getSubscription();
  if (sub && String(new Uint8Array(sub.options.applicationServerKey || [])) !== String(k)) { await sub.unsubscribe(); sub = null; }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
  await post('sub', { sub: sub.toJSON() }); localStorage.setItem('ik-push', save.me); if (!silent) await post('test'); return true;
}
