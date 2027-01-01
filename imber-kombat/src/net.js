import { Peer } from 'peerjs';
import { PUB } from './keys.js';
import { SALT, ROUNDS, SEALS } from './codes.js';
export const VERSION = 11;
const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' }, enc = s => new TextEncoder().encode(s);
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const jwk = id => ({ kty: 'EC', crv: 'P-256', x: PUB[id][0], y: PUB[id][1] });
export async function sign(id, d, text) { const k = await crypto.subtle.importKey('jwk', { ...jwk(id), d }, ALG, false, ['sign']); return b64(await crypto.subtle.sign(SIG, k, enc(text))); }
export async function verify(id, sig, text) { try { const k = await crypto.subtle.importKey('jwk', jwk(id), ALG, false, ['verify']); return await crypto.subtle.verify(SIG, k, un(sig), enc(text)); } catch { return false; } }
// does this personal key really belong to that fighter?
export async function checkKey(id, d) { if (!Object.hasOwn(PUB, id)) return false; try { return await verify(id, await sign(id, d, 'ok'), 'ok'); } catch { return false; } }
// a friend types their own code: it unlocks their personal key, which stays on the phone. Slow on purpose, so codes cannot be guessed
export const tidyCode = s => (s || '').normalize('NFD').toLowerCase().replace(/[^a-z]/g, '').slice(0, 40);
export async function openCode(text) {
  const code = tidyCode(text), raw = s => un(s.replace(/-/g, '+').replace(/_/g, '/')); if (code.length < 12) return null;
  const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: raw(SALT), iterations: ROUNDS }, await crypto.subtle.importKey('raw', enc(code), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  for (const id in SEALS) { const [iv, box] = SEALS[id].split('.'); try { return { id, d: new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(iv), additionalData: enc(id) }, k, raw(box))) }; } catch { /* not this one */ } }
  return null;
}
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map(n => ABC[n % ABC.length]).join('');
export const cleanCode = s => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
function server() { const m = /[?&]peer=(\d+)/.exec(location.search); return m && ['127.0.0.1', 'localhost'].includes(location.hostname) ? { host: '127.0.0.1', port: +m[1], path: '/' } : {}; }

