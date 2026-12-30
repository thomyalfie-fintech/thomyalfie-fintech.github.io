import * as THREE from 'three';
import { create, step, MOVES, SUPER, IN } from './sim.js';
import { createAI } from './ai.js';
import { CHARS } from './chars.js';
import { Rig, animate } from './rig.js';
import { buildStage } from './stage.js';
import { FX, STYLES } from './fx.js';
import { bindInput, readInput } from './input.js';
import * as A from './audio.js';

const $ = s => document.querySelector(s), app = $('#app');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('ik-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ik-' + k, JSON.stringify(v)); } catch {} } };
const cfg = { me: store.get('me', 0), level: store.get('level', 0), style: store.get('style', 0) };

const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
let ratio = Math.min(devicePixelRatio, 2);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 2, .1, 80);
const stage = buildStage(scene, renderer), fx = new FX(scene); fx.setStyle(cfg.style);
let W = 2, H = 1;
function resize() {
  const w = innerWidth, h = innerHeight, turn = h > w; W = turn ? h : w; H = turn ? w : h;
  app.classList.toggle('turn', turn); app.style.width = W + 'px'; app.style.height = H + 'px';
  app.style.transform = turn ? `translateX(${w}px) rotate(90deg)` : '';
  renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();

let S, rigs = [], chars = [], ai = null, mode = 'menu', training = false, acc = 0, slow = 1, prev = [{}, {}];
const cam = { x: 0, y: 1.3, z: 7, lx: 0, ly: 1.1, shake: 0, cine: 0, who: 0 };
function build(a, b) {
  for (const r of rigs) { scene.remove(r.root); r.root.traverse(o => o.geometry?.dispose()); }
  chars = [CHARS[a], CHARS[b]]; rigs = chars.map(c => { const r = new Rig(c); scene.add(r.root); return r; });
}
const clearInput = bindInput(app);

/* ---------- pantallas ---------- */
const hud = $('#hud'), side = s => ({ nm: hud.querySelector(`.side.${s} .nm`), wins: hud.querySelectorAll(`.side.${s} .wins i`), hp: hud.querySelector(`.side.${s} .hp`), now: hud.querySelector(`.side.${s} .now`), lag: hud.querySelector(`.side.${s} .lag`), mt: hud.querySelector(`.mt.${s}`), mi: hud.querySelector(`.mt.${s} i`), combo: hud.querySelector(`.combo.${s}`), l: 1, c: {} });
const ui = [side('a'), side('b')];
const show = id => { for (const s of ['menu', 'paused', 'end', 'how']) $('#' + s).hidden = s !== id; const play = !id; hud.hidden = !(play || id === 'paused' || id === 'end'); $('#pad').hidden = !play; $('#shade').classList.toggle('on', !!id && id !== 'menu'); };
let sayT = 0; function say(t, hold) { const e = $('#say'); e.className = ''; e.textContent = t; void e.offsetWidth; if (t) e.className = hold ? 'hold' : 'on'; clearTimeout(sayT); }
function toMenu() { mode = 'menu'; say(''); A.music(true, 84); training = false; build(cfg.me, 1 - cfg.me); S = create(...chars); S.f[0].x = -620; S.f[1].x = 620; show('menu'); paint(); }
function start(train) {
  A.unlock(); training = train; build(cfg.me, 1 - cfg.me); S = create(...chars, { training: train }); ai = train ? () => 0 : createAI(cfg.level);
  chars.forEach((c, i) => { ui[i].nm.textContent = c.name; ui[i].nm.style.color = c.css; ui[i].l = 1; }); $('#clock').style.visibility = train ? 'hidden' : '';
  mode = 'play'; acc = 0; clearInput(); readInput(); show(''); A.music(true, 112); A.sfx('gong'); say(train ? 'Práctica' : 'Round 1');
}
function pause() { if (mode !== 'play') return; mode = 'paused'; A.music(false); clearInput(); show('paused'); $('#mute').textContent = A.isMuted() ? 'Activar sonido' : 'Silenciar'; }
function resume() { mode = 'play'; A.music(true, 112); readInput(); show(''); last = performance.now(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function seg(el, names, cur, pick) { el.replaceChildren(...names.map((n, i) => { const b = document.createElement('button'); b.textContent = n; b.className = i === cur ? 'on' : ''; b.setAttribute('aria-pressed', i === cur); b.onclick = () => { A.unlock(); A.sfx('ui'); pick(i); paint(); }; return b; })); }
function paint() {
  const c = CHARS[cfg.me];
  $('#chars').replaceChildren(...CHARS.map((c, i) => { const b = document.createElement('button'); b.style.setProperty('--c', c.css); b.className = i === cfg.me ? 'on' : ''; b.setAttribute('aria-pressed', i === cfg.me); b.innerHTML = `<b>${c.name}</b><small>${c.tag}</small>`; b.onclick = () => { if (i === cfg.me) return; cfg.me = i; store.set('me', i); A.unlock(); A.sfx('ui'); toMenu(); }; return b; }));
  $('#stats').style.setProperty('--c', c.css);
  $('#stats').innerHTML = [['Fuerza', c.str], ['Agilidad', c.agi], ['Inteligencia', c.int], ['Resistencia', c.res]].map(([n, v]) => `<span>${n}</span><i style="--v:${v * 10}%"></i>`).join('');
  seg($('#level'), ['Fácil', 'Normal', 'Difícil'], cfg.level, i => { cfg.level = i; store.set('level', i); });
  document.querySelectorAll('[data-style]').forEach(e => seg(e, STYLES.map(s => s.name), cfg.style, i => { cfg.style = i; store.set('style', i); fx.setStyle(i); if (mode === 'menu') fx.burst(0, 1.35, 1, 3); if (mode === 'menu') fx.burst(0, 1.35, -1, 3); }));
}
let helpFrom = 'menu';
$('#fight').onclick = () => start(false); $('#train').onclick = () => start(true);
$('#help').onclick = () => { A.unlock(); A.sfx('ui'); show('how'); }; $('#howok').onclick = () => { A.sfx('ui'); show(helpFrom); };
$('#pause').onclick = pause; $('#resume').onclick = resume; $('#quit').onclick = toMenu; $('#endmenu').onclick = toMenu; $('#again').onclick = () => start(false);
$('#mute').onclick = e => { e.target.textContent = A.toggleMute() ? 'Activar sonido' : 'Silenciar'; };

/* ---------- lo que se ve y se oye de cada suceso ---------- */
const WORDS = ['¡PUM!', '¡ZAS!', '¡PAF!', '¡TOMÁ!', '¡CRACK!', '¡BOOM!'], v3 = new THREE.Vector3(); let koAt = 0;
function pow(x, y) { v3.set(x, y + .35, .4).project(camera); const e = $('#pow'); e.className = ''; e.textContent = WORDS[Math.random() * WORDS.length | 0]; e.style.transform = `translate(${(v3.x + 1) / 2 * W}px,${(1 - v3.y) / 2 * H}px) translate(-50%,-50%) rotate(${Math.random() * 24 - 12}deg)`; void e.offsetWidth; e.className = 'on'; }
const shake = n => { cam.shake = Math.min(1, cam.shake + (calm ? n * .2 : n)); };
const buzz = n => { try { navigator.vibrate?.(n); } catch {} };
function events() {
  for (const e of S.ev) {
    const x = (e.x ?? 0) / 1000, y = (e.y ?? 0) / 1000;
    if (e.k === 'hit') {
      const vic = 1 - e.i, d = S.f[vic].x >= S.f[e.i].x ? 1 : -1;
      fx.burst(x, y, d, e.lvl, /super|shot/.test(e.mv) ? chars[e.i].glow : 0); rigs[vic].flashColor = chars[e.i].glow; rigs[vic].flash = calm ? .3 : 1;
      shake([0, .16, .3, .5, .95][e.lvl]); A.sfx('hit', e.lvl); if (vic === 0 || e.lvl > 2) buzz(12 * e.lvl);
      if (STYLES[cfg.style].id === 'comic' && e.lvl > 1) pow(x, y); if (e.mv === 'superend') { stage.flash(); fx.ring(x, .03, 4, chars[e.i].glow, 1); }
    } else if (e.k === 'block') { fx.flash(x, y, .8, 0xbfe9ff, .12); fx.ring(x, y, .55, 0xbfe9ff); shake(.08 * e.lvl); A.sfx('block'); }
    else if (e.k === 'swing') { if (e.lvl) A.sfx('swing', e.lvl); }
    else if (e.k === 'land') { fx.dust(S.f[e.i].x / 1000, e.hard ? 12 : 5); if (e.hard) { shake(.22); fx.ring(S.f[e.i].x / 1000, .03, 1.3, 0x9ccbdc, 1); } A.sfx('land', e.hard ? 2 : .8); }
    else if (e.k === 'wall') { shake(.35); A.sfx('hit', 2); fx.ring(x, y + .9, .9, 0xbfe9ff); }
    else if (e.k === 'shot') { A.sfx('shot'); } else if (e.k === 'charge') A.sfx('charge');
    else if (e.k === 'clash') { fx.burst(x, y, 1, 2); fx.burst(x, y, -1, 2); A.sfx('hit', 2); }
    else if (e.k === 'super') { cam.cine = .95; cam.who = e.i; A.sfx('super'); { const q = S.f[e.i].x / 1000; fx.ring(q, .04, 2.4, chars[e.i].glow, 1); fx.ring(q, 1.2, 1.5, chars[e.i].glow); fx.flash(q, 1.2, 2.4, chars[e.i].glow, .5); fx.burst(q, .3, 1, 3, chars[e.i].glow); fx.burst(q, .3, -1, 3, chars[e.i].glow); } const b = $('#superband'); b.firstElementChild.textContent = chars[e.i].superName; b.style.setProperty('--c', chars[e.i].css); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 950); stage.flash(); }
    else if (e.k === 'go') { say('¡A pelear!'); A.sfx('gong'); }
    else if (e.k === 'ko' || e.k === 'time') { say(e.k === 'time' ? 'Tiempo' : 'K.O.'); A.sfx(e.k === 'ko' ? 'ko' : 'gong'); if (e.k === 'ko') stage.flash(); buzz([60, 40, 120]); }
    else if (e.k === 'end') { mode = 'end'; clearInput(); $('#endmsg').textContent = e.w === 0 ? '¡Ganaste!' : 'Ganó ' + chars[1].name; say(''); A.music(true, 84); show('end'); }
  }
}
let forced = null, lastPhase = '', lastFull = [0, 0], comboT = [0, 0];
function tick() {
  for (const i of [0, 1]) prev[i] = { x: S.f[i].x, y: S.f[i].y };
  step(S, forced ? forced() : readInput(), ai(S, 1)); events();
  if (S.phase !== lastPhase) { lastPhase = S.phase; if (S.phase === 'intro' && S.round > 1) { say(S.f[0].wins === 1 && S.f[1].wins === 1 ? 'Round final' : 'Round ' + S.round); A.sfx('gong'); prev = S.f.map(f => ({ x: f.x, y: f.y })); ui[0].l = ui[1].l = 1; } }
  if (S.phase === 'ko' && S.pt === 85) say(S.winner < 0 ? 'Empate' : S.perfect ? '¡Perfecto!' : 'Gana ' + chars[S.winner].name);
}
const put = (u, k, v, f) => { if (u.c[k] !== v) { u.c[k] = v; f(v); } };
function drawHud(dt) {
  for (const i of [0, 1]) {
    const u = ui[i], f = S.f[i], r = f.hp / S.d[i].hp; if (r > u.l) u.l = r; else if (S.f[1 - i].combo === 0 || S.f[i].st === 'down' || S.phase === 'ko') u.l += (r - u.l) * Math.min(1, dt * 7);
    put(u, 'hp', r.toFixed(3), v => { u.now.style.transform = `scaleX(${v})`; u.hp.classList.toggle('low', r < .25); }); put(u, 'lag', u.l.toFixed(3), v => u.lag.style.transform = `scaleX(${v})`);
    put(u, 'mt', (f.meter / SUPER).toFixed(2), v => { u.mi.style.transform = `scaleX(${v})`; const full = f.meter >= SUPER; u.mt.classList.toggle('full', full); if (i === 0) { $('#kX').classList.toggle('full', full); if (full && !lastFull[0]) A.sfx('ready'); lastFull[0] = full; } });
    put(u, 'w', f.wins, v => u.wins.forEach((e, k) => e.classList.toggle('on', k < v)));
    if (f.combo > 1) { put(u, 'co', f.combo + '-' + f.comboDmg, () => { u.combo.innerHTML = `${f.combo} golpes<small>${f.comboDmg} de daño</small>`; }); u.combo.classList.add('on'); comboT[i] = 1; } else if (comboT[i] > 0 && (comboT[i] -= dt) <= 0) { u.combo.classList.remove('on'); u.c.co = ''; }
  }
  put(ui[0], 'clk', Math.max(0, Math.ceil(S.timer / 60)), v => $('#clock').textContent = v);
}
/* ---------- cámara ---------- */
function drawCam(dt, time) {
  const xs = rigs.map(r => r.root.position.x), mid = (xs[0] + xs[1]) / 2, sep = Math.abs(xs[0] - xs[1]), top = Math.max(S.f[0].y, S.f[1].y) / 1000;
  let tx = mid, ty = 1.32 + top * .22, tz = Math.max(4.9, (sep + 2.3) / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + .6), lx = mid, ly = 1.02 + top * .28, k = 7;
  if (mode === 'menu') { tx = Math.sin(time * .25) * .5; ty = 1.25; tz = 5.6; lx = 0; ly = 1.12; k = 3; }
  if (cam.cine > 0) { cam.cine -= dt; const f = S.f[cam.who]; tx = xs[cam.who] + f.face * 1.35; ty = 1.0; tz = 3.0; lx = xs[cam.who] + f.face * .1; ly = 1.28; k = 13; }
  else if (S.f.some(f => f.st === 'sa') && mode !== 'menu') { const i = S.f[0].st === 'sa' ? 0 : 1; if (S.f[i].t < 90) { tx = mid - S.f[i].face * .9; ty = 1.0; tz = 4.0; ly = 1.12 + top * .2; } }
  else if (S.phase === 'ko' && S.winner >= 0) { const q = S.pt > 65 ? S.winner : 1 - S.winner; tx = xs[q] + .4; tz = 4.1; ty = 1.15; lx = xs[q]; ly = S.pt > 65 ? 1.1 : .9; k = 3.5; }
  const q = 1 - Math.exp(-k * dt); cam.x += (tx - cam.x) * q; cam.y += (ty - cam.y) * q; cam.z += (tz - cam.z) * q; cam.lx += (lx - cam.lx) * q; cam.ly += (ly - cam.ly) * q;
  cam.shake = Math.max(0, cam.shake - dt * 2.4); const s = cam.shake ** 2 * .22, n = p => Math.sin(time * 71 + p) * .6 + Math.sin(time * 113 + p * 3) * .4;
  camera.position.set(cam.x + n(1) * s, cam.y + n(5) * s, cam.z); camera.lookAt(cam.lx + n(1) * s, cam.ly + n(5) * s, 0); camera.rotation.z += n(9) * s * .1;
}
/* ---------- ciclo ---------- */
let last = performance.now(), time = 0, fps = 60, slowFor = 0, frames = 0; const debug = /debug/.test(location.search); $('#dbg').hidden = !debug;
function frame(now) {
  const real = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; const dt = Math.min(real, .05);
  if (mode === 'play' || mode === 'end') {
    slow = S.phase === 'ko' && S.pt < 45 && S.winner >= 0 ? .38 : 1; acc += real * 60 * slow; let n = 0;
    while (acc >= 1 && n++ < 6 && (mode === 'play')) { acc--; tick(); } if (acc > 1) acc = 0;
  }
  const sd = mode === 'paused' ? 0 : dt * (mode === 'play' ? slow : 1); time += sd; const al = mode === 'play' && !S.freeze ? Math.min(1, acc) : 1;
  rigs.forEach((r, i) => {
    const f = S.f[i], p = prev[i].x === undefined || mode === 'menu' || Math.abs(prev[i].x - f.x) > 600 ? f : prev[i], x = p.x + (f.x - p.x) * al, y = p.y + (f.y - p.y) * al, jit = S.freeze > 0 && (f.st === 'hit' || f.st === 'fall' || f.st === 'sv' || f.st === 'bstun') ? Math.sin(S.freeze * 2.6) * .028 : 0;
    r.root.position.set(x / 1000 + jit, 0, i ? -.03 : .03); r.flip.scale.x = f.face; r.flip.position.x = r.p.ox * f.face;
    if (mode === 'menu') f.st = 'idle';
    if (sd > 0) { animate(r, f, S, MOVES, S.freeze > 0 && cam.cine <= 0 ? sd * .4 : sd, time); r.secondary(sd, f.vx, f.face); }
    r.ground(y / 1000); const full = f.meter >= SUPER || f.st === 'sa'; r.glow.emissiveIntensity = 2.2 + (full ? 2 + Math.sin(time * 9) * 1.4 : 0) + (cam.cine > 0 && cam.who === i ? 4 : 0);
  });
  fx.update(sd, S.shots, chars); stage.update(sd, time, cam.x, calm); drawCam(dt, time); if (mode !== 'menu') drawHud(dt);
  renderer.render(scene, camera);
  // si el teléfono no llega, baja la nitidez antes que la fluidez
  if (real > 0) fps += (1 / real - fps) * .04; if (++frames > 90 && mode === 'play') { slowFor = fps < 50 ? slowFor + real : 0; if (slowFor > 1.5 && ratio > .8) { ratio = Math.max(.8, ratio * .8); slowFor = 0; fps = 60; resize(); } }
  if (debug) $('#dbg').textContent = `${fps.toFixed(0)} fps x${ratio.toFixed(2)} ${renderer.info.render.calls} dib\n${S.f.map(f => f.st + ' ' + f.mv + ' ' + f.t).join('\n')}`;
}
toMenu(); renderer.setAnimationLoop(frame); requestAnimationFrame(() => $('#load').classList.add('off'));
if (debug) window.IK = { get S() { return S; }, step, tick, IN, start, toMenu, fx, rigs, cam, frame, camera, get mode() { return mode; }, setAI(f) { ai = f; }, force(f) { forced = f; }, stop() { renderer.setAnimationLoop(null); } };
