// Reglas de la pelea. Sin gráficos, sin reloj real y sólo con enteros:
// el mismo estado + las mismas teclas dan siempre el mismo resultado,
// que es lo que necesita el modo online para rebobinar y corregir.
import { weapon } from './weapons.js';
export const IN = { L: 1, R: 2, U: 4, D: 8, P: 16, K: 32, B: 64, S: 128, X: 256, W: 512 };
export const WALL = 4400, SUPER = 1000, ROUND_TICKS = 60 * 60;
const HALF = 260, GRAV = 9, BUFFER = 9;
const PRESS = [IN.X, IN.W, IN.S, IN.P, IN.K];

// s/a/r: cuadros de preparación / golpe / recuperación. Distancias en milímetros.
export const MOVES = {
  jab:      { s: 5, a: 3, r: 9,  dmg: 36,  reach: 850,  lo: 1250, hi: 1550, stun: 17, bs: 11, push: 45, lvl: 1, next: { P: 'cross', K: 'kick' } },
  cross:    { s: 6, a: 3, r: 13, dmg: 46,  reach: 920,  lo: 1200, hi: 1550, stun: 20, bs: 13, push: 55, lvl: 1, adv: 22, next: { P: 'hook', K: 'round' } },
  hook:     { s: 8, a: 4, r: 21, dmg: 66,  reach: 930,  lo: 1000, hi: 1600, stun: 24, bs: 15, push: 95, lvl: 2, adv: 26, launch: 75 },
  kick:     { s: 9, a: 4, r: 15, dmg: 62,  reach: 1100, lo: 700,  hi: 1200, stun: 20, bs: 14, push: 80, lvl: 2, next: { K: 'round' } },
  round:    { s: 9, a: 4, r: 21, dmg: 80,  reach: 1100, lo: 900,  hi: 1600, stun: 24, bs: 16, push: 120, lvl: 3, adv: 22, launch: 80 },
  upper:    { s: 8, a: 5, r: 27, dmg: 105, reach: 760,  lo: 700,  hi: 2300, stun: 30, bs: 16, push: 38, lvl: 3, launch: 150 },
  sweep:    { s: 9, a: 4, r: 20, dmg: 55,  reach: 1150, lo: 0,    hi: 350,  stun: 20, bs: 13, push: 40, lvl: 2, launch: 55 },
  airP:     { s: 5, a: 14, r: 40, dmg: 55, reach: 760,  lo: 300,  hi: 1500, stun: 20, bs: 12, push: 60, lvl: 2, air: 1 },
  airK:     { s: 6, a: 16, r: 40, dmg: 70, reach: 900,  lo: -200, hi: 1200, stun: 22, bs: 14, push: 85, lvl: 2, air: 1 },
  grab:     { s: 6, a: 2, r: 26, dmg: 100, reach: 640,  lo: 0,    hi: 1800, stun: 30, bs: 0,  push: 70, lvl: 3, launch: 110, unblockable: 1 },
  bolt:     { s: 17, a: 1, r: 25, dmg: 0,  reach: 0,    lo: 0, hi: 0, stun: 0, bs: 0, push: 0, lvl: 0, shot: 'bolt' },
  rush:     { s: 13, a: 17, r: 19, dmg: 76, reach: 620, lo: 500,  hi: 1500, stun: 26, bs: 16, push: 110, lvl: 3, adv: 125, launch: 85 },
  spin:     { s: 9, a: 20, r: 17, dmg: 74, reach: 760,  lo: 500,  hi: 1650, stun: 24, bs: 17, push: 90, lvl: 3, adv: 62, launch: 95 },
  quake:    { s: 20, a: 1, r: 22, dmg: 0,  reach: 0,    lo: 0, hi: 0, stun: 0, bs: 0, push: 0, lvl: 0, shot: 'quake' },
  super:    { s: 8, a: 18, r: 34, dmg: 40, reach: 720,  lo: 0,    hi: 1900, stun: 0,  bs: 20, push: 120, lvl: 3, adv: 150, sup: 1 },
};
export const SHOTS = {
  bolt:  { dmg: 72, stun: 24, bs: 15, push: 90, lvl: 2, speed: 92, y: 1180, h: 180 },
  quake: { dmg: 66, stun: 24, bs: 15, push: 50, lvl: 3, speed: 80, y: 120, h: 130, launch: 85 },
  flop:  { dmg: 44, stun: 21, bs: 13, push: 60, lvl: 2, speed: 105, y: 1250, h: 150, wpn: 1 },
};
export const moveOf = (d, name) => name === 'weapon' ? d.wpn.m : MOVES[name];
const SUPER_HITS = [8, 17, 26, 35, 44], SUPER_END = 74;

