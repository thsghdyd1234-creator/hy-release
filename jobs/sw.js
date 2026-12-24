// 채용 공정표 — 앱 화면은 저장해 두고, 공고 데이터는 늘 새로 받되 인터넷이 없으면 마지막 것을 씀
const V = 'acs-v2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/apple-touch-icon-v2.png', 'icons/icon-192-v2.png', 'icons/icon-512-v2.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.concat('data.json')))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('acs-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const fresh = u.pathname.endsWith('data.json') || e.request.mode === 'navigate' || u.pathname.endsWith('index.html');
  if (fresh) {
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(ca => ca.put(e.request, c)); } return r; })
      .catch(() => caches.open(V).then(c => c.match(e.request, {ignoreSearch: true}).then(r => r || (e.request.mode === 'navigate' ? c.match('index.html') : Response.error())))));
  } else {
    e.respondWith(caches.open(V).then(c => c.match(e.request)).then(r => r || fetch(e.request)));
  }
});
