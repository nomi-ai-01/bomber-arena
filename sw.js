const C='bomber-v10',CORE=['./','index.html','style.css','game.js','manifest.json','icon.svg','icon-192.png','icon-512.png','icon-maskable-512.png'],EXTRA=['screenshot-narrow.png','screenshot-wide.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE).then(()=>Promise.all(EXTRA.map(u=>c.add(u).catch(()=>{}))))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
/* cache first (instant + works offline), refresh cache in background when online */
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.location.origin))return;
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(m=>{
  const net=fetch(e.request).then(r=>{if(r&&r.ok){const c=r.clone();caches.open(C).then(x=>x.put(e.request,c))}return r}).catch(()=>null);
  if(m){e.waitUntil(net);return m}
  return net.then(r=>r||caches.match('index.html'));
 }));
});