const div = (a, b) => Math.trunc(a / b);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// Las cualidades de cada amigo se convierten acá en números de juego.
export function derive(c) {
  return {
    wpn: weapon(c.weapon),
    hp: 1000 + (c.weight - 78) * 2 + (c.res - 5) * 35 + Math.max(0, 20 - c.str - c.agi - c.int - c.res) * 45 - Math.max(0, c.str + c.res - 14) * 45, // low totals get a little extra health, and being both strong and tough costs some
    walk: 36 + (c.agi - 6) * 2 - div(c.weight - 78, 10),
    jumpX: 52 + (c.agi - 6) * 3,
    dmg: 100 + (c.str - 6) * 2,
    quick: clamp(c.agi - 5, 0, 4),
    meter: 100 + (c.int - 6) * 9,
    chip: clamp(30 - c.res * 2, 8, 30),
    mass: 100 + (c.weight - 78),
    reach: 100 + div(c.height - 176, 3),
    special: c.special,
  };
}

function fighter(d, side) {
  return { x: side ? 1100 : -1100, y: 0, vx: 0, vy: 0, face: side ? -1 : 1, hp: d.hp, meter: 0,
    st: 'idle', t: 0, mv: '', hit: 0, stun: 0, low: 0, dir: 0, buf: 0, bufT: 0, prev: 0,
    combo: 0, comboDmg: 0, juggle: 0, wins: 0, side, slow: 0, wd: d.wpn ? d.wpn.dur : 0 };
}
export function create(cA, cB, opt = {}) {
  const S = { t: 0, phase: 'intro', pt: 0, round: 1, timer: ROUND_TICKS, freeze: 0, shots: [], winner: -1,
    perfect: 0, training: opt.training ? 1 : 0, f: null, ev: [] };
  S.f = [fighter(derive(cA), 0), fighter(derive(cB), 1)];
  S.d = [derive(cA), derive(cB)];
  return S;
}
export function save(S) { return { ...S, f: S.f.map(f => ({ ...f })), shots: S.shots.map(s => ({ ...s })), ev: [] }; }

function nextRound(S, again) {
  if (!again) S.round++;
  for (const i of [0, 1]) {
    const { wins, meter } = S.f[i];
    S.f[i] = fighter(S.d[i], i); S.f[i].wins = wins; S.f[i].meter = meter;
  }
  S.phase = 'intro'; S.pt = 0; S.timer = ROUND_TICKS; S.shots = []; S.winner = -1; S.perfect = 0;
}

const set = (f, st, extra) => { f.st = st; f.t = 0; f.stun = 0; if (extra) Object.assign(f, extra); };
export const bodyH = f => (f.st === 'crouch' || f.low || (f.st === 'atk' && f.mv === 'sweep')) ? 1180 : 1750;
const grounded = f => f.y === 0;
const free = f => f.st === 'idle' || f.st === 'walk' || f.st === 'crouch' || f.st === 'block';
const untouchable = f => f.st === 'down' || f.st === 'getup' || f.st === 'sv' || f.st === 'sa' || f.juggle > 3 ||
  (f.st === 'atk' && f.mv === 'super' && f.t < MOVES.super.s + 6);
const gain = (S, i, n) => { S.f[i].meter = clamp(S.f[i].meter + div(n * S.d[i].meter, 100), 0, SUPER); };

function attack(S, i, name) {
  const f = S.f[i];
  set(f, 'atk', { mv: name, hit: 0, low: name === 'sweep' ? 1 : 0, buf: 0, bufT: 0 });
  const m = moveOf(S.d[i], name); if (!m.air) f.vx = 0;
  if (name === 'super') { f.meter = 0; S.freeze = 42; S.ev.push({ k: 'super', i }); }
  else S.ev.push({ k: 'swing', i, mv: name, lvl: m.lvl });
}

