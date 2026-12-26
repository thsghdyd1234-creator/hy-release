/* two.js — 노트 두 권 나란히. 옆 칸은 이 앱을 한 번 더 편 것이다. 두 창에서 같은 노트를 써도 합쳐지는 것(store.js)을 그대로 쓴다.
   펜 고르기와 복사한 것은 두 칸이 함께 쓴다 */
(function () {
'use strict';
const HY = window.HY, A = HY.app, M = HY.store, D = M.D, el = A.el, Q = document.getElementById('two');
let F = null; const own = s => !s.gone && s.id !== 'parts', mate = () => { try { const w = HY.pane ? parent : F && F.contentWindow; return w && w.HY && w.HY.ready ? w.HY : null; } catch (e) { return null; } };
const can = !HY.pane && !!Q && /^http/.test(location.protocol) && !window.claude;
async function open(id) {
  if (!can) return; A.hidePop(); if (HY.zoom) HY.zoom.close(); if (HY.hap.on) HY.hap.close(); if (F) await close(true); await M.flushLocal().catch(() => { }); Q.textContent = ''; Q.append(el('p', { cls: 'wait' }, '옆에 펴는 중이에요')); F = el('iframe', { title: '옆에 편 노트', allow: 'clipboard-write; clipboard-read; microphone' }); F.src = location.pathname + '?two=' + encodeURIComponent(id); Q.append(F); const f = F; let n = 0;
  api.on = true; HY.hap.place(); A.tools(); const t = setInterval(() => { if (F !== f || ++n > 300) return clearInterval(t); if (mate()) { clearInterval(t); Q.classList.add('up'); pens(); } }, 100);
}
async function close(quick) {
  if (!F) return; const f = F, m = mate(); F = null; if (m) try { await m.store.flushLocal(); m.store.flushCloud && m.store.S.cloud && await Promise.race([Promise.resolve(m.store.flushCloud()).catch(() => { }), new Promise(r => setTimeout(r, 1500))]); } catch (e) { } f.remove(); Q.classList.remove('up'); if (!quick) { api.on = false; HY.hap.place(); A.tools(); } setTimeout(() => M.adopt().catch(() => { }), 400);
}
function choose(a) {
  const L = D.stacks.filter(own).sort((x, y) => (y.at || y.m || 0) - (x.at || x.m || 0)), s = A.s.st, B = el('div', { cls: 'two_' }, L.slice(0, 60).map(q => el('button', { cls: 'li', on: { click: () => open(q.id) } }, q.title || '이름 없는 종이', el('small', {}, q === s ? '지금 보는 노트의 다른 쪽도' : `${q.pages.length}쪽`))));
  A.pop(a, [el('h2', {}, '옆에 펼 노트'), B]);
}
function menu(a) {
  const li = (t, f, n) => el('button', { cls: 'li', on: { click: () => { A.hidePop(); f(); } } }, t, n ? el('small', {}, n) : ''), m = mate(), o = m && m.app.s.st;
  A.pop(a, [el('h2', {}, '노트 두 권 나란히'), el('button', { cls: 'li', on: { click: () => choose(a) } }, '다른 노트로 바꾸기', el('small', {}, o ? o.title : '')), li('서로 자리 바꾸기', () => HY.hap.swap()), li('반반으로', () => HY.hap.half()), li('옆 노트 닫기', () => close())]);
}
/* 한쪽에서 고른 펜은 다른 쪽에서도 */
function pens() { const m = mate(), T = A.s.T; if (m) m.app.sync(JSON.parse(JSON.stringify({ tool: T.tool === 'lz' || T.tool === 'la' ? 'pen' : T.tool, i: T.i, pens: T.pens, hi: T.hi, tp: T.tp, er: T.er, cc: T.cc, neat: T.neat, rub: T.rub, rl: T.rl, todo: T.todo, finger: T.finger, hl: T.hl }))); }
const api = HY.two = { can, on: false, open, close, choose, menu, pens, clip(c) { const m = mate(); if (m) m.hand.take(c && structuredClone(c)); }, guard() { const m = mate(); if (m) m.app.penned(1); } };
})();
