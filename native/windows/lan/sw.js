const cacheName='shwann-2.4.7-a',files=['hub.js','hub.css','./','index.html','mobile.css','parser.js','mobile.js','mark.svg','coast.svg','manifest.webmanifest','icon192.png','icon512.png','touch.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&files.some(n=>new URL(n,self.registration.scope).href===e.request.url)){
  e.respondWith(fetch(e.request).then(res=>{if(res.ok){const copy=res.clone();caches.open(cacheName).then(c=>c.put(e.request,copy)).catch(()=>{})}return res}).catch(()=>caches.match(e.request)));
 }
});
