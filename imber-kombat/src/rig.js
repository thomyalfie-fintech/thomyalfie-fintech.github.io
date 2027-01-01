import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { POSE, KEYS } from './poses.js';
import { surf, floral } from './mats.js';
import { buildWeapon } from './props.js';
import { hasModel, Body } from './model.js';
const { sin, cos, PI, min, max, abs, hypot, atan2, acos } = Math;
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const ball = (r, m, sx = 1, sy = 1, sz = 1, a = 18, b = 13) => { const o = mesh(new THREE.SphereGeometry(r, a, b), m); o.scale.set(sx, sy, sz); return o; };
const node = (p, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); return o; };
// turned limb: radii along its length, hanging down from y0
function limb(len, radii, mat, y0 = 0, seg = 14) {
  const n = 14, pts = [new THREE.Vector2(.0001, -len)];
  for (let i = n; i >= 0; i--) { const t = i / n * (radii.length - 1), k = min(radii.length - 2, t | 0), f = t - k, q = f * f * (3 - 2 * f); pts.push(new THREE.Vector2(radii[k] + (radii[k + 1] - radii[k]) * q, -len * i / n)); }
  pts.push(new THREE.Vector2(.0001, 0)); const o = mesh(new THREE.LatheGeometry(pts, seg), mat); o.position.y = y0; return o;
}
const cap = (r, m, ang, sx = 1, sy = 1, sz = 1) => { const o = mesh(new THREE.SphereGeometry(r, 20, 12, 0, PI * 2, 0, ang), m); o.scale.set(sx, sy, sz); return o; };
// merge all plain meshes that hang from the same joint and share a material
function bake(root) {
  root.traverse(n => {
    if (n.isMesh || n.userData.keep) return; const by = new Map();
    for (const c of [...n.children]) if (c.isMesh && !c.userData.keep) { if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(c); }
    for (const [m, l] of by) { if (l.length < 2) continue; const gs = l.map(c => { c.updateMatrix(); let g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.applyMatrix4(c.matrix); return g; }); const g = mergeGeometries(gs); if (!g) continue; l.forEach(c => { n.remove(c); c.geometry.dispose(); }); const o = mesh(g, m); o.castShadow = l.some(c => c.castShadow); n.add(o); }
  });
}
function buildLaptop() {
  const g = new THREE.Group(), shell = new THREE.MeshStandardMaterial({ color: 0xaeb4bb, metalness: .7, roughness: .35 }), keys = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: .7 }), c = document.createElement('canvas'); c.width = 256; c.height = 160;
  const x = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const scr = new THREE.MeshBasicMaterial({ map, fog: false }), add = (w, h, d, m, px, py, pz, p = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); p.add(o); return o; };
  add(.3, .018, .44, shell, 0, 0, 0); add(.17, .008, .4, keys, .04, .012, 0); const lid = new THREE.Group(); lid.position.set(.15, .005, 0); lid.rotation.z = -.35; g.add(lid); add(.014, .3, .44, shell, 0, .15, 0, lid); const s = new THREE.Mesh(new THREE.PlaneGeometry(.41, .27), scr); s.position.set(-.009, .15, 0); s.rotation.y = -PI / 2; lid.add(s);
  const drop = new THREE.Mesh(new THREE.CircleGeometry(.035, 20), new THREE.MeshBasicMaterial({ color: 0xffc94a, fog: false })); drop.position.set(.009, .16, 0); drop.rotation.y = PI / 2; lid.add(drop);
  let last = -1; g.userData.draw = t => { if (t === last || t % 2) return; last = t; x.fillStyle = '#06140c'; x.fillRect(0, 0, 256, 160); for (let r = 0; r < 9; r++) { const q = (r + (t >> 1)) * 37 % 11; x.fillStyle = r % 3 ? '#5dff9b' : '#ffd166'; x.fillRect(10 + (q % 4) * 14, 8 + r * 17, 50 + q * 13, 8); } map.needsUpdate = true; };
  return g;
}
const HAIRCOL = 0x3a2516, SKIN = 0xd09a76;

