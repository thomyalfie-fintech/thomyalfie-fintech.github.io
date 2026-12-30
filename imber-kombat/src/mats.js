import * as THREE from 'three';
// PBR surfaces made on the phone: each one is a small height pattern turned into relief + roughness.
const cache = {}, N = 128;
const PAT = {
  cloth: (x, y) => .5 + .5 * Math.sin(x * Math.PI / 2) * Math.sin(y * Math.PI / 2) + Math.random() * .18,
  denim: (x, y) => ((x + y) % 6 < 3 ? .75 : .25) + Math.random() * .3,
  leather: (x, y) => { let v = 0; for (let i = 0; i < 3; i++) v += Math.sin(x * (.21 + i * .19) + Math.sin(y * .17 * (i + 1)) * 3) * Math.cos(y * (.23 + i * .13) + Math.sin(x * .13) * 3); return .5 + v * .2; },
  metal: (x, y) => .5 + (Math.sin(y * 2.7) + Math.sin(y * 7.1)) * .06 + Math.random() * .08,
  skin: () => .5 + Math.random() * .22, knit: (x, y) => .5 + .5 * Math.abs(Math.sin(x * Math.PI / 8)) * (.6 + .4 * Math.sin(y * Math.PI / 4 + Math.sin(x * Math.PI / 4) * 2)),
};
function tex(kind) {
  if (cache[kind]) return cache[kind];
  const h = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = PAT[kind](x, y);
  const n = new Uint8Array(N * N * 4), r = new Uint8Array(N * N * 4), at = (x, y) => h[((y + N) % N) * N + (x + N) % N];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4, dx = at(x - 1, y) - at(x + 1, y), dy = at(x, y - 1) - at(x, y + 1), l = 1 / Math.hypot(dx, dy, 1); n[k] = (dx * l * .5 + .5) * 255; n[k + 1] = (dy * l * .5 + .5) * 255; n[k + 2] = (l * .5 + .5) * 255; n[k + 3] = 255; r[k] = r[k + 1] = r[k + 2] = 190 + at(x, y) * 65; r[k + 3] = 255; }
  const mk = d => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  return cache[kind] = { normalMap: mk(n), roughnessMap: mk(r) };
}
const BASE = { cloth: [.85, 0, .5], denim: [.9, 0, .7], leather: [.5, 0, .6], metal: [.3, .95, .25], skin: [.56, 0, .18], knit: [.95, 0, .9] };
export function surf(kind, color, extra) { const [r, m, n] = BASE[kind]; return new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, normalScale: new THREE.Vector2(n, n), ...tex(kind), ...extra }); }
let flower; export function floral(c1) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#' + c1.toString(16).padStart(6, '0'); g.fillRect(0, 0, 256, 256);
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const x = r() * 256, y = r() * 256, z = 12 + r() * 12, a0 = r() * 6; for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { g.fillStyle = ['#ffe9a8', '#ff9d7a', '#fff', '#9be0b0'][i % 4]; for (let k = 0; k < 5; k++) { const a = a0 + k * 1.257; g.beginPath(); g.ellipse(x + ox + Math.cos(a) * z * .6, y + oy + Math.sin(a) * z * .6, z * .55, z * .3, a, 0, 7); g.fill(); } g.fillStyle = '#e07a20'; g.beginPath(); g.arc(x + ox, y + oy, z * .22, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.4); return t;
}