function choose(S, i, inp) {
  const f = S.f[i], o = S.f[1 - i], b = f.bufT > 0 ? f.buf : 0;
  if (!b) return false;
  const down = inp & IN.D, fwd = inp & (f.face > 0 ? IN.R : IN.L), dx = (o.x - f.x) * f.face;
  if (b === IN.X) { if (f.meter < SUPER) { f.bufT = 0; return false; } attack(S, i, 'super'); }
  else if (b === IN.W) { if (!f.wd) { f.bufT = 0; return false; } if (S.d[i].wpn.m.shot && S.shots.some(s => s.o === i)) return false; attack(S, i, 'weapon'); }
  else if (b === IN.S) { if (MOVES[S.d[i].special].shot && S.shots.some(s => s.o === i)) return false; attack(S, i, S.d[i].special); }
  else if (b === IN.P) attack(S, i, down ? 'upper' : (dx < 900 && fwd && grounded(o) && o.st === 'block') ? 'grab' : 'jab');
  else attack(S, i, down ? 'sweep' : 'kick');
  return true;
}

function hurt(S, i, dmg) {
  const o = S.f[1 - i], a = S.f[i];
  const scale = Math.max(35, 100 - a.combo * 10);
  const n = Math.max(1, div(div(dmg * S.d[i].dmg, 100) * scale, 100));
  o.hp = Math.max(0, o.hp - n);
  a.combo++; a.comboDmg += n;
  gain(S, i, div(n * 9, 10)); gain(S, 1 - i, div(n * 6, 10));
  return n;
}

// ¿se cumple la situación en la que el arma rinde más (o menos)?
function when(c, a, o) {
  const d = Math.abs(a.x - o.x);
  return c === 'air' ? o.y > 0 : c === 'block' ? o.st === 'block' || o.st === 'bstun' : c === 'attack' ? o.st === 'atk' : c === 'far' ? d > 1250 : c === 'close' ? d < 800 : c === 'crouch' ? bodyH(o) < 1500 : c === 'walk' ? o.st === 'walk' || o.st === 'jump' : false;
}
function connect(S, i, m, name, px, py) {
  const a = S.f[i], o = S.f[1 - i], away = o.x >= a.x ? 1 : -1, W = m.wpn ? S.d[i].wpn : null;
  let eff = 0, broke = 0;
  if (W) {
    eff = when(W.good, a, o) ? 1 : when(W.bad, a, o) ? -1 : 0;
    if (eff) m = { ...m, dmg: div(m.dmg * (100 + 35 * eff), 100) };
    a.wd = Math.max(0, a.wd - 1); broke = a.wd ? 0 : 1;
    if (broke) S.ev.push({ k: 'broke', i, x: px, y: py });
  }
  const guard = (o.st === 'block' || o.st === 'bstun') && !m.unblockable && grounded(o);
  if (guard) {
    const chip = m.lvl >= 2 ? div(m.dmg * S.d[1 - i].chip * (W && W.id === 'knife' ? 2 : 1), 100) : 0;
    o.hp = Math.max(1, o.hp - chip);
    const low = o.low; set(o, 'bstun', { low }); o.stun = m.bs;
    o.vx = away * div(Math.abs(m.push) * 100, S.d[1 - i].mass);
    if (W && W.id === 'sword') { set(a, 'bstun', { low: 0, mv: '' }); a.stun = 27; a.vx = -away * 45; }
    if (Math.abs(o.x) >= WALL - 5 && !m.fromShot) a.vx = -away * Math.abs(m.push);
    gain(S, i, 12); gain(S, 1 - i, 16);
    S.freeze = 4 + m.lvl;
    S.ev.push({ k: 'block', i, x: px, y: py, lvl: m.lvl });
    return;
  }
  if (m.sup) {
    set(a, 'sa', { hit: 1, vx: 0, combo: 0, comboDmg: 0 }); set(o, 'sv', { vx: 0, vy: 0, y: 0, low: 0 });
    o.face = -a.face; S.freeze = 8;
    // que ninguno quede contra la pared durante la secuencia
    if (Math.abs(a.x + a.face * 850) > WALL - 300) a.x = a.face * (WALL - 300) - a.face * 850;
    o.x = a.x + a.face * 850;
    hurt(S, i, m.dmg); S.ev.push({ k: 'hit', i, x: px, y: py, lvl: 3, mv: name });
    return;
  }
  const counter = o.st === 'atk' && o.t < moveOf(S.d[1 - i], o.mv).s ? 1 : 0;
  const n = hurt(S, i, counter ? div(m.dmg * 125, 100) : m.dmg);
  if (W) {
    if (W.id === 'baguette') a.hp = Math.min(S.d[i].hp, a.hp + 24);
    if (W.id === 'chicken') gain(S, i, 130);
    if (W.id === 'plunger') o.slow = 120;
    if (W.id === 'selfie') o.meter = Math.max(0, o.meter - 160);
  }
  const air = !grounded(o) || m.launch || o.hp === 0;
  o.vx = away * div(m.push * 100, S.d[1 - i].mass);
  if (air) {
    if (!grounded(o)) o.juggle++;
    set(o, 'fall', { low: 0 }); o.vy = Math.max(60, (m.launch || 70) - o.juggle * 18); o.y = Math.max(o.y, 1);
  } else { const low = o.low; set(o, 'hit', { low }); o.stun = m.stun + (counter ? 5 : 0); o.high = py > 1200 ? 1 : 0; }
  if (Math.abs(o.x) >= WALL - 5 && grounded(a) && !m.fromShot) a.vx = -away * div(Math.abs(m.push), 2);
  S.freeze = o.hp === 0 ? 24 : 5 + m.lvl * 3;
  S.ev.push({ k: 'hit', i, x: px, y: py, lvl: m.lvl, mv: name, dmg: n, counter, eff, wpn: W ? W.id : '' });
}

