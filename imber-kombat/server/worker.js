// Cloudflare Worker: receives the phones' requests and passes them to the single League object.
import { DurableObject } from 'cloudflare:workers';
import { Service } from './service.js';
const ORIGINS = ['https://thomyalfie-fintech.github.io'];
export class League extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.s = new Service(ctx.storage); }
  async fetch(r) { const [res, later] = await this.s.handle(new URL(r.url).pathname.split('/').pop(), r.method, r.method === 'POST' ? await r.text() : ''); if (later) this.ctx.waitUntil(later); return res; }
  alarm() { return this.s.alarm(); }
}
export async function api(request, env) {
  const o = request.headers.get('Origin'), cors = ORIGINS.includes(o) || (o && o === env.DEV_ORIGIN) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : {};
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  let res; const ns = env.LEAGUE || env.ROOMS; // Higgsfield calls it ROOMS
  try { res = await ns.get(ns.idFromName('imber')).fetch(request); } catch (e) { console.error(e); res = Response.json({ error: 'The tournament service had a problem. Try again.' }, { status: 500 }); }
  res = new Response(res.body, res); for (const k in cors) res.headers.set(k, cors[k]); return res;
}
export default { fetch: (r, env) => new URL(r.url).pathname.startsWith('/api/') ? api(r, env) : new Response('Imber Kombat tournament service') };
