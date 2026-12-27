/* 합격노트 설치형: 앱 파일을 기기에 담아 두어 인터넷이 없어도 열리게 해요. 온라인이면 항상 새 판을 먼저 받아요. */
const V='hapnote-20261227-2335', FONT='hapnote-fonts', LIB='hapnote-lib-k1';
const CORE=["./", "index.html", "app.bin", "manifest.webmanifest", "version.json", "data/arch.json.bin", "data/archp.json.bin", "data/astudy.json.bin", "data/banks.json.bin", "data/comp.json.bin", "data/cstudy.json.bin", "data/fstudy.json.bin", "data/gfx-c.json.bin", "data/gfx-d.json.bin", "data/gfx-f.json.bin", "data/history.json.bin", "data/khist.json.bin", "data/lib.json.bin", "data/ncs.json.bin", "data/nstudy.json.bin", "data/rc.json.bin", "data/sched.json.bin", "data/toeic.json.bin", "data/xlab.json.bin", "data/xlab.xlsx.bin", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('hapnote-')&&k!==V&&k!==FONT&&k!==LIB).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const net=(req,ms)=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),ms); fetch(req).then(r=>{clearTimeout(t);res(r)},e=>{clearTimeout(t);rej(e)})});
self.addEventListener('fetch',e=>{
 const req=e.request; if(req.method!=='GET') return;
 let u; try{u=new URL(req.url)}catch(err){return}
 if(u.origin===self.location.origin){const S=new URL(self.registration.scope).pathname, d=u.pathname.startsWith(S)?u.pathname.slice(S.length).split('/'):['','']; if(d.length>1&&!['data','icons','img'].includes(d[0])) return} // 같은 주소 아래의 다른 앱: 내 폴더만 맡음
 if(u.origin===self.location.origin){
  if(u.pathname.includes('/data/pdf/')){ // 자료실: 이름에 내용 지문이 있어 바뀌지 않으므로 한 번 받은 것을 계속 씀
   e.respondWith((async()=>{const c=await caches.open(LIB), m=await c.match(req); if(m) return m; const r=await fetch(req); if(r&&r.ok) c.put(req,r.clone()).catch(()=>{}); return r})()); return}
  e.respondWith((async()=>{
   const cache=await caches.open(V);
   try{const r=await net(req,4000); if(r&&r.ok&&r.type==='basic'&&!u.search) cache.put(req,r.clone()); return r}
   catch(err){const m=await cache.match(req,{ignoreSearch:true})||(req.mode==='navigate'?await cache.match('index.html'):null); if(m) return m; return fetch(req)}
  })());
 }else if(/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)||(u.hostname==='cdn.jsdelivr.net'&&/suit/i.test(u.pathname))){
  e.respondWith((async()=>{const cache=await caches.open(FONT), m=await cache.match(req); const f=fetch(req).then(r=>{if(r&&(r.ok||r.type==='opaque')) cache.put(req,r.clone()); return r}).catch(()=>null); return m||(await f)||Response.error()})());
 }
});
