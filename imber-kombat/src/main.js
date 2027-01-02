import * as THREE from 'three';
import { create, step, moveOf, SUPER, IN } from './sim.js';
import { createAI } from './ai.js';
import { CHARS, SPECIAL, charOf } from './chars.js';
import { Rig, animate, LIMB } from './rig.js';
import { need, loaded, trim } from './model.js';
import { buildStage } from './stage.js';
import { FX } from './fx.js';
import { bindInput, readInput } from './input.js';
import { ITEMS, SLOTS, COLORS, item, ofSlot, baseLook, randomLook, cleanLook } from './items.js';
import { COND } from './weapons.js';
import { save, store, levelOf, needed, owns, myLook, setLook, buy, reward } from './save.js';
import { Online, newCode, cleanCode, checkKey, openCode, tidyCode } from './net.js';
import { Rollback } from './rollback.js';
import { createTour } from './tourney.js';
import { createGuide, canInstall } from './guide.js';
import * as A from './audio.js';
import { bust } from './bust.js';
import { playIntro, stopIntro, warm } from './intro.js';

const $ = s => document.querySelector(s), app = $('#app'), el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.15;
let ratio = Math.min(devicePixelRatio, 2);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 2, .1, 80), stage = buildStage(scene, renderer), fx = new FX(scene);
new THREE.TextureLoader().load('intro/wall.webp', t => { t.colorSpace = THREE.SRGBColorSpace; stage.wall.material.map.dispose(); stage.wall.material.map = t; stage.wall.material.needsUpdate = true; });
let W = 2, H = 1; const upright = matchMedia('(orientation: portrait)');
function resize() {
  // style.css lays the game on its side by itself, so it is never seen half turned; here only the picture takes the new size
  W = app.clientWidth || 2; H = app.clientHeight || 1; app.classList.toggle('turn', upright.matches); app.style.setProperty('--h', H + 'px'); scrollTo(0, 0);
  renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); const mw = Math.min(W * ratio * .5, 720); stage.mirror.size(mw, mw * H / W);
}
stage.mirror.on = true; addEventListener('resize', resize); upright.addEventListener('change', resize); addEventListener('orientationchange', () => { for (const t of [0, 250, 700]) setTimeout(resize, t); }); resize();

/* ---------- state ---------- */
let S, rigs = [], chars = [], looks = [], ai = null, mode = 'menu', training = false, acc = 0, slow = 1, prev = [{}, {}], me = 0, net = null, rb = null, level = 0, waitT = 0;
const cam = { x: 0, y: 1.3, z: 7, lx: 0, ly: 1.1, shake: 0, punch: 0, cine: 0, who: 0 };
function putRig(i, c, look) { if (rigs[i]) { scene.remove(rigs[i].root); rigs[i].dispose(); } rigs[i] = new Rig(c, look); scene.add(rigs[i].root); }
// a fighter whose model is not here yet: hidden on the menus, a simple stand-in during a fight, and swapped as soon as it arrives
function setRig(i, c, look, stand) { chars[i] = { ...c, weapon: look.weapon }; looks[i] = look; putRig(i, c, look); const keep = () => trim([...new Set([save.me, ...chars.map(x => x.id)])].filter(Boolean));
  if (loaded(c.id)) keep(); else { const r = rigs[i]; r.root.visible = !!stand; need([c.id]).then(() => { if (rigs[i] === r) { const off = mode === 'closet' && i; if (loaded(c.id)) putRig(i, c, look); rigs[i].root.visible = !off; } keep(); }); }
  if (S) { S.f[i].wd = S.d[i]?.wpn ? S.d[i].wpn.dur : 1; } }
const lookFor = (c, foe) => c.id === save.me ? myLook(c.id) : foe ? randomLook(c, levelOf(save.xp)) : baseLook(c);
const clearInput = bindInput(app);

/* ---------- screens ---------- */
const hud = $('#hud'), side = s => ({ nm: hud.querySelector(`.side.${s} .nm`), pic: hud.querySelector(`.side.${s} .pic`), wins: hud.querySelectorAll(`.side.${s} .wins i`), hp: hud.querySelector(`.side.${s} .hp`), now: hud.querySelector(`.side.${s} .now`), lag: hud.querySelector(`.side.${s} .lag`), mt: hud.querySelector(`.mt.${s}`), mi: hud.querySelector(`.mt.${s} i`), combo: hud.querySelector(`.combo.${s}`), l: 1, c: {} });
const ui = [side('a'), side('b')], SCREENS = ['versus', 'menu', 'select', 'closet', 'who', 'room', 'paused', 'end', 'how', 'tour', 'troom'];
const show = id => { for (const s of SCREENS) $('#' + s).hidden = s !== id; hud.hidden = !(!id || id === 'paused' || id === 'end'); $('#pad').hidden = !!id; $('#shade').classList.toggle('on', ['who', 'room', 'paused', 'end', 'how', 'troom'].includes(id)); };
function say(t, hold) { const e = $('#say'); e.className = ''; e.textContent = t; void e.offsetWidth; if (t) e.className = hold ? 'hold' : 'on'; }
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3400); }
const ok = () => { A.unlock(); A.sfx('ui'); };
const icon = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const money = n => `<span class="coin">${n}</span>`;

