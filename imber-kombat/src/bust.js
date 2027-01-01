import * as THREE from 'three';
import { Rig } from './rig.js';
// A dramatic close-up of a fighter with a transparent background, for the intro before each fight.
// side 0 stands on the left and looks right, lit in blue; side 1 stands on the right, lit in red.
// Returns two canvases: the bust (square) and a wide strip with only the eyes. The pictures in intro/ come from here too (tools/busts.mjs), at a larger size.
export function bust(renderer, env, c, look, side, size = 512, wide = 1000) {
  const sc = new THREE.Scene(), r = new Rig(c, look), cm = new THREE.PerspectiveCamera(20, 1, .1, 20), s = side ? -1 : 1, was = new THREE.Vector2(), ratio = renderer.getPixelRatio(), alpha = renderer.getClearAlpha(), col = renderer.getClearColor(new THREE.Color()), exp = renderer.toneMappingExposure;
  renderer.getSize(was); sc.environment = env; sc.environmentIntensity = .42;
  const light = (k, i, x, y, z) => { const l = new THREE.DirectionalLight(k, i); l.position.set(x, y, z); sc.add(l); };
  light(0xffe6d0, 3.1, s * 3.2, 3.4, 3.4); light(side ? 0xff4a1c : 0x2f8dff, 7, -s * 4, 2.2, -2.2); light(side ? 0xff8a3c : 0x6fc4ff, 3.4, s * 3.4, 2.6, -3.4); light(side ? 0xff5a2a : 0x3f9dff, .9, -s * 4, -1, 2);
  sc.add(r.root); r.toward({ ...r.p, lean: 0, yaw: 0, sp: .12, sy: 0, hd: -.24, lz: 0, lx: .3, le: .4, rz: 0, rx: .3, re: .4, az: 0, bz: 0, ak: 0, bk: 0 }, 999, 1); r.apply(); if (r.weapon) r.weapon.visible = false; r.ground(0);
  renderer.setPixelRatio(1); renderer.setClearColor(0, 0); renderer.toneMappingExposure = 1.25;
  const shot = (w, h, eyes) => {
    r.root.rotation.y = -Math.PI / 2 + s * (eyes ? .2 : .36); r.root.updateMatrixWorld(true); const p = r.h.hy.getWorldPosition(new THREE.Vector3()), q = r.body?.m.head;
    const x = p.x - (eyes ? s * .03 : 0), y = eyes ? p.y + (q ? q.p[1] + .128 * q.s[1] : .12) - .012 : p.y + .03; cm.fov = eyes ? 2.9 : 20; cm.aspect = w / h; cm.updateProjectionMatrix(); cm.position.set(x, y - (eyes ? 0 : .02), eyes ? 1.9 : 1.55); cm.lookAt(x, y, 0);
    renderer.setSize(w, h, false); renderer.render(sc, cm); const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(renderer.domElement, 0, 0); return o;
  };
  const out = [shot(size, size, false), shot(wide, Math.round(wide * .24), true)];
  renderer.toneMappingExposure = exp; renderer.setClearColor(col, alpha); renderer.setPixelRatio(ratio); renderer.setSize(was.x, was.y, false); sc.remove(r.root); r.dispose(); return out;
}
