// Web Push (RFC 8291 + 8292) with the crypto that every Worker and Node already has.
const te = new TextEncoder(), cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
export const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const EC = { name: 'ECDH', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', namedCurve: 'P-256' };
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
// only the real push services, so nobody can make this server call other addresses
const HOSTS = [/^fcm\.googleapis\.com$/, /^(.+\.)?push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^(.+\.)?notify\.windows\.com$/];
export function cleanSub(s) {
  try { const u = new URL(s.endpoint), { p256dh, auth } = s.keys; if (u.protocol !== 'https:' || u.port || s.endpoint.length > 1000 || !HOSTS.some(h => h.test(u.hostname)) || unb64u(p256dh).length !== 65 || unb64u(auth).length !== 16) return null; return { endpoint: u.href, keys: { p256dh, auth } }; } catch { return null; }
}
export async function newVapid() { const k = await crypto.subtle.generateKey(SIG, true, ['sign', 'verify']); return { pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) }; }
export async function encrypt(sub, text) {
  const ua = unb64u(sub.keys.p256dh), salt = crypto.getRandomValues(new Uint8Array(16)), me = await crypto.subtle.generateKey(EC, true, ['deriveBits']), pub = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey));
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, EC, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(unb64u(sub.keys.auth), secret, cat(te.encode('WebPush: info\0'), ua, pub), 32), cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), pub, body);
}
export async function vapidHeader(v, endpoint, subject) {
  const e = o => b64u(te.encode(JSON.stringify(o))), head = e({ typ: 'JWT', alg: 'ES256' }) + '.' + e({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject });
  const k = await crypto.subtle.importKey('jwk', v.jwk, SIG, false, ['sign']); return `vapid t=${head}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(head)))}, k=${v.pub}`;
}
// 'gone' means that the phone no longer wants messages and its entry can be deleted
export async function send(v, sub, msg, subject, ttl = 3600) {
  try { const r = await fetch(sub.endpoint, { method: 'POST', redirect: 'manual', headers: { Authorization: await vapidHeader(v, sub.endpoint, subject), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: 'high' }, body: await encrypt(sub, JSON.stringify(msg)) });
    await r.body?.cancel(); return r.ok ? 'ok' : r.status === 404 || r.status === 410 ? 'gone' : 'fail ' + r.status; } catch { return 'fail'; }
}
