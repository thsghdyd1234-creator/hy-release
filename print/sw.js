/* 하는 일 없음 — 같은 주소 위쪽 합격노트의 서비스 워커(느리면 합격노트 화면을 대신 보여 줌)가 이 폴더를 맡지 않게 자리만 잡는다. */
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
