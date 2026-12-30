import * as THREE from 'three';
import { POSE, KEYS } from './poses.js';
const { sin, cos, PI } = Math;

// Extremidad torneada: radios a lo largo del largo, colgando hacia abajo.
function limb(len, radii, mat, seg = 12) {
  const pts = [new THREE.Vector2(0, 0)];
  radii.forEach((r, i) => pts.push(new THREE.Vector2(r, len * i / (radii.length - 1))));
  pts.push(new THREE.Vector2(0, len));
  const g = new THREE.LatheGeometry(pts, seg); g.scale(1, -1, 1);
  // al espejar en Y se invierten las caras
  const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals();
  return mesh(g, mat);
}
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o; };
const ball = (r, m, sx = 1, sy = 1, sz = 1) => { const o = mesh(new THREE.SphereGeometry(r, 16, 12), m); o.scale.set(sx, sy, sz); return o; };
const node = (p, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); return o; };

export class Rig {
  constructor(c) {
    const H = c.height / 180, W = Math.cbrt(c.weight / (76 * H)) ** 1.6; // ancho según peso
    this.H = H; this.c = c;
    const std = (color, rough, metal = 0, extra) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
    const skin = std(c.skin, .5), cloth = std(c.main, .72), dark = std(c.dark, .62, .1), metal = std(0x8f8a84, .3, .9);
    const glow = this.glow = new THREE.MeshStandardMaterial({ color: 0x080808, emissive: c.glow, emissiveIntensity: 2.2 });
    this.mats = [skin, cloth, dark, metal];
    this.root = new THREE.Group(); this.flip = node(this.root);
    const h = this.h = {}; h.pz = node(this.flip); h.py = node(h.pz);
    const hw = .105 * W * H, sw = .215 * W * H, TH = .45 * H, SH = .43 * H, SP = .2 * H, CH = .31 * H, UA = .3 * H, FA = .27 * H;
    this.len = { TH, SH };
    // cadera y cinturón
    const hip = ball(.165 * H, cloth, .85 * W, .72, 1.02 * W); h.py.add(hip);
    const belt = mesh(new THREE.CylinderGeometry(.148 * H * W, .16 * H * W, .075 * H, 18), dark); belt.position.y = .085 * H; h.py.add(belt);
    const buckle = mesh(new THREE.BoxGeometry(.03, .075, .1), metal); buckle.position.set(.15 * H * W, .085 * H, 0); h.py.add(buckle);
    // faldones que se mueven solos
    this.flaps = [1, -1].map(s => {
      const g = new THREE.PlaneGeometry(.2 * H * W, .42 * H, 3, 5); g.translate(0, -.21 * H, 0); g.rotateY(PI / 2);
      const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { const t = -pos.getY(i) / (.42 * H); pos.setZ(i, pos.getZ(i) * (1 - t * .35)); }
      const m = mesh(g, std(c.main, .8, 0, { side: THREE.DoubleSide })); const n = node(h.py, s * .15 * H * W, .06 * H, 0); n.add(m);
      const line = mesh(new THREE.BoxGeometry(.012, .3 * H, .014), glow); line.position.set(s * .01, -.17 * H, 0); line.castShadow = false; n.add(line); n.s = s; return n;
    });
    // torso
    h.sz = node(h.pz, 0, .06 * H, 0); h.sy = node(h.sz);
    const ab = mesh(new THREE.CylinderGeometry(.15 * H * W, .135 * H * W, SP + .06, 18), skin); ab.scale.x = .8; ab.position.y = SP / 2; h.sy.add(ab);
    const chest = ball(.2 * H, cloth, .86 * W, .95, 1.12 * W); chest.position.y = SP + CH * .42; h.sy.add(chest);
    for (const s of [1, -1]) { const p = ball(.105 * H, cloth, .62 * W, .8, 1.02 * W); p.position.set(.125 * H * W, SP + CH * .5, s * .088 * H * W); h.sy.add(p); }
    const strap = mesh(new THREE.TorusGeometry(.215 * H * W, .022 * H, 8, 28), dark); strap.scale.set(1, 1.12, .84); strap.rotation.set(.55, PI / 2, 0); strap.position.y = SP + CH * .4; h.sy.add(strap);
    const gem = mesh(new THREE.OctahedronGeometry(.042 * H), glow); gem.position.set(.2 * H * W, SP + CH * .48, 0); h.sy.add(gem);
    // cabeza sin cara: acá va a ir la de cada amigo
    const neck = mesh(new THREE.CylinderGeometry(.055 * H, .075 * H * W, .12 * H, 12), skin); neck.position.y = SP + CH + .015; h.sy.add(neck);
    h.hd = node(h.sz, 0, SP + CH + .06 * H, 0); h.hy = node(h.hd);
    const head = ball(.112 * H, skin, .95, 1.2, .86); head.position.set(.012, .12 * H, 0); h.hy.add(head);
    const mask = ball(.116 * H, dark, .97, .72, .88); mask.position.set(.02, .072 * H, 0); h.hy.add(mask);
    const hood = mesh(new THREE.SphereGeometry(.124 * H, 18, 12, 0, PI * 2, 0, PI * .42), cloth); hood.scale.set(.98, 1.16, .92); hood.rotation.z = .22; hood.position.set(-.004, .128 * H, 0); h.hy.add(hood);
    const eye = mesh(new THREE.BoxGeometry(.02, .017 * H, .115 * H), glow); eye.position.set(.108 * H, .146 * H, 0); eye.castShadow = false; h.hy.add(eye);
    this.tails = [0, 1].map(i => { const n = node(h.hy, -.1 * H, .16 * H, (i - .5) * .04); const g = new THREE.PlaneGeometry(.34 * H, .045 * H, 6, 1); g.translate(-.17 * H, 0, 0); const m = mesh(g, std(c.main, .8, 0, { side: THREE.DoubleSide })); n.add(m); n.g = g; n.i = i; n.base = g.attributes.position.array.slice(); return n; });
    // brazos
    const arm = s => {
      const j = node(h.sy, 0, SP + CH * .68, s * sw); j.rotation.order = 'YXZ';
      j.add(limb(UA, [.062, .078, .068, .05].map(r => r * H * W), skin));
      const pad = mesh(new THREE.SphereGeometry(.105 * H * W, 16, 10, 0, PI * 2, 0, PI * .55), dark); pad.scale.set(1, .85, 1.05); pad.position.y = .015; j.add(pad);
      const rim = mesh(new THREE.TorusGeometry(.1 * H * W, .009, 6, 20), metal); rim.rotation.x = PI / 2; rim.position.y = 0; j.add(rim);
      const e = node(j, 0, -UA, 0); e.add(ball(.05 * H * W, skin));
      e.add(limb(FA, [.05, .06, .048, .038].map(r => r * H * W), skin));
      const br = limb(FA * .62, [.066, .068, .058, .052].map(r => r * H * W), dark); br.position.y = -FA * .3; e.add(br);
      const gl = mesh(new THREE.BoxGeometry(.012, FA * .4, .016), glow); gl.position.set(.066 * H * W, -FA * .58, 0); gl.castShadow = false; e.add(gl);
      const fist = ball(.062 * H * W, dark, 1, 1.12, .85); fist.position.y = -FA - .045 * H; e.add(fist);
      return { j, e, tip: node(e, 0, -FA - .06 * H, 0) };
    };
    // piernas
    const leg = s => {
      const j = node(h.py, 0, -.03 * H, s * hw); j.rotation.order = 'YXZ';
      j.add(limb(TH, [.1, .108, .092, .066].map(r => r * H * W), cloth));
      const k = node(j, 0, -TH, 0); const kp = ball(.072 * H * W, dark, .95, 1.1, .9); k.add(kp);
      k.add(limb(SH, [.064, .076, .058, .044].map(r => r * H * W), dark));
      for (const y of [.35, .52, .69]) { const b = mesh(new THREE.TorusGeometry((.076 - y * .03) * H * W, .007, 5, 16), metal); b.rotation.x = PI / 2; b.position.y = -SH * y; b.castShadow = false; k.add(b); }
      const f = node(k, 0, -SH, 0); const foot = ball(.058 * H, dark, 2.05, .8, .95); foot.position.set(.055 * H, -.018 * H, 0); f.add(foot);
      return { j, k, f, toe: node(f, .15 * H, -.06 * H, 0), heel: node(f, -.05 * H, -.06 * H, 0) };
    };
    h.L = arm(-1); h.R = arm(1); h.A = leg(-1); h.B = leg(1);
    this.probe = [[h.A.toe, 0], [h.A.heel, 0], [h.B.toe, 0], [h.B.heel, 0], [h.hy, .06], [h.pz, .15 * H * W], [h.sy, .15 * H * W], [h.L.tip, .06], [h.R.tip, .06], [h.A.k, .07], [h.B.k, .07], [h.L.e, .05], [h.R.e, .05]];
    this.p = { ...POSE.stance }; this.goal = { ...POSE.stance }; this.v = new THREE.Vector3(); this.sway = 0; this.flash = 0; this.time = Math.random() * 9;
    this.apply();
  }
  // mezcla hacia la pose pedida; rate alto = golpe seco
  toward(goal, rate, dt) {
    const k = 1 - Math.exp(-rate * dt), p = this.p;
    for (const n of KEYS) {
      if (n === 'af' || n === 'bf') { p[n] = goal[n]; continue; }
      p[n] += (goal[n] - p[n]) * k;
    }
  }
  apply() {
    const h = this.h, p = this.p, y = p.yaw, c = y + p.sy;
    h.pz.rotation.z = p.lean; h.py.rotation.y = y; h.sz.rotation.z = p.sp; h.sy.rotation.y = c;
    h.hd.rotation.z = p.hd; h.hy.rotation.y = y * .35;
    const A = (a, z, x, e, s) => { a.j.rotation.set(-s * x, -c, z); a.e.rotation.z = e; };
    A(h.L, p.lz, p.lx, p.le, -1); A(h.R, p.rz, p.rx, p.re, 1);
    const G = (l, z, x, k, f, s) => { l.j.rotation.set(-s * x, -y, z); l.k.rotation.z = k; const flat = -(p.lean + z + k); this['f' + s] = (this['f' + s] ?? 0) + ((f === null ? Math.max(-.9, Math.min(.9, flat)) : f - .9) - (this['f' + s] ?? 0)) * .5; l.f.rotation.z = this['f' + s]; };
    G(h.A, p.az, p.ax, p.ak, p.af, -1); G(h.B, p.bz, p.bx, p.bk, p.bf, 1);
  }
  ground(y) {
    this.flip.position.y = 0; this.root.updateMatrixWorld(true);
    let m = 9; for (const [o, r] of this.probe) { m = Math.min(m, this.v.setFromMatrixPosition(o.matrixWorld).y - this.root.position.y - r); }
    this.flip.position.y = y - m; this.root.updateMatrixWorld(true);
  }
  secondary(dt, vx, face) {
    this.time += dt; this.sway += ((-vx * face * .06) - this.sway) * Math.min(1, dt * 9); const lean = this.p.lean;
    for (const n of this.flaps) n.rotation.z = Math.max(-1.1, Math.min(1.1, -lean * .8 + this.sway + (n.s > 0 ? Math.max(0, this.p.az * .55) : Math.min(0, this.p.bz * .5)) + sin(this.time * 2.2 + n.s) * .05));
    for (const t of this.tails) { const a = t.g.attributes.position; for (let i = 0; i < a.count; i++) { const x = -t.base[i * 3], q = x / .34; a.setY(i, t.base[i * 3 + 1] - q * q * .16 + sin(this.time * 7 - x * 16 + t.i) * .035 * q - this.sway * 0); a.setZ(i, t.base[i * 3 + 2] + sin(this.time * 5 - x * 12 + t.i * 2) * .03 * q); } a.needsUpdate = true; t.rotation.z = -lean + this.sway * -.8 + .1; }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 9);
    for (const m of this.mats) { m.emissive.setHex(this.flashColor ?? 0xffffff); m.emissiveIntensity = this.flash * .3; }
  }
  worldOf(n, v) { return v.setFromMatrixPosition(n.matrixWorld); }
}

