/* Bomber Arena service worker
 * ONE place to bump the version: V (keep in sync with VERSION in js/config.js).
 * - code (html/js/css/json): network-first, cache fallback -> updates arrive on the next load
 * - models, lib, images: cache-first -> instant + offline (models are cached the first time they are used,
 *   or all at once from Settings > Download for offline)
 */
const V='3.0.0',C='bomber-'+V;
const CORE=["./", "index.html", "style.css", "manifest.json", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "js/main.js", "js/config.js", "js/icons.js", "js/i18n.js", "js/storage.js", "js/stages.js", "js/engine.js", "js/ai.js", "js/fx.js", "js/audio.js", "js/input.js", "js/ui.js", "js/selftest.js", "js/render3d.js", "js/render2d.js", "js/textures.js", "lib/three.module.min.js", "lib/loaders/GLTFLoader.js", "lib/utils/SkeletonUtils.js", "lib/utils/BufferGeometryUtils.js"];
const isStatic=u=>/\/(models|lib)\//.test(u.pathname)||/\.(png|svg|gltf|glb|jpg|webp|woff2?)$/.test(u.pathname);
self.addEventListener('install',e=>{
 e.waitUntil(caches.open(C).then(c=>Promise.all(CORE.map(u=>c.add(u).catch(()=>{})))));
 self.skipWaiting();
});
self.addEventListener('activate',e=>{
 e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',e=>{if(e.data==='SKIP')self.skipWaiting()});
async function networkFirst(req,u){
 const c=await caches.open(C);
 try{
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),4500);
  const r=await fetch(req.mode==='navigate'?req:u.href,req.mode==='navigate'?{signal:ctl.signal}:{cache:'no-cache',signal:ctl.signal});
  clearTimeout(t);
  if(r&&r.ok){c.put(req.mode==='navigate'?'index.html':req,r.clone());return r}
  throw 0;
 }catch(x){
  return (await c.match(req,{ignoreSearch:true}))||(await c.match('index.html'))||Response.error();
 }
}
async function cacheFirst(req){
 const c=await caches.open(C),m=await c.match(req,{ignoreSearch:true});
 if(m)return m;
 try{const r=await fetch(req);if(r&&r.ok)c.put(req,r.clone());return r}catch(x){return Response.error()}
}
self.addEventListener('fetch',e=>{
 const q=e.request;
 if(q.method!=='GET')return;
 const u=new URL(q.url);
 if(u.origin!==self.location.origin)return;
 e.respondWith(isStatic(u)?cacheFirst(q):networkFirst(q,u));
});
