/* home.js — 홈 화면에 넣기 (나눠 쓰는 판에만 있다)
   아이폰과 아이패드는 브라우저 탭과 홈 화면 앱의 기록을 따로 둔다. 탭에 쓴 필기는 홈 화면 앱으로 넘어가지 않고,
   사파리를 일주일 쓰는 동안 이 앱을 한 번도 안 열면 탭의 기록이 지워진다. 그래서 쓰기 전에 알리고, 넣을 때까지 하루 한 번씩 세 번만 묻는다 */
(function () {
'use strict';
const HY = window.HY, UA = navigator.userAgent, ios = /iP(hone|ad|od)/.test(UA) || /Macintosh/.test(UA) && navigator.maxTouchPoints > 1;
const app = navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;
const kakao = /KAKAOTALK/i.test(UA), inn = kakao ? '카톡' : /NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|BAND\/|everytimeApp/i.test(UA) ? '이 앱' : '', br = /CriOS/.test(UA) ? '크롬' : '사파리', out = ios ? '사파리' : '크롬';
let ask = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });       // PC와 안드로이드의 크롬 · 엣지
const S = d => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SHARE = S('<path d="M12 15V3.500M8.200 7L12 3.200 15.800 7"/><path d="M8.500 10.500H6v10h12v-10h-2.500"/>'), PLUS = S('<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M12 8.500v7M8.500 12h7"/>');
const wrote = () => { try { return HY.store.D.stacks.some(s => HY.store.every(s).some(p => p.rev)); } catch (e) { return false; } };
function guide() {
  const el = HY.app.el, d = el('dialog', { id: 'home', cls: 'dlg' }), done = () => { d.close(); d.remove(); }, row = (ic, t, sm) => el('li', {}, ic, el('span', {}, el('b', {}, t), sm ? el('small', {}, sm) : ''));
  const ic = h => el('i', { html: h }), ok = el('button', { type: 'button', cls: 'main', on: { click: done } }, '알겠어요');
  if (inn) d.append(el('h2', {}, `${out}에서 열어 주세요`), el('p', {}, `${inn} 안에서 연 창에는 필기가 오래 남지 않아요.`), kakao ? '' : el('p', {}, `메뉴에서 "${out}로 열기"를 고르면 돼요.`),
    el('div', { cls: 'go' }, el('button', { type: 'button', on: { click: done } }, '여기서 보기'), kakao ? el('button', { type: 'button', cls: 'main', on: { click: () => { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href); } } }, `${out}로 열기`) : ok));
  else d.append(el('h2', {}, '먼저 홈 화면에 넣어 주세요'), el('p', {}, `${br} 탭에 쓴 필기는 홈 화면 앱으로 넘어가지 않아요. 일주일 넘게 안 열면 지워지기도 해요.`),
    el('ol', {}, row(ic(SHARE), '공유 단추를 눌러요', '안 보이면 점 세 개 안에 있어요'), row(ic(PLUS), '"홈 화면에 추가"를 골라요'), row(el('img', { src: 'icon-192.png', width: 34, height: 34, alt: '' }), '새로 생긴 hy note로 열어요')),
    wrote() ? el('p', {}, '여기에 이미 쓴 것은 백업을 받아 새 hy note에서 되살리면 돼요.') : '', el('div', { cls: 'go' }, ok));
  document.body.append(d); d.addEventListener('close', () => d.remove()); d.tabIndex = -1; d.showModal(); d.focus();
}
const tab = ios && !app || !!inn && !app;
/* 홈 화면 앱(아이폰 · 아이패드)에서 내려받기 링크를 누르면 되돌아올 단추가 없는 화면에 갇힌다(웹킷 버그 236943, 290847).
   그래서 파일은 공유 창으로 내보낸다. "파일에 저장"을 고르면 내려받은 것과 같다 */
const TYPE = { pdf: 'application/pdf', zip: 'application/zip', json: 'application/json', svg: 'image/svg+xml', dxf: 'image/vnd.dxf', png: 'image/png', jpg: 'image/jpeg' };
async function give(name, data, say) {
  const { toast, el } = HY.app, f = new File([data], name, { type: data.type || TYPE[name.split('.').pop()] || 'application/octet-stream' }), size = f.size > 1e6 ? (f.size / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1e3)) + ' KB';
  let ok = false; try { ok = !!navigator.canShare && navigator.canShare({ files: [f] }); } catch (e) { }
  if (!ok) return toast('이 기기에서는 파일로 저장할 수 없어요. 설정에서 새 판으로 올려 주세요');
  const send = async () => { try { await navigator.share({ files: [f] }); toast((say || '저장했어요').replace('내려받았어요', '저장했어요')); return true; } catch (e) { if (e && e.name === 'AbortError') { toast('저장하지 않았어요'); return true; } return false; } };
  if (await send()) return;
  /* 만드는 데 오래 걸리면 브라우저가 공유 창을 막는다. 한 번 더 누르게 한다 */
  const d = el('dialog', { cls: 'dlg', id: 'give' }), done = () => { d.close(); d.remove(); };
  d.append(el('h2', {}, '다 됐어요'), el('p', {}, `${name}, ${size}`), el('p', {}, '"파일에 저장"을 고르면 이 기기에 남아요.'), el('div', { cls: 'go' }, el('button', { type: 'button', on: { click: done } }, '그만두기'), el('button', { type: 'button', cls: 'main', on: { click: async () => { if (await send()) done(); else toast('공유 창을 열지 못했어요. 한 번 더 눌러 주세요'); } } }, '파일 저장하기')));
  document.body.append(d); d.addEventListener('close', () => d.remove()); d.tabIndex = -1; d.showModal(); d.focus();
}
HY.home = {
  app, tab, guide, give: ios && app ? give : null,
  /* 지금 이 자리의 기록이 언제 사라지는지 */
  risk: app && ios ? '홈 화면에서 이 앱을 지우면 함께 사라져요.' : tab && !inn ? `${br}에서 일주일 넘게 안 열거나 기록을 지우면 사라져요.` : '브라우저 기록을 지우면 함께 사라져요.',
  row(el, hide) {
    if (tab) return el('button', { cls: 'li', on: { click: () => { hide(); guide(); } } }, inn ? `${out}로 열기` : '홈 화면에 넣는 법');
    return ask ? el('button', { cls: 'li', on: { click: () => { hide(); const a = ask; ask = null; a.prompt(); } } }, '앱으로 설치', el('small', {}, '창이 따로 떠요')) : null;
  },
  hello() { if (!tab || HY.share && HY.share.shown) return; const L = HY.app.LS, h = L.get('home', { n: 0, d: '' }), t = new Date().toDateString(); if (h.n > 2 || h.d === t) return; L.set('home', { n: h.n + 1, d: t }); guide(); }
};
})();
