import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
import * as P from '../push.js'; import { Service } from '../service.js';
const store = () => { const m = new Map(); return { m, get: async k => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async k => m.delete(k), setAlarm: async t => m.set('alarm', t), deleteAlarm: async () => m.delete('alarm') }; };
test('unsigned or badly signed actions are refused', async () => {
  const s = new Service(store()), post = async (op, o) => (await s.handle(op, 'POST', JSON.stringify(o)))[0];
  assert.equal((await post('start', { id: 'thomy', ts: Date.now(), body: '{"date":"2030-01-01"}', sig: 'AAAA' })).status, 401); assert.equal((await post('start', { id: 'nobody', ts: 1, body: '{}', sig: '' })).status, 400); assert.equal((await post('start', { id: 'thomy', ts: 5, body: '{}', sig: '' })).status, 409); assert.equal((await post('league', {})).status, 404);
  const v = await (await s.handle('state', 'GET', ''))[0].json(); assert.equal(v.cur, null); assert.equal(v.push.length, 87);
});
test('the test message goes out with the alarm, and a phone that no longer exists is forgotten', async () => {
  let t = 1e12; const st = store(), sent = [], s = new Service(st, { now: () => t, send: async (v, sub, m) => { sent.push(m.title); return 'gone'; } }); await st.put('sub:roy', [{ endpoint: 'x', keys: {} }]);
  const { default: L } = { default: await import('../league.js') }; const l = await s.load(); L.later(l, t + 3000, { to: ['roy'], title: 'hi', body: '' }); await s.keep(l); assert.equal(st.m.get('alarm'), t + 3000); t += 3000; await s.alarm(); assert.deepEqual(sent, ['hi']); assert.deepEqual(await st.get('sub:roy'), []); assert.equal((await st.get('sent')).gone, 1); assert.equal(st.m.has('alarm'), false);
});
test('push addresses: only real push services', () => { const keys = { p256dh: P.b64u(new Uint8Array(65)), auth: P.b64u(new Uint8Array(16)) }, ok = e => !!P.cleanSub({ endpoint: e, keys }); assert.ok(ok('https://web.push.apple.com/abc')); assert.ok(ok('https://fcm.googleapis.com/fcm/send/x')); for (const e of ['http://fcm.googleapis.com/x', 'https://evil.com/fcm.googleapis.com', 'https://push.apple.com.evil.com/', 'https://127.0.0.1/', 'nope']) assert.ok(!ok(e)); });
test('a message can be read by the phone, and its signature is valid', { skip: !process.env.NM }, async () => {
  const req = createRequire(process.env.NM + '/x.js'), ece = req('http_ece'), { createECDH, createPublicKey, verify, randomBytes } = await import('node:crypto');
  const e = createECDH('prime256v1'); e.generateKeys(); const auth = randomBytes(16), sub = { endpoint: 'https://web.push.apple.com/x', keys: { p256dh: P.b64u(e.getPublicKey()), auth: P.b64u(auth) } };
  const out = ece.decrypt(Buffer.from(await P.encrypt(sub, 'hola ñ')), { version: 'aes128gcm', privateKey: e, authSecret: auth }); assert.equal(out.toString(), 'hola ñ');
  const v = await P.newVapid(), h = await P.vapidHeader(v, sub.endpoint, 'https://x.y/'), jwt = /t=([^,]+), k=(.+)/.exec(h)[1].split('.'); const { d, ...pub } = v.jwk; assert.ok(verify('sha256', Buffer.from(jwt[0] + '.' + jwt[1]), { key: createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: pub.x, y: pub.y }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(jwt[2], 'base64url'))); assert.equal(JSON.parse(Buffer.from(jwt[1], 'base64url')).aud, 'https://web.push.apple.com');
});