function act(S, i, inp) {
  const f = S.f[i], o = S.f[1 - i], d = S.d[i];
  f.t++;
  if (f.bufT > 0) f.bufT--;
  if (f.slow > 0) f.slow--;
  const canTurn = free(f) || (f.st === 'atk' && f.t <= 1);
  if (canTurn && grounded(f)) f.face = o.x >= f.x ? 1 : -1;
  const fwd = f.face > 0 ? IN.R : IN.L, back = f.face > 0 ? IN.L : IN.R;

  if (free(f)) {
    f.vx = 0;
    if (choose(S, i, inp)) return;
    if (inp & IN.B) { if (f.st !== 'block') set(f, 'block'); f.low = inp & IN.D ? 1 : 0; return; }
    f.low = 0;
    if (inp & IN.U) {
      const dir = inp & IN.R ? 1 : inp & IN.L ? -1 : 0;
      set(f, 'jump', { vy: 158, vx: dir * d.jumpX, y: 1, dir: dir * f.face }); S.ev.push({ k: 'jump', i }); return;
    }
    if (inp & IN.D) { if (f.st !== 'crouch') set(f, 'crouch'); return; }
    if (inp & (fwd | back) && !((inp & fwd) && (inp & back))) {
      const dir = inp & fwd ? 1 : -1;
      if (f.st !== 'walk' || f.dir !== dir) set(f, 'walk', { dir });
      f.vx = f.face * (dir > 0 ? d.walk : -div(d.walk * 78, 100)); if (f.slow) f.vx = div(f.vx * 45, 100);
      return;
    }
    if (f.st !== 'idle') set(f, 'idle');
    return;
  }
  switch (f.st) {
    case 'jump':
      if (f.bufT > 0 && (f.buf === IN.P || f.buf === IN.K)) attack(S, i, f.buf === IN.P ? 'airP' : 'airK');
      break;
    case 'atk': {
      const m = moveOf(d, f.mv), end = m.s + m.a + m.r - (m.air ? 0 : d.quick);
      if (m.air) break;
      const moving = m.adv && f.t > (m.sup || f.mv === 'rush' || f.mv === 'spin' ? m.s : 2) && f.t <= m.s + m.a && !f.hit;
      f.vx = moving ? f.face * m.adv : div(f.vx * 80, 100);
      if (m.shot && f.t === m.s) {
        const q = SHOTS[m.shot]; S.shots.push({ o: i, k: m.shot, x: f.x + f.face * 650, y: q.y, v: f.face * q.speed, t: 0 });
        S.ev.push({ k: 'shot', i, kind: m.shot });
      }
      if (f.hit && f.t > m.s + 1 && f.bufT > 0) {
        const nx = f.buf === IN.P ? m.next?.P : f.buf === IN.K ? m.next?.K : 0;
        if (f.buf === IN.X && f.meter >= SUPER && f.mv !== 'grab') { attack(S, i, 'super'); break; }
        if (f.buf === IN.W && f.wd && m.lvl <= 2 && m.next) { attack(S, i, 'weapon'); break; }
        if (f.buf === IN.S && m.lvl <= 2 && m.next) { attack(S, i, d.special); break; }
        if (nx && !(inp & IN.D)) { attack(S, i, nx); break; }
      }
      if (f.t >= end) set(f, 'idle', { low: 0, mv: '' });
      break;
    }
    case 'hit': case 'bstun':
      f.vx = div(f.vx * 86, 100);
      if (f.t >= f.stun) { set(f, f.low ? 'crouch' : 'idle'); o.combo = 0; o.comboDmg = 0; }
      break;
    case 'down':
      f.vx = div(f.vx * 80, 100);
      if (f.t >= 26 && f.hp > 0) { set(f, 'getup'); o.combo = 0; o.comboDmg = 0; f.juggle = 0; }
      break;
    case 'getup':
      f.vx = 0;
      if (f.t >= 20) set(f, 'idle');
      break;
    case 'sa': {
      const px = f.x + f.face * 750;
      const k = SUPER_HITS.indexOf(f.t);
      if (k >= 0) { hurt(S, i, 38); S.freeze = 4; S.ev.push({ k: 'hit', i, x: px, y: k % 2 ? 1450 : 1050, lvl: 2, mv: 'superhit', n: k }); o.t = 0; o.stun = k; }
      if (f.t === 60) S.ev.push({ k: 'charge', i });
      if (f.t === SUPER_END) {
        hurt(S, i, 260); S.freeze = o.hp === 0 ? 28 : 20;
        set(o, 'fall', { vy: 165, y: 1, juggle: 4 }); o.vx = f.face * 62;
        S.ev.push({ k: 'hit', i, x: px, y: 1250, lvl: 4, mv: 'superend' });
      }
      if (f.t >= SUPER_END + 30) set(f, 'idle', { mv: '' });
      break;
    }
  }
}

