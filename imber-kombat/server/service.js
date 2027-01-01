// The tournament service: one single object that keeps the state, so two phones can never write at once.
// It works with any storage that has get/put/delete and setAlarm (a Cloudflare Durable Object, or a test).
import * as L from './league.js';
import { cleanSub, newVapid, send as push } from './push.js';
import { PUB } from '../src/keys.js';
export const GAME = 'https://thomyalfie-fintech.github.io/imber-kombat/', BOSS = 'thomy';
const PLAYERS = Object.keys(PUB), rnd = n => { const a = new Uint32Array(1), top = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; };
const json = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), ALG = { name: 'ECDSA', namedCurve: 'P-256' };
// every action is signed with the player's own key, the same one that proves who they are in a fight
async function signed(id, op, ts, body, sig) { try { const k = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: PUB[id][0], y: PUB[id][1] }, ALG, false, ['verify']); return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, un(sig), new TextEncoder().encode(`imber-league|${op}|${ts}|${body}`)); } catch { return false; } }
const WRITES = new Set(['start', 'cancel', 'ask', 'answer', 'here', 'sub', 'unsub', 'test']);

export class Service {
  constructor(store, { now = Date.now, send = push } = {}) { Object.assign(this, { store, now, send, tail: Promise.resolve() }); }
  // one thing at a time, in order
  solo(f) { const r = this.tail.then(f); this.tail = r.catch(() => { }); return r; }
  async load() { return await this.store.get('league') || L.empty(PLAYERS); }
  async vapid() { let v = await this.store.get('vapid'); if (!v) { v = await newVapid(); await this.store.put('vapid', v); } return v; }
  async keep(s) { await this.store.put('league', s); const t = L.wake(s, this.now()); t ? await this.store.setAlarm(t) : await this.store.deleteAlarm(); }
  async deliver(list) {
    if (!list.length) return; const v = await this.vapid(), jobs = [];
    for (const m of list) for (const id of m.to) jobs.push([id, m]);
    const subs = {}, dead = []; for (const id of new Set(jobs.map(j => j[0]))) subs[id] = await this.store.get('sub:' + id) || [];
    const res = { ok: 0, gone: 0, fail: 0 }, flat = jobs.flatMap(([id, m]) => subs[id].map(s => [id, s, m]));
    for (let i = 0; i < flat.length; i += 5) await Promise.all(flat.slice(i, i + 5).map(async ([id, s, m]) => { const r = await this.send(v, s, { title: m.title, body: m.body, tag: m.tag }, GAME); res[r.split(' ')[0]]++; if (r === 'gone') dead.push([id, s.endpoint]); }));
    for (const [id, e] of dead) await this.store.put('sub:' + id, (await this.store.get('sub:' + id) || []).filter(s => s.endpoint !== e));
    if (flat.length) await this.store.put('sent', { at: this.now(), ...res });
  }
  async alarm() { const out = await this.solo(async () => { const s = await this.load(), o = L.tick(s, this.now(), rnd); await this.keep(s); return o; }); await this.deliver(out); }
  // returns [answer, work to finish after answering]
  async handle(op, method, text) {
    if (op === 'state' && method === 'GET') return this.solo(async () => { const s = await this.load(), t = this.now(); let out = []; if (L.wake(s, t) === t + 1000) { out = L.tick(s, t, rnd); await this.keep(s); } // in case the alarm is late
      return [json({ ...L.view(s, t), push: (await this.vapid()).pub, boss: BOSS, sent: await this.store.get('sent') || null }), this.deliver(out)]; });
    if (method !== 'POST' || !WRITES.has(op)) return [json({ error: 'Not found' }, 404)]; if (text.length > 4000) return [json({ error: 'Too long' }, 413)];
    let q, d; try { q = JSON.parse(text); d = JSON.parse(q.body); } catch { return [json({ error: 'Bad request' }, 400)]; }
    const now = this.now(); if (!d || typeof d !== 'object' || !Object.hasOwn(PUB, q.id) || typeof q.ts !== 'number' || typeof q.sig !== 'string') return [json({ error: 'Bad request' }, 400)];
    if (Math.abs(now - q.ts) > 120000) return [json({ error: 'clock', now }, 409)];
    if (!await signed(q.id, op, q.ts, q.body, q.sig)) return [json({ error: 'This phone could not prove which fighter is yours. Enter your code again.' }, 401)];
    return this.solo(async () => {
      const id = q.id, t = this.now();
      if (op === 'sub' || op === 'unsub') { const sub = cleanSub(d.sub); if (!sub) return [json({ error: 'This phone did not give a valid address for notifications.' }, 400)]; for (const p of PLAYERS) { const l = await this.store.get('sub:' + p) || [], rest = l.filter(x => x.endpoint !== sub.endpoint); if (p === id && op === 'sub') await this.store.put('sub:' + p, [sub, ...rest].slice(0, 4)); else if (rest.length !== l.length) await this.store.put('sub:' + p, rest); } return [json({ ok: true })]; }
      const s = await this.load(), out = L.tick(s, t, rnd); let res;
      try {
        if (op === 'start') out.push(...L.start(s, id, d, t, rnd, BOSS)); else if (op === 'cancel') out.push(...L.cancel(s, id, BOSS));
        else if (op === 'ask') out.push(...L.ask(s, id, d, t)); else if (op === 'answer') out.push(...L.answer(s, id, d, t)); else if (op === 'test') L.later(s, t + 3000, { to: [id], title: 'Notifications are on', body: 'You will get your tournament matches here.', tag: 'test' }); else L.here(s, id, d, t);
        if (op === 'here') out.push(...L.tick(s, t, rnd));
        res = json(op === 'here' ? L.room(s, id, d.match, t) : L.view(s, t));
      } catch (e) { if (!(e instanceof L.Oops)) throw e; res = json({ error: e.message }, 400); }
      await this.keep(s); return [res, this.deliver(out)];
    });
  }
}
