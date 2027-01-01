const C='imber-v27',M='imber-models';
const FILES=['./','index.html','style.css','tourney.css','game.js','logo.webp','logo-wide.webp','intro/storm.webp','intro/wall.webp','fonts/titulo.woff2','fonts/texto.woff2','manifest.json','icon-192.png','icon-512.png','apple-touch-icon.png',...'thomy gasti yair roy roi rotem shadma tapi damian polak'.split(' ').map(x=>`faces/${x}.webp`)];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'no-cache'})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('imber-')&&x!==C&&x!==M).map(x=>caches.delete(x)))));self.clients.claim()});
// models carry their version in the address, so a saved one is always right; everything else asks the server first
const model=async r=>{const c=await caches.open(M),h=await c.match(r);if(h)return h;const n=await fetch(r);if(n.ok){await c.delete(r,{ignoreSearch:true});await c.put(r,n.clone())}return n};
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;if(u.pathname.endsWith('.glb')){e.respondWith(model(e.request));return}
e.respondWith(fetch(u.pathname+u.search,{cache:'no-cache'}).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
// tournament notifications
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}e.waitUntil(self.registration.showNotification(d.title||'Imber Kombat',{body:d.body||'',tag:d.tag||'imber',renotify:true,icon:'icon-192.png',badge:'icon-192.png'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>{const c=l.find(x=>new URL(x.url).pathname.startsWith(new URL('./',location).pathname));if(c){c.postMessage('tour');return c.focus()}return self.clients.openWindow('./#t')}))});