function move(S, i) {
  const f = S.f[i], o = S.f[1 - i];
  f.x += f.vx;
  if (f.y > 0) {
    f.y += f.vy; f.vy -= GRAV;
    if (f.y <= 0) {
      f.y = 0; f.vy = 0;
      if (f.st === 'fall') { set(f, 'down'); S.ev.push({ k: 'land', i, x: f.x, hard: 1 }); }
      else if (f.st === 'jump' || (f.st === 'atk' && moveOf(S.d[i], f.mv).air)) { set(f, 'idle', { mv: '', vx: 0 }); S.ev.push({ k: 'land', i, x: f.x }); }
    }
  }
  if (Math.abs(f.x) > WALL) {
    if (f.st === 'fall' && Math.abs(f.vx) > 30) { S.ev.push({ k: 'wall', i, x: f.x, y: f.y }); f.vx = -div(f.vx, 3); }
    f.x = clamp(f.x, -WALL, WALL);
  }
}
const FAR = 6400;
function separate(S) {
  const [a, b] = S.f;
  // la cámara tiene que poder mostrar a los dos: hay una distancia máxima
  const far = Math.abs(b.x - a.x) - FAR;
  if (far > 0) { const s = b.x > a.x ? 1 : -1, back = f => Math.min(far, Math.abs(f.vx)); if (a.vx * s < 0) a.x += s * back(a); if (b.vx * s > 0) b.x -= s * back(b); }
  if (Math.abs(a.y - b.y) > 1150 || a.st === 'down' || b.st === 'down' || a.st === 'fall' || b.st === 'fall') return;
  let dx = b.x - a.x; const gap = HALF * 2;
  if (Math.abs(dx) >= gap) return;
  const dir = dx === 0 ? (a.face > 0 ? 1 : -1) : dx > 0 ? 1 : -1, over = gap - Math.abs(dx), h = over >> 1;
  a.x -= dir * h; b.x += dir * (over - h);
  for (const [p, q] of [[a, b], [b, a]]) if (Math.abs(p.x) > WALL) { const e = Math.abs(p.x) - WALL, s = p.x > 0 ? 1 : -1; p.x -= s * e; q.x -= s * e; }
}
function strikes(S) {
  const hits = [];
  for (const i of [0, 1]) {
    const a = S.f[i], o = S.f[1 - i];
    if (a.st !== 'atk' || a.hit) continue;
    const m = moveOf(S.d[i], a.mv);
    if (m.shot || a.t < m.s || a.t >= m.s + m.a || untouchable(o)) continue;
    if (a.mv === 'grab' && (!grounded(o) || o.st === 'hit')) continue;
    const dx = (o.x - a.x) * a.face, reach = div(m.reach * S.d[i].reach, 100) + HALF;
    if (dx < -200 || dx > reach) continue;
    const lo = a.y + m.lo, hi = a.y + m.hi;
    if (hi < o.y || lo > o.y + bodyH(o)) continue;
    hits.push([i, m, a.mv, a.x + a.face * Math.min(dx - 120, reach), clamp(div(lo + hi, 2), o.y + 150, o.y + bodyH(o) - 100)]);
  }
  for (const h of hits) { S.f[h[0]].hit = 1; }
  for (const h of hits) connect(S, ...h);
}
function shots(S) {
  for (const s of S.shots) {
    s.x += s.v; s.t++;
    const Q = SHOTS[s.k];
    let o = S.f[1 - s.o];
    // el sartén devuelve los proyectiles
    if (!s.dead && o.st === 'atk' && o.mv === 'weapon' && S.d[1 - s.o].wpn.id === 'pan' && Math.abs(s.x - o.x) < 1150 && o.t < 18) {
      S.ev.push({ k: 'reflect', i: 1 - s.o, x: s.x, y: s.y }); s.o = 1 - s.o; s.v = -s.v; o = S.f[1 - s.o];
    }
    if (!s.dead && !untouchable(o) && Math.abs(s.x - o.x) < 380 && o.y < s.y + Q.h && o.y + bodyH(o) > s.y - Q.h) {
      s.dead = 1; connect(S, s.o, { ...Q, fromShot: 1 }, 'shot', s.x, s.y);
    }
    if (Math.abs(s.x) > WALL + 1500) s.dead = 1;
  }
  if (S.shots.length === 2 && S.shots[0].o !== S.shots[1].o && Math.abs(S.shots[0].x - S.shots[1].x) < 250 && Math.abs(S.shots[0].y - S.shots[1].y) < 400) {
    S.ev.push({ k: 'clash', x: S.shots[0].x, y: S.shots[0].y }); S.shots = [];
  }
  S.shots = S.shots.filter(s => !s.dead);
}