const faces = Object.fromEntries(CHARS.map(c => [c.id, `faces/${c.id}.webp`])); // drawn beforehand, so the ten models are not needed for them
async function selfie() { const c = charOf(save.me); await need([c.id]); if (loaded(c.id) && save.me === c.id && mode !== 'play') { portrait(c, myLook(c.id)); if (mode === 'select') drawSelect(); else if (mode === 'menu' && !$('#menu').hidden) card(); } }
function portrait(c, look) {
  const r = new Rig(c, look), keep = [renderer.getPixelRatio(), scene.background, stage.group.visible, stage.wall.visible], cm = new THREE.PerspectiveCamera(24, .8, .1, 20), hid = rigs.map(x => x.root.visible);
  rigs.forEach(x => x.root.visible = false); stage.group.visible = stage.wall.visible = false; scene.background = new THREE.Color(c.c1).lerp(new THREE.Color(0x120a06), .62); r.root.rotation.y = -1.15; scene.add(r.root);
  r.toward({ ...r.p, lean: 0, yaw: 0, sp: 0, sy: 0, hd: 0, lz: 0, lx: .3, le: .4, rz: 0, rx: .3, re: .4, az: 0, bz: 0, ak: 0, bk: 0 }, 999, 1); r.apply(); r.weapon && (r.weapon.visible = false); r.ground(0); const y = r.h.hy.getWorldPosition(new THREE.Vector3()).y + .1; cm.position.set(.05, y + .02, 1.55); cm.lookAt(0, y, 0);
  renderer.setPixelRatio(1); renderer.setSize(192, 240, false); renderer.render(scene, cm); const k = document.createElement('canvas'); k.width = 144; k.height = 180; k.getContext('2d').drawImage(renderer.domElement, 0, 0, 144, 180); faces[c.id] = k.toDataURL('image/jpeg', .85);
  scene.remove(r.root); r.dispose(); scene.background = keep[1]; stage.group.visible = keep[2]; stage.wall.visible = keep[3]; rigs.forEach((x, i) => x.root.visible = hid[i]); resize();
}
const faceBtn = (c, fn) => { const b = el('button', 'face', `<i style="background-image:url(${faces[c.id]})"></i><span>${c.name}</span>`); b.onclick = () => { ok(); fn(c); }; return b; };

function lobby(on) { stage.lobby = on; scene.fog.far = on ? 400 : 46; scene.fog.near = on ? 200 : 11; }
function dropNet() { net?.close(); net = null; rb = null; }
function toMenu() {
  tour?.left(); dropNet(); stopIntro(); mode = 'menu'; say(''); training = false; me = 0; lobby(false); A.music(true, 84); $('#net').hidden = true;
  if (!save.me) return pickMe(); const c = charOf(save.me), o = CHARS.filter(x => x.id !== c.id)[Math.random() * 9 | 0]; setRig(0, c, myLook(c.id)); setRig(1, o, lookFor(o)); S = create(...chars); S.f[0].x = -560; S.f[1].x = 640; show('menu'); card();
}
function card() { const c = charOf(save.me), l = levelOf(save.xp), a = needed(l), b = needed(l + 1), e = $('#card'); e.style.setProperty('--c', c.css); e.style.setProperty('--v', (save.xp - a) / (b - a) * 100 + '%'); e.innerHTML = `<div class="pic" style="background-image:url(${faces[c.id]})"></div><div><b>${c.name}</b><span><span>Level ${l}</span>${money(save.coins)}</span><i></i><span><span>${save.wins} won</span><span>${save.losses} lost</span></span></div>`; }
function pickMe() { mode = 'menu'; if (!S) { setRig(0, CHARS[3], baseLook(CHARS[3])); setRig(1, CHARS[0], baseLook(CHARS[0])); S = create(...chars); S.f[0].x = -560; S.f[1].x = 640; } $('#whogrid').replaceChildren(...CHARS.map(c => faceBtn(c, c => { save.me = c.id; save.key = null; store(); selfie(); toMenu(); pending(); }))); $('#whogrid').hidden = true; $('#nocode').hidden = false; $('#toicon').hidden = !canInstall(); show('who'); }

/* character select, laid out like the reference: two big fighters, names, portraits */
let pick = [0, 1], cur = 0;
function toSelect() { mode = 'select'; lobby(true); pick = [CHARS.findIndex(c => c.id === save.me), 0]; while (pick[1] === pick[0]) pick[1] = Math.random() * 10 | 0; cur = 0; S = create(CHARS[0], CHARS[1]); for (const i of [0, 1]) setRig(i, CHARS[pick[i]], lookFor(CHARS[pick[i]], i)); show('select'); drawSelect(); cam.x = cam.lx = 0; cam.z = 5.4; cam.y = cam.ly = .8; }
function drawSelect() {
  $('#grid').replaceChildren(...CHARS.map((c, n) => { const b = faceBtn(c, () => { pick[cur] = n; setRig(cur, c, lookFor(c, cur)); fx.burst(cur ? 1.9 : -1.9, 1.1, cur ? -1 : 1, 2, c.glow); cur = 1 - cur; drawSelect(); }); if (pick[0] === n) b.classList.add('a'); if (pick[1] === n) b.classList.add('b'); b.setAttribute('aria-label', `${c.name}, ${SPECIAL[c.special]}`); return b; }));
  [['#vsa', 0], ['#vsb', 1]].forEach(([q, i]) => { const b = $(q); const c = CHARS[pick[i]]; warm(c.id, i); b.innerHTML = `<b>${c.name}</b><small>${c.supName}</small><span class="stats">${[['Strength', c.str], ['Agility', c.agi], ['Brains', c.int], ['Stamina', c.res]].map(([n, v]) => `<span>${n}</span><i style="--v:${v * 10}%" role="img" aria-label="${v} of 10"></i>`).join('')}</span>`; b.setAttribute('aria-pressed', cur === i); b.classList.toggle('on', cur === i); b.onclick = () => { cur = i; ok(); drawSelect(); }; });
  $('#level').replaceChildren(...['Easy', 'Normal', 'Hard'].map((n, i) => { const b = el('button', save.level === i ? 'on' : '', n); b.setAttribute('aria-pressed', save.level === i); b.onclick = () => { save.level = i; store(); ok(); drawSelect(); }; return b; }));
}

