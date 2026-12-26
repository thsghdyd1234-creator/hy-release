/* look.js — 꾸미기
   책상, 새 종이, 펜, 표지를 한 벌로 바꾼다. 색은 책상 위에 진짜로 깔리는 물건에서 가져왔다.
   책상색만 정하면 글자와 상태색은 읽히는 만큼 저절로 맞춘다. 이미 쓴 종이는 바꾸지 않는다 */
(function () {
'use strict';
const HY = window.HY = window.HY || {}, KEY = 'hy-gyeop-look', R = document.documentElement, $ = id => document.getElementById(id), { max, min, round, abs, sin, PI } = Math;
const uri = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`, svg = (w, h, b) => uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${b}</svg>`);
const grain = () => { let d = ''; for (let i = 0; i < 15; i++) { const y = 10 + i * 20 + 5 * sin(i * 2.3), a = 2 + 3 * abs(sin(i * 1.7)), q = i * 1.3; let s = ''; for (let x = 0; x <= 420; x += 30) s += (x ? 'L' : 'M') + x + ' ' + (y + a * sin(x / 420 * 2 * PI + q) + a * .4 * sin(x / 420 * 4 * PI + q * 2)).toFixed(1); d += `<path d="${s}" fill="none" stroke="#7A5427" stroke-opacity="${(.1 + .1 * abs(sin(i * 3.1))).toFixed(2)}" stroke-width="${(.8 + abs(sin(i)) * .9).toFixed(1)}"/>`; } return svg(420, 310, d); };
const PAT = {
  mat: ['눈금', () => svg(100, 100, '<path d="M20 0V100M40 0V100M60 0V100M80 0V100M0 20H100M0 40H100M0 60H100M0 80H100" stroke="#fff" stroke-opacity=".09"/><path d="M.5 0V100M0 .5H100" stroke="#fff" stroke-opacity=".22"/>')],
  ply: ['나뭇결', grain]
};
/* 이름: [책상, 무늬, 새 종이 색, 표지, 펜 셋, 형광펜] */
const SET = {
  base: ['콘크리트', '#CBCBC5', '', 'white', 'kraft', ['#17181A', '#CF2A1E', '#1D55B0'], '#FFD400'],
  white: ['흰 작업대', '#ECEDEB', '', 'white', 'kent', ['#17181A', '#CF2A1E', '#1D55B0'], '#FFD400'],
  ply: ['자작 합판', '#DEC9A4', 'ply', 'cream', 'kraft', ['#2E2620', '#B5341F', '#2B5F80'], '#F5C518'],
  board: ['제도판', '#C3D2C6', '', 'mint', 'green', ['#17181A', '#B92C1B', '#1B6B57'], '#F2D43A'],
  mat: ['커팅 매트', '#2C584B', 'mat', 'white', 'ink', ['#17181A', '#CF2A1E', '#1D55B0'], '#FFD400'],
  sky: ['하늘', '#BFD3E0', '', 'sky', 'sky', ['#1C2B3A', '#C93A2B', '#1F5FA8'], '#FFD95A'],
  peach: ['살구', '#EBCDBE', '', 'pink', 'brick', ['#33231F', '#C2402C', '#2B5F80'], '#FFC24D'],
  lilac: ['라벤더', '#D3CBE1', '', 'lilac', 'lilac', ['#2A2433', '#C43A4B', '#5B3F9E'], '#F7D94C'],
  navy: ['남색 가죽', '#25324A', '', 'cream', 'navy', ['#1B2A44', '#B92C1B', '#2C6FB0'], '#F2CB52'],
  night: ['밤 독서실', '#1E2023', '', 'black', 'ink', ['#17181A', '#CF2A1E', '#1D55B0'], '#FFD400']
};
const INKS = { base: '기본', ply: '갈색 잉크', board: '제도', sky: '파란 잉크', lilac: '보라', navy: '남색 잉크' };
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }, store = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } };
let L = { set: 'base', desk: '#CBCBC5', pat: '', paper: 'white', cover: 'kraft', mode: 'auto', ...load() };
/* ── 색 셈 ── */
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => max(0, min(255, round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * k)); };
const lum = c => rgb(c).map(v => (v /= 255) <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0), con = (a, b) => { const x = lum(a), y = lum(b); return (max(x, y) + .05) / (min(x, y) + .05); };
const fit = (c, bgs, need, to) => { for (let k = 0; k <= 1; k += .04) { const q = mix(c, to, k); if (bgs.every(b => con(q, b) >= need)) return q; } return to; };
const isDark = c => con(c, '#FFFFFF') > con(c, '#000000');
function vars(desk) {
  if (isDark(desk)) { let sheet = mix(desk, '#FFFFFF', .09); if (con(sheet, '#FFFFFF') < 7) sheet = mix(desk, '#000000', .5); const B = [desk, sheet], f = (c, n) => fit(c, B, n, '#FFFFFF'); return { desk, sheet, ink: f('#EFEEE9', 7), mut: f('#B1B2AD', 4.6), rule: f('#D9D8D2', 6), soft: 'rgba(255,255,255,.2)', press: 'rgba(255,255,255,.1)', past: '#1F4F8E', link: f('#9CC2F2', 4.6), due: f('#FF7A66', 4.6), ask: f('#7BD3BB', 4.6), yarn: f('#CFA6EC', 4.6), onyarn: '#24132E', edge: '#D9D8D2' }; }
  const f = (c, n) => fit(c, [desk], n, '#000000'); return { desk, sheet: '#FFFFFF', ink: f('#17181A', 7), mut: f('#4A4B48', 4.7), rule: '#17181A', soft: 'rgba(23,24,26,.18)', press: 'rgba(23,24,26,.09)', past: '#1C4E8F', link: f('#1C4E8F', 4.6), due: f('#B92C1B', 4.6), ask: f('#1B6B57', 4.6), yarn: f('#7A3E9D', 4.6), onyarn: '#fff', edge: mix(desk, '#FFFFFF', .8) };
}
const sysDark = matchMedia('(prefers-color-scheme:dark)'), dim = c => { const l = lum(c); return l < .06 ? c : mix(c, '#101214', .84); };
const KEYS = Object.keys(vars('#CBCBC5'));
function apply() {
  const night = L.mode === 'dark' || L.mode === 'auto' && sysDark.matches, desk = night ? dim(L.desk) : L.desk, dk = isDark(desk);
  if (L.desk === '#CBCBC5' && !L.pat) { KEYS.forEach(k => R.style.removeProperty('--' + k)); if (L.mode === 'auto') delete R.dataset.theme; else R.dataset.theme = L.mode; }   // 처음 모습은 원래 색 그대로
  else { const v = vars(desk); KEYS.forEach(k => R.style.setProperty('--' + k, v[k])); R.style.colorScheme = ''; R.dataset.theme = dk ? 'dark' : 'light'; }
  R.style.setProperty('--deskim', PAT[L.pat] ? PAT[L.pat][1]() : 'none');
}
apply(); sysDark.addEventListener('change', apply);

