const cache='lets-speak-v1.1-01',assets=['./','./index.html','./app.js','./app.webmanifest','./icon.png'];
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()));
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('lets-speak-v')&&k!==cache).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(cache).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))}