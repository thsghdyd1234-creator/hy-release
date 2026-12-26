/* 인터넷이 없어도 열리게: 앱 파일을 통째로 이 기기에 둔다. 같은 주소의 다른 앱은 건드리지 않는다 (hystudio- 로 시작하는 것만).
   V · L 은 build.py 가 채운다. 구글로 가는 요청은 만지지도 담지도 않는다. */
const V="70096dad13",L=["./", "js/ver.js", "js/store.js", "js/engine.js", "js/pad.js", "font/PretendardVariable.woff2", "font/LICENSE.txt", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open('hystudio-'+V);await Promise.all(L.map(async u=>{const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw new Error(u);await c.put(u,r)}));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('hystudio-')&&k!=='hystudio-'+V)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith((async()=>{const c=await caches.open('hystudio-'+V);return await c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})||fetch(e.request)})())});
