import { save as snap, step } from './sim.js';
// Online play without waiting for the other phone: guess the rival's buttons, and when the real
// ones arrive and differ, go back to that instant and replay up to now.
const RING = 256, CRIT = new Set(['ko', 'time', 'end', 'go']);
export class Rollback {
  constructor(S, side, send, { delay = 2, max = 10 } = {}) {
    Object.assign(this, { S, side, send, delay, max, T: 0, L: [], R: [], used: [], snaps: [], evs: [], seen: new Set(), last: delay - 1, bad: Infinity, conf: 0, rT: 0, rAdv: 0, ack: delay - 1, skip: 0, sums: {}, stalls: 0, back: 0, desync: false });
    for (let i = 0; i < delay; i++) this.L[i] = this.R[i] = 0;
  }
  guess(t) { return t <= this.last ? this.R[t] : this.R[this.last] & 79; } // directions and block are held, hits are not repeated
  run(t, fresh) {
    this.snaps[t % RING] = snap(this.S); const r = this.used[t] = this.guess(t), l = this.L[t] ?? 0;
    step(this.S, this.side ? r : l, this.side ? l : r); this.evs[t] = this.S.ev;
    for (const e of this.S.ev) { if (CRIT.has(e.k)) continue; const id = `${t}|${e.k}|${e.i}|${e.mv || ''}`; if (this.seen.has(id)) continue; this.seen.add(id); if (fresh || t > this.T - 6) this.out.push(e); }
  }
  recv(m) {
    if (!Array.isArray(m.i) || !Number.isInteger(m.s) || m.i.length > 64) return;
    this.rT = Math.max(this.rT, m.t); this.rAdv = m.a; this.ack = Math.max(this.ack, m.k);
    for (let n = 0; n < m.i.length; n++) { const t = m.s + n; if (t !== this.last + 1) continue; const v = m.i[n] & 1023; this.R[t] = v; this.last = t; if (t < this.T && this.used[t] !== v) this.bad = Math.min(this.bad, t); }
    if (m.h) { this.sums[m.h[0]] = { ...this.sums[m.h[0]], r: m.h[1] }; }
  }
  hash(S) { let h = 7; for (const f of S.f) for (const k of ['x', 'y', 'hp', 'meter', 't', 'vx', 'wins', 'wd']) h = (Math.imul(h, 31) + (f[k] | 0)) | 0; return h; }
  // one frame of play. Returns the list of things that happened, or null while waiting for the rival
  tick(input) {
    this.out = [];
    if (this.bad < this.T) { const from = this.bad; this.back = this.T - from; this.S = this.snaps[from % RING]; this.snaps[from % RING] = null; for (let t = from; t < this.T; t++) this.run(t, false); }
    this.bad = Infinity;
    const adv = this.T - this.rT; let wait = this.T - this.last > this.max;
    if (!wait && this.skip-- <= 0 && (adv - this.rAdv) / 2 > 1.2) { this.skip = 12; wait = true; }
    if (!wait) { this.L[this.T + this.delay] = input & 1023; this.run(this.T, true); this.T++; this.stalls = 0; } else this.stalls++;
    const c = Math.min(this.T, this.last + 1);
    for (; this.conf < c; this.conf++) {
      for (const e of this.evs[this.conf]) if (CRIT.has(e.k)) this.out.push(e);
      if (this.conf && this.conf % 120 === 0) { const h = this.hash(this.snaps[this.conf % RING]); this.sums[this.conf] = { ...this.sums[this.conf], l: h }; this.mine = [this.conf, h]; }
      this.evs[this.conf - 90] = null;
    }
    for (const k in this.sums) { const s = this.sums[k]; if (s.l !== undefined && s.r !== undefined) { if (s.l !== s.r) this.desync = true; delete this.sums[k]; } }
    const s = this.ack + 1, end = this.T + this.delay; this.send({ t: this.T, a: adv, k: this.last, s, i: this.L.slice(s, Math.min(end, s + 60)), h: this.mine });
    if (this.seen.size > 400) this.seen = new Set([...this.seen].slice(-150));
    return wait ? (this.out.length ? this.out : null) : this.out;
  }
}
