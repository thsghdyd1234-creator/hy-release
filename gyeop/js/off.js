/* off.js — 인터넷이 없어도 열리게 하고, 새 판이 나오면 물어보고 바꾼다 */
(function () {
'use strict';
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });   // 브라우저가 자리를 비울 때 이 앱의 기록은 남겨 달라고 한다
if (!('serviceWorker' in navigator)) return; try { if (window.parent !== window && /[?&]two=/.test(location.search)) return; } catch (e) { }   // 옆 칸은 큰 창이 바꿀 때 같이 바뀐다
/* 새 판은 받자마자 자리를 잡는다. 막 연 창이고 아직 손대지 않았으면 바로 바꿔 펴고, 쓰던 중이면 물어본다. 로그인하고 돌아온 창과 받은 링크를 여는 창은 끊지 않는다 */
let had = !!navigator.serviceWorker.controller, used = !!(location.hash || location.search), told = false;
for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => { used = true; }, { capture: true, passive: true });
const turn = async () => { try { await HY.store.flushLocal(); } catch (e) { } location.reload(); };
const ready = f => { const t = setInterval(() => { if (!window.HY || !HY.ready) return; clearInterval(t); f(); }, 200); };
navigator.serviceWorker.addEventListener('controllerchange', () => {
  if (!had) { had = true; return; } if (told) return; told = true;
  ready(() => { if (!used && performance.now() < 20000) turn(); else HY.app.toast('새 판이 나왔어요', '바꾸기', turn); });
});
navigator.serviceWorker.register('sw.js').then(r => {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { }); });
}).catch(() => { });
})();

/* 공유로 받은 파일과 '연결 프로그램'으로 연 파일을 편다 */
(() => {
  const up = f => new Promise(ok => { const go = () => window.HY && HY.ready && HY.app ? ok(HY.app.take(f)) : setTimeout(go, 120); go(); });
  const pull = async () => { if (!window.caches) return; const c = await caches.open('gyeop-in'), F = []; for (const k of await c.keys()) { const r = await c.match(k); await c.delete(k); if (r) F.push(new File([await r.blob()], decodeURIComponent(r.headers.get('x-name') || '받은 파일'), { type: r.headers.get('content-type') || '' })); } if (F.length) up(F); };
  if (/[?&]in=1/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash); pull().catch(() => { });
  if (window.launchQueue) launchQueue.setConsumer(async p => { if (p.files && p.files.length) up(await Promise.all(p.files.map(h => h.getFile()))); });
})();
