// Redraws the intro pictures (intro/<id>-<side>.webp and -eyes.webp) from the 3D models. Run it again when a model changes.
// NM=<node_modules with three and esbuild> PW=<node_modules with playwright> node tools/busts.mjs [id id ...]
import { createRequire } from 'module'; import { createServer } from 'http'; import fs from 'fs'; import path from 'path';
const root = path.resolve(import.meta.dirname, '..'), { buildSync } = createRequire(process.env.NM + '/')('esbuild'), { chromium } = createRequire((process.env.PW || process.env.NM) + '/')('playwright');
const src = `import * as THREE from 'three'; import { bust } from './src/bust.js'; import { CHARS } from './src/chars.js'; import { baseLook } from './src/items.js'; import { need, trim } from './src/model.js'; import { buildStage } from './src/stage.js';
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }), sc = new THREE.Scene(); r.toneMapping = THREE.CustomToneMapping; buildStage(sc, r);
window.ids = CHARS.map(c => c.id); window.draw = async (id, side) => { const c = CHARS.find(c => c.id === id); await need([id]); const o = bust(r, sc.environment, c, baseLook(c), side, 640, 1000).map(k => k.toDataURL('image/webp', .84)); trim([id]); return o; };`;
const js = buildSync({ stdin: { contents: src, resolveDir: root }, bundle: true, write: false, format: 'iife', nodePaths: [process.env.NM] }).outputFiles[0].text;
const srv = createServer((q, a) => { const p = q.url.split('?')[0]; if (p === '/') return a.end('<script src="/b.js"></script>'); if (p === '/b.js') return a.end(js); try { a.end(fs.readFileSync(path.join(root, path.normalize(p)))); } catch { a.statusCode = 404; a.end(); } }).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r)); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage(); await pg.goto(`http://127.0.0.1:${srv.address().port}/`); await pg.waitForFunction(() => window.draw);
for (const id of process.argv.length > 2 ? process.argv.slice(2) : await pg.evaluate(() => ids)) for (const s of [0, 1]) (await pg.evaluate(([i, s]) => draw(i, s), [id, s])).forEach((u, e) => fs.writeFileSync(`${root}/intro/${id}-${s}${e ? '-eyes' : ''}.webp`, Buffer.from(u.split(',')[1], 'base64')));
await b.close(); srv.close();
