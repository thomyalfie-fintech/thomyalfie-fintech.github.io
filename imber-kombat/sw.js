const C='imber-v23';
const FILES=['./','index.html','style.css','game.js','logo.webp','logo-wide.webp','fonts/titulo.woff2','fonts/texto.woff2','fighters/gasti.glb','fighters/roy.glb','fighters/polak.glb','fighters/tapi.glb','fighters/yair.glb','fighters/thomy.glb','fighters/damian.glb','fighters/shadma.glb','fighters/rotem.glb','fighters/roi.glb','manifest.json','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('imber-')&&x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request)))});
