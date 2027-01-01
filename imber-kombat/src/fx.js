import * as THREE from 'three';
import { glowTex } from './stage.js';
import { buildWeapon } from './props.js';
// Cinco maneras de mostrar un golpe sin sangre.
export const STYLES = [
  { id: 'chispas', name: 'Sparks', cols: [0xffd27a, 0xff9a3c, 0xfff3cf], shape: 'streak', n: 15, sp: 7, g: 9, life: .5, size: .05, add: 1 },
  { id: 'agua', name: 'Water', cols: [0x9fe4ff, 0x4fb8e8, 0xe6f9ff], shape: 'drop', n: 18, sp: 5.2, g: 15, life: .75, size: .075, add: 0 },
  { id: 'cristal', name: 'Crystal', cols: [0xb9f3ff, 0xc9a6ff, 0xffffff], shape: 'shard', n: 14, sp: 5, g: 12, life: .85, size: .1, add: 0 },
  { id: 'comic', name: 'Comic', cols: [0xffd21f, 0xff4b2b, 0xffffff], shape: 'star', n: 10, sp: 4.6, g: 5, life: .55, size: .12, add: 0 },
  { id: 'papel', name: 'Confetti', cols: [0xffc21a, 0xff4d6d, 0x3ddc97, 0x4da3ff, 0xffffff], shape: 'paper', n: 22, sp: 4.6, g: 3.2, life: 1.5, size: .075, add: 0 },
];
const geo = {
  streak: () => new THREE.BoxGeometry(6, .5, .5), drop: () => new THREE.SphereGeometry(.7, 7, 6),
  shard: () => new THREE.TetrahedronGeometry(1), paper: () => new THREE.PlaneGeometry(1.5, 1),
  star: () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .45 : 1.1, a = i * Math.PI / 5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); },
};
const R = Math.random, MAX = 170;
export class FX {
  constructor(scene) {
    this.scene = scene; this.pool = {}; this.parts = []; this.o = new THREE.Object3D(); this.c = new THREE.Color();
    const add = c => new THREE.SpriteMaterial({ map: glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, fog: false });
    this.flashes = Array.from({ length: 6 }, () => { const s = new THREE.Sprite(add(0xffffff)); s.visible = false; s.t = 9; scene.add(s); return s; }); this.fi = 0;
    const rg = new THREE.RingGeometry(.945, 1, 48); this.rings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; m.t = 9; scene.add(m); return m; }); this.ri = 0;
    this.light = new THREE.PointLight(0xffffff, 0, 7, 1.6); scene.add(this.light);
    this.shotMeshes = [0, 1].map(() => { const g = new THREE.Group(); const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 2), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); const halo = new THREE.Sprite(add(0xffffff)); halo.scale.setScalar(1.5); const tail = new THREE.Mesh(new THREE.ConeGeometry(.19, 1.1, 14, 1, true), new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g.add(core, halo, tail); g.core = core; g.halo = halo; g.tail = tail; g.visible = false; scene.add(g); return g; });
    // bits of code for Code Crash
    this.glyphs = ['{ }', '01', '</>', '&&', '#!', '++', '( )', ';'].flatMap(t => [0, 1].map(() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.font = 'bold 46px monospace'; g.textAlign = 'center'; g.fillStyle = '#7dffb0'; g.shadowColor = '#00ff6a'; g.shadowBlur = 10; g.fillText(t, 64, 47); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, depthTest: false, fog: false })); s.visible = false; scene.add(s); return s; })); this.gi = 0;
    // power up: a column of energy per fighter
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 46; i++) { const x = R() * 128, w = 3 + R() * 9, h = 40 + R() * 80, q = g.createLinearGradient(0, 128, 0, 128 - h); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; for (const o of [-128, 0, 128]) { g.beginPath(); g.moveTo(x - w + o, 128); g.quadraticCurveTo(x + o, 128 - h * .5, x + o, 128 - h); g.quadraticCurveTo(x + o, 128 - h * .5, x + w + o, 128); g.fill(); } }
    this.auras = [0, 1].map(() => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2; const m = new THREE.Mesh(new THREE.CylinderGeometry(.75, .42, 2.3, 28, 1, true), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; scene.add(m); return m; });
    this.setStyle(0);
  }
  aura(i, x, y, color, power, time) { const m = this.auras[i]; m.material.opacity += (power - m.material.opacity) * .18; m.visible = m.material.opacity > .02; if (!m.visible) return; m.position.set(x, y + 1.12 + Math.sin(time * 31) * .03, 0); m.scale.set(1 + Math.sin(time * 23) * .05, 1 + Math.sin(time * 17) * .09, 1); m.material.map.offset.x = time * .9; m.material.color.set(color); }
  styleOf(id) { return Math.max(0, STYLES.findIndex(s => s.id === id)); }
  shock(x, y, color, size = 1) { this.ring(x, y, .9 * size, color); this.ring(x, .03, 2.2 * size, color, 1); this.dust(x - .6, 5); this.dust(x + .6, 5); }
  setStyle(i) {
    const s = this.style = STYLES[i];
    if (!this.pool[s.id]) {
      const m = s.shape === 'shard' ? new THREE.MeshStandardMaterial({ roughness: .08, metalness: .3, emissive: 0x4a6f88, emissiveIntensity: .7, flatShading: true }) : new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, ...(s.add ? { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false } : {}) });
      const im = new THREE.InstancedMesh(geo[s.shape](), m, MAX); im.frustumCulled = false; im.count = 0; im.setColorAt(0, this.c.set(0xffffff)); this.scene.add(im); this.pool[s.id] = im;
    }
    for (const k in this.pool) this.pool[k].visible = k === s.id; this.parts = [];
  }
  burst(x, y, dir, power, tint) {
    const s = this.style, n = Math.round(s.n * (.5 + power * .42));
    for (let i = 0; i < n && this.parts.length < MAX; i++) {
      const a = (R() - .5) * 2.5, v = s.sp * (.35 + R() * .9) * (.75 + power * .14);
      this.parts.push({ x, y, z: .25 + R() * .2, vx: Math.cos(a) * v * dir * (R() < .2 ? -.6 : 1), vy: Math.sin(a) * v + 1.6, vz: (R() - .5) * v * .8, t: 0, life: s.life * (.6 + R() * .7), s: s.size * (.6 + R() * .8), rx: R() * 6, rz: R() * 6, w: (R() - .5) * 18, c: tint && i % 3 === 0 ? tint : s.cols[i % s.cols.length] });
    }
    this.flash(x, y, .9 + power * .5, tint || s.cols[0], .1 + power * .025);
    if (power >= 2) this.ring(x, y, .35 + power * .24, s.cols[0]);
  }
  flash(x, y, size, color, life = .14) { const f = this.flashes[this.fi++ % 6]; f.position.set(x, y, .5); f.material.color.set(color); f.size = size; f.life = life; f.t = 0; f.visible = true; this.light.position.set(x, y, 1.2); this.light.color.set(color); this.light.intensity = size * 4.5; }
  glyph(x, y, tx, ty, size, life = .22) { const s = this.glyphs[this.gi = (this.gi + 5) % 16]; Object.assign(s, { t: 0, life, a: [x, y], b: [tx, ty] }); s.scale.set(size * 2, size, 1); s.position.set(x, y, .45); s.visible = true; }
  ring(x, y, size, color, flat) { const r = this.rings[this.ri++ % 6]; r.position.set(x, y, flat ? 0 : .4); r.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0); r.material.color.set(color); r.size = size; r.t = 0; r.visible = true; }
  dust(x, n = 6) { if (this.style.shape) for (let i = 0; i < n && this.parts.length < MAX; i++) this.parts.push({ x: x + (R() - .5) * .5, y: .05, z: R() * .6 - .2, vx: (R() - .5) * 4, vy: 1 + R() * 2.2, vz: (R() - .5) * 2, t: 0, life: .35, s: this.style.size * .5, rx: 0, rz: R() * 6, w: 5, c: 0xbfe2ee }); }
  update(dt, shots, chars) {
    const s = this.style, im = this.pool[s.id], o = this.o; let k = 0;
    this.parts = this.parts.filter(p => (p.t += dt) < p.life);
    for (const p of this.parts) {
      p.vy -= s.g * dt; if (s.id === 'papel') { p.vx *= 1 - 2.4 * dt; p.vz *= 1 - 2.4 * dt; p.vy = Math.max(p.vy, -1.5); }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .03) { p.y = .03; p.vy *= -.35; p.vx *= .6; }
      o.position.set(p.x, p.y, p.z); const q = 1 - p.t / p.life;
      if (s.shape === 'streak') { o.rotation.set(0, 0, Math.atan2(p.vy, p.vx)); o.scale.set(p.s * q, p.s * .5 * q, p.s * .5); }
      else if (s.shape === 'drop') { o.rotation.set(0, 0, Math.atan2(p.vy, p.vx)); o.scale.set(p.s * 1.5 * Math.min(1, q * 2), p.s * .75 * Math.min(1, q * 2), p.s * .75); }
      else { p.rx += p.w * dt; p.rz += p.w * .6 * dt; o.rotation.set(s.shape === 'star' ? 0 : p.rx, 0, p.rz); o.scale.setScalar(p.s * Math.min(1, q * 2.5)); }
      o.updateMatrix(); im.setMatrixAt(k, o.matrix); im.setColorAt(k, this.c.set(p.c)); k++;
    }
    im.count = k; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    for (const f of this.flashes) if (f.visible) { f.t += dt; const q = 1 - f.t / f.life; if (q <= 0) f.visible = false; else { f.scale.setScalar(f.size * (1.6 - q * .6)); f.material.opacity = q; } }
    for (const s of this.glyphs) if (s.visible) { s.t += dt; const q = s.t / s.life; if (q >= 1) s.visible = false; else { s.position.x = s.a[0] + (s.b[0] - s.a[0]) * q; s.position.y = s.a[1] + (s.b[1] - s.a[1]) * q + .25 * Math.sin(q * Math.PI); s.material.opacity = Math.min(1, (1 - q) * 3); } }
    for (const r of this.rings) if (r.visible) { r.t += dt; const q = r.t / .32; if (q >= 1) r.visible = false; else { r.scale.setScalar(r.size * (.25 + Math.sqrt(q))); r.material.opacity = (1 - q) * .6; } }
    this.light.intensity *= Math.exp(-dt * 14);
    this.shotMeshes.forEach((g, i) => { const q = shots.find(z => z.o === i); g.visible = !!q; if (!q) return; const d = Math.sign(q.v), c = chars[i].glow, low = q.k === 'quake', flop = q.k === 'flop'; g.flop ??= (() => { const w = buildWeapon('flop'); w.scale.setScalar(1.5); g.add(w); return w; })(); g.flop.visible = flop; g.core.visible = !low && !flop; g.tail.visible = !flop; g.halo.scale.setScalar(low ? 2.2 : flop ? .8 : 1.5); if (flop) g.flop.rotation.z = -q.t * .55 * d; if (low && q.t % 5 === 0) this.dust(q.x / 1000, 2); g.position.set(q.x / 1000, q.y / 1000, .1); g.core.scale.setScalar(1 + Math.sin(q.t * .9) * .12); g.halo.material.color.set(c); g.tail.material.color.set(c); g.tail.rotation.z = d > 0 ? Math.PI / 2 : -Math.PI / 2; g.tail.position.x = -d * .5; });
  }
}