export class Online {
  // on: status(text) · start(rival, side) · data(msg) · again() · gone(text)
  constructor(o) { Object.assign(this, o); this.nonce = b64(crypto.getRandomValues(new Uint8Array(12))); this.open = true; this.host ? this.listen() : this.join(); }
  // Both phones say "I'm here" every second, so a rival who vanishes is noticed quickly.
  // If this phone was the one asleep, the clock starts again.
  beat() {
    let last = performance.now(); this.heard = last;
    this.pulse = setInterval(() => { const n = performance.now(); if (n - last > 3000) this.heard = n; last = n; if (!this.ctl?.open) return; try { this.ctl.send({ k: 'ping' }); } catch {} if (n - this.heard > 9000) this.fail('Your rival left the match.'); }, 1000);
    this.bye = () => { try { this.ctl?.send({ k: 'bye' }); } catch {} }; addEventListener('pagehide', this.bye);
  }
  fail(t) { if (!this.open) return; this.close(); this.on.gone(t); }
  listen() {
    this.on.status('Creating the match…'); const p = this.peer = new Peer('imberk-' + this.code, { debug: 0, ...server() });
    p.on('open', () => this.on.status('ready')); p.on('connection', c => this.wire(c)); this.errs(p);
  }
  join() {
    this.on.status('Looking for the match…'); const p = this.peer = new Peer({ debug: 0, ...server() }); this.errs(p);
    p.on('open', () => this.dial());
    this.to = setTimeout(() => { if (!this.rival) this.fail(this.asleep ? 'Your friend does not have the game open. Ask them to open it and send a new link.' : 'Could not connect. Ask your friend to create the match again, or try with Wi-Fi.'); }, 90000);
  }
  dial() {
    if (!this.open || this.rival) return; const p = this.peer, id = 'imberk-' + this.code, old = [this.ctl, this.fast]; this.ctl = this.fast = null; old.forEach(c => c?.close());
    this.wire(p.connect(id, { label: 'ctl', reliable: true, serialization: 'json' })); this.wire(p.connect(id, { label: 'fast', reliable: false, serialization: 'json' }));
  }
  errs(p) {
    p.on('error', e => {
      // Going to WhatsApp to send the link puts the browser to sleep and drops the service: come back, do not give up.
      if (e.type === 'network' && (this.playing || this.wasOpen)) return;
      if (e.type === 'peer-unavailable' && !this.host) { this.asleep = true; this.on.status('Waiting for your friend to go back to the game…'); clearTimeout(this.re); this.re = setTimeout(() => this.dial(), 2000); return; }
      this.fail(({ 'unavailable-id': 'That code is taken. Create the match again.' })[e.type] || 'No connection to the match service. Check your internet and try again.'); });
    p.on('open', () => { this.wasOpen = true; });
    p.on('disconnected', () => { if (this.open && !this.playing) setTimeout(() => { if (this.open && !p.destroyed) p.disconnected && p.reconnect(); }, 800); });
  }
  wire(c) {
    if (this.host && this[c.label]?.open) { c.on('open', () => c.close()); return; } // someone is already in
    if (c.label !== 'ctl' && c.label !== 'fast') return c.close(); this[c.label] = c;
    c.on('open', () => { if (c.label === 'ctl') { this.on.status('Connecting…'); c.send({ k: 'hello', v: VERSION, id: this.id, look: this.look, n: this.nonce }); } this.check(); });
    c.on('data', d => { if (this[c.label] !== c || !d) return; c.label === 'fast' ? this.on.data(d) : this.ctlMsg(d); });
    c.on('close', () => { if (this[c.label] === c && this.open) this.fail('Your rival left the match.'); });
  }
  async ctlMsg(d) {
    this.heard = performance.now(); if (d.k === 'ping') return;
    if (d.k === 'hello') {
      if (d.v !== VERSION) return this.fail('One of the two phones has an old version. Close the game on both and open it again.');
      if (d.id === this.id) return this.fail('You cannot fight yourself: that link belongs to your own fighter.');
      if (this.expect && d.id !== this.expect) return this.fail('That is not the rival expected in this match.');
      this.their = d; this.ctl.send({ k: 'proof', s: await sign(this.id, this.key, `${this.code}|${d.n}|${this.id}`) });
      if (this.proof) this.judge();
    } else if (d.k === 'proof') { this.proof = d.s; if (this.their) this.judge(); }
    else if (d.k === 'ready') { this.theyReady = true; this.check(); }
    else if (d.k === 'again') { this.theyAgain = true; if (d.look) this.their.look = d.look; this.tryAgain(); this.on.again(); }
    else if (d.k === 'bye') this.fail('Your rival left the match.');
  }
  async judge() { if (this.rival) return; if (!await verify(this.their.id, this.proof, `${this.code}|${this.nonce}|${this.their.id}`)) return this.fail('That player could not prove which fighter is theirs.'); this.rival = this.their; this.check(); }
  check() { if (!this.rival || !this.fast?.open || !this.ctl?.open || this.playing) return; if (!this.sent) { this.sent = true; this.ctl.send({ k: 'ready' }); } if (this.theyReady) { clearTimeout(this.to); this.go(); } }
  go() { this.playing = true; if (!this.pulse) this.beat(); this.round = (this.round || 0) + 1; this.meAgain = this.theyAgain = false; this.on.start(this.rival, this.host ? 0 : 1); }
  send(m) { try { if (this.fast?.open) this.fast.send({ ...m, g: this.round }); } catch {} }
  again(look) { this.look = look; this.meAgain = true; this.ctl.send({ k: 'again', look }); this.tryAgain(); }
  tryAgain() { if (this.meAgain && this.theyAgain) this.go(); }
  close() { if (!this.open) return; this.open = false; clearTimeout(this.to); clearTimeout(this.re); clearInterval(this.pulse); removeEventListener('pagehide', this.bye); try { this.ctl?.send({ k: 'bye' }); } catch {} const p = this.peer; setTimeout(() => p?.destroy(), 250); }
}