export class Rig {
  constructor(c, look) {
    const M = hasModel(c), D = M?.dim; if (!M) for (const s in look) if (look[s] === 'own') look = { ...look, [s]: c.plain?.[s] ?? 'none' };
    const H = c.height / 180, W = Math.cbrt(c.weight / (76 * H)) ** 1.6, K = H * W; this.H = H; this.c = c; this.look = look; const worn = look; if (M) look = { ...look, top: 'own', shoes: 'own', bottom: look.bottom === 'kilt' ? 'kilt' : 'own', gloves: ['boxing', 'mitts'].includes(look.gloves) ? look.gloves : 'own' }; // the tailor makes the rest
    const skin = surf('skin', SKIN), hair = surf('knit', c.hairCol || HAIRCOL, { roughness: .75 }), A = surf('cloth', look.c1), B = surf('cloth', look.c2), white = surf('cloth', 0xeeebe3), dark = surf('leather', 0x1e1c1d), metal = surf('metal', 0xb9bfc4), gold = surf('metal', 0xe0a83a);
    this.root = new THREE.Group(); this.flip = node(this.root); const h = this.h = {}; h.pz = node(this.flip); h.py = node(h.pz);
    const hw = D ? D.hw : .098 * K, sw = D ? D.sw : .212 * K, TH = D ? D.TH : .45 * H, SH = D ? D.SH : .43 * H, SP = .2 * H, CH = .31 * H, UA = D ? D.UA : .3 * H, FA = D ? D.FA : .27 * H; Object.assign(this, { TH, SH, UA, FA, hw, sw, SP, CH, K });
    const L = look, mats = [skin, hair, A, B, white, dark, metal, gold];
    /* ---- legs and hips ---- */
    const denim = surf('denim', 0x2f4a72), pat = L.bottom === 'board' ? surf('cloth', 0xffffff, { map: floral(L.c1) }) : null, plaid = L.bottom === 'kilt' ? surf('knit', L.c1) : null;
    const PM = { shorts: A, joggers: B, jeans: denim, board: pat, gipants: white, kilt: plaid, suit: surf('cloth', 0x17181c), goldleg: gold, own: skin }[L.bottom]; mats.push(PM);
    h.py.add(at(ball(.158 * H, PM, .9 * W, .74, 1.08 * W), 0, 0, 0));
    const waist = mesh(new THREE.CylinderGeometry(.138 * K, .15 * K, .06 * H, 20), L.bottom === 'jeans' || L.bottom === 'suit' ? dark : L.bottom === 'gipants' ? A : PM); waist.scale.set(.88, 1, 1.12); waist.position.y = .085 * H; h.py.add(waist);
    if (L.bottom === 'jeans' || L.bottom === 'suit' || L.bottom === 'goldleg') h.py.add(at(mesh(new THREE.BoxGeometry(.02, .05, .07), gold), .135 * K, .085 * H, 0));
    this.flaps = [];
    if (L.bottom === 'gipants' || L.top === 'gi') for (const s of [-.3, .3]) { const n = node(h.py, .14 * K, .07 * H, s * .12); n.add(at(mesh(new THREE.BoxGeometry(.012, .3 * H, .045), A), 0, -.15 * H, 0)); n.s = 1; this.flaps.push(n); }
    if (L.bottom === 'kilt') { const g = new THREE.CylinderGeometry(.155 * K, .235 * K, .42 * H, 26, 1, true); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const a = atan2(p.getZ(i), p.getX(i)), q = 1 + .06 * sin(a * 13); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } g.computeVertexNormals(); plaid.side = THREE.DoubleSide; h.pz.add(at(mesh(g, plaid), 0, -.13 * H, 0)); h.py.add(at(ball(.05, dark, .5, 1.2, 1), .2 * K, -.12 * H, 0)); }
    const wide = { shorts: 1.34, joggers: 1.12, jeans: 1.1, board: 1.36, gipants: 1.4, kilt: 0, suit: 1.12, goldleg: 1.1 }[L.bottom], full = ['joggers', 'jeans', 'gipants', 'suit', 'goldleg'].includes(L.bottom);
    const tr = [.102, .106, .088, .064].map(r => r * K), sr = [.062, .073, .054, .042].map(r => r * K);
    const leg = s => {
      const j = node(h.py, 0, D ? D.hy : -.03 * H, s * hw); j.rotation.order = 'YXZ'; const k = node(j, 0, -TH, 0), f = node(k, 0, -SH, 0);
      if (!full) { j.add(limb(TH, tr, skin)); k.add(ball(.063 * K, skin, .98, 1.08, .95)); k.add(limb(SH, sr, skin)); }
      if (wide && !full) j.add(limb(TH * (L.bottom === 'board' ? .93 : .74), [tr[0] * 1.1, tr[1] * 1.18, tr[1] * wide * .98, tr[2] * wide * 1.12], PM));
      if (full) { k.add(limb(SH, sr, skin)); const e = L.bottom === 'gipants'; j.add(limb(TH, tr.map((r, i) => r * (1.08 + i * (wide - 1) * .3)), PM)); k.add(ball(.068 * K * wide, PM)); k.add(limb(SH * (e ? .86 : .95), sr.map((r, i) => r * (e ? 1.4 + i * .28 : 1.14 + i * .07)), PM)); if (L.bottom === 'joggers') { k.add(limb(.045, [sr[3] * 1.32, sr[3] * 1.32], A, -SH * .9)); j.add(at(mesh(new THREE.BoxGeometry(.05, TH * .9, .008), A), 0, -TH * .5, s * tr[1] * 1.07)); } if (L.bottom === 'goldleg') { k.add(at(ball(.085 * K, gold, .8, 1.1, .95), .025, 0, 0)); } }
      // shoes
      const S = L.shoes, foot = (m, o = 1, hgt = .8) => at(ball(.056 * H, m, 2.05 * o, hgt, .95), .052 * H * o, -.016 * H, 0), sole = (m, o = 1, t = .028) => { const g = new THREE.CapsuleGeometry(.056 * H, .115 * H * o, 3, 12); g.scale(1, 1, .24 * t / .028); return at(mesh(g, m), .053 * H * o, -.052 * H, 0, PI / 2, 0, PI / 2); };
      if (S === 'barefoot' || S === 'flops') f.add(foot(skin, .95, .7)); if (S === 'flops') f.add(sole(A, 1.05), at(mesh(new THREE.TorusGeometry(.05 * H, .009, 6, 14, PI), B), .06, -.03 * H, 0, 0, PI / 2 - .4, 0));
      if (S === 'sneakers' || S === 'hightops') { f.add(foot(A), sole(white)); f.add(at(mesh(new THREE.BoxGeometry(.075, .012, .05), white), .085 * H, .012 * H, 0, 0, 0, -.42)); if (S === 'hightops') k.add(limb(.13 * H, [.056 * H, .054 * H, .058 * H], A, -SH + .11 * H)); else f.add(limb(.05, [.05 * H, .054 * H], A, .035)); }
      if (S === 'boots') { f.add(foot(dark, 1.02, .9), sole(dark, 1.05, .04)); k.add(limb(.26 * H, [.074 * K, .07 * K, .056 * H], dark, -SH + .25 * H)); for (const y of [.2, .1]) k.add(at(mesh(new THREE.TorusGeometry(.066 * K, .008, 5, 16), metal), 0, -SH + y * H, 0, PI / 2)); }
      if (S === 'clown') { const r = surf('leather', 0xd9322b); f.add(foot(r, 1.35, .95), at(ball(.075 * H, r, 1.15, .75, 1.05), .17 * H, -.008 * H, 0), sole(white, 1.7)); } if (S === 'gold') { f.add(foot(gold), sole(white)); k.add(limb(.1 * H, [.055 * H, .052 * H], gold, -SH + .08 * H)); }
      return { j, k, f, toe: node(f, .15 * H, D ? -D.ankle : -.06 * H, 0), heel: node(f, -.05 * H, D ? -D.ankle : -.06 * H, 0) };
    };
    h.A = leg(-1); h.B = leg(1);
    /* ---- torso ---- */
    h.sz = node(h.pz, 0, D ? D.spine : .06 * H, 0); h.sy = node(h.sz); const TL = SP + CH;
    const torso = (inf, m, from = 0, to = 1, phi = [0, PI * 2]) => { const prof = [[0, .128], [.18, .13], [.4, .15], [.62, .172], [.78, .172], [.9, .135], [1, .07]], pts = []; for (let i = 0; i <= 20; i++) { const t = from + (to - from) * i / 20; let k = 0; while (k < 5 && prof[k + 1][0] < t) k++; const f = (t - prof[k][0]) / (prof[k + 1][0] - prof[k][0]); pts.push(new THREE.Vector2((prof[k][1] + (prof[k + 1][1] - prof[k][1]) * (f * f * (3 - 2 * f)) + inf) * K, t * TL)); } const o = mesh(new THREE.LatheGeometry(pts, 26, ...phi), m); o.scale.set(.78, 1, 1.2); return o; };
    const T = L.top, tee = { tee: c.whiteTee ? white : A, tank: A, hoodie: A, hawaii: T === 'hawaii' ? surf('cloth', 0xffffff, { map: floral(L.c1) }) : 0, gi: white, vest: dark, tux: surf('cloth', 0x17181c), armor: gold }[T]; if (tee) mats.push(tee);
    h.sy.add(torso(0, skin));
    const pec = (m, o = 0) => { for (const s of [1, -1]) h.sy.add(at(ball(.092 * K, m, .4 + o, .72, 1.04), .1 * K, TL * .7, s * .083 * K, 0, 0, .1)); };
    pec(skin); if (T === 'bare' || T === 'vest') { for (let r = 0; r < 3; r++) for (const s of [1, -1]) h.sy.add(at(ball(.036 * K, skin, .3, .85, .95), (.098 + r * .004) * K, TL * (.16 + r * .135), s * .033 * K)); for (const s of [1, -1]) h.sy.add(at(ball(.012, surf('skin', 0xa86a50), .5, 1, 1), .142 * K, TL * .67, s * .1 * K)); }
    if (tee && T !== 'vest') { h.sy.add(torso(.012, tee, 0, T === 'tank' ? .8 : .95)); pec(tee, .16); }
    if (T === 'tank') for (const s of [1, -1]) h.sy.add(at(mesh(new THREE.TorusGeometry(.098 * K, .024 * K, 6, 14, PI), A), 0, TL * .79, s * .095 * K, 0, 0, 0));
    if (T === 'tee' || T === 'hoodie') h.sy.add(at(mesh(new THREE.TorusGeometry(.076 * K, .013, 6, 20), B), .004, TL * .95, 0, PI / 2, .1, 0));
    if (T === 'tee') { const g = new THREE.CircleGeometry(.055, 20); h.sy.add(at(mesh(g, B), .162 * K, TL * .67, 0, 0, PI / 2, 0)); }
    if (T === 'hoodie') { h.sy.add(at(mesh(new THREE.TorusGeometry(.1 * K, .045 * K, 8, 18), A), -.03, TL * .94, 0, PI / 2, -.35, 0), at(ball(.1 * K, A, .7, 1, 1), -.11 * K, TL * .84, 0), at(mesh(new THREE.BoxGeometry(.03, .1, .2 * W), B), .115 * K, TL * .24, 0)); for (const s of [1, -1]) h.sy.add(at(mesh(new THREE.CylinderGeometry(.005, .005, .13, 5), white), .16 * K, TL * .76, s * .03)); }
    if (T === 'hawaii' || T === 'tux') h.sy.add(at(mesh(new THREE.BoxGeometry(.012, TL * .7, T === 'tux' ? .07 : .016), white), .146 * K, TL * .46, 0, 0, 0, -.12));
    if (T === 'tux') { for (const s of [1, -1]) { h.sy.add(at(mesh(new THREE.ConeGeometry(.026, .05, 4), A), .125 * K, TL * .925, s * .024, s * PI / 2, 0, 0), at(mesh(new THREE.BoxGeometry(.012, .26 * H, .05), tee), .152 * K, TL * .66, s * .062, s * -.24, 0, -.05)); } h.sy.add(at(ball(.012, gold), .15 * K, TL * .3, 0)); }
    if (T === 'gi') { for (const s of [1, -1]) h.sy.add(at(mesh(new THREE.BoxGeometry(.014, .34 * H, .05), s > 0 ? A : A), .158 * K, TL * .62, s * .038, s * .42, 0, -.02)); const o = mesh(new THREE.CylinderGeometry(.142 * K, .146 * K, .055 * H, 22), A); o.scale.set(.84, 1, 1.2); h.sy.add(at(o, 0, .03, 0)); }
    if (T === 'vest') { dark.side = THREE.DoubleSide; h.sy.add(torso(.016, dark, 0, .93, [PI / 2 + .55, PI * 2 - 1.1])); for (const s of [1, -1]) for (let i = 0; i < 4; i++) h.sy.add(at(ball(.01, metal, 1, 1, 1, 8, 6), .115 * K, TL * (.15 + i * .17), s * .115 * K)); }
    if (T === 'armor') { h.sy.add(torso(.026, gold, .42, .93)); pec(gold, .28); h.sy.add(at(ball(.035, new THREE.MeshStandardMaterial({ color: 0, emissive: c.glow, emissiveIntensity: 3 }), .6, 1, 1), .172 * K, TL * .68, 0)); }
    /* ---- arms ---- */
    const slv = { tee: .55, hawaii: .62, hoodie: 2, gi: 1, tux: 2, armor: 0 }[T] || 0, ur = [.062, .074, .064, .048].map(r => r * K), fr = [.049, .056, .044, .035].map(r => r * K);
    const arm = s => {
      const j = node(h.sy, 0, D ? D.arm : TL * .81, s * sw); j.rotation.order = 'YXZ'; let e = node(j, 0, -UA, 0);
      j.add(ball(.072 * K, slv ? tee : skin, .95, .95, 1)); j.add(limb(UA, ur, skin)); e.add(ball(.049 * K, skin)); e.add(limb(FA, fr, skin));
      if (slv) j.add(limb(UA * min(1, slv), ur.map((r, i) => r * (T === 'gi' ? 1.2 + i * .2 : 1.12 + i * .05)), tee)); if (slv === 2) { e.add(ball(.057 * K, tee)); e.add(limb(FA * .93, fr.map(r => r * 1.2), tee)); if (T === 'tux') e.add(limb(.03, [fr[3] * 1.3, fr[3] * 1.3], white, -FA * .91)); if (T === 'hoodie') e.add(limb(.04, [fr[3] * 1.35, fr[3] * 1.35], B, -FA * .85)); }
      if (T === 'armor') { j.add(at(cap(.115 * K, gold, PI * .52, 1.05, .9, 1.1), 0, .005, s * .012)); j.add(at(mesh(new THREE.TorusGeometry(.112 * K, .01, 6, 20), metal), 0, .008, s * .012, PI / 2)); }
      const he = e; if (M) { e = node(he, 0, -.03 + .18 * (FA + .042 * H), 0); e.scale.setScalar(1.18); }
      const G = L.gloves, hx = -FA - .042 * H, hand = (m, k = 1) => { const p = at(ball(.052 * H, m, .85 * k, 1.08 * k, .68 * k), 0, hx, 0), th = at(ball(.02 * H, m, 1, 1.7, 1), .032 * H * k, hx + .012, 0, 0, 0, .5); e.add(p, th); for (let i = 0; i < 4; i++) e.add(at(ball(.0175 * H * k, m, 1.05, 1.15, .9, 9, 7), .012 * k, hx - .035 * H * k, (i - 1.5) * .021 * H * k)); };
      if (G === 'boxing') { const r = surf('leather', L.c1, { roughness: .35 }); e.add(at(ball(.09 * H, r, 1, 1.15, .95), .012, hx - .01, 0), at(ball(.036 * H, r, 1, 1.5, 1), .07 * H, hx + .03, 0), limb(.09 * H, [.055 * H, .06 * H], white, -FA + .06 * H)); mats.push(r); }
      else if (G === 'mitts') { const r = surf('knit', L.c1); e.add(at(ball(.075 * H, r, .75, 1.5, 1.05), 0, hx - .035, 0), at(ball(.032 * H, r, 1, 1.8, 1), .05 * H, hx, 0, 0, 0, .5), limb(.08 * H, [.062 * H, .066 * H], white, -FA + .05 * H)); mats.push(r); }
      else { const m = G === 'dish' ? surf('skin', 0xf2c81e, { roughness: .35 }) : G === 'gaunt' ? metal : skin; hand(m, G === 'gaunt' ? 1.18 : 1); if (G === 'dish') e.add(limb(FA * .55, [fr[1] * 1.4, fr[2] * 1.2, fr[3] * 1.2], m, -FA * .5)); if (G === 'gaunt') e.add(limb(FA * .62, [fr[1] * 1.5, fr[2] * 1.35, fr[3] * 1.4], metal, -FA * .36)); if (G === 'wraps') { const w = surf('cloth', 0xe6dfd0); e.add(limb(FA * .34, [fr[2] * 1.16, fr[3] * 1.2, fr[3] * 1.25], w, -FA * .68), at(ball(.054 * H, w, .84, .62, .72), 0, hx + .006, 0)); mats.push(w); } }
      e = he; return { j, e, tip: node(e, 0, -FA - .06 * H, 0) };
    };
    h.L = arm(-1); h.R = arm(1);
    /* ---- head (generic face until each friend's own head arrives) ---- */
    h.sy.add(at(limb(.13 * H, [.052 * H, .054 * H, .068 * K], skin), 0, TL + .07 * H, 0));
    h.hd = node(h.sz, 0, D ? D.head : TL + .05 * H, 0); h.hy = node(h.hd); const q = M ? node(h.hy, ...M.head.p) : h.hy; if (M) q.scale.set(...M.head.s.map(s => s / H)); const HD = (o, x, y, z, ...r) => { at(o, x * H, y * H, z * H, ...r); q.add(o); return o; };
    if (!M && c.sup === 'yell') { this.mouth = mesh(new THREE.SphereGeometry(.034 * H, 16, 12), new THREE.MeshStandardMaterial({ color: 0x3a0b0e, roughness: .6 })); this.mouth.userData.keep = 1; HD(this.mouth, .088, .045, 0); this.mouth.visible = false; }
    if (!M && c.sup === 'mind') this.lids = [1, -1].map(s => { const l = HD(ball(.0178 * H, skin, .74, .8, 1.12), .0885, .124, s * .037); l.userData.keep = 1; l.visible = false; return l; });
    const face = q.children.length; HD(ball(.105 * H, skin, 1, 1.12, .84, 26, 20), -.006, .135, 0); HD(ball(.08 * H, skin, 1.02, 1.0, .82, 22, 16), .02, .065, 0); HD(ball(.03 * H, skin, .9, .7, 1.1), .078, .012, 0);
    for (const s of [1, -1]) { HD(ball(.026 * H, skin, .7, 1.25, .42), -.006, .105, s * .09); HD(ball(.0155 * H, surf('skin', 0xf4f1ec, { roughness: .2 }), .7, .72, 1.1), .087, .124, s * .037); HD(ball(.0078 * H, new THREE.MeshStandardMaterial({ color: 0x1d120c, roughness: .15 }), .6, 1, 1), .0975, .1235, s * .036); HD(mesh(new THREE.BoxGeometry(.016 * H, .011 * H, .042 * H), hair), .095, .147, s * .037, s * -.2, s * -.25, 0); }
    const nose = mesh(new THREE.ConeGeometry(.0165 * H, .05 * H, 10), skin); HD(nose, .104, .102, 0, 0, 0, .28); HD(ball(.0145 * H, skin, 1, .8, 1.25), .112, .083, 0);
    const lips = surf('skin', 0xb06a58); HD(ball(.02 * H, lips, .5, .3, 1.15), .096, .054, 0); mats.push(lips); if (M) q.remove(...q.children.slice(face)); // the model brings its own face
    const cover = ['cap', 'beanie', 'chef', 'cowboy', 'viking'].includes(L.hat), Hr = cover && !['long', 'pony', 'bald'].includes(L.hair) ? 'buzz' : L.hair;
    const scalp = (r, ang = PI * .5) => HD(cap((r + .002) * H, hair, ang, 1.03, 1.12, .865), -.007, .139, 0, 0, 0, .22), rs = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(99);
    const curls = (n, r, sz, a0 = 0, a1 = 1.55) => { for (let i = 0; i < n; i++) { const t = a0 + (a1 - a0) * Math.sqrt((i + .5) / n), p = i * 2.4, z = sz * (.75 + rs() * .5); HD(ball(z * H, hair, 1, 1, 1, 8, 6), -.012 + sin(t) * cos(p) * r - (cos(p) > .4 ? sin(t) * .022 : 0), .14 + cos(t) * r * 1.1 + (cos(p) > .3 ? .02 : 0), sin(t) * sin(p) * r * .86); } };
    if (Hr === 'buzz' && !M) scalp(.1085); if (Hr === 'short') { scalp(.112); curls(26, .108, .026, .1, .95); } if (Hr === 'curly') { scalp(.111); curls(60, .115, .027, 0, 1.25); } if (Hr === 'afro') curls(120, .15, .05, 0, 1.75);
    if (Hr === 'side') { scalp(.112); HD(ball(.085 * H, hair, 1.15, .42, .8), .02, .228, .03, .3, .3, .1); HD(ball(.05 * H, hair, .8, .6, 1.1), .075, .205, .035, .4, 0, -.3); }
    if (Hr === 'long' || Hr === 'pony') { scalp(.114); HD(ball(.07 * H, hair, 1.2, .4, 1.1), .03, .222, 0); if (Hr === 'long') { HD(ball(.1 * H, hair, .55, 1.75, 1.0), -.075, .04, 0); for (const s of [1, -1]) HD(ball(.04 * H, hair, 1.1, 2.6, .5), -.02, .06, s * .09); } }
    if (Hr === 'spikes') { scalp(.111); for (let i = 0; i < 26; i++) { const t = .15 + .95 * Math.sqrt(i / 26), p = i * 2.4; const n = mesh(new THREE.ConeGeometry(.022 * H, .085 * H, 5), hair), d = new THREE.Vector3(sin(t) * cos(p), cos(t) * 1.1, sin(t) * sin(p)).normalize(); n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); n.position.set((-.012 + d.x * .125) * H, (.14 + d.y * .14) * H, d.z * .108 * H); q.add(n); } }
    if (Hr === 'mohawk') { HD(cap(.1065 * H, hair, PI * .45, 1, 1.12, .86), -.012, .136, 0, 0, 0, .3); const m = surf('knit', L.c1); mats.push(m); for (let i = 0; i < 9; i++) { const a = -.9 + i * .28; HD(mesh(new THREE.ConeGeometry(.03 * H, .13 * H, 5), m), -.012 - sin(a) * .13, .14 + cos(a) * .15, 0, 0, 0, a); } }
    if (Hr === 'topknot') { scalp(.111); HD(ball(.04 * H, hair), -.03, .285, 0); HD(mesh(new THREE.TorusGeometry(.024 * H, .007, 6, 12), A), -.025, .255, 0, PI / 2); }
    // facial hair
    const Br = M ? 'own' : L.beard, shade = surf('skin', new THREE.Color(SKIN).lerp(new THREE.Color(c.hairCol || HAIRCOL), .42)); mats.push(shade); const jaw = (m, k) => { const g = new THREE.SphereGeometry(.0815 * H * k, 22, 12, 0, PI * 2, PI * .52, PI * .48); const o = mesh(g, m); o.scale.set(1.02, 1, .83); return HD(o, .021, .066, 0, 0, 0, .28); };
    const stache = (l, dr) => { for (const s of [1, -1]) HD(ball(.0145 * H, hair, .62, .62, l), .103, .067 - dr, s * .015, s * .28, 0, 0); };
    if (Br === 'stubble') jaw(shade, 1.004); if (Br === 'mustache') { stache(1.5, 0); jaw(shade, 1.002); } if (Br === 'goatee') { stache(1.3, 0); HD(ball(.027 * H, hair, .8, 1.1, .95), .092, .012, 0); } if (Br === 'beard' || Br === 'wizard') { jaw(hair, 1.07); stache(1.6, 0); }
    if (Br === 'handlebar') { stache(1.5, 0); for (const s of [1, -1]) HD(mesh(new THREE.TorusGeometry(.019 * H, .006, 6, 12, PI * 1.2), hair), .098, .078, s * .05, 0, PI / 2, s > 0 ? PI : -.6); } if (Br === 'wizard') { const g = mesh(new THREE.ConeGeometry(.066 * H, .3 * H, 14), hair); g.scale.set(.6, 1, 1); HD(g, .06, -.12, 0, PI, 0, 0); }
    // headwear
    this.tails = []; const hat = L.hat, crown = (m, r = .119, ang = PI * .5) => HD(cap(r * H, m, ang, 1, 1.08, .88), -.012, .145, 0, 0, 0, .16);
    const tail = (n, len, wd, m, x, y) => { for (let i = 0; i < n; i++) { const t = node(q, x * H, y * H, (i - (n - 1) / 2) * .035), g = new THREE.PlaneGeometry(len, wd, 6, 1); g.translate(-len / 2, 0, 0); m.side = THREE.DoubleSide; const o = mesh(g, m); o.userData.keep = 1; t.add(o); t.userData.keep = 1; t.g = g; t.i = i; t.len = len; t.base = g.attributes.position.array.slice(); this.tails.push(t); } };
    if (hat === 'band') { const o = mesh(new THREE.CylinderGeometry(.1125 * H, .1125 * H, .032 * H, 26, 1, true), A); A.side = THREE.DoubleSide; o.scale.set(1, 1, .87); HD(o, -.006, .178, 0, 0, 0, .08); tail(2, .3 * H, .035, A, -.115, .175); }
    if (Hr === 'pony') tail(3, .3 * H, .06, hair, -.1, .19);
    if (hat === 'cap') { crown(A, .12); const b = mesh(new THREE.CylinderGeometry(.085 * H, .085 * H, .008, 20, 1, false, -.2, PI + .4), B); b.scale.set(1, 1, 1.15); HD(b, .07, .165, 0, 0, 0, -.1); HD(ball(.01, B), -.03, .275, 0); }
    if (hat === 'beanie') { const k = surf('knit', L.c1); mats.push(k); crown(k, .123); HD(mesh(new THREE.TorusGeometry(.107 * H, .017 * H, 8, 24), k), -.01, .158, 0, PI / 2, .1, 0).scale.set(1, .9, 1); HD(ball(.032 * H, white), -.035, .29, 0); }
    if (hat === 'chef') { const o = mesh(new THREE.CylinderGeometry(.106 * H, .102 * H, .1 * H, 24), white); o.scale.z = .9; HD(o, -.012, .225, 0, 0, 0, .1); for (let i = 0; i < 7; i++) HD(ball(.062 * H, white, 1, .9, 1, 12, 9), -.02 + cos(i * .9) * .07, .315, sin(i * .9) * .07); HD(ball(.07 * H, white), -.02, .34, 0); }
    if (hat === 'cowboy') { const l = surf('leather', 0x7a4a26); mats.push(l); const b = new THREE.CylinderGeometry(.2 * H, .2 * H, .01, 30), p = b.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + abs(p.getZ(i)) ** 2 * 2.2); b.computeVertexNormals(); HD(mesh(b, l), -.01, .19, 0, 0, 0, .06); const o = mesh(new THREE.CylinderGeometry(.075 * H, .108 * H, .13 * H, 20), l); o.scale.z = .86; HD(o, -.015, .25, 0, 0, 0, .06); HD(mesh(new THREE.CylinderGeometry(.106 * H, .11 * H, .02, 20), A), -.012, .203, 0, 0, 0, .06).scale.z = .87; }
    if (hat === 'party') { HD(mesh(new THREE.ConeGeometry(.066 * H, .19 * H, 18), A), -.02, .34, 0, 0, 0, .12); HD(ball(.024 * H, white), -.033, .437, 0); } if (hat === 'cone') { const o = surf('cloth', 0xff6a1a); mats.push(o); HD(mesh(new THREE.BoxGeometry(.24 * H, .02, .24 * H), o), -.015, .25, 0, 0, 0, .08); HD(mesh(new THREE.ConeGeometry(.092 * H, .3 * H, 20), o), -.03, .4, 0, 0, 0, .08); HD(mesh(new THREE.CylinderGeometry(.045 * H, .062 * H, .06 * H, 20), white), -.031, .405, 0, 0, 0, .08); }
    if (hat === 'viking') { crown(metal, .124, PI * .52); HD(mesh(new THREE.TorusGeometry(.112 * H, .011, 8, 26), gold), -.01, .15, 0, PI / 2, .1, 0).scale.set(1, .9, 1); for (const s of [1, -1]) { const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, .03, .07], [.01, .11, .1], [.02, .18, .07]].map(v => new THREE.Vector3(v[0] * H, v[1] * H, v[2] * H * s))), g = new THREE.TubeGeometry(c, 10, .02 * H, 8), p = g.attributes.position; HD(mesh(g, white), -.01, .2, s * .095); } }
    if (hat === 'crown') { const o = mesh(new THREE.CylinderGeometry(.1 * H, .095 * H, .05 * H, 24, 1, true), gold); gold.side = THREE.DoubleSide; o.scale.z = .9; HD(o, -.012, .245, 0, 0, 0, .06); for (let i = 0; i < 8; i++) { const a = i * PI / 4; HD(mesh(new THREE.ConeGeometry(.02 * H, .06 * H, 4), gold), -.014 + cos(a) * .099, .295, sin(a) * .09); HD(ball(.009, i % 2 ? A : B), -.014 + cos(a) * .103, .245, sin(a) * .094); } }
    // face
    const F = L.face, lens = (r, m, sz = 1) => { for (const s of [1, -1]) HD(at(ball(r * H, m, .3, .85, 1.05 * sz), 0, 0, 0), .104, .123, s * .038); };
    if (F === 'shades') { lens(.031, new THREE.MeshStandardMaterial({ color: 0x07090b, roughness: .08, metalness: .5 })); HD(mesh(new THREE.BoxGeometry(.012, .009, .14 * H), dark), .104, .142, 0); for (const s of [1, -1]) HD(mesh(new THREE.BoxGeometry(.11 * H, .009, .006), dark), .05, .135, s * .082); }
    if (F === 'glasses') { for (const s of [1, -1]) { HD(mesh(new THREE.TorusGeometry(.028 * H, .004, 6, 20), dark), .11, .123, s * .036, 0, PI / 2, 0); HD(mesh(new THREE.BoxGeometry(.11 * H, .006, .005), dark), .055, .13, s * .082); } }
    if (F === 'patch') { HD(ball(.027 * H, dark, .3, 1, 1), .102, .123, .038); const o = mesh(new THREE.TorusGeometry(.107 * H, .004, 5, 26), dark); o.scale.set(1, .87, 1); HD(o, -.006, .15, 0, PI / 2 - .35, .12, 0); }
    if (F === 'ninja') { const g = new THREE.SphereGeometry(.089 * H, 22, 14, 0, PI * 2, PI * .33, PI * .6), o = mesh(g, B); o.scale.set(1.1, 1, .92); HD(o, .018, .058, 0); } if (F === 'clown') HD(ball(.03 * H, surf('skin', 0xe0261c, { roughness: .2 })), .122, .09, 0);
    if (F === 'goggles') { const v = new THREE.MeshPhysicalMaterial({ color: 0xff8a2a, roughness: .06, metalness: .7, iridescence: 1 }); HD(ball(.07 * H, v, .5, .62, 1.12), .076, .127, 0); const o = mesh(new THREE.CylinderGeometry(.111 * H, .111 * H, .035 * H, 26, 1, true), A); A.side = THREE.DoubleSide; o.scale.z = .87; HD(o, -.008, .13, 0); }
    /* ---- back ---- */
    const bk = M ? node(h.sy, .03, D.arm - TL * .81, 0) : h.sy, Bk = L.back, bx = -.15 * K;
    if (Bk === 'pack') { bk.add(at(ball(.15 * H, A, .62, 1.15, .95), bx - .06, TL * .55, 0), at(ball(.09 * H, B, .55, .8, 1), bx - .14, TL * .42, 0)); for (const s of [1, -1]) bk.add(at(mesh(new THREE.TorusGeometry(.13 * H, .014, 6, 18), B), .0, TL * .66, s * .13 * K, 0, 0, 0)); }
    if (Bk === 'guitar') { const w = surf('leather', 0xb5642a, { roughness: .3 }); mats.push(w); const g = node(bk, bx - .05, TL * .5, 0); g.rotation.x = .6; g.add(at(ball(.13, w, .3, 1, 1), 0, -.13, 0), at(ball(.1, w, .3, 1, 1), 0, .04, 0), at(mesh(new THREE.BoxGeometry(.025, .5, .045), dark), 0, .33, 0), at(mesh(new THREE.BoxGeometry(.03, .1, .07), w), 0, .6, 0), at(mesh(new THREE.CylinderGeometry(.04, .04, .09, 16), dark), 0, -.03, 0, 0, 0, PI / 2)); }
    if (Bk === 'wings') { this.wings = [1, -1].map(s => { const g = node(bk, bx, TL * .75, s * .05); for (let i = 0; i < 9; i++) { const f = ball(.05, white, .22, 2.6 + sin(i * .5) * 1.4, .8, 10, 8); const a = -.5 + i * .2; at(f, -.05, sin(1.2 - i * .24) * .24 - .08, s * (.12 + i * .05), s * a * -.8, 0, .2); g.add(f); } g.s = s; return g; }); }
    if (Bk === 'jet') { for (const s of [1, -1]) bk.add(at(mesh(new THREE.CapsuleGeometry(.062, .26, 6, 14), metal), bx - .07, TL * .5, s * .075), at(mesh(new THREE.ConeGeometry(.05, .08, 14, 1, true), dark), bx - .07, TL * .5 - .22, s * .075), at(mesh(new THREE.TorusGeometry(.063, .012, 6, 16), A), bx - .07, TL * .6, s * .075, PI / 2)); }
    if (Bk === 'cape') { const g = new THREE.PlaneGeometry(.42 * K, .95 * H, 6, 10); g.translate(0, -.475 * H, 0); g.rotateY(PI / 2); const m = surf('cloth', L.c1, { side: THREE.DoubleSide }); mats.push(m); const n = node(bk, bx * .8, TL * .88, 0), o = mesh(g, m); o.userData.keep = 1; n.userData.keep = 1; n.add(o); this.cape = { g, n, base: g.attributes.position.array.slice(), a: 0 }; bk.add(at(mesh(new THREE.TorusGeometry(.11 * K, .024, 6, 20), gold), -.01, TL * .9, 0, PI / 2, .12, 0)); }
    if (M) { const bare = []; this.root.traverse(o => o.isMesh && o.material === skin && bare.push(o)); bare.forEach(o => { o.removeFromParent(); o.geometry.dispose(); }); }
    if (M && worn.top === 'armor') for (const a of [h.L, h.R]) a.j.add(at(cap(.115, gold, PI * .52, 1.05, .9, 1.1), 0, .005, 0));
    if (M && worn.top === 'hoodie') h.sy.add(at(mesh(new THREE.TorusGeometry(.105, .04, 8, 18), A), -.035, D.arm + .06, 0, PI / 2, -.35, 0));
    bake(this.root); if (M) { this.body = new Body(M, worn, cover, c.specs && !['none', 'clown'].includes(L.face)); this.flip.add(this.body.o); mats.push(...this.body.mats); }
    /* ---- weapon ---- */
    this.wrist = node(h.R.e, 0, -FA - .045 * H, 0); this.weapon = null; if (L.weapon) { this.weapon = buildWeapon(L.weapon); bake(this.weapon); this.wrist.add(this.weapon); }
    this.mats = mats; this.probe = [[h.A.toe, 0], [h.A.heel, 0], [h.B.toe, 0], [h.B.heel, 0], [h.hy, .06], [h.pz, .15 * K], [h.sy, .15 * K], [h.L.tip, .06], [h.R.tip, .06], [h.A.k, .07], [h.B.k, .07], [h.L.e, .05], [h.R.e, .05]];
    this.p = { ...POSE.stance }; this.v = new THREE.Vector3(); this.sway = 0; this.flash = 0; this.time = Math.random() * 9; this.imp = {}; for (const k of KEYS) this.imp[k] = [0, 0]; this.reach = { w: 0 }; this.apply();
  }
  dispose() { this.body?.dispose(); this.root.traverse(o => { o.geometry?.dispose(); }); this.mats.forEach(m => { m?.map?.dispose(); m?.dispose(); }); }
  toward(goal, rate, dt) { const k = 1 - Math.exp(-rate * dt), p = this.p; for (const n of KEYS) { if (n === 'af' || n === 'bf') p[n] = goal[n]; else p[n] += (goal[n] - p[n]) * k; } }
  // Impulse physics: a blow kicks the joints and springs bring them back
  impulse(high, power) { const I = this.imp, a = (k, v) => { I[k][1] += v * power; }; if (high) { a('hd', 9); a('sp', 5); a('lean', 1.5); a('lz', -7); a('rz', -9); a('sy', 6 * (Math.random() < .5 ? 1 : -1)); } else { a('sp', -7); a('lean', -3); a('hd', -5); a('lz', 6); a('rz', 5); a('az', -3); a('bz', 2); } a('le', -6); a('re', -5); }
  springs(dt) { for (const k in this.imp) { const s = this.imp[k]; if (!s[0] && !s[1]) continue; s[1] += (-s[0] * 190 - s[1] * 15) * dt; s[0] += s[1] * dt; s[0] = max(-1.1, min(1.1, s[0])); if (abs(s[0]) < .001 && abs(s[1]) < .01) s[0] = s[1] = 0; } }
  apply() {
    const h = this.h, p = this.p, I = this.imp, g = k => p[k] + I[k][0], y = p.yaw, c = y + g('sy'), lean = g('lean'); this.cur = { lean, sp: g('sp') };
    h.pz.rotation.z = lean; h.py.rotation.y = y; h.sz.rotation.z = this.cur.sp; h.sy.rotation.y = c; h.hd.rotation.z = g('hd'); h.hy.rotation.y = y * .55;
    const A = (a, z, x, e, s) => { a.j.rotation.set(-s * x, -c, z); a.e.rotation.z = e; }; A(h.L, g('lz'), p.lx, g('le'), -1); A(h.R, g('rz'), p.rx, g('re'), 1); this.wrist.rotation.z = p.w - PI / 2;
    const G = (l, z, x, k, f, s) => { l.j.rotation.set(-s * x, -y, z); l.k.rotation.z = k; const flat = -(lean + z + k), n = 'f' + s, w = f === null ? max(-.9, min(.9, flat)) : f - .9; this[n] = (this[n] ?? 0) + (w - (this[n] ?? 0)) * .5; l.f.rotation.z = this[n]; }; G(h.A, g('az'), p.ax, g('ak'), p.af, -1); G(h.B, g('bz'), p.bx, g('bk'), p.bf, 1);
  }
  // the laptop of Code Crash, held in front of the belly
  type(on, t, dt) {
    if (!on && !this.lap) return; if (!this.lap) { this.lap = buildLaptop(); this.h.sy.add(this.lap); this.lap.scale.setScalar(.001); }
    const k = this.lap.scale.x + ((on ? this.H : .001) - this.lap.scale.x) * min(1, dt * 20); this.lap.scale.setScalar(k); this.lap.visible = k > .05; this.lap.position.set(.38 * this.H, .135 * this.H, 0);
    if (on) this.lap.userData.draw(t); if (this.body && on !== !!this.typing) this.body.slap(on, 0); this.typing = on;
  }
  // closes the eyes and points the index fingers (Mind Blast); models may bring "eyes_closed" and "point" morphs for it
  think(on) { if (on === !!this.thinking) return; this.thinking = on; if (this.lids) this.lids.forEach(l => { l.visible = on; }); if (this.body) this.body.think(on); }
  // opens the mouth and swells the head (Big Scream); models may bring a "shout" morph for it
  shout(a, big, dt) {
    const q = this.mo ||= { a: 0, b: 0 }; if (!a && !big && q.a < .01 && Math.abs(q.b) < .01) { if (!q.on) return; q.a = q.b = 0; q.on = 0; } else { const w = min(1, dt * 22); q.a += (a - q.a) * w; q.b += (big - q.b) * w; q.on = 1; }
    if (this.mouth) { this.mouth.visible = q.a > .05; this.mouth.scale.set(1, .25 + q.a, .6 + q.a * .5); }
    if (this.body) this.body.shout(q.a, 1 + q.b); else this.h.hy.scale.setScalar(1 + q.b);
  }
  ground(y) { y += this.lift || 0; this.flip.position.y = 0; this.root.updateMatrixWorld(true); let m = 9; for (const [o, r] of this.probe) m = min(m, this.v.setFromMatrixPosition(o.matrixWorld).y - this.root.position.y - r); this.flip.position.y = y - m; this.root.updateMatrixWorld(true); this.body?.sync(this.h); }
  // Inverse kinematics: bend the hitting arm or leg so it really lands on the contact point
  contact(limbName, x, y) { this.reach = { n: limbName, x, y, w: 1 }; }
  solve(face, dt) {
    const r = this.reach; if (r.w <= 0) return; r.w -= dt * 5.5; const w = min(1, r.w * 1.6); if (w <= 0) return;
    const legs = r.n === 'A' || r.n === 'B', l = this.h[r.n], j = l.j, e = legs ? l.k : l.e, a = legs ? this.TH : this.UA, b = legs ? this.SH : this.FA + .05 * this.H; this.v.setFromMatrixPosition(j.matrixWorld);
    const dx = (r.x - this.v.x) * face, dy = r.y - this.v.y, d = max(abs(a - b) + .01, min(a + b - .004, hypot(dx, dy))), dir = atan2(dx, -dy), A = acos(max(-1, min(1, (a * a + d * d - b * b) / (2 * a * d)))), E = PI - acos(max(-1, min(1, (a * a + b * b - d * d) / (2 * a * b)))), base = this.cur.lean + (legs ? 0 : this.cur.sp);
    const z = dir - base + (legs ? A : -A), k = legs ? -E : E; if (abs(dir - base - j.rotation.z) > 1.3) return; j.rotation.z += (z - j.rotation.z) * w; e.rotation.z += (k - e.rotation.z) * w; this.root.updateMatrixWorld(true); this.body?.sync(this.h);
  }
  secondary(dt, vx, face) {
    this.time += dt; this.sway += ((-vx * face * .06) - this.sway) * min(1, dt * 9); const lean = this.p.lean, t = this.time;
    for (const n of this.flaps) n.rotation.z = max(-1.1, min(1.2, -lean * .8 + this.sway + max(0, this.p.az * .5) + sin(t * 2.2) * .05));
    for (const T of this.tails) { const a = T.g.attributes.position; for (let i = 0; i < a.count; i++) { const x = -T.base[i * 3], q = x / T.len; a.setY(i, T.base[i * 3 + 1] - q * q * .2 + sin(t * 7 - x * 16 + T.i) * .035 * q); a.setZ(i, T.base[i * 3 + 2] + sin(t * 5 - x * 12 + T.i * 2) * .03 * q); } a.needsUpdate = true; T.rotation.z = -lean + this.sway * -.8 + .25; }
    if (this.cape) { const C = this.cape, a = C.g.attributes.position; C.a += (max(0, min(1.2, .12 + vx * face * .012)) - C.a) * min(1, dt * 5); for (let i = 0; i < a.count; i++) { const y = -C.base[i * 3 + 1], q = y / .95; a.setX(i, C.base[i * 3] - q * q * .5 * C.a - sin(t * 3 - q * 5 + C.base[i * 3 + 2] * 6) * .035 * q); } a.needsUpdate = true; C.g.computeVertexNormals(); C.n.rotation.z = -lean - this.p.sp; }
    if (this.wings) for (const g of this.wings) g.rotation.y = g.s * (.25 + sin(t * 4) * .22);
    if (this.flash > 0) this.flash = max(0, this.flash - dt * 9); const e = this.flash * .3; for (const m of this.mats) if (m?.emissive) { m.emissive.setHex(this.flashColor ?? 0xffffff); m.emissiveIntensity = e; }
  }
}
const SEQ = { jab: ['jabA', 'jab'], cross: ['crossA', 'cross'], hook: ['hookA', 'hook'], kick: ['kickA', 'kick'], round: ['roundA', 'round'], upper: ['upperA', 'upper'], sweep: ['sweepA', 'sweep'], airP: ['jump', 'airP'], airK: ['jump', 'airK'], grab: ['grabA', 'grab'], bolt: ['boltA', 'bolt'], rush: ['rushA', 'rush'], spin: ['spinA', 'spin'], quake: ['quakeA', 'quake'], super: ['power', 'rush'], weapon: ['wpnA', 'wpn'] };
const COMBO = [['crossA', 'cross'], ['hookA', 'hook'], ['kickA', 'kick'], ['crossA', 'cross'], ['roundA', 'round']];
export const LIMB = { jab: 'L', cross: 'R', hook: 'L', upper: 'R', kick: 'B', round: 'B', sweep: 'B', airP: 'R', airK: 'B', superhit: ['R', 'L', 'B', 'R', 'B'] };
const tmp = {}, walkPose = (g, w, dir) => { const s = sin(w), c = cos(w); g.az = .3 + .5 * s; g.ak = -.45 - .5 * max(0, c); g.bz = -.1 - .5 * s; g.bk = -.5 - .5 * max(0, -c); g.lean = -.12 - .06 * dir; g.rz += .12 * s; g.lz -= .12 * s; return g; };
export function animate(rig, f, d, moveOf, dt, time) {
  let g = POSE.stance, rate = 16;
  switch (f.st) {
    case 'hero': { g = Object.assign(tmp, POSE.hero); const b = sin(time * 1.8 + f.side); g.sp += .02 * b; g.lx += .03 * b; g.rx += .03 * b; rate = 9; break; }
    case 'idle': g = Object.assign(tmp, POSE.stance); { const b = sin(time * 3.4 + f.side * 2); g.sp -= .035 * b; g.lz += .05 * b; g.rz += .05 * b; g.az += .03 * b; g.ak -= .05 * b; g.bk -= .05 * b; } rate = 14; break;
    case 'walk': {
      // Small-scale motion matching: enter the stride at the frame closest to where the legs already are
      if (rig.lastSt !== 'walk' || rig.lastDir !== f.dir) { let best = 9e9; for (let i = 0; i < 24; i++) { const w = i / 24 * PI * 2, q = walkPose(Object.assign(tmp, POSE.stance), w, f.dir), p = rig.p, e = (q.az - p.az) ** 2 + (q.bz - p.bz) ** 2 + (q.ak - p.ak) ** 2 * .5 + (q.bk - p.bk) ** 2 * .5; if (e < best) { best = e; rig.phase = w; } } rig.lastDir = f.dir; }
      g = walkPose(Object.assign(tmp, POSE.stance), rig.phase + f.t * .2 * f.dir * (f.slow ? .5 : 1), f.dir); rate = 22; break; }
    case 'crouch': g = POSE.crouch; rate = 20; break;
    case 'block': g = f.low ? POSE.cblock : POSE.block; rate = 30; break;
    case 'bstun': g = Object.assign(tmp, f.low ? POSE.cblock : POSE.block); g.lean += .22 * max(0, 1 - f.t / 10); rate = 34; break;
    case 'jump': g = f.vy > -120 ? POSE.jump : POSE.stance; break;
    case 'atk': { const m = moveOf(d, f.mv), q = SEQ[f.mv]; if (f.t < m.s - 2) { g = POSE[q[0]]; rate = 30; } else if (f.t < m.s + m.a + (m.air ? 40 : 4)) { g = POSE[q[1]]; rate = 58; if (f.mv === 'spin') { g = Object.assign(tmp, g); g.yaw = .8 - (f.t - m.s) * .62; rig.p.yaw = g.yaw; } } else { rate = 13; if (f.mv === 'spin' && abs(rig.p.yaw) > 4) rig.p.yaw = rig.p.yaw % (PI * 2); } break; }
    case 'sa': { const T = f.t; if (T < 48) { const k = min(4, T / 9 | 0); g = POSE[COMBO[k][T % 9 < 4 ? 0 : 1]]; rate = 60; } else if (T < 71) { g = T < 66 ? POSE.power : POSE.smashA; rate = 22; } else if (T < 92) { g = POSE.smash; rate = 60; } break; }
    case 'sv': g = f.stun % 2 ? POSE.hitHi : POSE.hitMid; if (f.t > 14) g = POSE.lose; rate = 34; break;
    case 'hit': g = f.low ? POSE.crouch : f.high ? POSE.hitHi : POSE.hitMid; if (f.t > f.stun - 7) g = POSE.stance; rate = f.t < 6 ? 50 : 14; break;
    case 'fall': g = POSE.fall; rate = 20; break; case 'down': g = POSE.down; rate = 22; break; case 'getup': g = f.t < 11 ? POSE.up1 : POSE.stance; rate = 15; break;
    case 'win': { const k = rig.look.pose; g = POSE[k] || POSE.win; rate = 9; if (k === 'dance') { g = POSE[f.t % 40 < 20 ? 'dance1' : 'dance2']; rate = 13; } if (k === 'clap') { g = Object.assign(tmp, POSE.clap); const o = f.t % 44 < 9 ? 0 : .35; g.lx += o; g.rx += o; rate = 22; } if (k === 'flex') { g = Object.assign(tmp, POSE.flex); g.lz = g.rz = 0; g.flex = 1; } break; }
    case 'lose': g = POSE.lose; rate = 8; break;
  }
  // Butt Slam: same timing and damage as any super, different show. Turn round, five bumps, jump, sit on the rival.
  let turn = 0, lift = 0;
  if (f.st === 'sa' && rig.c.sup === 'butt') { const T = f.t; turn = T < 90 ? 1 : 0; if (T < 48) { g = POSE[T % 9 > 1 && T % 9 < 6 ? 'buttA' : 'butt']; rate = 46; } else if (T < 57) { g = POSE.buttA; rate = 24; } else if (T < 81) { g = POSE.sit; rate = 20; const q = min(1, (T - 57) / 17); lift = T < 74 ? sin(q * PI * .72) * 1.15 : .89 * (1 - (T - 74) / 7); } else { g = T < 90 ? POSE.buttA : POSE.stance; rate = 16; } }
  // Mega Slap: five slaps, forehand and backhand, then a spin with a giant open hand (see Body.slap)
  // Big Scream: five shouts, a deep breath, and one so loud that the head grows. The rival covers both ears.
  let shout = 0, big = 0;
  if (f.st === 'sa' && rig.c.sup === 'yell') { const T = f.t, on = !(T % 9 > 1 && T % 9 < 5); if (T < 48) { g = POSE[on ? 'yell' : 'yellA']; rate = 40; shout = on ? .8 : .15; } else if (T < 68) { g = POSE.yellW; rate = 12; shout = .2; big = -.06; } else if (T < 94) { g = Object.assign(tmp, POSE.yellH); g.hd += sin(T * 2.3) * .05; rate = 40; shout = 1; big = .6; } else { g = POSE.stance; rate = 14; } }
  if (rig.heldBy === 'yell' && rig.held < 74) { const T = rig.held; g = Object.assign(tmp, POSE[T % 9 > 1 && T % 9 < 5 || T > 50 ? 'earsA' : 'ears']); g.lean += sin(T * 2.6) * .03; rate = 30; }
  rig.shout(shout, big, dt);
  // Mind Blast: barely moves, while the rival is shaken, lifted and thrown by thought alone
  const mind = f.st === 'sa' && rig.c.sup === 'mind' && f.t < 96;
  if (mind) { const T = f.t, push = T < 48 ? !(T % 9 > 1 && T % 9 < 6) : T > 70 && T < 80; g = Object.assign(tmp, POSE[push ? 'mindP' : 'mind']); if (T > 48 && T < 74) { const q = (T - 48) / 26; g.hd += sin(T * 2.7) * .035 * q; g.sp += .1 * q; } rate = push ? 34 : 18; }
  rig.think(mind);
  if (rig.heldBy === 'mind' && rig.held < 74) { const T = rig.held; g = Object.assign(tmp, POSE[T % 9 > 1 && T % 9 < 6 ? 'floatA' : 'floatB']); g.lean += sin(T * 2.2) * .05; rate = 26; lift = (T < 48 ? .22 * T / 48 : .22 + .75 * sin((T - 48) / 26 * PI / 2)) + .03 * sin(T * .5); }
  // Comet Kick: low and high kicks, three steps back, a full turn in the air and a long kick, flat as an arrow
  let whirl = null;
  if (f.st === 'sa' && rig.c.sup === 'fly') { const T = f.t; if (T < 48) { const up = (T / 9 | 0) % 2; g = POSE[T % 9 > 1 && T % 9 < 6 ? 'kickA' : up ? 'flyHi' : 'flyLo']; rate = 46; } else if (T < 57) { g = POSE.flyW; rate = 24; } else if (T < 86) { const q = (T - 57) / 17; g = T < 67 ? POSE.flyT : T < 79 ? POSE.flyK : POSE.crouch; rate = T < 67 ? 26 : 40; whirl = T < 68 ? (T - 57) / 11 * 2 : 0; lift = T < 74 ? 1.02 * sin(min(1, q * 1.5) * PI / 2) - .12 * max(0, q - .67) * 3 : .9 * (1 - ((T - 74) / 12) ** 2); } else { g = T < 96 ? POSE.crouch : POSE.stance; rate = 18; } }
  // Code Crash: the laptop comes out, the fingers fly, and Enter sends it all at once
  const code = f.st === 'sa' && rig.c.sup === 'code' && f.t < 94;
  if (code) { const T = f.t; if (T < 62) { g = Object.assign(tmp, POSE.code); g.lz += .1 * sin(T * 1.9); g.rz += .1 * sin(T * 2.3 + 2); g.lx += .08 * sin(T * 1.1); g.rx += .08 * sin(T * 1.3); g.hd += .05 * sin(T * .9); rate = 44; } else { g = T < 72 ? POSE.codeU : POSE.codeE; rate = T < 72 ? 24 : 60; } }
  rig.type(code, f.t, dt);
  if (rig.heldBy === 'code' && rig.held < 74) { const T = rig.held; g = Object.assign(tmp, POSE[T % 9 > 1 && T % 9 < 6 ? 'hitHi' : 'hitMid']); g.ox = (T % 3 - 1) * (T > 48 ? .07 : .035); g.lean += sin(T * 3.1) * .06; rate = 60; }
  const lock = f.st === 'sa' && rig.c.sup === 'lock', held = rig.heldBy === 'lock' ? rig.held : -1;
  if (lock) { const T = f.t; if (T < 52) { g = POSE[T % 9 > 1 && T % 9 < 6 ? 'lockA' : 'lock']; rate = 34; } else if (T < 72) { g = POSE.lockT; rate = 20; } else { g = T < 92 ? POSE.lockE : POSE.stance; rate = T < 92 ? 40 : 14; } }
  if (held >= 0 && held < 74) { g = Object.assign(tmp, POSE[held % 9 > 1 && held % 9 < 6 && held < 52 ? 'heldA' : 'held']); rate = 30; if (held > 54) { const q = (held - 54) / 20; g.lean = -1.15 - 4.7 * q; g.ox = .16 + .5 * sin(q * PI); lift = 1.25 * sin(q * PI) * (1 - .25 * q); rate = 60; } }
  else if (rig.p.lean < -3) rig.p.lean += PI * 2;
  const slapping = f.st === 'sa' && rig.c.sup === 'slap' && f.t < 92; let spin = null;
  if (f.st === 'sa' && rig.c.sup === 'slap') { const T = f.t; if (T < 48) { const back = (T / 9 | 0) % 2, load = T % 9 > 1 && T % 9 < 6; g = POSE[load ? (back ? 'slapF' : 'slapA') : (back ? 'slapB' : 'slapF')]; rate = 46; } else if (T < 72) { g = POSE.slapW; rate = 20; if (T >= 58) spin = (T - 58) / 14 * 2; } else { g = T < 92 ? POSE.slapH : POSE.stance; rate = T < 92 ? 48 : 14; if (T < 80) spin = 0; } }
  rig.free = slapping || mind || code || (rig.heldBy === 'code' && rig.held < 74) || (rig.heldBy === 'mind' && rig.held < 74) || (rig.heldBy === 'yell' && rig.held < 74) || (f.st === 'sa' && rig.c.sup === 'yell' && f.t < 94) || (lock && f.t < 92) || (held >= 0 && held < 74); if (rig.body) rig.body.slap(slapping, slapping && f.t > 50 ? min(1, (f.t - 50) / 14) : 0);
  // Flying Knee: five knees in the clinch, a step back, and a long leap with the knee in front
  if (f.st === 'sa' && rig.c.sup === 'knee') { const T = f.t; if (T < 48) { g = POSE[T % 9 > 1 && T % 9 < 6 ? 'kneeA' : ((T + 1) / 9 | 0) % 2 ? 'kneeR' : 'kneeL']; rate = 46; } else if (T < 62) { g = POSE.headW; rate = 22; } else if (T < 84) { g = POSE.kneeF; rate = 24; lift = T < 74 ? .85 * sin((T - 62) / 12 * PI * .62) : .79 * (1 - ((T - 74) / 10) ** 2); } else { g = T < 92 ? POSE.crouch : POSE.stance; rate = 18; } }
  // Sky Punch: five punches, a leap out of the screen, and one huge punch on the way down
  if (f.st === 'sa' && rig.c.sup === 'sky') { const T = f.t; if (T < 48) { g = POSE[(T / 9 | 0) % 2 ? (T % 9 > 1 && T % 9 < 6 ? 'jabA' : 'jab') : (T % 9 > 1 && T % 9 < 6 ? 'crossA' : 'cross')]; rate = 50; } else if (T < 53) { g = POSE.upperA; rate = 34; } else if (T < 82) { const q = (T - 53) / 21; g = T < 60 ? POSE.skyUp : T < 70 ? POSE.skyTop : POSE.skyHit; rate = T < 70 ? 20 : 60; lift = T < 74 ? .62 * q + 7.4 * q * (1 - q) * (1 - .25 * q) : .62 * (1 - ((T - 74) / 8) ** 2); } else { g = T < 94 ? POSE.quake : POSE.stance; rate = 20; } }
  // Headbutt: five short ones, a step back, and one flying with the whole body
  if (f.st === 'sa' && rig.c.sup === 'head') { const T = f.t; if (T < 48) { g = POSE[T % 9 > 1 && T % 9 < 6 ? 'headA' : 'head']; rate = 46; } else if (T < 64) { g = POSE.headW; rate = 20; } else if (T < 82) { g = POSE.headF; rate = 30; lift = T < 74 ? 1.12 * sin((T - 64) / 10 * PI / 2) : 1.12 * (1 - ((T - 74) / 8) ** 2); } else { g = T < 92 ? POSE.crouch : POSE.stance; rate = 18; } }
  const tk = 1 - Math.exp(-26 * dt); rig.turn = (rig.turn || 0) + (turn - (rig.turn || 0)) * tk; spin ??= whirl; if (spin !== null) rig.turn = spin; rig.lift = lift; rig.flip.rotation.y = rig.turn * PI;
  rig.lastSt = f.st; rig.toward(g, rate, dt); rig.springs(dt); rig.apply();
  // flex: forearms point up, out of the side-view plane
  const fl = f.st === 'win' && rig.look.pose === 'flex' ? 1 : 0; rig.fx = (rig.fx || 0) + (fl - (rig.fx || 0)) * min(1, dt * 9); rig.h.L.e.rotation.x = rig.fx * 2.0; rig.h.R.e.rotation.x = -rig.fx * 2.0;
}
