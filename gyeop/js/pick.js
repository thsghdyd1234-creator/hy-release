/* pick.js — 종이 고르기
   책상 위에 종이를 늘어놓고 집는다. 보이는 것은 모두 실제 비율로 그린 진짜 종이다 */
(function () {
'use strict';
const HY = window.HY, P = HY.paper, M = HY.store, { max, min, round, floor, ceil } = Math; let X, S, mode, at, back, hot;
const el = (...a) => HY.app.el(...a), T = () => P.TY[S.t], recent = () => HY.app.LS.get('papers', ['grid', 'line', 'dot']);
const kind = t => { const Y = P.TY[t || S.t]; return P.name(Y.t, Y.v ? S.v[Y.t] || Y.d : Y.date ? P.stamp(Y.t, S.d) : '', S.c); };
const note = k => { const p = P.parse(k), n = P.name(p.t, p.T.date ? 'x' : p.v, p.c).replace(':x', ''); HY.app.LS.set('papers', [n, ...recent().filter(q => q !== n)].slice(0, 6)); };
const scaleOf = k => { const p = P.parse(k); return p.t === 'scale' || p.t === 'floors' ? +p.v : 0; };
const now = k => P.parse(k).T.date ? P.name(P.parse(k).t, '', P.parse(k).c) : k;

function open(m, page) {
  hot = 0; mode = m || 'new'; at = page || null; const o = HY.app.LS.get('pick', {}); S = { g: 'base', t: 'grid', v: {}, c: 'white', z: 'a4', ...o, d: new Date() }; if (!P.TY[S.t]) S.t = 'grid';
  if (at) { const p = P.parse(at.kind === 'cover' ? at._st.book.paper : at.kind); S.t = p.t; S.c = p.c; if (p.T.v) S.v[p.t] = p.v; if (p.T.date && p.v) S.d = P.day(p.v); } S.g = T().g;
  HY.app.hidePop(); close(true); back = document.activeElement; X = el('div', { id: 'pp', role: 'dialog', 'aria-label': '종이 고르기' }); const V = el('div', { id: 'ppv', on: { click: () => close() } }); document.getElementById('app').append(V, X); paint(); const b = X.querySelector('.on'); if (b) b.focus({ preventScroll: true });
}
function close(q) { for (const i of ['pp', 'ppv']) { const e = document.getElementById(i); if (e) e.remove(); } if (!q && back && back.isConnected) back.focus({ preventScroll: true }); X = null; }
const keep = () => HY.app.LS.set('pick', { t: S.t, g: S.g, v: S.v, c: S.c, z: S.z });
const size = () => mode === 'new' ? P.SIZE[S.z] : [at.w, at.h];

function paint() {
  X.textContent = ''; const seg = el('div', { cls: 'ppg', role: 'tablist' }, P.GROUP.map(([g, n]) => el('button', { role: 'tab', cls: g === S.g ? 'on' : '', 'aria-selected': g === S.g, on: { click: () => { if (S.g === g) return; hot = 0; S.g = g; const L = P.ORDER.filter(t => P.TY[t].g === g); if (!L.includes(S.t)) S.t = L[0]; paint(); } } }, n)), el('button', { cls: 'x', 'aria-label': '닫기', on: { click: () => close() } }, '×'));
  X.append(seg, el('div', { cls: 'ppb' }), el('div', { cls: 'ppf' })); body(); foot();
}
/* 종이들: 고른 크기와 색 그대로 */
function body() {
  const B = X.querySelector('.ppb'), [w, h] = size(), r = min(2, window.devicePixelRatio || 1), n = P.ORDER.filter(t => P.TY[t].g === S.g).length; B.textContent = ''; const BW = B.clientWidth - 34, BH = B.clientHeight - 46; let k = min(.52, 170 / w, 158 / h);   /* 한눈에 다 들어가는 만큼 크게 */
  for (let q = min(250 / w, 300 / h); q > k; q *= .95) { const c = floor((BW + 6) / (w * q + 22)); if (c && ceil(n / c) * (h * q + 58) - 18 <= BH) { k = q; break; } } B.style.setProperty('--pw', max(92, round(w * k) + 14) + 'px');
  for (const t of P.ORDER.filter(t => P.TY[t].g === S.g)) {
    const cv = document.createElement('canvas'), W = round(w * k), H = round(h * k), K = kind(t); cv.width = W * r; cv.height = H * r; cv.style.cssText = `width:${W}px;height:${H}px`; const g = cv.getContext('2d'), px = W * r / w; g.scale(px, px); g.fillStyle = P.paint(K); g.fillRect(0, 0, w, h); P.draw(g, K, w, h, px, { thick: 1 });
    B.append(el('button', { cls: 'sh' + (t === S.t ? ' on' : ''), 'data-t': t, 'aria-pressed': t === S.t, on: { click: () => { if (hot === t) return go(); hot = S.t = t; for (const b of B.children) { const y = b.dataset.t === t; b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); } foot(); } } }, el('span', { cls: 'pc', css: `height:${H}px` }, cv), el('b', {}, P.TY[t].n)));
  }
}
const seg = (L, on, f) => el('div', { cls: 'sg' }, L.map(([k, n]) => el('button', { cls: k === on ? 'on' : '', 'aria-pressed': k === on, on: { click: () => f(k) } }, n)));
function foot() {
  const F = X.querySelector('.ppf'), Y = T(), re = () => { keep(); body(); foot(); }, book = at && HY.book.is(at._st); F.textContent = ''; const R = el('div', { cls: 'op' });
  if (Y.v) R.append(el('label', {}, Y.u === '1:' ? '축척' : '간격'), seg(Y.v.map(v => [v, Y.u === '1:' ? '1:' + v : String(v)]), +(S.v[Y.t] || Y.d), v => { S.v[Y.t] = v; re(); }));
  if (Y.date) { const mv = n => { S.d = P.day(P.parse(P.step(kind(), n)).v); re(); }; R.append(el('label', {}, '날짜'), el('div', { cls: 'sg dt' }, el('button', { 'aria-label': '앞으로', on: { click: () => mv(-1) } }, '‹'), el('span', {}, P.when(kind())), el('button', { 'aria-label': '뒤로', on: { click: () => mv(1) } }, '›'))); }
  if (mode === 'new') R.append(el('label', {}, '크기'), seg(Object.entries(P.SIZE).map(([k, v]) => [k, v[2]]), S.z, z => { S.z = z; re(); }));
  R.append(el('label', {}, '종이'), el('div', { cls: 'cs' }, Object.entries(P.COLOR).map(([k, [n, c]]) => el('button', { cls: k === S.c ? 'on' : '', css: `background:${c}`, 'aria-label': n, title: n, 'aria-pressed': k === S.c, on: { click: () => { S.c = k; re(); } } }))));
  const G = el('div', { cls: 'go' }); if (mode === 'new') G.append(el('button', { on: { click: () => go('book') } }, '노트로 묶어 시작'), el('button', { cls: 'main', on: { click: () => go() } }, '이 종이로 시작')); else if (book) G.append(el('button', { on: { click: () => go('one') } }, '이 쪽만'), el('button', { cls: 'main', on: { click: () => go() } }, at.kind === 'cover' ? '속지로 쓰기' : '이 쪽부터 쓰기')); else G.append(el('button', { on: { click: () => go('add') } }, '다음 쪽으로 붙이기'), !at.base && el('button', { cls: 'main', on: { click: () => go() } }, '이 쪽에 깔기'));
  F.append(R, G);
}
function go(how) {
  const K = kind(), [w, h] = size(), z = scaleOf(K); keep(); note(K); close(true);
  if (mode === 'new') {
    const d = new Date(), p = P.parse(K), nm = p.T.date ? P.when(K) + ' ' + p.T.n : `${d.getMonth() + 1}월 ${d.getDate()}일 ${p.T.g === 'base' ? how === 'book' ? '노트' : '종이' : p.T.n}`;
    if (how === 'book') { const s = HY.book.make(p.T.date ? { day: '하루 계획', week: '한 주 계획', month: '달력', plan5: '공정표' }[p.t] : nm, { paper: K, wh: [w, h] }); s.pages[1].scale = z; HY.app.adopt(s, 1); } else HY.app.create(K, null, nm, w, h, null, z); if (S.z === 'gr' && p.T.g === 'base') { const { pg, st } = HY.app.s; pg.gr = 1; M.touchPage(pg); M.touchStack(st); if (!HY.app.LS.get('told-gr', 0)) { HY.app.LS.set('told-gr', 1); HY.app.toast('오른쪽이나 아래 끝에 쓰면 종이가 넓어져요'); } } return;
  }
  const st = at._st, book = HY.book.is(st);
  if (how === 'add') { HY.app.addPage({ kind: K, w: at.w, h: at.h, scale: z }); return; }
  const L = book ? how === 'one' ? [at] : st.pages.slice(at.kind === 'cover' ? 1 : st.pages.indexOf(at)).filter(p => p === at || !HY.book.inked(p)) : [at], was = [], put = (p, k, s) => { p.kind = k; if (s || scaleOf(k)) p.scale = s || scaleOf(k); M.touchPage(p); }; let k = K;
  for (const p of L) { if (p.base || p.kind === 'cover') continue; was.push([p, p.kind, p.scale, k]); put(p, k); k = P.step(k); } const old = book && st.book.paper; if (book && how !== 'one') { st.book.paper = K; }
  const bump = () => { st.bv = (st.bv || 0) + 1; M.touchStack(st); HY.app.refresh(); }; bump(); if (was.length) HY.app.push({ undo: () => { for (const [p, a, s] of was) { p.kind = a; p.scale = s; M.touchPage(p); } if (old) st.book.paper = old; bump(); }, redo: () => { for (const [p, , , b] of was) put(p, b); if (old) st.book.paper = K; bump(); }, pg: was[0][0] }); HY.app.toast(P.label(K) + (was.length > 1 ? `, ${was.length}쪽에 깔았어요` : '. 쓴 것은 그대로예요'), '무르기', HY.app.undo);
}
/* 책상 '새 종이' 더미에 얹는 최근 종이의 띠 */
function strip(k, w, h) { const r = 2, cv = document.createElement('canvas'), px = 1.7 * r; cv.width = w * r; cv.height = h * r; const g = cv.getContext('2d'); g.fillStyle = P.paint(k); g.fillRect(0, 0, cv.width, cv.height); g.scale(px, px); g.translate(-8, -(P.parse(k).T.g === 'base' ? 21 : 9)); P.draw(g, now(k), 210, 297, px, { thick: 1 }); return cv; }
addEventListener('keydown', e => { if (!X) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } else if (e.key === 'Enter' && !/^BUTTON$/.test(document.activeElement.tagName)) { e.preventDefault(); go(); } else if (e.key.startsWith('Arrow') && document.activeElement.dataset.t) { const L = [...X.querySelectorAll('.sh')], i = L.indexOf(document.activeElement), n = max(1, floor(X.querySelector('.ppb').clientWidth / (L[0].offsetWidth + 6))), j = i + { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key]; if (L[j]) { e.preventDefault(); L[j].focus(); L[j].click(); } e.stopImmediatePropagation(); } else if (!e.metaKey && !e.ctrlKey) e.stopImmediatePropagation(); }, true);
HY.pick = { open, close, recent, strip, now, note, scaleOf, get on() { return !!X; } };
})();
