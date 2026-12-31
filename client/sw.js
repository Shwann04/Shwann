const releaseVersion='2.4.7';
const cacheName='shwann-web-REVISION',files=/*LIST*/[];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);await cache.addAll(files);await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys();await Promise.all(names.filter(n=>/^shwann-(22|23|241|242|243|245|246|web)-/.test(n)&&n!==cacheName).map(n=>caches.delete(n)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 const key=u.pathname==='/app/'?'/app':u.pathname==='/app/install.png'?'/install.png':u.pathname;
 if(r.method!=='GET'||u.origin!==location.origin||!files.includes(key))return;
 event.respondWith((async()=>{
   const cache=await caches.open(cacheName);
   if(r.mode==='navigate'){
     try{const live=await fetch(r);if(live.ok)return live}catch{}
     return await cache.match(key)||await cache.match('/app')||Response.error();
   }
   return await cache.match(key)||fetch(r);
 })());
});
