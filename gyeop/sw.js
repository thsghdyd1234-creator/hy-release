/* 인터넷이 없어도 열리게: 앱 파일을 통째로 이 기기에 둔다. 같은 주소에 다른 앱이 있어도 gyeop- 으로 시작하는 것만 만진다. 개인정보 안내는 건드리지 않는다 */
const V = "2f3999c29d6c", L = ["app.css", "data/hand.json", "data/note/elev.json", "data/note/plan_1.json", "data/note/plan_2.json", "font/LICENSE.txt", "font/PretendardVariable.woff2", "font/pretendard.css", "guide/cover.jpg", "icon-180.png", "icon-192.png", "icon-512.png", "./", "js/acct.js", "js/app.js", "js/book.js", "js/cad.js", "js/door.js", "js/drive.js", "js/figs.js", "js/hand.js", "js/hap.js", "js/home.js", "js/ink.js", "js/keep.js", "js/link.js", "js/neat.js", "js/off.js", "js/out.js", "js/paper.js", "js/pdf.js", "js/pick.js", "js/quiz.js", "js/rec.js", "js/sample.js", "js/share.js", "js/stick.js", "js/store.js", "js/time.js", "js/view.js", "lib/cmap-cns.json", "lib/cmap-gb.json", "lib/cmap-ja.json", "lib/cmap-ko.json", "lib/licenses.txt", "lib/pdf-fonts.json", "lib/pdf-lib.min.js", "lib/pdf.min.js", "lib/pdf.worker.min.js", "manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open('gyeop-' + V); await Promise.all(L.map(async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u); await c.put(u, r); }));
  await self.skipWaiting();   // 기다리게 두면 새로 고쳐도 옛 판이 나온다
})()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('gyeop-') && k !== 'gyeop-' + V && k !== 'gyeop-in') await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'go' && e.source && e.source.navigate) e.waitUntil(e.source.navigate(e.source.url).catch(() => { }));   /* 예전 판 창의 '바꾸기' 단추 */ });
/* 다른 앱의 '공유'에서 hy note를 고르면 파일이 여기로 온다. 서버로 보내지 않고 이 기기에 잠깐 두었다가 앱이 꺼내 편다 */
const take = async r => { try { const d = await r.formData(), c = await caches.open('gyeop-in'), t = Date.now(); let i = 0; for (const f of d.getAll('f')) if (f && f.size) await c.put('./in/' + t + '-' + i++, new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || '받은 파일') } })); } catch (x) { } return Response.redirect('./?in=1', 303); };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method === 'POST' && u.origin === location.origin && u.pathname === new URL('./share', self.registration.scope).pathname) return e.respondWith(take(e.request)); if (e.request.method !== 'GET' || u.origin !== location.origin || /\/privacy\.html$/.test(u.pathname)) return;
  e.respondWith((async () => { const c = await caches.open('gyeop-' + V); return await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }) || fetch(e.request); })());
});