/* wardrobe and market share one screen: the first shows what you own, the second what is for sale */
let shop = false, tab = 'hair', trying = null;
function toCloset(market) { shop = market; mode = 'closet'; lobby(true); tab = market ? 'weapon' : 'hair'; trying = null; const c = charOf(save.me); S = create(c, c); setRig(0, c, myLook(c.id)); rigs[1].root.visible = false; S.f[1].x = 9000; show('closet'); drawCloset(); }
function wear(slot, id) { const l = { ...myLook(save.me), [slot]: id }; setRig(0, charOf(save.me), l); if (slot === 'pose') { S.f[0].st = 'win'; S.f[0].t = 0; } else S.f[0].st = 'hero'; if (slot === 'fx') { fx.setStyle(fx.styleOf(id)); fx.burst(-1.2, 1.2, 1, 3); fx.burst(-1.2, 1.2, -1, 3); } }
function drawCloset() {
  const l = myLook(save.me), lv = levelOf(save.xp), color = tab === 'c1' || tab === 'c2'; $('#purse').innerHTML = `${money(save.coins)} &nbsp; Level ${lv}`;
  $('#tabs').replaceChildren(...SLOTS.filter(s => (s.id !== 'beard' || !charOf(save.me).plain) && (!shop || !/^c\d/.test(s.id))).sort((a, b) => shop ? (b.id === 'weapon') - (a.id === 'weapon') : 0).map(s => { const b = el('button', s.id === tab ? 'on' : '', s.name); b.onclick = () => { ok(); tab = s.id; trying = null; wear(tab, myLook(save.me)[tab]); drawCloset(); $('#items').scrollTop = 0; }; return b; }));
  const list = $('#items'), top = list.scrollTop;
  if (color) list.replaceChildren(...COLORS.map(k => { const b = el('button', 'sw' + (l[tab] === k ? ' on' : '')); b.style.background = '#' + k.toString(16).padStart(6, '0'); b.setAttribute('aria-label', 'Colour ' + k.toString(16)); b.onclick = () => { ok(); setLook(save.me, { ...l, [tab]: k }); wear(tab, k); drawCloset(); }; return b; }));
  else { const it = ofSlot(tab, charOf(save.me)).filter(i => shop ? !owns(i) : owns(i)); list.replaceChildren(...it.map(i => { const lock = lv < i.lvl, on = shop ? trying === i.id : l[tab] === i.id, b = el('button', (on ? 'on' : '') + (lock ? ' lock' : ''), `${i.name}<small>${shop ? (lock ? icon('lock') + 'Level ' + i.lvl : money(i.price)) : on ? icon('check') + 'Wearing' : ''}</small>`); b.onclick = () => { ok(); trying = i.id; if (!shop) setLook(save.me, { ...l, [tab]: i.id }); wear(tab, i.id); drawCloset(); }; return b; })); if (!it.length) list.append(el('p', '', 'You already own everything here.')); }
  list.scrollTop = top; const D = $('#detail'); D.replaceChildren(); const id = shop ? trying : l[tab], it = !color && id && item(tab, id);
  if (it?.slot === 'weapon') D.append(el('div', 'spec', ['Strength', 'Speed', 'Reach', 'Durability'].map((n, k) => `<span>${n}</span><i style="--v:${it.bars[k] * 10}%"></i>`).join('') + `<p>${it.trait}. ${it.dur} hits per round.</p><p><b>Strong against:</b> ${COND[it.good].toLowerCase()}</p><p class="bad"><b>Weak against:</b> ${COND[it.bad].toLowerCase()}. ${it.weak}.</p>`));
  if (shop && it) { const b = el('button', 'go'), lock = lv < it.lvl, poor = save.coins < it.price; b.disabled = lock || poor; b.textContent = lock ? `Reach level ${it.lvl} to unlock` : poor ? `You need ${it.price - save.coins} more coins` : `Buy for ${it.price}`; b.onclick = () => { if (!buy(it)) return; A.sfx('coin'); setLook(save.me, { ...myLook(save.me), [tab]: it.id }); trying = null; toast(`${it.name} is yours, and you are wearing it.`); fx.burst(-1.2, 1.3, 1, 3); fx.burst(-1.2, 1.3, -1, 3); drawCloset(); }; D.append(b); }
  else if (shop) D.append(el('p', '', 'Tap anything to try it on.'));
}

