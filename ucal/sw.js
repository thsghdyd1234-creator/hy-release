// 같은 주소(github.io)를 합격노트 · hy 겹 등과 같이 쓴다 → 저장분은 ucal- 것만 지우고, 내 폴더 것만 맡는다
const C='ucal-2';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','manifest.json','icon.png'].map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ucal-')&&x!=C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||!u.href.startsWith(self.registration.scope))return;
e.respondWith((async()=>{const c=await caches.open(C);try{const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}catch(x){return await c.match(e.request,{ignoreSearch:true})||(e.request.mode=='navigate'&&await c.match('./'))||Response.error()}})())});