// Traduce el estado de las reglas a una pose y una velocidad de mezcla.
const SEQ = { jab: ['jabA', 'jab'], cross: ['crossA', 'cross'], hook: ['hookA', 'hook'], kick: ['kickA', 'kick'], round: ['roundA', 'round'], upper: ['upperA', 'upper'], sweep: ['sweepA', 'sweep'], airP: ['jump', 'airP'], airK: ['jump', 'airK'], grab: ['grabA', 'grab'], bolt: ['boltA', 'bolt'], rush: ['rushA', 'rush'], super: ['charge', 'rush'] };
const COMBO = [['crossA', 'cross'], ['hookA', 'hook'], ['kickA', 'kick'], ['crossA', 'cross'], ['roundA', 'round']];
const tmp = {};
export function animate(rig, f, S, M, dt, time) {
  let g = POSE.stance, rate = 16;
  switch (f.st) {
    case 'idle': g = Object.assign(tmp, POSE.stance); { const b = sin(time * 3.4 + f.side * 2); g.sp -= .035 * b; g.lz += .05 * b; g.rz += .05 * b; g.az += .03 * b; g.ak -= .05 * b; g.bk -= .05 * b; } rate = 14; break;
    case 'walk': { g = Object.assign(tmp, POSE.stance); const w = f.t * .2 * f.dir, s = sin(w), c = cos(w); g.az = .3 + .5 * s; g.ak = -.45 - .5 * Math.max(0, c); g.bz = -.1 - .5 * s; g.bk = -.5 - .5 * Math.max(0, -c); g.lean = -.12 - .06 * f.dir; g.rz += .12 * s; g.lz -= .12 * s; rate = 22; break; }
    case 'crouch': g = POSE.crouch; rate = 20; break;
    case 'block': g = f.low ? POSE.cblock : POSE.block; rate = 30; break;
    case 'bstun': g = Object.assign(tmp, f.low ? POSE.cblock : POSE.block); g.lean += .22 * Math.max(0, 1 - f.t / 10); rate = 34; break;
    case 'jump': g = f.vy > -120 ? POSE.jump : POSE.stance; if (f.dir > 0 && f.t > 6 && f.t < 34) { g = POSE.jump; } rate = 16; break;
    case 'atk': { const m = M[f.mv], q = SEQ[f.mv]; if (f.t < m.s - 2) { g = POSE[q[0]]; rate = 30; } else if (f.t < m.s + m.a + (m.air ? 40 : 4)) { g = POSE[q[1]]; rate = 58; } else { rate = 13; } break; }
    case 'sa': { const T = f.t; if (T < 48) { const k = Math.min(4, Math.floor(T / 9)), ph = T % 9; const q = COMBO[k]; g = POSE[q[ph < 4 ? 0 : 1]]; rate = 60; } else if (T < 71) { g = T < 66 ? POSE.charge : POSE.smashA; rate = 22; } else if (T < 92) { g = POSE.smash; rate = 60; } break; }
    case 'sv': g = f.stun % 2 ? POSE.hitHi : POSE.hitMid; if (f.t > 14) g = POSE.lose; rate = 34; break;
    case 'hit': g = f.low ? POSE.crouch : f.high ? POSE.hitHi : POSE.hitMid; if (f.t > f.stun - 7) g = POSE.stance; rate = f.t < 6 ? 50 : 14; break;
    case 'fall': g = POSE.fall; rate = 20; break;
    case 'down': g = POSE.down; rate = 22; break;
    case 'getup': g = f.t < 11 ? POSE.up1 : POSE.stance; rate = 15; break;
    case 'win': g = POSE.win; rate = 9; break;
    case 'lose': g = POSE.lose; rate = 8; break;
  }
  rig.toward(g, rate, dt); rig.apply();
}