/* ---------- a fight ---------- */
function begin(a, b, la, lb, opt = {}) {
  A.unlock(); lobby(false); training = !!opt.training; S = null; setRig(0, a, la, true); setRig(1, b, lb, true); S = create(...chars, { training }); for (const w of opt.rounds || '') { S.f[w === 'a' ? 0 : 1].wins++; S.round++; }
  chars.forEach((c, i) => { ui[i].nm.textContent = c.name + (net && i === me ? ' (you)' : ''); ui[i].pic.style.backgroundImage = `url(${faces[c.id]})`; ui[i].l = 1; ui[i].c = {}; }); $('#clock').style.visibility = training ? 'hidden' : ''; $('#pause small').textContent = net ? 'leave' : 'pause';
  acc = 0; lastPhase = ''; waitT = 0; say(''); $('#net').hidden = true; prev = S.f.map(f => ({ x: f.x, y: f.y })); cam.z = 8; A.music(true, 112);
  // the match clock does not move during the intro; online, whoever finishes first waits for the other
  const go = () => { mode = 'play'; clearInput(); readInput(); show(''); A.sfx('gong'); say(training ? 'Practice' : S.round > 2 ? 'Final round' : 'Round ' + S.round); last = performance.now(); };
  if (training || opt.intro === false) return go();
  mode = 'versus'; show('versus'); playIntro($('#versus'), chars.map((c, i) => ({ c, tag: c.supName, pics: dressed(c, looks[i]) && loaded(c.id) ? bust(renderer, scene.environment, c, looks[i], i) : null })), { skip: !net, ready: need(chars.map(c => c.id)), sfx: A.sfx, done: go });
}
// wearing something on the head or torso that the ready-made pictures do not show
const dressed = (c, l) => { const b = baseLook(c); return ['hair', 'beard', 'hat', 'face', 'top', 'back'].some(k => l[k] !== b[k]); };
function startCpu() { level = save.level; me = 0; ai = createAI(level); begin(CHARS[pick[0]], CHARS[pick[1]], looks[0], looks[1]); }
async function startTrain() { const c = charOf(save.me), o = CHARS.filter(x => x.id !== c.id)[Math.random() * 9 | 0]; toast('Getting ready…'); await need([c.id, o.id]); if (mode !== 'menu' || net) return; me = 0; ai = () => 0; begin(c, o, myLook(c.id), baseLook(o), { training: true }); }
function pause() { if (mode !== 'play') return; if (!net) mode = 'paused'; A.music(false); clearInput(); show('paused'); $('#paused .big').textContent = net ? 'The fight goes on!' : 'Paused'; drawMute(); }
const drawMute = () => { $('#mute').innerHTML = A.isMuted() ? icon('volume-2') + 'Sound on' : icon('volume-x') + 'Mute'; };
function resume() { mode = 'play'; A.music(true, 112); readInput(); show(''); last = performance.now(); }
document.addEventListener('visibilitychange', () => { if (document.hidden && !net) pause(); });
function finish(w) {
  mode = 'end'; clearInput(); say(''); $('#end').classList.toggle('lost', w !== me); A.music(true, 84); const won = w === me, r = reward(won, !!net, level, S.perfect && won); $('#endmsg').textContent = won ? 'You win!' : `${chars[1 - me].name} wins`;
  $('#prize').innerHTML = `<b class="coin">+${r.coins} coins</b> &nbsp; +${r.xp} XP` + (r.up ? `<br>Level ${r.level}!` + (r.gifts.length ? ` Unlocked: <b>${r.gifts.map(g => g.name).join(', ')}</b>.` : '') + ' New items in the market.' : ''); if (r.up) setTimeout(() => A.sfx('coin'), 400);
  $('#again').disabled = false; $('#again').textContent = tour?.live ? 'See the table' : 'Rematch'; if (tour?.live) tour.ended(); show('end');
}
/* ---------- tournament: the screens live in tourney.js, here is only what touches the fight ---------- */
let tour = null;
const guide = createGuide({ ok, toast, bell: () => tour.bell() });
function leagueFight({ host, code, foe, rounds, start, gone }) {
  dropNet(); net = new Online({ host, code, id: save.me, key: save.key, look: myLook(save.me), expect: foe, on: {
    status() {}, again() {}, data: m => { if (rb && m.g === net?.round) rb.recv(m); },
    start: (r, s) => { const c = charOf(save.me), o = charOf(r.id), mine = myLook(c.id), theirs = cleanLook(o, r.look); me = s; begin(...(s ? [o, c, theirs, mine] : [c, o, mine, theirs]), { rounds, intro: !rounds }); rb = new Rollback(S, me, m => net?.send(m)); start(); },
    gone: t => { net = null; rb = null; if (mode === 'play' || mode === 'versus') toIdle(); gone(t); },
  } });
}
function toIdle() { stopIntro(); mode = 'menu'; say(''); $('#net').hidden = true; A.music(true, 84); clearInput(); const c = charOf(save.me); me = 0; setRig(0, c, myLook(c.id)); setRig(1, chars[1].id === c.id ? chars[0] : charOf(chars[1].id), looks[1]); S = create(...chars); S.f[0].x = -560; S.f[1].x = 640; }
function startTour() {
  tour = createTour({ app, face: id => faces[id], ok, toast, show: id => { if (mode !== 'menu') { dropNet(); toIdle(); } show(id); }, menu: toMenu, setup: () => canInstall() && guide.open, load: need, fight: leagueFight, drop: () => { dropNet(); if (mode !== 'menu') toIdle(); }, inFight: () => mode === 'play' || mode === 'paused' || mode === 'versus', sound: n => A.sfx(n),
    needKey: () => { joinLater = 'tour'; room('key', 'To play the tournament, show that this fighter is yours.'); } });
  $('#tourney').onclick = () => { ok(); tour.open('me'); }; navigator.serviceWorker?.addEventListener('message', e => { if (e.data === 'tour' && ['menu', 'end', 'select', 'closet'].includes(mode) && !tour.busy) tour.open('me'); });
}
/* ---------- online ---------- */
const link = code => location.href.split('#')[0].split('?')[0] + '#m=' + code; let joinLater = null;
function room(state, msg = '', code = '') {
  if (mode !== 'menu') toMenu(); $('#roommsg').textContent = msg; $('#roomcode').textContent = code; $('#roomt').textContent = state === 'key' ? 'Who are you?' : state === 'over' ? 'Match closed' : 'Challenge a friend';
  $('#wa').hidden = $('#roombtns').hidden = state !== 'ready'; $('#joinf').hidden = state !== 'ready'; $('#keyf').hidden = state !== 'key'; $('#leave').textContent = state === 'ready' ? 'Cancel' : 'Back'; show('room');
  if (state === 'ready') { const u = link(code); $('#wa').href = 'https://wa.me/?text=' + encodeURIComponent(`${charOf(save.me).name} challenges you to a fight in Imber Kombat! Tap to accept: ${u}`); $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(u); toast('Link copied. Send it to your friend.'); } catch { toast(u); } }; }
}
function goOnline(join) {
  if (!save.key) { joinLater = join || null; room('key', 'Type your three words to enter as your fighter. Thomas has them.'); return; }
  dropNet(); const code = join || newCode(); room('wait', join ? 'Looking for the match…' : 'Creating the match…');
  net = new Online({ host: !join, code, id: save.me, key: save.key, look: myLook(save.me), on: {
    status: t => t === 'ready' ? room('ready', 'Send the link and wait here. The fight starts when your friend opens it.', code) : room('wait', t),
    start: (r, s) => { const c = charOf(save.me), o = charOf(r.id), mine = myLook(c.id), theirs = cleanLook(o, r.look); me = s; const L = s ? [o, c, theirs, mine] : [c, o, mine, theirs]; begin(...L); rb = new Rollback(S, me, m => net?.send(m)); toast(`${o.name} is here!`); },
    data: m => { if (rb && m.g === net?.round) rb.recv(m); },
    again: () => { if (mode === 'end' && !net.meAgain) toast(`${chars[1 - me].name} wants a rematch!`); },
    gone: t => { net = null; rb = null; if (mode === 'end') { toast(t); $('#again').disabled = true; $('#again').textContent = 'Rival gone'; } else room('over', t); },
  } });
}
async function useKey(text) { let m = /me=([a-z]+)\.([\w-]+)/.exec(text || ''); if (!m) { const o = await openCode(text); if (!o) return false; m = [0, o.id, o.d]; } if (!await checkKey(m[1], m[2])) return false; save.me = m[1]; save.key = m[2]; store(); selfie(); return true; }
function pending() { if (!joinLater || !save.key) return false; const c = joinLater; joinLater = null; c === 'tour' ? tour.open('me') : goOnline(c); return true; }
async function readHash() {
  const h = location.hash; if (!h) return; history.replaceState(null, '', location.pathname + location.search); if (h === '#t') return tour.open('me');
  if (h.includes('me=')) { if (await useKey(h)) { toMenu(); toast(`Welcome, ${charOf(save.me).name}. This phone is now yours.`); pending(); } else toast('That personal link is not valid. Ask Thomas for it again.'); }
  else { const c = cleanCode(/m=(\w+)/.exec(h)?.[1]); if (c.length === 6) { goOnline(c); } }
}
addEventListener('hashchange', readHash);

