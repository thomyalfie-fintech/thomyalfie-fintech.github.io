import * as THREE from 'three';
import { surf as raw, floral } from './mats.js';
// same surfaces with a finer weave, because these pictures cover the whole body
const fine = {}, surf = (kind, ...a) => { const m = raw(kind, ...a), f = fine[kind] ||= ['normalMap', 'roughnessMap'].map(k => { const t = m[k].clone(); t.repeat.set(14, 14); t.needsUpdate = true; return t; }); m.normalMap = f[0]; m.roughnessMap = f[1]; m.normalScale.multiplyScalar(.6); return m; };
// Cuts clothes out of the fighter's own body: takes the skin it needs, puffs it out and paints it.
// The result bends with the same skeleton, so it fits any friend's model.
const { abs, max, min, hypot } = Math, V = THREE.Vector3;
export function measure(scene, pos) {
  const at = new Map(), P = [], N = [], SI = [], SW = [], T = [], shoe = { P: [], N: [], SI: [], SW: [], T: [], at: new Map() }; let skeleton, bind;
  scene.traverse(o => {
    if (!o.isSkinnedMesh) return; const under = o.name === 'body' || o.name.startsWith('under_'), sh = o.name === 'slot_shoes'; if (!under && !sh) return;
    const D = sh ? shoe : { P, N, SI, SW, T, at }, g = o.geometry, a = g.attributes, m = g.morphAttributes.position?.[0], rel = g.morphTargetsRelative, id = []; if (!skeleton) { skeleton = o.skeleton; bind = o.bindMatrix; }
    for (let i = 0; i < a.position.count; i++) {
      const p = [0, 1, 2].map(k => { const b = a.position.getComponent(i, k); return m && o.name === 'body' ? (rel ? b + m.getComponent(i, k) : m.getComponent(i, k)) : b; }), key = p.map(x => Math.round(x * 1500)).join();
      let j = D.at.get(key); if (j === undefined) { j = D.P.length; D.at.set(key, j); D.P.push(p); D.N.push([0, 0, 0]); D.SI.push([0, 1, 2, 3].map(k => a.skinIndex.getComponent(i, k))); D.SW.push([0, 1, 2, 3].map(k => a.skinWeight.getComponent(i, k))); }
      for (let k = 0; k < 3; k++) D.N[j][k] += a.normal.getComponent(i, k); id.push(j);
    }
    const ix = g.index; for (let i = 0; i < ix.count; i += 3) { const t = [id[ix.getX(i)], id[ix.getX(i + 1)], id[ix.getX(i + 2)]]; if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) D.T.push(t); }
  });
  for (const D of [N, shoe.N]) for (const n of D) { const l = hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l; }
  const names = skeleton.bones.map(b => b.name), top = SI.map((s, i) => names[s[SW[i].indexOf(max(...SW[i]))]]);
  // skull box, to seat hats, hair and glasses
  const hb = pos.Head, skull = new THREE.Box3(), hi = new THREE.Box3(); P.forEach((p, i) => { if (top[i] !== 'Head') return; const v = new V(...p); hi.expandByPoint(v); });
  P.forEach((p, i) => { if (top[i] === 'Head' && p[1] > hi.max.y - (hi.max.y - hi.min.y) * .42) skull.expandByPoint(new V(...p)); });
  return { P, N, SI, SW, T, top, shoe, skull, chin: hi.min.y, hb, pos, bind };
}
/* one garment. inside(p, bone) → keep; clamp(p) → pull stray corners back to the hem so edges are straight; puff(p, bone) → thickness */
function cut(src, { inside, clamp, puff, uv }) {
  const { P, N, SI, SW, T } = src, top = src.top || [], keep = P.map((p, i) => inside(p, top[i])), vs = new Map(), out = { p: [], n: [], u: [], i: [], w: [], x: [] };
  for (const t of T) {
    if (!keep[t[0]] && !keep[t[1]] && !keep[t[2]]) continue; const back = N[t[0]][2] + N[t[1]][2] + N[t[2]][2] < 0;
    for (const j of t) {
      const key = j * 2 + back; let k = vs.get(key);
      if (k === undefined) { k = vs.size; vs.set(key, k); const p = [...P[j]]; if (!keep[j]) clamp(p, top[j]); const d = puff(p, top[j]), n = N[j]; out.p.push(p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d); out.n.push(...n); out.u.push(...uv(p, back)); out.i.push(...SI[j]); out.w.push(...SW[j]); }
      out.x.push(k);
    }
  }
  const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); A('position', out.p, 3); A('normal', out.n, 3); A('uv', out.u, 2); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.i, 4)); A('skinWeight', out.w, 4); g.setIndex(out.x); return g;
}
const css = c => '#' + c.toString(16).padStart(6, '0');
export function dress(m, look, skeleton) {
  const { P, pos, bind, shoe } = m, out = [], sho = abs(pos.LeftArm.x), armY = pos.LeftArm.y, wrist = abs(pos.LeftHand.x), hip = pos.Hips.y, knee = pos.LeftLeg.y, ankle = pos.LeftFoot.y, crotch = pos.LeftUpLeg.y - .1;
  const X0 = -.75, X1 = .75, Y0 = hip - .16, Y1 = armY + .2, px = x => (x - X0) / (X1 - X0), py = y => (y - Y0) / (Y1 - Y0), plain = p => [(p[0] + p[2]) * 2.4, p[1] * 2.4];
  const put = (g, mat) => { mat.side = THREE.DoubleSide; const o = new THREE.SkinnedMesh(g, mat); o.bind(skeleton, bind); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; out.push(o); return o; };
  // paint: front on the upper half of the picture, back on the lower half; units are metres
  const paint = (base, f) => {
    const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (const back of [false, true]) { g.save(); g.beginPath(); g.rect(0, back ? S / 2 : 0, S, S / 2); g.clip(); g.translate(px(0) * S, (back ? S : S / 2) - py(armY) * S / 2); g.scale(S / (X1 - X0), -S / 2 / (Y1 - Y0)); f(g, back); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }, painted = (p, back) => [px(p[0]), back ? py(p[1]) / 2 : .5 + py(p[1]) / 2];
  const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, line = (g, c, w, ...q) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); g.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]); g.stroke(); }, dot = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const arm = b => /Arm|Hand/.test(b || ''), c1 = css(look.c1), c2 = css(look.c2);
  /* ---- tops ---- */
  const TOP = {
    tank: [-.045, .010, (g) => { line(g, c2, .012, -.4, -.36, .4, -.36); }, 'cloth'],
    tee: [.62, .014, (g, b) => { for (const s of [-1, 1]) box(g, c2, s * (sho + .62 * (wrist - sho) / 1.9) - .02, -.3, .04, .6); if (!b) { dot(g, c2, 0, -.1, .06); dot(g, c1, 0, -.1, .042); dot(g, c2, 0, -.1, .02); } }, 'cloth'],
    hoodie: [1.9, .022, (g, b) => { for (const s of [-1, 1]) box(g, c2, s * wrist - .05, -.3, .1, .6); box(g, c2, -.4, -.47, .8, .05); if (!b) { line(g, c2, .008, -.14, -.41, -.1, -.28, .1, -.28, .14, -.41); for (const s of [-1, 1]) line(g, '#f1eee6', .008, s * .035, .06, s * .04, -.1); } }, 'knit'],
    hawaii: [.75, .018, (g, b) => { if (!b) { line(g, '#fff8e8', .012, 0, .1, 0, -.6); for (let i = 0; i < 6; i++) dot(g, '#7a4a26', 0, -.03 - i * .08, .008); for (const s of [-1, 1]) line(g, '#fff8e8', .02, s * .07, .07, 0, -.05); } }, 'cloth'],
    gi: [1.25, .022, (g, b) => { if (!b) { line(g, c1, .035, -.075, .12, .1, -.33); line(g, c1, .035, .075, .12, -.1, -.33); } box(g, c1, -.4, -.4, .8, .05); }, 'cloth', 0xeeebe3],
    vest: [-.03, .017, (g, b) => { if (!b) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.moveTo(-.09, .2); g.lineTo(-.055, -.7); g.lineTo(.055, -.7); g.lineTo(.09, .2); g.fill(); g.globalCompositeOperation = 'source-over'; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) dot(g, '#c9cfd4', s * .09, -.02 - i * .075, .008); } else line(g, c1, .02, -.1, 0, 0, -.14, .1, 0); }, 'leather', 0x1e1c1d],
    tux: [1.93, .015, (g, b) => { for (const s of [-1, 1]) box(g, '#f4f1ea', s * wrist - .012, -.3, .024, .6); if (!b) { g.fillStyle = '#f4f1ea'; g.beginPath(); g.moveTo(-.075, .12); g.lineTo(0, -.27); g.lineTo(.075, .12); g.fill(); for (const s of [-1, 1]) { line(g, '#07080a', .03, s * .085, .1, s * .012, -.27); g.fillStyle = c1; g.beginPath(); g.moveTo(0, .052); g.lineTo(s * .055, .08); g.lineTo(s * .055, .024); g.fill(); } dot(g, '#e0a83a', 0, -.31, .01); } }, 'cloth', 0x17181c],
    armor: [-.02, .022, (g, b) => { line(g, '#8a5a12', .008, 0, .1, 0, -.6); for (const y of [-.2, -.28, -.36]) line(g, '#8a5a12', .008, -.4, y, 0, y - .03, .4, y); if (!b) for (const s of [-1, 1]) line(g, '#8a5a12', .008, 0, -.17, s * .1, -.18, s * .19, -.1); }, 'metal', 0xe0a83a],
  }[look.top];
  if (TOP) {
    const [sl, th, f, kind, base] = TOP, floralT = look.top === 'hawaii', end = sho + (sl > 0 ? sl * (wrist - sho) / 1.9 : sl), hem = hip - (['hoodie', 'gi', 'hawaii', 'tux'].includes(look.top) ? .05 : .01), neck = armY + .085;
    const map = paint(base ? css(base) : c1, (g, b) => { if (floralT) { const im = floral(look.c1).image; for (let x = -3; x < 3; x++) for (let y = -3; y < 1; y++) g.drawImage(im, x * .25, y * .25, .25, .25); } f(g, b); });
    const ok = (p, b) => p[1] > hem && abs(p[0]) < end && b !== 'Head' && !(p[1] > neck && abs(p[0]) < .12) && !/Hand/.test(b);
    put(cut(m, { inside: ok, clamp: p => { p[1] = max(hem, p[1]); if (abs(p[0]) < .12) p[1] = min(neck, p[1]); if (abs(p[0]) > end) p[0] = Math.sign(p[0]) * end; }, uv: painted, puff: (p, b) => th + (look.top === 'gi' && arm(b) ? max(0, abs(p[0]) - sho) * .1 : 0) + (p[1] < hip + .12 ? .012 : 0) }), surf(kind, 0xffffff, { map, alphaTest: look.top === 'vest' ? .5 : 0 }));
  }
  /* ---- trousers ---- */
  const BOT = { shorts: ['cloth', look.c1, max(.3, m.long || 0), .012, .035], joggers: ['cloth', look.c2, 1.86, .010, .008], jeans: ['denim', 0x2f4a72, 1.95, .010, .008], board: ['cloth', 0xffffff, .75, .012, .04, 1], gipants: ['cloth', 0xeeebe3, 1.6, .014, .05], suit: ['cloth', 0x17181c, 1.97, .011, .012], goldleg: ['metal', 0xe0a83a, 1.9, .013, .004] }[look.bottom];
  if (BOT) {
    const [kind, col, len, th, flare, fl] = BOT, hem = len <= 1 ? crotch + (knee - crotch) * (len + .1) : knee + (ankle - knee) * (len - 1), waist = hip + .055, high = look.bottom === 'shorts' || fl;
    put(cut(m, { inside: (p, b) => p[1] < waist && p[1] > hem && !arm(b), clamp: p => { p[1] = min(waist, max(hem, p[1])); }, uv: plain, puff: p => (p[1] > crotch + .06 ? min(th, .009) : th) + flare * max(0, (crotch + .06 - p[1]) / (crotch + .06 - hem)) }), surf(kind, col, fl ? { map: floral(look.c1) } : {}));
    const trim = look.bottom === 'gipants' ? look.c1 : ['jeans', 'suit'].includes(look.bottom) ? 0x1e1c1d : look.bottom === 'goldleg' ? 0x8a5a12 : look.bottom === 'shorts' ? look.c2 : look.c1;
    put(cut(m, { inside: (p, b) => p[1] < waist + .012 && p[1] > waist - .03 && !arm(b), clamp: p => { p[1] = min(waist + .012, max(waist - .03, p[1])); }, uv: plain, puff: () => .017 }), surf('leather', trim)); void high;
  }
  /* ---- shoes, recut from the model's own boots ---- */
  const SH = { sneakers: ['leather', look.c1, .035], hightops: ['cloth', look.c1, .1], boots: ['leather', 0x5a3a20, 9], clown: ['leather', 0xd9322b, .03, 1.28], gold: ['metal', 0xe0a83a, .09] }[look.shoes];
  if (SH) {
    const [kind, col, up, big = 1] = SH, lim = ankle + up, sole = .028, grow = p => { if (big > 1 && p[2] > pos.LeftFoot.z) { const s = Math.sign(p[0]), cx = s * abs(pos.LeftFoot.x); p[2] = pos.LeftFoot.z + (p[2] - pos.LeftFoot.z) * big; p[0] = cx + (p[0] - cx) * 1.25; } };
    const make = (lo, hi, mat, d) => { const g = cut(shoe, { inside: p => p[1] < hi && p[1] > lo, clamp: p => { p[1] = min(hi, max(lo, p[1])); }, uv: plain, puff: () => d }), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const p = [a.getX(i), a.getY(i), a.getZ(i)]; grow(p); a.setXYZ(i, ...p); } put(g, mat); };
    make(sole, lim, surf(kind, col), 0); make(-1, sole, surf('leather', 0x2b2c2f), .004);
  }
  if (look.shoes === 'flops') { put(cut(m, { inside: p => p[1] < .012, clamp: p => { p[1] = min(.012, p[1]); }, uv: plain, puff: () => .009 }), surf('leather', look.c1)); const z = pos.LeftFoot.z + .08; put(cut(m, { inside: p => p[1] < ankle && abs(p[2] - z) < .016, clamp: p => { p[2] = z + max(-.016, min(.016, p[2] - z)); }, uv: plain, puff: () => .007 }), surf('leather', look.c2)); }
  /* ---- gloves ---- */
  const GL = { wraps: ['cloth', 0xe6dfd0, .1, .005, .055], dish: ['skin', 0xf2c81e, .16, .011], gaunt: ['metal', 0xb9bfc4, .15, .012] }[look.gloves];
  if (GL) { const [kind, col, len, th, to = 9] = GL, a = wrist - len, b = wrist + to; put(cut(m, { inside: (p, n) => abs(p[0]) > a && abs(p[0]) < b && arm(n), clamp: p => { p[0] = Math.sign(p[0]) * max(a, min(b, abs(p[0]))); }, uv: plain, puff: p => th + (look.gloves === 'wraps' ? 0 : max(0, wrist - .04 - abs(p[0])) * .12) }), surf(kind, col)); }
  return out;
}
