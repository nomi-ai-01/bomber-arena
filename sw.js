const C='bomber-v11',CORE=['./','index.html','style.css','game.js','manifest.json','icon.svg','icon-192.png','icon-512.png','icon-maskable-512.png'],EXTRA=['screenshot-narrow.png','screenshot-wide.png','view3d.js','lib/three.module.min.js','lib/loaders/GLTFLoader.js','lib/utils/BufferGeometryUtils.js','lib/utils/SkeletonUtils.js','models/Alien.gltf','models/Alien_Tall.gltf','models/Alien_Tall_Texture.png','models/Alien_Texture.png','models/Bat.gltf','models/Bat_Texture.png','models/Bee.gltf','models/Bee_Texture.png','models/Chicken.gltf','models/Chicken_Texture.png','models/Crab.gltf','models/Crab_Texture.png','models/Cthulhu.gltf','models/Cthulhu_Texture.png','models/Cyclops.gltf','models/Cyclops_Texture.png','models/Deer.gltf','models/Deer_Texture.png','models/Demon.gltf','models/Demon_Texture.png','models/Ghost.gltf','models/Ghost_Texture.png','models/GreenDemon.gltf','models/GreenDemon_Texture.png','models/Mushroom.gltf','models/Mushroom_Texture.png','models/Panda.gltf','models/Panda_Texture.png','models/Penguin.gltf','models/Penguin_Texture.png','models/Pig.gltf','models/Pig_Texture.png','models/Skull.gltf','models/Skull_Texture.png','models/YellowDragon.gltf','models/YellowDragon_Texture.png','models/Yeti.gltf','models/Yeti_Texture.png'];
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