export function step(S, inA, inB) {
  S.ev = []; S.t++;
  const inp = [inA, inB];
  for (const i of [0, 1]) {
    const f = S.f[i], edge = inp[i] & ~f.prev; f.prev = inp[i];
    if (S.phase === 'fight') for (const b of PRESS) if (edge & b) { f.buf = b; f.bufT = BUFFER; break; }
  }
  if (S.freeze > 0) { S.freeze--; return S; }
  S.pt++;
  const live = S.phase === 'fight';
  if (S.phase === 'intro' && S.pt >= 120) { S.phase = 'fight'; S.pt = 0; S.ev.push({ k: 'go' }); }
  act(S, 0, live ? inA : 0); act(S, 1, live ? inB : 0);
  move(S, 0); move(S, 1); separate(S);
  if (live) {
    strikes(S); shots(S);
    if (S.training) {
      S.timer = ROUND_TICKS;
      for (const i of [0, 1]) { const f = S.f[i]; if (f.hp <= 0) f.hp = 1; if (free(f) && free(S.f[1 - i])) f.hp = Math.min(S.d[i].hp, f.hp + 12); f.meter = Math.min(SUPER, f.meter + 3); }
    } else S.timer--;
    const [a, b] = S.f, dead = a.hp === 0 || b.hp === 0;
    if (dead || S.timer <= 0) {
      const ra = div(a.hp * 10000, S.d[0].hp), rb = div(b.hp * 10000, S.d[1].hp);
      S.winner = ra === rb ? -1 : ra > rb ? 0 : 1;
      if (S.winner >= 0) { S.f[S.winner].wins++; S.perfect = S.f[S.winner].hp === S.d[S.winner].hp ? 1 : 0; }
      S.phase = 'ko'; S.pt = 0; S.shots = [];
      S.ev.push({ k: dead ? 'ko' : 'time', w: S.winner });
    }
  } else if (S.phase === 'ko') {
    if (S.pt >= 70 && S.winner >= 0) { const w = S.f[S.winner]; if (free(w)) set(w, 'win'); const l = S.f[1 - S.winner]; if (free(l)) set(l, 'lose'); }
    if (S.pt >= 210) {
      if (S.winner >= 0 && S.f[S.winner].wins >= 2) { S.phase = 'end'; S.pt = 0; S.ev.push({ k: 'end', w: S.winner }); }
      else nextRound(S, S.winner < 0);
    }
  }
  return S;
}
