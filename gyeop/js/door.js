/* door.js — 합격노트에 다는 문 하나.
   hy note 안에서 열렸을 때만 일한다: 로그인 화면을 건너뛰고, 기록 보관과 AI 해설을 이 앱의 것으로 쓴다.
   합격노트 쪽을 닫아 두면 '화면이 꺼진 것'으로 알려 공부 시간이 저 혼자 늘지 않는다.
   혼자 열면 아무 일도 하지 않으므로 합격노트는 그대로다. */
(function () {
  'use strict'; let H = null; try { H = window.parent !== window && window.parent.HY && window.parent.HY.hap ? window.parent.HY.hap : null; } catch (e) { }
  if (!H) return; window.HYDOOR = 1; const c = { use: n => { try { return H.cap(n); } catch (e) { return Promise.resolve(null); } } };
  window.HYCLAUDE = c;   // window.claude 는 뷰어가 먼저 차지하고, 액자 안의 액자에서는 답이 없다
  const D = Document.prototype, h = Object.getOwnPropertyDescriptor(D, 'hidden'), off = () => { try { return H.off || h.get.call(document); } catch (e) { return false; } };
  try { Object.defineProperty(document, 'hidden', { configurable: true, get: off }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => off() ? 'hidden' : 'visible' }); } catch (e) { }
})();