/* ── 새로 만드는 것에 입히기 ── */
const recolor = (k, c) => { const P = HY.paper, q = P.parse(k); return P.name(q.t, q.v, c); };
function toNew() { const S = HY.app.LS, o = S.get('pick', {}); o.c = L.paper; S.set('pick', o); const a = [...new Set(S.get('papers', ['grid', 'line', 'dot']).map(k => recolor(k, L.paper)))]; S.set('papers', a); }
const pens = (a, hi) => { const T = HY.app.s.T; a.forEach((c, i) => { if (T.pens[i]) T.pens[i].c = c; }); T.hi.c = hi; HY.app.penSaved(); };
const snap = () => { const T = HY.app.s.T, S = HY.app.LS; return { L: { ...L }, p: T.pens.map(p => p.c), h: T.hi.c, k: S.get('pick', {}), a: S.get('papers', null) }; };
function restore(s) { L = s.L; store(L); const S = HY.app.LS; S.set('pick', s.k); s.a ? S.set('papers', s.a) : localStorage.removeItem('hy-gyeop-papers'); pens(s.p, s.h); done(); }
function done() { apply(); const A = HY.app; if (!$('desk').hidden) A.desk(); A.edge(); A.req(); if (X) body(); }
function set(o) { Object.assign(L, o); store(L); if ('paper' in o) toNew(); done(); }
function wear(k) { const [, desk, pat, paper, cover, p, h] = SET[k]; Object.assign(L, { set: k, desk, pat, paper, cover }); store(L); toNew(); pens(p, h); done(); }
/* 펴 놓은 노트에도: 종이 색과 표지만. 쓴 것은 그대로, 되돌릴 수 있다 */
const able = () => { const { st } = HY.app.s; return st && !st.lk && !st.tmp && $('desk').hidden && st.pages.some(p => !p.base) ? st : null; };
function toOpen() {
  const st = able(); if (!st) return; const M = HY.store, bk = HY.book.is(st), was = st.pages.filter(p => !p.base && p.kind !== 'cover').map(p => [p, p.kind, recolor(p.kind, L.paper)]), b = bk ? { ...st.book } : null, nb = bk ? { ...st.book, cover: L.cover, paper: recolor(st.book.paper, L.paper) } : null;
  const go = i => { for (const w of was) { w[0].kind = w[i]; M.touchPage(w[0]); } if (bk) st.book = { ...(i === 2 ? nb : b) }; st.bv = (st.bv || 0) + 1; M.touchStack(st); HY.app.refresh(); }; go(2); HY.app.push({ undo: () => go(1), redo: () => go(2), pg: HY.app.s.pg }); close(); HY.app.toast('이 노트에도 입혔어요. 쓴 것은 그대로예요', '무르기', HY.app.undo);
}

