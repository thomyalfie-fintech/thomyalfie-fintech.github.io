import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { measure, dress } from './tailor.js';
import { smooth } from './smooth.js';
import { FILES } from './files.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
// A friend's own 3D model, driven by the same joints as the placeholder fighters.
// The rig keeps the maths (poses, springs, contact); here its rotations are copied onto the model's skeleton.
const Q = THREE.Quaternion, V = THREE.Vector3, DOWN = new V(0, -1, 0), YAW = new Q().setFromAxisAngle(new V(0, 1, 0), Math.PI / 2);
const MODELS = {}, LONG = { yair: .62 }, PUFF = { roi: .022 }, TEMPLE = { Left: [[.937, -.276, .213], [-.436, .899, -.027], [-.932, .341, .12]], Right: [[-.967, -.084, .24], [.579, .809, -.101], [.932, .341, .12]] }; // LONG: market shorts reach this far down the thigh, to cover longer shorts underneath
export function hasModel(c) {
  const m = MODELS[c.id], k = c.height / (c.mh || c.height); if (!m || k === 1) return m;
  return { ...m, k, dim: Object.fromEntries(Object.entries(m.dim).map(([n, v]) => [n, v * k])), head: { s: m.head.s.map(v => v * k), p: m.head.p.map(v => v * k) } };
}
// Only the fighters on screen are kept in memory: all ten at once is more than an iPhone allows (its textures turn black).
const busy = {}; let used = [];
export const loaded = id => !!MODELS[id];
export function need(ids) { return Promise.all(ids.map(id => MODELS[id] || !FILES[id] ? null : busy[id] ||= load(id).catch(() => new Promise(r => setTimeout(r, 1200)).then(() => load(id))).catch(e => console.warn('model', id, e.message)).finally(() => delete busy[id]))); }
export function trim(keep) { // frees the models seen longest ago, beyond four
  used = [...new Set([...keep, ...used])].filter(loaded); for (const id of used.splice(Math.max(4, keep.length))) { const seen = new Set(); MODELS[id].scene.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); o.skeleton?.dispose(); for (const m of [o.material].flat()) { for (const k in m) if (m[k]?.isTexture && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); m[k].source?.data?.close?.(); } m.dispose(); } }); delete MODELS[id]; }
}
async function load(id) {
    const { scene } = await new GLTFLoader().loadAsync(`fighters/${id}.glb?v=${FILES[id]}`); scene.updateMatrixWorld(true);
    scene.traverse(o => { if (o.isMesh && o.name !== 'slot_hair') { const g = smooth(o.geometry); if (g !== o.geometry) { o.geometry.dispose(); o.geometry = g; } } });
    const b = {}, pos = {}, bind = {}; scene.traverse(o => { if (o.isBone) { b[o.name] = o; pos[o.name] = o.getWorldPosition(new V()); bind[o.name] = o.getWorldQuaternion(new Q()); } });
    const seg = (x, y) => pos[x].distanceTo(pos[y]), rest = {};
    for (const n in b) rest[n] = YAW.clone().multiply(bind[n]);
    // limbs: the T-pose is folded so that arms and legs hang straight down, which is the rig's zero pose
    for (const s of ['Left', 'Right']) for (const [n, to] of [['Arm', 'ForeArm'], ['ForeArm', 'Hand'], ['UpLeg', 'Leg'], ['Leg', 'Foot']]) { const d = pos[s + to].clone().sub(pos[s + n]).normalize().applyQuaternion(YAW); rest[s + n] = new Q().setFromUnitVectors(d, DOWN).multiply(rest[s + n]); }
    // a loose T-shirt over wide shorts: its hem is let out a little, so that the shorts never poke through
    if (PUFF[id]) scene.traverse(o => { if (o.name !== 'slot_top') return; const p = o.geometry.attributes.position, n = o.geometry.attributes.normal; let y0 = 9; for (let i = 0; i < p.count; i++) y0 = Math.min(y0, p.getY(i)); for (let i = 0; i < p.count; i++) { const k = PUFF[id] * Math.min(1, Math.max(0, (y0 + .24 - p.getY(i)) / .08)); if (k) p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i), p.getZ(i) + n.getZ(i) * k); } });
    // Mind Blast: where arms, forearms and hands point (chest space) so that both index fingers touch the temples
    const aim = {}; for (const [s, k] of [['Left', 1], ['Right', -1]]) ['Arm', 'ForeArm', 'Hand'].forEach((n, i) => { const d0 = (i < 2 ? pos[s + ['ForeArm', 'Hand'][i]].clone().sub(pos[s + n]) : pos[s + 'Hand'].clone().sub(pos[s + 'ForeArm'])).normalize().applyQuaternion(YAW), d = new V(...TEMPLE[s][i]).normalize().applyQuaternion(YAW); aim[s + n] = new Q().setFromUnitVectors(d0, d).multiply(YAW).multiply(bind[s + n]); });
    const P = pos;
    const cloth = Object.assign(measure(scene, pos), { long: LONG[id] }), k = cloth.skull, H = P.Head;
    // where the placeholder's skull (used to place hats, hair and glasses) has to go to match this one
    const sx = (k.max.z - k.min.z) / .212, sz = (k.max.x - k.min.x) / .178, sy = (k.max.y - cloth.chin) / .264;
    MODELS[id] = { scene, rest, aim, cloth, head: { s: [sx, sy, sz], p: [(k.max.z + k.min.z) / 2 - H.z + .006 * sx, k.max.y - H.y - .2526 * sy, 0] }, dim: { TH: seg('LeftUpLeg', 'LeftLeg'), SH: seg('LeftLeg', 'LeftFoot'), UA: seg('LeftArm', 'LeftForeArm'), FA: seg('LeftForeArm', 'LeftHand'), hw: (P.LeftUpLeg.x - P.RightUpLeg.x) / 2, hy: P.LeftUpLeg.y - P.Hips.y, sw: (P.LeftArm.x - P.RightArm.x) / 2,
      spine: P.Spine.y - P.Hips.y, arm: P.LeftArm.y - P.Spine.y, head: P.Head.y - P.Spine.y, ankle: P.LeftFoot.y } };
}
const a = new Q(), v = new V();
export class Body {
  constructor(m, look, covered, noSpecs) { // noSpecs: takes off a friend's own glasses under market ones
    this.m = m; this.o = clone(m.scene); this.o.scale.setScalar(m.k || 1); this.b = {}; this.mats = []; this.cut = []; const own = new Map();
    this.o.traverse(o => {
      if (o.isBone) this.b[o.name] = o; if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      if (!own.has(o.material)) { const c = o.material.clone(); own.set(o.material, c); this.mats.push(c); } o.material = own.get(o.material);
      const [kind, slot] = o.name.split('_'); if (slot === 'accessory') { if (noSpecs) o.visible = false; return; } const worn = look[slot] === 'own';
      if (kind === 'slot') o.visible = worn && !(slot === 'hair' && covered); if (kind === 'under') o.visible = !worn;
    });
    let sk; this.o.traverse(o => { if (o.isSkinnedMesh) sk = o.skeleton; }); for (const g of dress(m.cloth, look, sk)) { this.o.add(g); this.mats.push(g.material); this.cut.push(g); }
    // inside a closed shoe only the shin is left, so no toes poke out
    if (!['own', 'barefoot', 'flops'].includes(look.shoes)) this.o.traverse(o => { if (o.name !== 'under_shoes') return; const g = o.geometry, n = new THREE.BufferGeometry(), y = g.attributes.position, ix = [], lim = m.dim.ankle / (m.k || 1); for (const k in g.attributes) n.setAttribute(k, g.attributes[k].clone()); for (let i = 0; i < g.index.count; i += 3) { const t = [0, 1, 2].map(k => g.index.getX(i + k)); if (t.every(q => y.getY(q) > lim - .02)) ix.push(...t); } n.setIndex(ix); o.geometry = n; this.cut.push(o); });
    this.aimK = 0; this.hand0 = { Left: this.b.LeftHand.quaternion.clone(), Right: this.b.RightHand.quaternion.clone() };
    this.w = {}; for (const n in this.b) this.w[n] = new Q();
  }
  dispose() { this.o.traverse(o => o.skeleton?.dispose()); this.cut.forEach(o => o.geometry.dispose()); this.o.removeFromParent(); this.mats.forEach(x => { if (this.cut.some(o => o.material === x)) x.map?.dispose(); }); }
  set(n, q) { const b = this.b[n]; this.w[n].copy(q).multiply(this.m.rest[n]); b.quaternion.copy(this.w[b.parent.name] || a.identity()).invert().multiply(this.w[n]); }
  // open hands for a slap; the slapping one grows for the last hit
  slap(on, big) { if (!on && !this.open) return; this.open = on; this.o.traverse(o => { const i = o.morphTargetDictionary?.fist; if (i !== undefined) o.morphTargetInfluences[i] = on ? 0 : 1; }); this.b.LeftHand.scale.setScalar(1 + big * 1.3); }
  think(on) { this.mind = on; this.o.traverse(o => { const d = o.morphTargetDictionary, m = o.morphTargetInfluences; if (!d) return; if (d.eyes_closed !== undefined) m[d.eyes_closed] = +on; if (d.point !== undefined) { m[d.point] = +on; m[d.fist] = +!on; } }); }
  shout(a, k) { this.o.traverse(o => { const i = o.morphTargetDictionary?.shout; if (i !== undefined) o.morphTargetInfluences[i] = a; }); this.b.Head.scale.setScalar(k); }
  keep(n) { const b = this.b[n]; this.w[n].copy(this.w[b.parent.name]).multiply(b.quaternion); }
  sync(h) {
    this.aimK += ((this.mind && this.m.aim ? 1 : 0) - this.aimK) * .3;
    const hip = h.pz.quaternion.clone().multiply(h.py.quaternion), low = h.pz.quaternion.clone().multiply(h.sz.quaternion), top = low.clone().multiply(h.sy.quaternion), head = low.clone().multiply(h.hd.quaternion).multiply(h.hy.quaternion), t = new Q();
    this.b.Hips.position.set(0, 0, 0); this.set('Hips', hip); this.set('Spine', t.slerpQuaternions(hip, top, .35)); this.set('Spine1', t.slerpQuaternions(hip, top, .7)); this.set('Spine2', top); this.set('Neck', t.slerpQuaternions(top, head, .5)); this.set('Head', head);
    for (const [s, A, L] of [['Left', h.L, h.A], ['Right', h.R, h.B]]) {
      this.keep(s + 'Shoulder'); t.copy(top).multiply(A.j.quaternion); this.set(s + 'Arm', t); t.multiply(A.e.quaternion); this.set(s + 'ForeArm', t); this.keep(s + 'Hand');
      if (this.aimK > .01) for (const n of ['Arm', 'ForeArm', 'Hand']) { const b = this.b[s + n], w = this.w[s + n]; if (n === 'Hand') this.keep(s + n); w.slerp(a.copy(top).multiply(this.m.aim[s + n]), this.aimK); b.quaternion.copy(this.w[b.parent.name]).invert().multiply(w); this.aimed = true; }
      else if (this.aimed && s === 'Right') { this.aimed = false; for (const k of ['Left', 'Right']) this.b[k + 'Hand'].quaternion.copy(this.hand0[k]); }
      t.copy(hip).multiply(L.j.quaternion); this.set(s + 'UpLeg', t); t.multiply(L.k.quaternion); this.set(s + 'Leg', t); t.multiply(L.f.quaternion); this.set(s + 'Foot', t); this.keep(s + 'ToeBase');
    }
    // the spine bends in three places: bring the rig's shoulders and head to where the model really has them
    this.o.updateMatrixWorld(true); const go = (bone, j) => { v.setFromMatrixPosition(this.b[bone].matrixWorld); j.parent.worldToLocal(v); j.position.copy(v); };
    go('LeftArm', h.L.j); go('RightArm', h.R.j); go('Head', h.hd); h.pz.updateMatrixWorld(true);
  }
}
