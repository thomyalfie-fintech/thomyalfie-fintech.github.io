import * as THREE from 'three';
// High-poly pass: every coarse, curved edge gets a new point on the curve its normals describe, so arms, clothes and shoes
// lose their corners. It runs on the phone: the download stays small and only the fighters on screen pay for it.
export function smooth(g, min = .013, turn = .97) {
  const ix = g.index; if (!ix || g.userData.smooth) return g; const P = g.attributes.position, N = g.attributes.normal, n = P.count, at = {}, mo = {};
  const key = i => Math.round(P.getX(i) * 2e4) + ',' + Math.round(P.getY(i) * 2e4) + ',' + Math.round(P.getZ(i) * 2e4), ids = new Map(), id = new Int32Array(n), sum = [];
  for (let i = 0; i < n; i++) { const k = key(i); let v = ids.get(k); if (v === undefined) { ids.set(k, v = sum.length / 3); sum.push(0, 0, 0); } id[i] = v; sum[v * 3] += N.getX(i); sum[v * 3 + 1] += N.getY(i); sum[v * 3 + 2] += N.getZ(i); }
  for (let v = 0; v < sum.length; v += 3) { const l = Math.hypot(sum[v], sum[v + 1], sum[v + 2]) || 1; sum[v] /= l; sum[v + 1] /= l; sum[v + 2] /= l; }
  const arr = a => { const o = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) o[i * a.itemSize + c] = a.getComponent(i, c); return Array.from(o); };
  for (const k in g.attributes) at[k] = { a: arr(g.attributes[k]), s: g.attributes[k].itemSize }; for (const k in g.morphAttributes) mo[k] = g.morphAttributes[k].map(a => ({ a: arr(a), s: a.itemSize, name: a.name }));
  const mid = new Map(), p = at.position.a, out = []; let count = n;
  // the choice depends only on the two places, so both sides of an edge agree and no crack opens
  const cut = (i, j) => { const a = id[i], b = id[j]; if (a === b) return -1; const dx = p[j * 3] - p[i * 3], dy = p[j * 3 + 1] - p[i * 3 + 1], dz = p[j * 3 + 2] - p[i * 3 + 2], d = sum[a * 3] * sum[b * 3] + sum[a * 3 + 1] * sum[b * 3 + 1] + sum[a * 3 + 2] * sum[b * 3 + 2]; if (Math.hypot(dx, dy, dz) < min || d > turn || d < .2) return -1;
    const k = i < j ? i * 1e6 + j : j * 1e6 + i; let m = mid.get(k); if (m !== undefined) return m; m = count++; mid.set(k, m);
    for (const t of [...Object.values(at), ...Object.values(mo).flat()]) if (t !== at.skinIndex && t !== at.skinWeight) for (let c = 0; c < t.s; c++) t.a.push((t.a[i * t.s + c] + t.a[j * t.s + c]) / 2);
    const wa = dx * sum[a * 3] + dy * sum[a * 3 + 1] + dz * sum[a * 3 + 2], wb = -(dx * sum[b * 3] + dy * sum[b * 3 + 1] + dz * sum[b * 3 + 2]), L = Math.hypot(dx, dy, dz) * .12; for (let c = 0; c < 3; c++) p[m * 3 + c] -= Math.max(-L, Math.min(L, (wa * sum[a * 3 + c] + wb * sum[b * 3 + c]) / 8));
    const q = at.normal.a, l = Math.hypot(q[m * 3], q[m * 3 + 1], q[m * 3 + 2]) || 1; for (let c = 0; c < 3; c++) q[m * 3 + c] /= l;
    if (at.tangent) { const u = at.tangent.a, z = Math.hypot(u[m * 4], u[m * 4 + 1], u[m * 4 + 2]) || 1; for (let c = 0; c < 3; c++) u[m * 4 + c] /= z; u[m * 4 + 3] = u[i * 4 + 3]; }
    if (at.skinIndex) { const w = new Map(); for (const v of [i, j]) for (let c = 0; c < 4; c++) { const b = at.skinIndex.a[v * 4 + c], x = at.skinWeight.a[v * 4 + c]; if (x) w.set(b, (w.get(b) || 0) + x); } const s = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), T = s.reduce((x, y) => x + y[1], 0) || 1; for (let c = 0; c < 4; c++) { at.skinIndex.a.push(s[c]?.[0] ?? 0); at.skinWeight.a.push((s[c]?.[1] ?? 0) / T); } }
    return m; };
  for (let t = 0; t < ix.count; t += 3) {
    const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2), x = cut(a, b), y = cut(b, c), z = cut(c, a), k = (x >= 0) + (y >= 0) + (z >= 0);
    if (!k) out.push(a, b, c); else if (k === 3) out.push(a, x, z, x, b, y, z, y, c, x, y, z);
    else if (k === 1) x >= 0 ? out.push(a, x, c, x, b, c) : y >= 0 ? out.push(b, y, a, y, c, a) : out.push(c, z, b, z, a, b);
    else { const [A, B, C, X, Y] = x < 0 ? [a, b, c, y, z] : y < 0 ? [b, c, a, z, x] : [c, a, b, x, y]; out.push(C, Y, X, Y, A, X, A, B, X); }
  }
  const h = new THREE.BufferGeometry(); for (const k in at) h.setAttribute(k, k === 'skinIndex' ? new THREE.Uint16BufferAttribute(at[k].a, at[k].s) : new THREE.Float32BufferAttribute(at[k].a, at[k].s));
  for (const k in mo) h.morphAttributes[k] = mo[k].map(t => { const b = new THREE.Float32BufferAttribute(t.a, t.s); b.name = t.name; return b; }); h.morphTargetsRelative = g.morphTargetsRelative; h.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(out, 1) : new THREE.Uint16BufferAttribute(out, 1)); h.userData.smooth = true; h.name = g.name; return h;
}