/* ── 고르는 판 ── 옆에 떠서, 고르는 대로 뒤의 책상이 바뀐다 */
let X = null, first = null;
/* 작은 책상: 표지, 종이, 펜 세 자루와 형광펜까지 고를 것 그대로 */
function scene(k, w, h) {
  const [, desk, pat, paper, cover, p, hi] = SET[k], C = HY.book.COVER[cover], P = HY.paper.COLOR[paper][1], dk = isDark(P), ink = c => dk ? HY.paper.lift(c) : c, im = PAT[pat] ? `<image/>` : '';
  const S = [[13, 'M46 27q3-5 6 0t6 0 6 0 6 0 6 0', p[0]], [20, 'M46 38q3-5 6 0t6 0 6 0 6 0', p[1]], [0, 'M46 49q3-5 6 0t6 0 6 0 6 0 6 0', p[2]]];
  const e = document.createElement('span'); e.className = 'sc'; e.style.cssText = `background:${desk}${PAT[pat] ? ' ' + PAT[pat][1]() : ''};background-size:${pat === 'mat' ? '60px' : '260px'}`;
  e.innerHTML = `<svg viewBox="0 0 110 72" aria-hidden="true"><rect x="13" y="14" width="33" height="46" fill="rgba(0,0,0,.18)"/><rect x="11" y="12" width="33" height="46" fill="${C[1]}"/><rect x="11" y="12" width="2.600" height="46" fill="rgba(0,0,0,.16)"/><rect x="18.500" y="21" width="20" height="10" fill="${C[2]}" stroke="rgba(23,24,26,.6)" stroke-width=".6"/><rect x="41" y="17" width="45" height="46" fill="rgba(0,0,0,.18)"/><rect x="39" y="15" width="45" height="46" fill="${P}"/><path d="M57 47h14" stroke="${hi}" stroke-opacity="${dk ? .5 : .75}" stroke-width="6"/>${S.map(([, d, c]) => `<path d="${d}" fill="none" stroke="${ink(c)}" stroke-width="1.7" stroke-linecap="round"/>`).join('')}<g transform="translate(91 14)">${[...p, hi].map((c, i) => `<rect x="${i * 4}" y="${i % 2 * 3}" width="2.700" height="38" fill="${c}" stroke="#fff" stroke-opacity=".55" stroke-width=".5"/>`).join('')}</g></svg>`; return e;
}
function body() {
  const el = HY.app.el, B = X.querySelector('.lkb'), y = B.scrollTop, T = HY.app.s.T; B.textContent = '';
  const same = k => { const s = SET[k]; return L.desk === s[1] && L.pat === s[2] && L.paper === s[3] && L.cover === s[4]; }, on = Object.keys(SET).find(same);
  B.append(el('div', { cls: 'lks' }, Object.keys(SET).map(k => el('button', { cls: k === on ? 'on' : '', 'aria-pressed': k === on, 'data-k': k, on: { click: () => wear(k) } }, scene(k), el('b', {}, SET[k][0])))));
  const row = (t, ...q) => el('div', { cls: 'lkr' }, el('span', {}, t), el('div', {}, q.flat())), sw = (c, n, o, f, im) => el('button', { cls: 'sw' + (o ? ' on' : ''), css: `background:${c}${im ? ' ' + im : ''}`, 'aria-label': n, title: n, 'aria-pressed': !!o, on: { click: f } });
  const own = !Object.values(SET).some(s => s[1] === L.desk), inp = el('input', { type: 'color', value: L.desk.toLowerCase(), 'aria-label': '책상 색 직접 고르기', on: { input: e => { Object.assign(L, { desk: e.target.value.toUpperCase(), pat: '' }); store(L); apply(); HY.app.edge(); lab.style.background = e.target.value; lab.style.color = isDark(e.target.value) ? '#fff' : '#17181A'; }, change: () => done() } }), lab = el('label', { cls: 'mine' + (own ? ' on' : ''), css: own ? `background:${L.desk};color:${isDark(L.desk) ? '#fff' : '#17181A'}` : '' }, '내 색', inp);
  B.append(el('h3', {}, '따로 고르기'),
    row('책상', Object.values(SET).map(s => sw(s[1], s[0], s[1] === L.desk && s[2] === L.pat, () => set({ desk: s[1], pat: s[2] }), PAT[s[2]] && PAT[s[2]][1]())), lab),
    row('새 종이', Object.entries(HY.paper.COLOR).map(([k, [n, c]]) => sw(c, n, k === L.paper, () => set({ paper: k })))),
    row('새 표지', Object.entries(HY.book.COVER).map(([k, [n, c]]) => sw(c, n, k === L.cover, () => set({ cover: k })))),
    row('펜', Object.entries(INKS).map(([k, n]) => { const p = SET[k][5], o = p.every((c, i) => T.pens[i] && T.pens[i].c === c); return el('button', { cls: 'ik' + (o ? ' on' : ''), 'aria-label': n, title: n, 'aria-pressed': o, on: { click: () => { pens(p, SET[k][6]); done(); } } }, [...p, SET[k][6]].map(c => el('i', { css: 'background:' + c }))); })),
    row('밝기', el('div', { cls: 'seg' }, [['auto', '기기 따라'], ['light', '밝게'], ['dark', '어둡게']].map(([k, n]) => el('button', { cls: L.mode === k ? 'on' : '', 'aria-pressed': L.mode === k, on: { click: () => set({ mode: k }) } }, n)))));
  const F = X.querySelector('.lkf'); F.textContent = ''; const ch = JSON.stringify(snap()) !== JSON.stringify(first); F.append(...[el('button', { ...(ch ? {} : { disabled: true }), on: { click: () => restore(JSON.parse(JSON.stringify(first))) } }, '처음대로'), able() ? el('button', { on: { click: toOpen } }, '이 노트에도 입히기') : null, el('button', { cls: 'main', on: { click: () => close() } }, '다 했어요')].filter(Boolean)); B.scrollTop = y;
}
function open() { const el = HY.app.el; HY.app.hidePop(); $('toast').hidden = true; close(); first = snap(); X = el('div', { id: 'lk', role: 'dialog', 'aria-label': '꾸미기' }, el('header', {}, el('h2', {}, '꾸미기'), el('small', {}, '이미 쓴 종이는 그대로예요'), el('button', { cls: 'x', 'aria-label': '닫기', on: { click: () => close() } }, '×')), el('div', { cls: 'lkb' }), el('div', { cls: 'lkf' })); $('app').append(X); body(); }
function close() { if (X) X.remove(); X = null; }
addEventListener('keydown', e => { if (X && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
HY.look = { get night() { return L.mode === 'dark' || L.mode === 'auto' && sysDark.matches || lum(L.desk) < .02; }, open, close, vars, con, isDark, dim, SET, get L() { return L; }, get on() { return !!X; }, get name() { const k = Object.keys(SET).find(k => SET[k][1] === L.desk && SET[k][2] === L.pat); return k ? SET[k][0] : '내 색'; } };
})();
