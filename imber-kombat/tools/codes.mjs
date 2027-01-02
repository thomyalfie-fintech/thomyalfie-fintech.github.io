// Makes each friend's entry code and seals their private key with it: node tools/codes.mjs <private-links.txt> <codes.txt> <words.txt>
// The code list is secret and never goes in this repository. src/codes.js can be public: a code is three random words out of
// about 1,000 and every guess costs a million hash rounds.
import fs from 'fs'; import { webcrypto as c } from 'crypto';
const [src, out, words] = process.argv.slice(2); if (fs.existsSync(out)) { console.error('codes already exist: ' + out); process.exit(1); }
const W = fs.readFileSync(words, 'utf8').trim().split(/\s+/), N = 1e6, b64 = b => Buffer.from(b).toString('base64url'), enc = s => new TextEncoder().encode(s);
const pick = () => { const o = new Set(); while (o.size < 3 || [...o].join('').length < 12) { if (o.size > 2) o.clear(); const v = c.getRandomValues(new Uint32Array(1))[0]; if (v < 2 ** 32 - 2 ** 32 % W.length) o.add(W[v % W.length]); } return [...o]; };
const salt = c.getRandomValues(new Uint8Array(16)), seals = {}, list = [];
for (const [, id, d] of fs.readFileSync(src, 'utf8').matchAll(/#me=([a-z]+)\.([\w-]+)/g)) {
  const code = pick(), iv = c.getRandomValues(new Uint8Array(12)), k = await c.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: N }, await c.subtle.importKey('raw', enc(code.join('')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  seals[id] = b64(iv) + '.' + b64(await c.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc(id) }, k, enc(d))); list.push([id, code.join(' ')]);
}
fs.writeFileSync(out, 'IMBER KOMBAT: código de cada amigo. Mandale a cada uno el suyo, por privado.\nQuien tenga un código puede jugar como ese luchador.\n\nLink del juego, para el grupo: https://thomyalfie-fintech.github.io/imber-kombat/\n\n' + list.map(([i, k]) => i.toUpperCase().padEnd(9) + k).join('\n') + '\n', { flag: 'wx' });
fs.writeFileSync('src/codes.js', `// Written by tools/codes.mjs: each friend's key, sealed with their own code\nexport const SALT = '${b64(salt)}', ROUNDS = ${N}, SEALS = ${JSON.stringify(seals, null, 1)};\n`);
console.log(list.length, 'codes');
