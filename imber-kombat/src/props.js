import * as THREE from 'three';
import { surf } from './mats.js';
// Weapons, built along +Y from the grip (y = 0).
const M = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; return o; };
const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const lathe = (pts, n = 16) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
export function buildWeapon(id) {
  const G = new THREE.Group(), add = (...o) => { G.add(...o); return G; };
  const wood = () => surf('leather', 0xc08a4e, { roughness: .6 }), steel = () => surf('metal', 0xd5dde2), dark = () => surf('leather', 0x26211f), std = (c, r = .6) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  switch (id) {
    case 'pin': { const w = wood(), r = std(0xa03a28); return add(M(cyl(.05, .05, .36), w, 0, .24), M(cyl(.02, .02, .6), w, 0, .24), M(new THREE.SphereGeometry(.03, 10, 8), r, 0, .55), M(new THREE.SphereGeometry(.03, 10, 8), r, 0, -.07)); }
    case 'belt': { const l = dark(), pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector3(Math.sin(t * 5) * .06 * t, t * 1.15, 0)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, .024, 5); g.scale(1, 1, 1.4); return add(M(g, l), M(new THREE.TorusGeometry(.055, .014, 6, 4), steel(), Math.sin(5) * .06, 1.2, 0, 0, 0, .78)); }
    case 'noodle': { const pts = [0, .3, .65, 1.0, 1.3].map((y, i) => new THREE.Vector3([0, .02, .06, .05, -.04][i], y - .1, 0)); return add(M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .05, 10), std(0xff4fa0, .8))); }
    case 'bat': return add(M(lathe([[0, -.08], [.032, -.08], [.034, -.05], [.019, -.03], [.02, .2], [.043, .55], [.05, .75], [.04, .82], [0, .84]]), wood()), M(cyl(.024, .023, .2), dark(), 0, .08));
    case 'flop': { const s = std(0x2aa7d6, .7), g = new THREE.CapsuleGeometry(.055, .19, 4, 12); g.scale(1, 1, .28); return add(M(g, s, 0, .14), M(new THREE.TorusGeometry(.045, .009, 6, 12, Math.PI), std(0xffd23a), 0, .17, .012, .9)); }
    case 'knife': { const s = new THREE.Shape(); s.moveTo(-.02, 0); s.lineTo(.035, 0); s.lineTo(.035, .2); s.quadraticCurveTo(.02, .29, -.02, .31); s.lineTo(-.02, 0); return add(M(new THREE.ExtrudeGeometry(s, { depth: .006, bevelEnabled: false }), steel(), 0, .06, -.003), M(box(.03, .15, .022), dark(), 0, -.01)); }
    case 'chicken': { const y = std(0xf5c92e, .45), r = std(0xd8322a, .5), b = new THREE.SphereGeometry(.08, 14, 10); b.scale(1, 1.6, .9); return add(M(cyl(.012, .012, .16, 6), y, .02, .02, .02), M(cyl(.012, .012, .16, 6), y, -.02, .02, -.02), M(b, y, 0, .2), M(cyl(.028, .045, .2, 10), y, 0, .38), M(new THREE.SphereGeometry(.045, 12, 10), y, 0, .5), M(new THREE.ConeGeometry(.018, .06, 8), std(0xff8a1e), .06, .5, 0, 0, 0, -1.57), M(box(.05, .035, .012), r, 0, .555), M(new THREE.SphereGeometry(.015, 8, 6), r, .05, .465)); }
    case 'pan': { const k = surf('metal', 0x33373b); return add(M(cyl(.014, .018, .3, 8), dark(), 0, .06), M(lathe([[0, 0], [.13, 0], [.155, .045], [.148, .045], [.125, .01], [0, .01]], 24), k, .015, .36, 0, 0, 0, 1.57)); }
    case 'chair': { const w = wood(), l = .02; return add(...[[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]].map(([x, z]) => M(cyl(l, l, .4, 7), w, x, .72, z)), M(box(.4, .035, .4), w, 0, .52), ...[-.17, .17].map(z => M(cyl(l, l, .5, 7), w, -.17, .27, z)), M(box(.025, .1, .36), w, -.17, .08), M(box(.025, .07, .36), w, -.17, .26)); }
    case 'plunger': return add(M(cyl(.014, .014, .52, 8), wood(), 0, .2), M(lathe([[.03, .05], [.05, .03], [.085, .02], [.1, -.05], [.09, -.05], [.03, .02]], 18), std(0xc2342a, .55), 0, .5, 0, Math.PI));
    case 'baguette': { const g = new THREE.CapsuleGeometry(.05, .56, 6, 12), c = surf('leather', 0xd39a4a), k = std(0xf0d09a, .9); return add(M(g, c, 0, .28), ...[0, 1, 2, 3, 4].map(i => M(box(.07, .016, .06), k, .017, .1 + i * .1, 0, 0, 0, .5))); }
    case 'sword': { const s = new THREE.Shape(); s.moveTo(-.024, 0); s.lineTo(.024, 0); s.lineTo(.02, .78); s.lineTo(0, .88); s.lineTo(-.02, .78); return add(M(new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 1 }), steel(), 0, .1, -.004), M(box(.2, .026, .035), surf('metal', 0xc99a3a), 0, .09), M(cyl(.016, .016, .17, 8), dark(), 0, 0), M(new THREE.SphereGeometry(.026, 10, 8), surf('metal', 0xc99a3a), 0, -.1)); }
    case 'selfie': { const p = std(0x111417, .3); return add(M(cyl(.018, .018, .16, 8), std(0xff5a8a), 0, .02), M(cyl(.008, .008, .78, 8), steel(), 0, .48), M(box(.085, .17, .012), p, 0, .96), M(new THREE.PlaneGeometry(.075, .155), new THREE.MeshBasicMaterial({ color: 0x8fe0ff }), 0, .96, .007)); }
    case 'fish': { const f = new THREE.MeshPhysicalMaterial({ color: 0x8fb6c9, roughness: .15, metalness: .45 }), b = new THREE.SphereGeometry(.09, 16, 12); b.scale(.9, 2.7, .5); const t = new THREE.ConeGeometry(.09, .15, 4); t.scale(1, 1, .2); return add(M(b, f, 0, .3), M(t, f, 0, .03), M(new THREE.SphereGeometry(.013, 8, 6), std(0x101010), .035, .47, .035), M(new THREE.SphereGeometry(.013, 8, 6), std(0x101010), .035, .47, -.035), M(new THREE.ConeGeometry(.05, .12, 4), f, -.085, .3, 0, 0, 0, 1.2)); }
  }
  return G;
}