/* ---------- buttons ---------- */
const on = (q, f) => $(q).onclick = () => { ok(); f(); };
on('#online', () => goOnline()); on('#fight', toSelect); on('#train', startTrain); on('#mine', () => toCloset(false)); on('#market', () => toCloset(true)); on('#help', () => show('how')); on('#swap', pickMe); on('#start', startCpu);
on('#pause', pause); on('#resume', resume); on('#quit', toMenu); on('#endmenu', toMenu); on('#endmarket', () => { dropNet(); toCloset(true); }); on('#leave', toMenu);
on('#again', () => { if ($('#again').textContent === 'See the table') tour.open('table'); else if (net) { net.again(myLook(save.me)); if (mode === 'end') { $('#again').disabled = true; $('#again').textContent = `Waiting for ${chars[1 - me].name}…`; } } else begin(CHARS.find(c => c.id === chars[0].id), CHARS.find(c => c.id === chars[1].id), looks[0], looks[1]); });
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { ok(); if (mode === 'closet') selfie(); toMenu(); });
$('#mute').onclick = () => { A.toggleMute(); drawMute(); };
$('#joinf').onsubmit = e => { e.preventDefault(); const c = cleanCode($('#joinc').value); $('#joinc').blur(); if (c.length === 6) goOnline(c); else toast('The code has 6 letters and numbers.'); };
// the code is asked for on the first screen and, if it is still missing, when someone goes online
for (const [f, q, next] of [['#codef', '#codec', () => { toMenu(); if (!pending()) guide.next(true); }], ['#keyf', '#keyc', () => { if (!pending()) goOnline(); }]]) {
  const i = $(q), b = $(f + ' button');
  $(f).onsubmit = async e => {
    e.preventDefault(); if (b.disabled) return; A.unlock(); i.blur(); b.disabled = true; b.textContent = 'Checking…'; let good = false; try { good = await useKey(i.value); } catch (e) { console.warn(e); } b.disabled = false; b.textContent = 'Enter';
    if (!good) { A.sfx('no'); toast(/me=/.test(i.value) || tidyCode(i.value).length > 11 ? 'That code is not right. Check the three words.' : 'Your code is three words.'); return; }
    i.value = ''; A.sfx('coin'); toast(`Welcome, ${charOf(save.me).name}!`); next();
  };
}
on('#toicon', guide.open); on('#nocode', () => { $('#nocode').hidden = true; $('#whogrid').hidden = false; });
document.querySelectorAll('input').forEach(i => i.addEventListener('blur', () => setTimeout(resize, 200)));

