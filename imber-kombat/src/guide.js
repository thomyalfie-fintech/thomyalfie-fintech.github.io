// First visit on a phone: how to put the game on the home screen, and there, the code and the notifications.
// It lives outside #app, which is turned on its side when the phone is upright, so it always reads straight.
import { pushState } from './league.js';
const UA = navigator.userAgent, $ = s => document.querySelector(s), KEY = 'ik-guide', BELL = 'ik-bell';
const get = k => { try { return localStorage.getItem(k); } catch { return '1'; } }, put = k => { try { localStorage.setItem(k, '1'); } catch {} };
const iPhone = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(UA);
export const installed = () => navigator.standalone === true || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode: ${m})`).matches);
// on a phone, in the browser: there is still an icon to add
export const canInstall = () => (iPhone || android) && !installed();
// the browser inside another app, or another browser on iPhone: there the icon may not be offered
const stray = iPhone ? !/Version\/[\d.]+.*Safari/.test(UA) : /; wv\)|FBA[NV]|Instagram/.test(UA);
let offer = null, redraw = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; redraw?.(); });
addEventListener('appinstalled', () => { offer = null; redraw?.(true); });
const ic = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;

// o: { ok(), toast(t), bell() → true when this phone will be notified }
export function createGuide(o) {
  const box = $('#setup'), title = $('#setup h2'), lead = $('#setuplead'), list = $('#setup ol'), go = $('#setupgo'), copy = $('#setupcopy'), later = $('#setuplater'), close = () => { box.hidden = true; redraw = null; };
  const steps = l => list.replaceChildren(...l.map(t => { const e = document.createElement('li'); e.innerHTML = `<div>${t}</div>`; return e; }));
  copy.onclick = async () => { o.ok(); const u = location.href.split(/[?#]/)[0]; try { await navigator.clipboard.writeText(u); copy.lastChild.textContent = 'Link copied'; } catch { copy.lastChild.textContent = u; } };
  function install(done) {
    const b = iPhone ? 'Safari' : 'Chrome';
    title.textContent = done ? 'The icon is ready' : 'Put the game on your phone'; lead.textContent = done ? 'You can close this page now.' : 'It opens full screen and can tell you when you have a match.';
    const add = iPhone ? [`Tap ${ic('share')} <b>Share</b>. If you do not see it, tap ${ic('ellipsis')} first.`, `Scroll down, tap ${ic('square-plus')} <b>Add to Home Screen</b>, then <b>Add</b>.`]
      : offer ? ['Tap <b>Install the game</b> below and accept.'] : [`Tap ${ic('ellipsis-vertical')} at the top of Chrome, then ${ic('square-plus')} <b>Add to Home screen</b> or <b>Install</b>.`];
    steps([...(done ? [] : [...(stray ? [`Copy the link and open it in <b>${b}</b>.`] : []), ...add]), `Open <b>Imber</b> from the new icon.${iPhone ? ' Your code goes there, not on this page.' : ''}`, 'Type your three words.', `Tap ${ic('bell')} <b>Turn on notifications</b>.`]);
    go.hidden = !offer || done || stray; go.textContent = 'Install the game'; go.onclick = async () => { o.ok(); const p = offer; offer = null; go.disabled = true; try { await p.prompt(); await p.userChoice; } catch {} go.disabled = false; redraw?.(); };
    copy.hidden = !!done || (!stray && android); copy.lastChild.textContent = iPhone && !stray ? 'Not in Safari? Copy the link' : 'Copy the link';
    later.textContent = done ? 'Close' : 'Not now, play here'; later.onclick = () => { o.ok(); close(); };
  }
  function openInstall() { put(KEY); redraw = install; install(); box.hidden = false; box.scrollTop = 0; }
  function openBell() {
    put(BELL); title.textContent = 'One last step'; lead.textContent = 'Get told when your match is coming, or when a rival asks for another time.'; steps([]); copy.hidden = true; go.hidden = false; go.textContent = 'Turn on notifications';
    go.onclick = async () => { o.ok(); go.disabled = true; let t; try { t = await o.bell() ? 'Done. A test notification is on its way.' : 'Without that permission the game cannot notify you.'; } catch (e) { t = e.message || 'This phone did not allow notifications.'; } go.disabled = false; close(); o.toast(t); };
    later.textContent = 'Not now'; later.onclick = () => { o.ok(); close(); }; box.hidden = false;
  }
  return {
    open: openInstall,
    // at the start and after the code: shows what is still missing, each thing once
    next(hasKey) { if (!box.hidden) return; if (canInstall()) { if (!get(KEY)) openInstall(); } else if (installed() && hasKey && pushState() === 'off' && !get(BELL)) openBell(); },
  };
}
