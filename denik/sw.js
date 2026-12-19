const C='denik-v1';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','index.html','manifest.json','icon-180.png'])));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const key=u.pathname.endsWith('/')?new Request('./'):e.request;
  e.respondWith(caches.open(C).then(c=>c.match(key,{ignoreSearch:true}).then(hit=>{const net=fetch(e.request).then(r=>{if(r.ok)c.put(key,r.clone());return r}).catch(()=>hit);return hit||net})))});