/* ---------- what each event looks and sounds like ---------- */
const WORDS = ['POW!', 'WHAM!', 'BAM!', 'SMACK!', 'CRACK!', 'BOOM!'], v3 = new THREE.Vector3();
function pow(x, y, t) { v3.set(x, y + .35, .4).project(camera); const e = $('#pow'); e.className = ''; e.textContent = t || WORDS[Math.random() * WORDS.length | 0]; e.style.transform = `translate(${(v3.x + 1) / 2 * W}px,${(1 - v3.y) / 2 * H}px) translate(-50%,-50%) rotate(${Math.random() * 24 - 12}deg)`; void e.offsetWidth; e.className = 'on'; }
const shake = n => { cam.shake = Math.min(1, cam.shake + (calm ? n * .2 : n)); }, buzz = n => { try { navigator.vibrate?.(n); } catch {} };
const useFx = i => { const n = fx.styleOf(looks[i].fx); if (fx.style.id !== looks[i].fx) fx.setStyle(n); };
function events(list) {
  for (const e of list) {
    const x = (e.x ?? 0) / 1000; let y = (e.y ?? 0) / 1000;
    if (e.k === 'hit') {
      const own = /^super/.test(e.mv) && chars[e.i].sup; if (own && e.mv === 'superhit') y = { head: 1.5, butt: .95, sky: 1.35, knee: 1.1, slap: 1.55, lock: .7, fly: 1.25, yell: 1.45, mind: 1.5, code: 1.25 }[own];
      const vic = 1 - e.i, d = S.f[vic].x >= S.f[e.i].x ? 1 : -1; useFx(e.i); fx.burst(x, y, d, e.lvl, /super|shot/.test(e.mv) ? chars[e.i].glow : 0); rigs[vic].flashColor = chars[e.i].glow; rigs[vic].flash = calm ? .3 : 1;
      rigs[vic].impulse(y > 1.2, .5 + e.lvl * .28); let lb = own ? 0 : LIMB[e.mv]; if (Array.isArray(lb)) lb = lb[e.n]; if (lb) rigs[e.i].contact(lb, x, y);
      shake([0, .16, .3, .5, .95][e.lvl]); stage.hit([0, .15, .35, .7, 1][e.lvl]); if (e.lvl > 2) cam.punch = Math.min(1, cam.punch + (e.lvl > 3 ? 1 : .55)); A.sfx('hit', e.lvl, x - cam.x, e.wpn); if (S.f[e.i].combo === 4 || e.mv === 'superend' || e.counter) A.sfx('crowd', e.mv === 'superend' ? 3 : 1); if (vic === me || e.lvl > 2) buzz(12 * e.lvl); if (e.lvl >= 3) fx.shock(x, y, chars[e.i].glow, e.lvl === 4 ? 1.9 : 1);
      if (own && e.mv === 'superend') pow(x, y + .3, { head: 'Bonk!', butt: 'Ka-boing!', sky: 'Ka-pow!', knee: 'Crunch!', slap: 'Slap!', lock: 'Ippon!', fly: 'Kaboom!', yell: 'AAAAH!', mind: 'Mind blown!', code: 'Enter!' }[own]); else if (e.eff) pow(x, y, e.eff > 0 ? 'Effective!' : 'Weak…'); else if (looks[e.i].fx === 'comic' && e.lvl > 1) pow(x, y); if (e.mv === 'superend') stage.flash();
    } else if (e.k === 'block') { fx.flash(x, y, .8, 0xbfe9ff, .12); fx.ring(x, y, .55, 0xbfe9ff); rigs[1 - e.i].impulse(1, .25); shake(.08 * e.lvl); A.sfx('block', e.lvl, x - cam.x); }
    else if (e.k === 'swing') { if (e.lvl) A.sfx('swing', e.lvl, S.f[e.i].x / 1000 - cam.x); }
    else if (e.k === 'broke') { fx.burst(x, y, 1, 3, 0xc08a4e); fx.burst(x, y, -1, 2, 0xc08a4e); A.sfx('break'); if (e.i === me) toast('Your weapon broke! It comes back next round.'); }
    else if (e.k === 'reflect') { fx.shock(x, y, 0xdfe8ee, .8); A.sfx('block'); pow(x, y, 'Clang!'); }
    else if (e.k === 'land') { fx.dust(S.f[e.i].x / 1000, e.hard ? 12 : 5); if (e.hard) { shake(.22); rigs[e.i].impulse(0, .5); fx.ring(S.f[e.i].x / 1000, .03, 1.3, 0x9ccbdc, 1); } A.sfx('land', e.hard ? 2 : .8, S.f[e.i].x / 1000 - cam.x); }
    else if (e.k === 'wall') { shake(.35); A.sfx('hit', 2); fx.ring(x, y + .9, .9, 0xbfe9ff); }
    else if (e.k === 'shot') A.sfx(e.kind === 'flop' ? 'swing' : 'shot', 2); else if (e.k === 'charge') A.sfx('charge');
    else if (e.k === 'clash') { fx.burst(x, y, 1, 2); fx.burst(x, y, -1, 2); A.sfx('hit', 2); }
    else if (e.k === 'super') { cam.cine = .95; cam.who = e.i; useFx(e.i); A.sfx('super'); const q = S.f[e.i].x / 1000, g = chars[e.i].glow; fx.shock(q, 1.2, g, 1.5); fx.flash(q, 1.2, 2.4, g, .5); fx.burst(q, .3, 1, 3, g); fx.burst(q, .3, -1, 3, g); const b = $('#superband'); b.firstElementChild.textContent = chars[e.i].supName || chars[e.i].name + ' power up'; b.style.setProperty('--c', chars[e.i].css); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 950); stage.flash(); }
    else if (e.k === 'go') { say('Fight!'); A.sfx('gong'); }
    else if (e.k === 'ko' || e.k === 'time') { say(e.k === 'time' ? 'Time' : 'K.O.'); if (tour?.live) tour.round(e.w); A.sfx(e.k === 'ko' ? 'ko' : 'gong'); if (e.k === 'ko') { stage.flash(); stage.hit(1); cam.punch = 1; A.sfx('crowd', 4); } buzz([60, 40, 120]); }
    else if (e.k === 'end') finish(e.w);
  }
}
let fzAge = 9, fzLast = 0, forced = null, lastPhase = '', lastFull = false, comboT = [0, 0];
function tick() {
  prev = S.f.map(f => ({ x: f.x, y: f.y })); const inp = forced ? forced() : hud.hidden || !$('#paused').hidden ? 0 : readInput();
  if (rb) { const l = rb.tick(inp); S = rb.S; $('#net').hidden = rb.stalls < 25; if (rb.stalls > 600) { const n = net; net.close(); n.on.gone('The connection with your rival was lost.'); return; } if (rb.desync) { const n = net; net.close(); n.on.gone('The two phones lost sync, so the match was cancelled.'); return; } if (l) events(l); }
  else { step(S, inp, ai(S, 1)); events(S.ev); }
  if (S.phase !== lastPhase) { lastPhase = S.phase; if (S.phase === 'intro' && S.round > 1) { say(S.f[0].wins === 1 && S.f[1].wins === 1 ? 'Final round' : 'Round ' + S.round); A.sfx('gong'); prev = S.f.map(f => ({ x: f.x, y: f.y })); ui[0].l = ui[1].l = 1; } }
  if (S.phase === 'ko' && S.pt === 85 && !S.freeze) say(S.winner < 0 ? 'Draw' : S.perfect ? 'Flawless!' : chars[S.winner].name + ' wins');
}
const put = (u, k, v, f) => { if (u.c[k] !== v) { u.c[k] = v; f(v); } };
function drawHud(dt) {
  for (const i of [0, 1]) {
    const u = ui[i], f = S.f[i], r = f.hp / S.d[i].hp; if (r > u.l) u.l = r; else if (S.f[1 - i].combo === 0 || f.st === 'down' || S.phase === 'ko') u.l += (r - u.l) * Math.min(1, dt * 7);
    put(u, 'hp', r.toFixed(3), v => { u.now.style.transform = `scaleX(${v})`; u.hp.classList.toggle('low', r < .25); }); put(u, 'lag', u.l.toFixed(3), v => u.lag.style.transform = `scaleX(${v})`);
    put(u, 'mt', (f.meter / SUPER).toFixed(2), v => { u.mi.style.transform = `scaleX(${v})`; const full = f.meter >= SUPER; u.mt.classList.toggle('full', full); if (i === me) { $('#kX').classList.toggle('full', full); if (full && !lastFull) A.sfx('ready'); lastFull = full; } });
    put(u, 'w', f.wins, v => u.wins.forEach((e, k) => e.classList.toggle('on', k < v)));
    if (i === me) put(u, 'wd', f.wd, v => { $('#kW').classList.toggle('out', !v); $('#kW span').innerHTML = v ? `${S.d[i].wpn.name.split(' ').pop()}<br>×${v}` : 'Broken'; });
    if (f.combo > 1) { put(u, 'co', f.combo + '-' + f.comboDmg, () => { u.combo.innerHTML = `${f.combo} hits<small>${f.comboDmg} damage</small>`; }); u.combo.classList.add('on'); comboT[i] = 1; } else if (comboT[i] > 0 && (comboT[i] -= dt) <= 0) { u.combo.classList.remove('on'); u.c.co = ''; }
  }
  put(ui[0], 'clk', Math.max(0, Math.ceil(S.timer / 60)), v => $('#clock').textContent = v);
}
/* ---------- camera ---------- */
const FOV = 36;
function drawCam(dt, time) {
  const xs = rigs.map(r => r.root.position.x), mid = (xs[0] + xs[1]) / 2, sep = Math.abs(xs[0] - xs[1]), top = Math.max(S.f[0].y, S.f[1].y) / 1000;
  let tx = mid, ty = 1.32 + top * .22, tz = Math.max(4.9, (sep + 2.3) / (2 * Math.tan(FOV * Math.PI / 360) * camera.aspect) + .6), lx = mid, ly = 1.02 + top * .28, k = 7;
  if (mode === 'menu') { tx = Math.sin(time * .25) * .5; ty = 1.25; tz = 5.6; lx = 0; ly = 1.12; k = 3; }
  else if (mode === 'select') { tx = lx = 0; ty = .82; ly = .72; tz = 4.5; k = 5; } else if (mode === 'closet') { const hd = ['hair', 'beard', 'hat', 'face'].includes(tab), ft = tab === 'shoes'; tx = lx = hd ? -.42 : ft ? -.5 : .28; ty = ly = hd ? 1.62 : ft ? .35 : .98; tz = hd ? 2.2 : ft ? 2.5 : 4.2; if (hd || ft) { const w = 2 * tz * Math.tan(FOV * Math.PI / 360) * camera.aspect; tx = lx = -1.2 + w * .29; } k = 6; }
  else if (cam.cine > 0) { cam.cine -= dt; const f = S.f[cam.who]; tx = xs[cam.who] + f.face * 1.35; ty = 1.0; tz = 3.0; lx = xs[cam.who] + f.face * .1; ly = 1.28; k = 13; }
  else if (S.f.some(f => f.st === 'sa')) { const i = S.f[0].st === 'sa' ? 0 : 1; const up = chars[i].sup === 'sky' ? Math.max(0, rigs[i].lift || 0) : 0; if (S.f[i].t < 90) { tx = mid - S.f[i].face * .9; ty = 1.0 + up * .5; tz = 4.0 + up * 1.15; ly = 1.12 + top * .2 + up * .52; if (up) k = 20; } }
  else if ((S.phase === 'ko' || S.phase === 'end') && S.winner >= 0) { const q = S.phase === 'end' || S.pt > 65 ? S.winner : 1 - S.winner; tx = xs[q] + .4; tz = 4.1; ty = 1.15; lx = xs[q]; if (mode === 'end') tx = lx = xs[q] + .24 * 2 * tz * Math.tan(camera.fov * Math.PI / 360) * camera.aspect; ly = S.pt > 65 || S.phase === 'end' ? 1.1 : .9; k = 3.5; }
  const q = 1 - Math.exp(-k * dt); cam.x += (tx - cam.x) * q; cam.y += (ty - cam.y) * q; cam.z += (tz - cam.z) * q; cam.lx += (lx - cam.lx) * q; cam.ly += (ly - cam.ly) * q;
  cam.shake = Math.max(0, cam.shake - dt * 2.4); const s = cam.shake ** 2 * .22, n = p => Math.sin(time * 71 + p) * .6 + Math.sin(time * 113 + p * 3) * .4;
  camera.position.set(cam.x + n(1) * s, cam.y + n(5) * s, cam.z); camera.lookAt(cam.lx + n(1) * s, cam.ly + n(5) * s, 0); camera.rotation.z += n(9) * s * .1; const fov = FOV - cam.punch * (calm ? 1 : 4); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
/* ---------- loop ---------- */
let last = performance.now(), time = 0, fps = 60, slowFor = 0, frames = 0; const debug = /debug/.test(location.search); $('#dbg').hidden = !debug;
function frame(now) {
  const real = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; const dt = Math.min(real, .05), fighting = mode === 'play' || mode === 'end', posing = mode === 'select' || mode === 'closet';
  if (mode === 'play') { slow = S.phase === 'ko' && S.pt < 45 && S.winner >= 0 ? .38 : 1; acc += real * 60 * slow; let n = 0; while (acc >= 1 && n++ < 6 && mode === 'play') { acc--; tick(); } if (acc > 1) acc = 0; }
  const sd = mode === 'paused' ? 0 : dt * (mode === 'play' ? slow : 1); time += sd; const al = mode === 'play' && !S.freeze ? Math.min(1, acc) : 1;
  const halt = fighting && S.freeze > 0 && cam.cine <= 0; fzAge = S.freeze > fzLast ? 0 : fzAge + dt; fzLast = S.freeze; cam.punch = Math.max(0, cam.punch - dt * (halt ? 1 : 5));
  const sup = fighting ? S.f.findIndex((f, i) => f.st === 'sa' || (cam.cine > 0 && cam.who === i)) : -1; stage.mood(sup >= 0 ? chars[sup].glow : 0);
  rigs.forEach((r, i) => {
    const f = S.f[i], p = !fighting || Math.abs(prev[i].x - f.x) > 600 ? f : prev[i], x = p.x + (f.x - p.x) * al, y = p.y + (f.y - p.y) * al, jit = S.freeze > 0 && ['hit', 'fall', 'sv', 'bstun'].includes(f.st) ? Math.sin(S.freeze * 2.6) * .004 * Math.min(12, S.freeze) : 0;
    r.root.position.set(x / 1000 + jit, 0, i ? -.03 : .03); r.root.rotation.y = 0; r.flip.scale.x = f.face;
    if (posing) { if (f.st !== 'win') f.st = 'hero'; f.t++; r.root.position.set(mode === 'closet' ? -1.2 : i ? 1.95 : -1.95, 0, 0); r.root.rotation.y = mode === 'closet' ? -1.2 + Math.sin(time * .5) * (tab === 'back' ? 2.6 : .35) : i ? 1.15 : -1.15; if (mode === 'closet' && i) r.root.visible = false; }
    r.flip.position.x = r.p.ox * f.face; if (mode === 'menu') f.st = 'idle';
    { const o = S.f[1 - i]; const by = chars[1 - i].sup; r.heldBy = fighting && f.st === 'sv' && o.st === 'sa' && ['lock', 'yell', 'mind', 'code'].includes(by) ? by : ''; r.held = r.heldBy ? o.t : -1;
      // sound waves, from the mouth outwards
      if (fighting && sd > 0 && f.st === 'sa' && chars[i].sup === 'yell' && f.t !== r.wave) { r.wave = f.t; const T = f.t, big = T > 66 && T < 90; if (big ? T % 3 === 0 : T < 48 && T % 9 === 7) fx.ring(x / 1000 + f.face * (big ? .45 + (T % 9) * .1 : .55), chars[i].height * .0082, big ? 1.5 : .6, chars[i].glow); if (T === 67 || (T < 48 && T % 9 === 6)) A.sfx('yell', big ? 3 : 1); }
      // lines of code fly from the screen to the rival; on Enter, all of them at once
      if (fighting && sd > 0 && f.st === 'sa' && chars[i].sup === 'code' && f.t !== r.wave) {
        r.wave = f.t; const T = f.t, lx = x / 1000 + f.face * .45, ox = o.x / 1000, far = () => ox + (Math.random() - .5) * .3, up = () => .8 + Math.random() * .8;
        if (T < 62 && T % 3 === 0) { fx.glyph(lx, 1.35, far(), up(), .16 + Math.random() * .08); A.sfx('key'); }
        if (T === 72) { for (let n = 0; n < 12; n++) fx.glyph(lx, 1.3, far(), up(), .3, .16 + n * .035); fx.flash(lx, 1.3, 1.6, 0x5dff9b, .2); A.sfx('key', 3); }
      }
      // thought waves: from the head, then around the rival, then one ball of light that grows over the head and flies
      if (fighting && sd > 0 && f.st === 'sa' && chars[i].sup === 'mind' && f.t !== r.wave) {
        r.wave = f.t; const T = f.t, hx = x / 1000, hy = chars[i].height * .0094, ox = o.x / 1000, glow = chars[i].glow;
        if (T < 48 && T % 9 === 5) { fx.ring(hx, hy, .5, glow); fx.ring(ox, 1.3, .8, glow); A.sfx('mind'); }
        if (T >= 48 && T < 66 && T % 2 === 0) { fx.flash(hx, hy + .42, .3 + (T - 48) * .045, glow, .1); if (T % 6 === 0) fx.ring(hx, hy + .42, 1.5 - (T - 48) * .05, glow); }
        if (T >= 66 && T < 74) { const q = (T - 65) / 9; fx.flash(hx + (ox - hx) * q, hy + .42 + (1.75 - hy - .42) * q, 1.1, glow, .1); }
      } }
    if (sd > 0) { animate(r, f, S.d[i], moveOf, halt ? sd * (fzAge < .04 ? 1 : .03) : sd, time); r.secondary(halt ? sd * .25 : sd, f.vx, f.face); }
    if (fighting && sd > 0 && !halt && f.st === 'walk') { const w = Math.floor((f.t * .2 * (f.slow ? .5 : 1)) / Math.PI + .5); if (w !== r.step) { r.step = w; A.sfx('step', 1, x / 1000 - cam.x); } }
    r.ground(y / 1000); if (fighting && sd > 0) r.solve(f.face, halt ? sd * (fzAge < .04 ? 1 : .05) : sd);
    if (r.weapon) r.weapon.visible = !(fighting && r.free) && (mode === 'closet' ? tab === 'weapon' || !shop : true) && !(fighting && (!f.wd || (looks[i].weapon === 'flop' && S.shots.some(s => s.o === i)))) && !(f.st === 'win' && ['flex', 'clap', 'nap'].includes(looks[i].pose));
    fx.aura(i, x / 1000, y / 1000, chars[i].glow, fighting ? cam.cine > 0 && cam.who === i ? .95 : f.st === 'sa' ? .55 : f.meter >= SUPER ? .22 : 0 : 0, time);
  });
  fx.update(halt && fzAge > .05 ? sd * .3 : sd, fighting ? S.shots : [], chars); if (stage.group.visible) stage.update(sd, time, cam.x, calm); drawCam(dt, time); if (fighting) drawHud(dt);
  if (stage.group.visible) stage.mirror.draw(renderer, scene, camera); renderer.render(scene, camera);
  // if the phone cannot keep up, lower sharpness before smoothness
  if (real > 0) fps += (1 / real - fps) * .04; if (++frames > 90 && mode === 'play') { slowFor = fps < 50 ? slowFor + real : 0; if (slowFor > 1.2 && stage.mirror.on) { stage.mirror.on = false; slowFor = 0; fps = 60; } else if (slowFor > 1.5 && ratio > .8) { ratio = Math.max(.8, ratio * .8); slowFor = 0; fps = 60; resize(); } }
  if (debug) $('#dbg').textContent = `${fps.toFixed(0)} fps x${ratio.toFixed(2)} ${renderer.info.render.calls} calls ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris${rb ? ' back ' + rb.back : ''}\n${S.f.map(f => f.st + ' ' + f.mv + ' ' + f.t).join('\n')}`;
}
// the phone took the graphics away (too little memory): start clean instead of staying black
$('#gl').addEventListener('webglcontextlost', () => { const t = +sessionStorage.lost || 0; sessionStorage.lost = Date.now(); if (Date.now() - t > 20000) location.reload(); });
// a new version arrived while the game was open: use it at once, unless someone is playing
if ('serviceWorker' in navigator && !debug) { const had = navigator.serviceWorker.controller; let due = false; navigator.serviceWorker.addEventListener('controllerchange', () => { due = !!had; }); setInterval(() => { if (due && mode === 'menu' && !net && !joinLater) { due = false; location.reload(); } }, 1000); document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {}); }); }
if (debug) window.IK = { skipIntro() { $('#versus').onpointerdown?.(); }, get S() { return S; }, get rigs() { return rigs; }, get mode() { return mode; }, get rb() { return rb; }, get net() { return net; }, get tour() { return tour; }, IN, save, store, fx, cam, frame, tick, toMenu, toSelect, toCloset, startTrain, startCpu, setRig, need, portrait, faces, renderer, CHARS, ITEMS, baseLook, randomLook, begin, setTab(t) { tab = t; drawCloset(); }, setAI(f) { ai = f; }, force(f) { forced = f; }, stop() { renderer.setAnimationLoop(null); } };
need([save.me || 'roy']).then(() => { startTour(); if (save.me) selfie(); toMenu(); renderer.setAnimationLoop(frame); if (!location.hash) guide.next(!!save.key); readHash(); requestAnimationFrame(() => { $('#load').classList.add('off'); if (debug) window.IK.ready = true; }); });
