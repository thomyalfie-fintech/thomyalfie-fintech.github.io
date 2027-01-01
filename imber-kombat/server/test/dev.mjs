// Plays a tournament on this computer, at any date: NM=<node_modules> node server/test/dev.mjs [port]
// Serves the game and a tournament service with its own clock. /dev?jump=<ms> moves the clock; /dev?state shows everything.
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module';
import { Service } from '../service.js';
const port = +(process.argv[2] || 8800), root = new URL('../../', import.meta.url), m = new Map(); let skew = 0, alarm = null;
const now = () => Date.now() + skew, store = { get: async k => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, setAlarm: async t => { alarm = t; }, deleteAlarm: async () => { alarm = null; } };
const sent = [], s = new Service(store, { now, send: async (v, sub, msg) => { sent.push(msg); return 'ok'; } });
const due = async () => { for (let i = 0; i < 99 && alarm && alarm <= now(); i++) { alarm = null; await s.alarm(); } }; setInterval(due, 500);
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', glb: 'model/gltf-binary' };
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'); let b = ''; for await (const c of q) b += c; const out = (c, t, h) => { r.writeHead(c, { 'Content-Type': h, 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }); r.end(t); };
  if (u.pathname === '/dev') { if (u.searchParams.has('jump')) { skew += +u.searchParams.get('jump'); await due(); } return out(200, JSON.stringify({ now: now(), league: m.get('league'), sent }), TYPE.json); }
  if (u.pathname.startsWith('/api/')) { if (q.method === 'OPTIONS') return out(204, '', 'text/plain'); const [res, later] = await s.handle(u.pathname.slice(5), q.method, b); await later; return out(res.status, await res.text(), TYPE.json); }
  try { const p = u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname; if (p.includes('..')) throw 0; out(200, await readFile(new URL('.' + p, root)), TYPE[p.split('.').pop()] || 'text/plain'); } catch { out(404, 'no', 'text/plain'); }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + `/?debug=1&league=${port}&peer=9100`));
if (process.env.NM) createRequire(process.env.NM + '/x.js')('peer').PeerServer({ port: 9100, host: '127.0.0.1' });
