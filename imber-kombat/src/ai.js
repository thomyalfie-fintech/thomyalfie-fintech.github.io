import { IN, moveOf, SUPER } from './sim.js';
const LV = [
  { react: .12, press: .35, wait: [26, 60], chain: .25, anti: .1 },
  { react: .45, press: .62, wait: [14, 34], chain: .6, anti: .4 },
  { react: .8, press: .85, wait: [6, 18], chain: .92, anti: .8 },
];
export function createAI(level) {
  const L = LV[level]; let plan = 0, left = 0, seen = '', guard = 0, tap = 0;
  const r = Math.random, tapKey = b => { tap = b; };
  return (S, i) => {
    const f = S.f[i], o = S.f[1 - i], fwd = f.face > 0 ? IN.R : IN.L, back = f.face > 0 ? IN.L : IN.R;
    if (S.phase !== 'fight') return 0;
    const d = Math.abs(o.x - f.x), key = o.st + o.mv + (o.t < 3 ? S.t : '');
    // reacción a un ataque nuevo del rival
    if (o.st === 'atk' && o.t === 3 && seen !== key) {
      seen = key;
      const m = moveOf(S.d[1 - i], o.mv);
      if (d < m.reach + 900 && r() < L.react) guard = m.s + m.a + 6;
      if (m.air && d < 1300 && r() < L.anti) { left = 6; plan = IN.D; tapKey(IN.P | IN.D); }
    }
    const shot = S.shots.find(s => s.o !== i && Math.abs(s.x - f.x) < 1300);
    if (shot && !guard && r() < L.react * .25) { if (r() < .4) return IN.U | fwd; guard = 22; }
    if (guard > 0) { guard--; left = 0; if (o.mv !== 'grab') return IN.B; }
    if (tap) { const k = tap; tap = 0; return k; }
    // continuar el combo si el golpe entró
    if (f.st === 'atk' && f.hit && S.t % 4 === 0 && r() < L.chain) {
      if (f.meter >= SUPER && r() < .5) return IN.X;
      return r() < .6 ? IN.P : r() < .7 ? IN.K : IN.S;
    }
    if (left-- > 0) return plan;
    left = L.wait[0] + Math.floor(r() * (L.wait[1] - L.wait[0])); plan = 0;
    if (o.st === 'down' || o.st === 'getup') { plan = d < 1200 ? back : 0; left = 16; return plan; }
    const wp = f.wd ? S.d[i].wpn : null;
    if (wp && r() < .3 * L.press && (wp.m.shot ? d > 1400 : d < wp.m.reach + 150 && d > wp.m.reach * .45)) { tapKey(IN.W); left = 14; return 0; }
    if (d > 2100) { if (r() < .28 * L.press) { tapKey(IN.S); left = 30; } else plan = r() < .16 ? fwd | IN.U : fwd; return plan; }
    if (d > 1150) {
      const q = r();
      if (f.meter >= SUPER && q < .35 * L.press) tapKey(IN.X);
      else if (q < .62) { plan = fwd; left = Math.min(left, 14); }
      else if (q < .72) plan = fwd | IN.U;
      else if (q < .72 + .16 * L.press) tapKey(IN.S);
      else plan = back;
      return plan;
    }
    if (r() < L.press) {
      const q = r();
      if (o.st === 'block' && q < .5) return fwd | IN.P;
      if (f.meter >= SUPER && q < .3) return IN.X;
      left = Math.min(left, 12);
      if (q < .5) return IN.P; if (q < .7) return IN.K;
      plan = 0;
      if (q < .85) return IN.D | IN.K; return IN.D | IN.P;
    }
    plan = r() < .5 ? back : r() < .6 ? IN.B : 0;
    return plan;
  };
}
