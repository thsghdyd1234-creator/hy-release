/* off.js — 인터넷이 없어도 열리게 하고, 새 판이 나오면 물어보고 바꾼다 */
(function () {
'use strict';
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });   // 브라우저가 자리를 비울 때 이 앱의 기록은 남겨 달라고 한다
if (!('serviceWorker' in navigator)) return; let go = false;
const ask = w => { const t = setInterval(() => { if (!window.HY || !HY.ready) return; clearInterval(t); HY.app.toast('새 판이 나왔어요', '바꾸기', async () => { go = true; await HY.store.flushLocal(); w.postMessage('go'); }); }, 300); };
navigator.serviceWorker.register('sw.js').then(r => {
  if (r.waiting && navigator.serviceWorker.controller) ask(r.waiting);
  r.addEventListener('updatefound', () => { const w = r.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ask(w); }); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { }); });
}).catch(() => { });
navigator.serviceWorker.addEventListener('controllerchange', () => { if (go) location.reload(); });
})();
