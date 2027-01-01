const name='concise-v1.0',urls=['./','./index.html','./app.js','./app.webmanifest','./icon.png'];
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(urls.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('concise-')&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim()));
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(name).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)))}
