/* app.js — 화면과 손동작
   오른손은 쓰기만, 왼손은 종이만(덮기·들추기·되감기). 도구는 전부 왼쪽 가장자리에 있다 */
(function () {
'use strict';
const HY = window.HY, K = HY.ink, M = HY.store, W = HY.view, D = M.D, { max, min, abs, round, hypot, floor } = Math;
HY.pane = (() => { try { return window.parent !== window && !!parent.HY && new URLSearchParams(location.search).get('two') || ''; } catch (e) { return ''; } })();   // 옆 칸으로 펴진 창이면 처음 펼 노트
const $ = id => document.getElementById(id), now = () => Date.now();
const LS = { get(k, d) { try { const v = localStorage.getItem('hy-gyeop-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { if (HY.pane && k === 'last') return; try { localStorage.setItem('hy-gyeop-' + k, JSON.stringify(v)); } catch (e) { } } };
function el(tag, at, ...ch) { const n = document.createElement(tag); for (const k in at || {}) { const v = at[k]; if (v === undefined || v === false) continue; if (k === 'on') for (const e in v) n.addEventListener(e, v[e]); else if (k === 'cls') n.className = v; else if (k === 'css') n.style.cssText = v; else if (k === 'html') n.innerHTML = v; else n.setAttribute(k, v === true ? '' : v); } for (const c of ch.flat()) if (c !== null && c !== undefined && c !== false) n.append(c); return n; }
/* 앱 틀 안에서 잰 자리. 합격노트와 나란히 놓으면 틀이 창의 왼쪽 위에서 시작하지 않는다 */
const APP = $('app'), box = n => { const r = n.getBoundingClientRect(), a = APP.getBoundingClientRect(); return { left: r.left - a.left, right: r.right - a.left, top: r.top - a.top, bottom: r.bottom - a.top, width: r.width, height: r.height }; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const night = () => HY.look.night;
const ICON = { todo: '<svg viewBox="0 0 12 12"><rect x="1.500" y="1.500" width="9" height="9" fill="none" stroke="currentColor" stroke-width="1.800"/></svg>', done: '<svg viewBox="0 0 12 12"><path d="M2 6.500 5 9.500 10.500 2.500" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/></svg>', star: '<svg viewBox="0 0 12 12"><path d="m6 .8 1.600 3.500 3.800.4-2.800 2.600.8 3.800L6 9.200l-3.400 1.900.8-3.800L.6 4.700l3.800-.4z" fill="currentColor"/></svg>', ask: '<svg viewBox="0 0 12 12"><path d="M3.300 3.800a2.700 2.700 0 1 1 4 2.400C6.300 6.800 6 7.200 6 8" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/><rect x="5" y="9.600" width="2" height="2" fill="currentColor"/></svg>' };
const NAME = { todo: '할 일', ask: '물음', star: '중요' };
const day = t => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`; }, clock = t => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const dayNo = t => { const d = new Date(t); return floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5); };
const ago = t => { const n = dayNo(now()) - dayNo(t); return n <= 0 ? '오늘' : n === 1 ? '어제' : n < 100 ? n + '일 전' : day(t); };

/* ── 지금 보고 있는 것 ── */
let st = null, pi = 0, pg = null, cut = null, V = { s: 2, x: 0, y: 0 }, cw = 0, ch = 0, peek = 0, sel = null, flash = null;
const DEF = { pens: [{ c: '#17181A', w: .55 }, { c: '#CF2A1E', w: .6 }, { c: '#1D55B0', w: .55 }], hi: { c: '#FFD400', w: 5 }, tp: { c: '#F2CB52', w: 7 } };
const T = Object.assign({ tool: 'pen', i: 0, lock: false, left: false, finger: false }, DEF, LS.get('tool', {})); if (T.tool !== 'pen') T.tool = 'pen'; T.er = Object.assign({ r: 10, whole: false, back: false }, T.er); if (T.rub === undefined) T.rub = true; T.rl = T.rl || 2; if (T.todo === undefined) T.todo = true; M.S.noTodo = !T.todo; T.cc = T.cc || []; T.pens.forEach(p => { if (!p.kd) p.kd = T.even ? 'b' : 'f'; });
if (T.neat === undefined) T.neat = .5; if (T.hl === undefined) T.hl = true;
if (!T.v) { T.v = 2; [[.45, .55], [.55, .6], [.5, .55]].forEach(([a, b], i) => { if (T.pens[i] && T.pens[i].w === a) T.pens[i].w = b; }); }   // 처음 굵기 그대로 쓰던 펜만 새 처음 굵기로
const saveT = () => (LS.set('tool', { i: T.i, pens: T.pens, hi: T.hi, left: T.left, finger: T.finger, tp: T.tp, er: T.er, even: T.even, neat: T.neat, v: T.v, rub: T.rub, rl: T.rl, todo: T.todo, fw: T.fw, pin: T.pin, fol: T.fol, cc: T.cc, hl: T.hl }), HY.two && HY.two.pens());
const U = [], R = []; const push = op => { U.push(op); if (U.length > 200) U.shift(); R.length = 0; tools(); };
const c0 = $('c0'), c1 = $('c1'), g0 = c0.getContext('2d'), g1 = c1.getContext('2d'), cb = document.createElement('canvas'), cu = document.createElement('canvas');
const dpr = () => min(2, window.devicePixelRatio || 1), GAP = 12;
/* 쪽을 놓는 자리. 한 쪽씩이면 위아래로 한 줄, 두 쪽씩이면 책처럼 둘씩 (2 는 첫 쪽만 혼자). 노트마다, 기기마다 따로 고른다. 화면이 좁으면 한 쪽씩으로 보인다 */
const DUO = LS.get('duo', {}), duoOf = () => DUO[st.id] || 0, duo = () => cw && cw < 560 || st.pages.length < 2 ? 0 : duoOf(), MID = 5;
const TP = { P: null }, tops = () => {
  const P = st.pages, d = duo(); if (TP.P === P && TP.n === P.length && TP.q === st.av && TP.d === d && TP.s === st.id) return TP; const v = [], x = [], R = []; let y = 0;
  for (let k = 0; k < P.length;) { const two = d && !(d === 2 && !k) && P[k + 1], n = two ? 2 : 1, h = two ? max(P[k].h, P[k + 1].h) : P[k].h; R.push({ a: k, z: k + n - 1, y, h }); for (let j = 0; j < n; j++) { v.push(y); x.push(j ? P[k].w + MID : 0); } y += h + GAP; k += n; }
  /* 두 쪽씩: 가운데 접힌 데를 맞춘다. 짝이 없는 쪽은 첫 쪽이면 가운데, 끝 쪽이면 왼쪽 */
  if (d) { const c = max(...R.map(r => r.z > r.a ? P[r.a].w : 0), ...(R.length > 1 ? [0] : [P[0].w])); for (const r of R) { const o = r.z > r.a || r.a ? c - P[r.a].w : c + MID / 2 - P[r.a].w / 2; for (let j = r.a; j <= r.z; j++) x[j] += o; } }
  const I = []; for (const r of R) { r.x = x[r.a]; r.w = x[r.z] + P[r.z].w - r.x; if (d && r.z === r.a && r.a) r.w = max(r.w, P[r.a].w * 2 + MID); for (let j = r.a; j <= r.z; j++) I[j] = r; }
  return Object.assign(TP, { P, n: P.length, q: st.av, d, s: st.id, v, x, R, I });
};
const top = i => tops().v[i], left = i => tops().x[i], row = i => tops().I[i];
/* 화면의 한 점에 있는 쪽 */
const pageAt = (ox, oy, m) => { const x = (ox - V.x) / V.s, y = (oy - V.y) / V.s, r = tops().R.find(r => y > r.y - m && y < r.y + r.h + m); return !r ? -1 : r.z > r.a && x > left(r.z) - MID / 2 ? r.z : r.a; };
/* 지금 보이는 쪽만 훑는다 */
const each = fn => { const { R, v } = tops(), P = st.pages, y0 = (-20 - V.y) / V.s; let a = 0, b = R.length - 1; while (a < b) { const m = (a + b) >> 1; if (R[m].y + R[m].h < y0) a = m + 1; else b = m; } for (let i = R[a].a; i < P.length && v[i] * V.s + V.y < ch + 20; i++) if (seen(i)) fn(P[i], i); };
const S2P = (x, y) => [(x - V.x) / V.s - left(pi), (y - V.y) / V.s - top(pi)], P2S = (x, y) => [(x + left(pi)) * V.s + V.x, (y + top(pi)) * V.s + V.y];
const L = () => M.sheetsOf(pg), vis = () => L().filter(s => !s.off);
function act() { const l = L(); let s = l.find(x => x.id === pg.act && !x.off && x.type !== 'ai'); if (!s) { const my = l.filter(x => x.type !== 'ai' && !x.by); s = my.filter(x => !x.off).pop() || my.pop() ||   /* 받은 장에는 저절로 쓰지 않는다 */ l.filter(x => x.type !== 'ai').pop(); pg.act = s ? s.id : null; } return s; }

/* ── 그리기 ── */
let want = 0, cost = 5, Vp = null, slow = 0;
const req = () => { if (!want) want = requestAnimationFrame(() => { want = 0; paint(); }); };
function size() {  const r = dpr(); cw = $('stage').clientWidth; ch = $('stage').clientHeight; for (const c of [c0, c1]) { c.width = round(cw * r); c.height = round(ch * r); c.style.width = cw + 'px'; c.style.height = ch + 'px'; } cb.width = cu.width = c0.width; cb.height = cu.height = c0.height; cb.key = cu.key = ''; }
const seen = i => { const y = top(i) * V.s + V.y, p = st.pages[i]; return y < ch + 20 && y + p.h * V.s > -20 && V.x + left(i) * V.s < cw + 20 && V.x + (left(i) + p.w) * V.s > -20; };
const mm = (g, i) => { const r = dpr(); g.setTransform(V.s * r, 0, 0, V.s * r, (V.x + left(i) * V.s) * r, (V.y + top(i) * V.s) * r); };
const cutT = () => !cut ? 0 : stamp(cut).t || 1;          // 맨 아래까지 되감으면 첫 판
function paint() {
  if (!pg || $('desk').hidden === false && !fading) return;
  const t0 = performance.now(), px = V.s * dpr(), n = night(), bt = cutT(), key = [V.s, V.x, V.y, cw, ch, duo(), n, st.id, st.pages.length, st.bv || 0, pi, W.baseIx(pg, bt)].join(); SK.sync();
  if (cb.key !== key) { const g = cb.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cb.width, cb.height); each((p, i) => { mm(g, i); W.drawPaper(g, p, px, { night: n, t: p === pg ? bt : 0 }); }); cb.key = key; }
  let src = cb; const l = vis(), act_ = act();   // 아래 장을 골라 쓰면 위에 덮인 종이는 걷힌 듯 맑아진다. 안 그러면 떼는 순간 글씨가 종이 밑으로 들어가 흐려진다
 
  if (cut) {                                              // 되감는 동안: 안 변하는 아래쪽은 미리 그려 둔다
    const k2 = key + '|' + cut.i + '|' + pi + '|' + st.pages.map(p => p.ver || 0);
    if (cu.key !== k2) { const g = cu.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cu.width, cu.height); g.drawImage(cb, 0, 0); each((p, i) => { mm(g, i); if (p !== pg) M.sheetsOf(p).forEach(s => s.off || W.drawSheet(g, p, s, px)); else l.slice(0, max(0, cut.i)).forEach(s => W.drawSheet(g, p, s, px)); }); cu.key = k2; }
    src = cu;
  }
  g0.setTransform(1, 0, 0, 1, 0, 0); g0.clearRect(0, 0, c0.width, c0.height); g0.drawImage(src, 0, 0);
  if (cut) { if (cut.i >= 0) { mm(g0, pi); W.drawSheet(g0, pg, l[cut.i], px, { k: cut.k, lost: true }); } }
  else each((p, i) => { mm(g0, i); const ls = M.sheetsOf(p), soft = HY.rec ? HY.rec.late(p) : null; for (const s of ls) if (!s.off && s !== arriving) W.drawSheet(g0, p, s, px, { noVeil: p === pg && s !== act_ && ls.indexOf(s) > ls.indexOf(act_), hide: p === pg && sel && sel.live ? sel.ids : soft, lift: s.type === 'direct' ? 1 : 1 - .93 * peek }); if (soft) { g0.save(); g0.globalAlpha = .2; for (const q of p.S) if (soft.has(q.id) && ls.some(s => s.id === q.sh && !s.off)) HY.ink.drawStroke(g0, q, 0, HY.paper.dark(p)); g0.restore(); } if (HY.link) HY.link.margin(g0, p, px); if (p.bk) { const w = max(5, 13 / V.s), x = p.w - w * 1.35; g0.fillStyle = n ? '#E8E6E0' : '#17181A'; g0.beginPath(); g0.moveTo(x, -w * .5); g0.lineTo(x + w, -w * .5); g0.lineTo(x + w, w * 1.9); g0.lineTo(x + w / 2, w * 1.45); g0.lineTo(x, w * 1.9); g0.fill(); } });
  Vp = { ...V }; was(); $('cv').style.transform = ''; if (HY.zoom && HY.zoom.on) HY.zoom.paint(); live(); placeAdd(); view(); wantPdf(px);
  cost = cost * .7 + (performance.now() - t0) * .3;
}
/* PDF: 지금 보이는 자리를 화면 해상도로, 앞뒤 쪽은 미리 */
function wantPdf(px) {
  const L_ = [], near = []; let a = 1e9, z = -1; each((p, i) => { a = min(a, i); z = max(z, i); const b = W.baseAt(p, p === pg ? cutT() : 0); if (!b || b.type !== 'pdf') return; const y = top(i), x = left(i), r = [max(0, -V.x / V.s - x), max(0, -V.y / V.s - y), min(p.w, (cw - V.x) / V.s - x), min(p.h, (ch - V.y) / V.s - y)]; if (r[2] > r[0] && r[3] > r[1]) L_[p === pg ? 'unshift' : 'push']({ b, w: p.w, h: p.h, r }); });
  for (const i of duo() ? [z + 1, z + 2, a - 1, a - 2] : [z + 1, a - 1, z + 2]) { const p = st.pages[i], b = p && p.base; if (b && b.type === 'pdf') near.push({ b, w: p.w, h: p.h }); } if (L_.length || near.length || wantPdf.on) HY.pdf.want(L_, px, near); wantPdf.on = L_.length > 0;
}
/* 확대·이동 중: 빠르면 그대로 다시 그리고, 느리면 먼저 그림째 옮긴 뒤 멈추면 또렷하게 */
function moved() { if (cost < 11 || !Vp) return req(); const k = V.s / Vp.s; $('cv').style.transform = `translate(${V.x - Vp.x * k}px,${V.y - Vp.y * k}px) scale(${k})`; live(); placeAdd(); view(); if (!slow) slow = setTimeout(() => { slow = 0; req(); }, 130); }
function area(bare_) { const a = area0(); return bare_ || !HY.zoom ? a : HY.zoom.pad(a); }
function area0() { if (document.body.classList.contains('wide')) return { l: 8, r: 8, t: 8, b: 8 }; const ra = box($('rail')), t = box($('tb')), tl = box($('tools')), phone = tl.top > ch * .6 && tl.width > tl.height; return T.left ? { l: 14, r: cw - ra.left + 6, t: t.bottom + 12, b: phone ? ch - tl.top + 8 : 14 } : { l: ra.right + 6, r: 14, t: t.bottom + 12, b: phone ? ch - tl.top + 8 : 14 }; }
function fitView(i = pi) { const a = area(), p = row(i), aw = cw - a.l - a.r, ah = ch - a.t - a.b, s = min(aw / (p.w + 6), ah / (p.h + 6)); const tall = !duo() && p.h > p.w && s * p.w < aw * .62, z = tall ? min(aw / (p.w + 8), s * 1.9) : s; return { s: z, x: a.l + (aw - p.w * z) / 2 - p.x * z, y: a.t + (tall ? 4 : !i && st.pages[1] && p.h * z < ah * .6 ? 12 : (ah - p.h * z) / 2) - top(i) * z }; }
/* 폭에 꽉: 종이가 화면 폭을 채운다. 한 번 고르면 쪽을 넘겨도 그대로 */
const bleed = a => T.left ? { l: 10, r: 4 } : { l: 4, r: 10 };
function fitWide(i = pi) { const a = area(), q = bleed(a), p = row(i), z = (cw - a.l - a.r + q.l + q.r) / p.w; return { s: z, x: a.l - q.l - p.x * z, y: a.t - top(i) * z }; }
/* 한 쪽씩, 두 쪽씩 */
function setDuo(v) { if (v) DUO[st.id] = v; else delete DUO[st.id]; LS.set('duo', DUO); TP.P = null; if (T.fw) { T.fw = false; saveT(); } edge(); title(); cancelAnimationFrame(anim); V = home(); paint(); if (v && cw < 560) toast('화면이 좁아서 지금은 한 쪽씩 보여요. 넓은 화면에서는 두 쪽이 나와요'); }
function duoRow(go) { return st.pages.length < 2 ? null : el('div', { cls: 'seg duo_', role: 'group', 'aria-label': '한 화면에 볼 쪽' }, ...[[0, '한 쪽씩'], [1, '두 쪽씩'], ...(st.pages.length > 2 ? [[2, '첫 쪽 따로']] : [])].map(([v, n]) => el('button', { cls: duoOf() === v ? 'on' : '', 'aria-pressed': duoOf() === v, on: { click: () => { setDuo(v); go(); } } }, n))); }
/* 다음 쪽, 앞 쪽. 두 쪽씩이면 둘씩 넘어간다 */
function turn(d) { const { R, I } = tops(), r = R[R.indexOf(I[pi]) + d]; if (!r) return; setPage(r.a); glide(home()); }
/* 한 쪽이 다 보이게 */
function fitPage(i = pi) { const a = area(), p = row(i), aw = cw - a.l - a.r, ah = ch - a.t - a.b, z = min(aw / (p.w + 4), ah / (p.h + 4)); return { s: z, x: a.l + (aw - p.w * z) / 2 - p.x * z, y: a.t + (ah - p.h * z) / 2 - top(i) * z }; }
const home = i => T.fw === 'p' ? fitPage(i) : T.fw ? fitWide(i) : fitView(i), low = () => min(fitPage().s, fitView().s);
/* 좌우 자리. 종이가 폭 안에 들어오면 가운데에 붙들어 두어, 위아래로 넘길 때 옆으로 흔들리지 않는다 */
function sideX(x = V.x, s = V.s, i = pi) { const r = row(i); return side(x + r.x * s, r.w * s) - r.x * s; }
function side(x, w) { const a = area(), q = bleed(a), aw = cw - a.l - a.r, full = aw + q.l + q.r, L_ = a.l - q.l; if (w <= aw) return a.l + (aw - w) / 2; if (w <= full + .5) return a.l - q.l * (w - aw) / (q.l + q.r); const m = min(24, w - full); return min(L_ + m, max(L_ + full - w - m, x)); }
function clampV() { const a = area(), p = row(st.pages.length - 1), h = (p.y + p.h) * V.s, my = (ch - a.t - a.b) * .5; V.x = sideX(); V.y = min(a.t + my, max(ch - a.b - my - h, V.y)); }
let anim = 0;
function glide(to, ms = 260, done) { cancelAnimationFrame(anim); if (calm) { V = to; req(); done && done(); return; } const f = { ...V }, t0 = performance.now(); const st_ = t => { const u = min(1, (t - t0) / ms), e = 1 - Math.pow(1 - u, 3), s = f.s * Math.pow(to.s / f.s, e), q = to.s === f.s ? e : (s - f.s) / (to.s - f.s); V = { s, x: f.x + (to.x - f.x) * q, y: f.y + (to.y - f.y) * q }; u < 1 ? moved() : (V = to, req()); if (u < 1) anim = requestAnimationFrame(st_); else done && done(); }; anim = requestAnimationFrame(st_); }
function pickPage() { const { R, I } = tops(), cx = cw / 2, off = (c, a, z) => c < a ? a - c : c > z ? c - z : 0, dy = r => off(ch / 2, r.y * V.s + V.y, (r.y + r.h) * V.s + V.y), dx = i => off(cx, left(i) * V.s + V.x, (left(i) + st.pages[i].w) * V.s + V.x); let r = R.reduce((b, q) => dy(q) < dy(b) ? q : b), b = r.a; if (r === I[pi] && (r.w * V.s < cw * 1.15 || !dx(pi))) return; if (r.z > r.a && dx(r.z) < dx(r.a)) b = r.z; if (b !== pi) setPage(b); }
const AT = LS.get('at', {});
function setPage(i) { if (cut) setCut(null); clearSel(); coach(false); pi = i; pg = st.pages[i]; if (st.pages.length > 2) { AT[st.id] = pg.id; LS.set('at', AT); } act(); edge(); title(); pg._mk = new Set(M.marks(pg).map(m => m.id + m.done)); }
function placeAdd() { const b = $('addPage'), e_ = st.pages.length - 1, y = (top(e_) + st.pages[e_].h) * V.s + V.y + 12, on = !cut && $('desk').hidden && y < ch - 50 && y > 60 && !HY.book.is(st) && !/^h[qu]-/.test(st.id); b.hidden = !on; if (on) { b.style.top = y + 'px'; b.style.left = V.x + (left(e_) + st.pages[e_].w / 2) * V.s + 'px'; b.style.transform = 'translateX(-50%)'; } }

/* 펜 끝 층: 긋는 중인 획, 올가미, 고른 획, 재는 값 */
let cur = null, hover = null, lasso = null, tape = null; const SK = HY.stick;
function live() {
  const r = dpr(), g = g1; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c1.width, c1.height); if (!pg) return; mm(g, pi); const px = V.s; inky(g, px);
  if (HY.zoom) { HY.zoom.frame(g, px); HY.zoom.live(); }
  const mix = cur && cur.k === 'h' && !HY.paper.dark(pg) ? 'multiply' : ''; if (c1.style.mixBlendMode !== mix) c1.style.mixBlendMode = mix;   // 형광펜은 쓰는 동안에도 글씨 밑에 깔린 듯
}
/* 펜 끝에 보이는 것들. 확대 칸도 같은 것을 크게 그린다 */
function inky(g, px) {
  const big = px !== V.s;
  if (cur && cur.P.length) { const s = cur.snap ? { ...cur.snap, k: cur.k, c: cur.c, w: cur.w } : cur.hl ? band(cur) : { P: K.settle(cur.F ? cur.P.concat(cur.F) : cur.P, 1.6 / es(), cur.k === 'h' && cur.w), k: cur.k, c: cur.c, w: cur.w }; K.drawStroke(g, s, 0, HY.paper.dark(pg)); if (cur.snap && (pg.scale || cur.ru)) tagLen(g, cur.snap, px); }
  if (eTrail && eTrail.parts.size) { const dk = HY.paper.dark(pg); for (const [o, L] of eTrail.parts) for (const q of L) K.drawStroke(g, { k: o.k, c: o.c, w: o.w, g: q.g, P: q.P }, 0, dk); }
  if (tape) K.drawStroke(g, { k: 'm', c: T.tp.c, w: 0, P: SK.strip(tape, T.tp.w, pg) });
  if (HY.hand.LZ.on && !big) { HY.hand.LZ.draw(g, mm); mm(g, pi); }
  if (lasso) { g.beginPath(); g.moveTo(lasso[0], lasso[1]); for (let i = 2; i < lasso.length; i += 2) g.lineTo(lasso[i], lasso[i + 1]); g.strokeStyle = '#1C4E8F'; g.lineWidth = 1.6 / px; g.setLineDash([6 / px, 5 / px]); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(28,78,143,.07)'; g.fill(); }
  if (sel) {
    const b = sel.b, m = sel.live; g.save(); if (m) { g.translate(m.dx, m.dy); if (m.a) { const x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; g.translate(x, y); g.rotate(m.a); g.translate(-x, -y); } if (m.k !== 1) { g.translate(b[0], b[1]); g.scale(m.k, m.k); g.translate(-b[0], -b[1]); } for (const s of sel.ss) s.k === 'l' ? HY.link.draw(g, pg, s, HY.paper.dark(pg), sel.ss) : K.drawStroke(g, s, 0, HY.paper.dark(pg)); }
    const p = 5 / px; g.strokeStyle = '#1C4E8F'; g.lineWidth = 1.5 / px; g.setLineDash([5 / px, 4 / px]); g.strokeRect(b[0] - p, b[1] - p, b[2] - b[0] + 2 * p, b[3] - b[1] + 2 * p); g.setLineDash([]); g.fillStyle = '#fff'; const q = 7 / px; g.fillRect(b[2] + p - q, b[3] + p - q, 2 * q, 2 * q); g.strokeRect(b[2] + p - q, b[3] + p - q, 2 * q, 2 * q); if (!cut) { const [x, y] = turnAt(b); g.beginPath(); g.arc(x, y, q * 1.3, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(x, y, q * .62, -2.3, 1.7); g.stroke(); } g.restore(); if (m && m.a) { const d = round(m.a * 180 / Math.PI), t = `${d}°`, [x, y] = [(b[0] + b[2]) / 2 + m.dx, (b[1] + b[3]) / 2 + m.dy]; g.font = `700 ${15 / px}px ${W.FONT}`; const w = g.measureText(t).width + 14 / px; g.fillStyle = '#17181A'; g.fillRect(x - w / 2, y - 13 / px, w, 26 / px); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; }
  }
  if (HY.hand.RU.on && !big) { HY.hand.rDraw(g, dpr()); mm(g, pi); }
  if (flash) { const u = (performance.now() - flash.t) / 1100; if (u < 1) { const b = flash.b, p = (4 + 26 * u) / px; g.globalAlpha = 1 - u; g.strokeStyle = '#B92C1B'; g.lineWidth = 3 / px; g.strokeRect(b[0] - p, b[1] - p, b[2] - b[0] + 2 * p, b[3] - b[1] + 2 * p); g.globalAlpha = 1; if (!big) requestAnimationFrame(live); } else if (!big) flash = null; }
  if (T.tool === 'mk' && (mkAt || hover)) { g.save(); g.globalAlpha = mkAt ? .9 : .4; const dk = HY.paper.dark(pg); for (const q of mkInk(T.mk || 'todo', ...(mkAt || hover))) K.drawStroke(g, q, 0, dk); g.restore(); }
  if (hover && (T.tool === 'er')) { g.beginPath(); g.arc(hover[0], hover[1], er(), 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3 / px; g.stroke(); g.strokeStyle = 'rgba(23,24,26,.75)'; g.lineWidth = 1.3 / px; g.stroke(); }
}
/* 돌리는 손잡이: 왼쪽 아래 귀퉁이. 오른쪽 아래는 크기 */
const turnAt = b => { const d = 7 / V.s; return [b[0] - d, b[3] + d]; };
/* 긋는 화면의 배율: 확대 칸에서 쓰는 동안은 그 칸의 것 */
const es = () => HY.zoom && HY.zoom.s || V.s;
/* 글줄에 붙은 형광펜 */
const band = c => ({ k: 'h', c: c.c, w: c.hl[3], g: 'L', P: [c.hl[0], c.hl[2], .5, c.hl[1], c.hl[2], .5] }), hug = () => { if (cur && cur.k === 'h' && !cur.snap && T.hl && pg.base && pg.base.type === 'pdf') cur.hl = HY.pdf.snap(pg.base, cur.P); };
const er = () => T.er.r / es(), real = v => v * pg.scale / 1000, fmtM = v => v < 10 ? v.toFixed(2) + ' m' : v < 1000 ? v.toFixed(1) + ' m' : round(v).toLocaleString() + ' m';
function tagLen(g, s, px) {
  const P = s.P; let t, x, y;
  if (s.g === 'L') { const l = hypot(P[3] - P[0], P[4] - P[1]); t = pg.scale ? fmtM(real(l)) : (l / 10).toFixed(1) + ' cm'; x = (P[0] + P[3]) / 2; y = (P[1] + P[4]) / 2; }
  else { const b = K.bboxOf(P), a = K.areaOf(P) * pg.scale * pg.scale / 1e6; t = `${fmtM(real(b[2] - b[0]))} × ${fmtM(real(b[3] - b[1]))}, ${round(a).toLocaleString()}㎡`; x = (b[0] + b[2]) / 2; y = b[1]; }
  g.font = `700 ${15 / px}px ${W.FONT}`; const w = g.measureText(t).width + 14 / px; g.fillStyle = '#17181A'; g.fillRect(x - w / 2, y - 40 / px, w, 26 / px); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y - 26.500 / px); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}

/* ── 옆면: 쌓인 종이를 옆에서 본 모습. 획 하나가 가는 줄 하나 ── */
let B = [], baseBand = null, edgeH = 0;
/* 평소에는 이 쪽을 줄인 진짜 그림. 되감기를 누르면(또는 되감는 중이면) 쓴 순서를 쌓은 옆면으로 바뀐다 */
let eOpen = false, miT = 0; const eOn = () => eOpen || !!cut;
function mini() {
  const on = eOn(), X = $('mini'), b = $('bEdge'), n = L().length; $('edge').classList.toggle('op', on);
  const t = on ? '미리보기' : n > 1 ? `장 ${n}개, 되감기` : '되감기'; if (b._t !== t) { b._t = t; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${on ? '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3"/>' : '<path d="M4 5v5h5M4.600 10a8 8 0 1 1-.6 4M12 8v4.500l3 2"/>'}</svg><b>${t}</b>`; b.setAttribute('aria-label', on ? '미리보기로' : t); }
  if (on) return; const E = $('edge'), w = min(E.clientWidth - 14, (E.clientHeight - 6) * pg.w / pg.h); if (w < 12) return; const c = X.firstElementChild, k = [pg.id, round(w), pg.w, pg.h].join(); X.style.width = w + 'px'; X.style.height = w * pg.h / pg.w + 'px'; clearTimeout(miT);
  const go = () => { miT = 0; if (st && $('desk').hidden && !eOn()) { W.thumb(c, pg, w); X._k = k; } }; if (X._k !== k) go(); else miT = setTimeout(go, 220); view();
}
/* 지금 화면에 보이는 자리를 미리보기 위에 */
function view() {
  if (!pg || eOn()) return; const X = $('mini'), i = X.lastElementChild, a = area(), y = top(pi), w = X.clientWidth, k = w / pg.w, x = left(pi), x0 = max(0, (a.l - V.x) / V.s - x), y0 = max(0, (a.t - V.y) / V.s - y), x1 = min(pg.w, (cw - a.r - V.x) / V.s - x), y1 = min(pg.h, (ch - a.b - V.y) / V.s - y);
  i.hidden = x1 <= x0 || y1 <= y0 || (x1 - x0) * (y1 - y0) > pg.w * pg.h * .97; if (!i.hidden) i.style.cssText = `left:${x0 * k}px;top:${y0 * k}px;width:${(x1 - x0) * k}px;height:${(y1 - y0) * k}px`;
}
{ let d = false; const X = $('mini'), at = e => { const r = X.getBoundingClientRect(), a = area(), x = max(0, min(1, (e.clientX - r.left) / r.width)) * pg.w + left(pi), y = max(0, min(1, (e.clientY - r.top) / r.height)) * pg.h + top(pi); V.x = a.l + (cw - a.l - a.r) / 2 - x * V.s; V.y = a.t + (ch - a.t - a.b) / 2 - y * V.s; clampV(); moved(); view(); };
  X.addEventListener('pointerdown', e => { e.preventDefault(); if (X.lastElementChild.hidden) { const r = X.getBoundingClientRect(), a = area(), s = V.s * 2.2; return glide({ s, x: a.l + (cw - a.l - a.r) / 2 - ((e.clientX - r.left) / r.width * pg.w + left(pi)) * s, y: a.t + (ch - a.t - a.b) / 2 - ((e.clientY - r.top) / r.height * pg.h + top(pi)) * s }); } d = true; try { X.setPointerCapture(e.pointerId); } catch (_) { } at(e); }); X.addEventListener('pointermove', e => d && at(e)); for (const n of ['pointerup', 'pointercancel']) X.addEventListener(n, () => d = false);
  $('bEdge').addEventListener('click', () => { if (eOn()) { eOpen = false; coach(false); cut ? setCut(null) : edge(); } else { eOpen = true; edge(); coach(true); } }); }
function edge() {
  mini();
  const E = $('edge'), H = edgeH = E.clientHeight, cv = $('strata'), r = dpr(), l = L(), topPad = 36, vers = (pg.hist || []).length, baseH = 20 + min(3, vers) * 7, gap = 4;
  if (H < 60) return;
  const hs = l.map(s => { const n = M.events(pg, s).length; return s.off ? 9 : 10 + 8.5 * Math.sqrt(n); }), room = H - topPad - baseH - gap * l.length, sum = hs.reduce((a, b) => a + b, 0), f = min(1, room / sum), mn = min(9, room / max(1, l.length));
  B = []; let y = H - baseH - gap; baseBand = [H - baseH, H];
  l.forEach((s, i) => { const h = max(mn * (f < 1 ? .6 : 1), hs[i] * f); B.push({ sh: s, i, y1: y, y0: y - h, n: M.events(pg, s).length }); y -= h + gap; });
  cv.width = round(58 * r); cv.height = round(H * r); const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0);
  const A = act(), past = !!cut, cs = getComputedStyle(document.body), eg = cs.getPropertyValue('--edge').trim() || '#F7F7F3', ink = cs.getPropertyValue('--ink').trim() || '#17181A', mut = cs.getPropertyValue('--mut').trim() || '#4A4B48', gy = cut ? yOf(cut) : -1;
  const nowV = W.baseIx(pg, cutT()); for (let i = 0; i <= min(3, vers); i++) { const y = H - 20 - i * 7, v = i === min(3, vers) ? -1 : max(0, vers - min(3, vers)) + i, on = past && vers && v === nowV; g.fillStyle = on ? '#BCD6F5' : eg; g.fillRect(4 + (i % 2) * 2, y, 44, i ? 9 : 20); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.strokeRect(4.5 + (i % 2) * 2, y + .5, 43, (i ? 9 : 20) - 1); }
  if (pg.base) { g.strokeStyle = 'rgba(0,0,0,.35)'; const y0 = H - 20 + (vers ? 3 : 0); for (let i = 0; i < (vers ? 4 : 5); i++) { g.beginPath(); g.moveTo(8 + i * 1.5, y0 + 4 + i * 3); g.lineTo(42 - (i * 7) % 11, y0 + 4 + i * 3); g.stroke(); } }
  for (const b of B) {
    const x = b.sh === A && !past ? 10 : 4, h = b.y1 - b.y0;
    if (b.sh.off) { g.strokeStyle = mut; g.globalAlpha = .7; g.setLineDash([3, 3]); g.strokeRect(x + .5, b.y0 + .5, 38, h - 1); g.setLineDash([]); g.globalAlpha = 1; continue; }
    const t = b.sh.type; g.fillStyle = t === 'yellow' ? '#F7E9AE' : t === 'ai' ? '#DDEFE8' : eg; g.fillRect(x, b.y0, 44, h);
    const ev = M.events(pg, b.sh), n = ev.length, step = h / max(n, 1), lw = max(.8, min(2, step * .62));
    for (let i = 0; i < n; i++) {
      const e = ev[i], yy = b.y1 - (i + .5) * step, gone = past && yy < gy;
      if (e.d) { g.fillStyle = eg; g.globalAlpha = 1; g.fillRect(x + 2, yy - .7, 40, 1.4); continue; }
      const len = e.s.P ? min(1, K.lengthOf(e.s.P) / 55) : 1; g.globalAlpha = gone ? .13 : e.s.t1 > 0 ? .4 : step < .8 ? .55 : .9; g.fillStyle = e.s.c || '#1B6B57'; g.fillRect(x + 3 + (i * 7 % 5), yy - lw / 2, 6 + len * 30, lw);
    }
    g.globalAlpha = 1; g.strokeStyle = b.sh === A && !past ? ink : 'rgba(0,0,0,.45)'; g.lineWidth = b.sh === A && !past ? 1.6 : 1; g.strokeRect(x + .5, b.y0 + .5, 43, h - 1);
  }
  // 장 이름: 지금 쓰는 장 → 보이는 장 → 걷어 둔 장 순으로, 겹치지 않는 것만
  const lab = $('labs'); lab.textContent = ''; const rs = runs(), ty = rs.length ? rs[rs.length - 1].y0 : 0, put = [cut ? [yOf(cut), 14] : [ty - 19, 13]];
  for (const b of B.slice().sort((p, q) => (q.sh === A) - (p.sh === A) || p.sh.off - q.sh.off || q.i - p.i)) {
    const h = b.y1 - b.y0, two = h > 26 && b.sh.name.length > 4, hh = two ? 17 : 10, yy = min(H - 10, max(hh, (b.y0 + b.y1) / 2)); if (put.some(q => abs(q[0] - yy) < q[1] + hh)) continue; put.push([yy, hh]);
    lab.append(el('button', { cls: (b.sh === A ? 'on ' : '') + (b.sh.off ? 'off ' : '') + (two ? '' : 'one'), css: `top:${yy}px`, 'aria-label': b.sh.name + ' 장 고치기', on: { click: e => sheetPop(b.sh, e.currentTarget) } }, b.sh.name));
  }
  // 표식 색인표
  const tb = $('tabs'); tb.textContent = ''; const C = []; for (const m of M.marks(pg)) { const b = B.find(q => q.sh === m.sh); if (!b) continue; const yy = b.y1 - (m.ink[0]._b + .5) / max(1, b.n) * (b.y1 - b.y0); const c = C.find(q => abs(q.y - yy) < 19); if (c) c.ms.push(m); else C.push({ y: yy, ms: [m] }); }
  for (const c of C) { const m = c.ms.find(q => !q.done) || c.ms[0]; tb.append(el('button', { cls: m.done ? 'done' : '', css: `top:${c.y}px`, html: ICON[m.done ? 'done' : m.k], 'aria-label': `${NAME[m.k]} ${c.ms.length}개, 종이에서 보기`, on: { click: () => { c.n = ((c.n === undefined ? -1 : c.n) + 1) % c.ms.length; goMark(c.ms[c.n]); } } })); }
  grip();
}
const runs = () => B.filter(b => !b.sh.off);
function yOf(c) { if (c.i < 0) return baseBand[0] + 1; const b = runs()[c.i]; return b ? b.y1 - (b.n ? c.k / b.n : 1) * (b.y1 - b.y0) : 0; }
function posAt(y) { const l = runs(); if (!l.length || y <= l[l.length - 1].y0) return null; for (let i = l.length - 1; i >= 0; i--) { const b = l[i]; if (y <= b.y1 + 2) return y < b.y0 ? { i, k: b.n } : { i, k: max(0, min(b.n, round((b.y1 - y) / (b.y1 - b.y0) * b.n))) }; } return { i: -1, k: 0 }; }
function grip() { const G = $('grip'), l = runs(), topY = l.length ? l[l.length - 1].y0 : baseBand ? baseBand[0] : 40; G.classList.toggle('now', !cut); G.style.top = (cut ? yOf(cut) : topY) + 'px'; $('gripT').textContent = cut ? stamp(cut).s : '지금'; const tot = l.reduce((a, b) => a + b.n, 0), at = cut ? l.slice(0, max(0, cut.i)).reduce((a, b) => a + b.n, 0) + cut.k : tot; G.setAttribute('aria-valuenow', tot ? round(at / tot * 100) : 100); G.setAttribute('aria-valuetext', cut ? stamp(cut).l : '지금'); }
function stamp(c) { if (c.i < 0) return { s: '밑그림', l: pg.base ? '밑그림만' : '빈 종이' }; const b = runs()[c.i], ev = M.events(pg, b.sh), t = c.k ? ev[c.k - 1].t : b.sh.t; const d = new Date(t); return { t, s: `${d.getMonth() + 1}.${d.getDate()} ${clock(t)}`, l: `${day(t)} ${clock(t)}`, n: c.i + 1, k: c.k }; }
function setCut(c, quiet) {
  const l = vis(); if (c && c.i === l.length - 1 && l[c.i] && c.k >= M.events(pg, l[c.i]).length) c = null;
  const a = cut ? cut.i : l.length - 1, z = c ? c.i : l.length - 1;
  if (!quiet && a !== z) { if (z < a) flySheets(l.slice(z + 1, a + 1), -1); else flySheets(l.slice(a + 1, z + 1), 1); }
  if (!cut !== !c) { document.body.classList.toggle('past', !!c); clearSel(); }
  cut = c; edge(); title(); req(); if (c) coach(false, true);
}
/* 장이 떠올라 걷히거나 내려와 덮이는 모습 */
let arriving = null;
function flySheets(ss, dir, full, done) {
  ss = ss.filter(s => s.type !== 'direct'); if (calm || !ss.length) { done && done(); return; }
  const f = $('fly'), r = dpr(), [x, y] = P2S(0, 0), pad = 14, w = pg.w * V.s + pad * 2, h = pg.h * V.s + pad * 2, x0 = max(-40, x - pad), y0 = max(-40, y - pad), x1 = min(cw + 40, x - pad + w), y1 = min(ch + 40, y - pad + h); if (x1 - x0 < 10 || y1 - y0 < 10) { done && done(); return; }
  f.width = round((x1 - x0) * r); f.height = round((y1 - y0) * r); f.style.cssText = `width:${x1 - x0}px;height:${y1 - y0}px;left:${x0}px;top:${y0}px;transform-origin:50% -20%`;
  const g = f.getContext('2d'); g.setTransform(V.s * r, 0, 0, V.s * r, (x - x0) * r, (y - y0) * r); for (const s of ss) { const E = W.edge(pg, s), t = HY.paper.dark(pg) && HY.paper.VEIL[s.type] || W.TINT[s.type]; g.fillStyle = `rgba(${t},${max(.5, s.a)})`; g.fill(E); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .8 / V.s; g.stroke(E); W.drawSheet(g, pg, s, V.s * r, { noVeil: true, k: dir > 0 && !full ? 0 : undefined }); }
  const up = { transform: 'translate(-2%,-46%) rotate(-5deg) scale(1.03)', opacity: 0 }, dn = { transform: 'none', opacity: 1 };
  const A = f.animate(dir < 0 ? [dn, { transform: 'translate(0,-9%) rotate(-1.2deg)', opacity: .95, offset: .35 }, up] : [up, dn], { duration: dir < 0 ? 330 : 300, easing: dir < 0 ? 'cubic-bezier(.4,0,.8,.5)' : 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
  const end = () => { if (f._a === A) { f.width = 1; f.style.width = '0'; } done && done(); done = null; }; f._a = A; A.onfinish = end; setTimeout(end, 420);
}

/* 옆면 끌기: 옆으로 멀어질수록 천천히 */
let sc = null;
function scStart(e, y) { const l = runs(); if (!l.length) return; sc = { y: cut ? yOf(cut) : l[l.length - 1].y0, py: e.clientY, px: e.clientX, x0: e.clientX, moved: 0, t: now(), hit: y }; if (e.target.setPointerCapture) try { e.target.setPointerCapture(e.pointerId); } catch (_) { } }
$('strata').addEventListener('pointerdown', e => { e.preventDefault(); scStart(e, e.clientY - $('strata').getBoundingClientRect().top); });
$('grip').addEventListener('pointerdown', e => { e.preventDefault(); scStart(e, null); });
for (const id of ['strata', 'grip']) {
  $(id).addEventListener('pointermove', e => { if (!sc) return; const dy = e.clientY - sc.py, far = abs(e.clientX - sc.x0); sc.py = e.clientY; sc.moved += abs(dy); if (sc.moved < 5) return; if (!sc.go) { sc.go = 1; if (sc.hit !== null) sc.y = sc.hit; } else sc.y += dy * (far > 320 ? .08 : far > 170 ? .25 : 1); const lo = runs()[runs().length - 1].y0; sc.y = max(lo - 6, min(edgeH, sc.y)); const c = posAt(sc.y), a = cut; if (JSON.stringify(c) !== JSON.stringify(a)) setCut(c); });
  const up = e => { if (!sc) return; if (sc.moved < 5 && sc.hit !== null) { const b = B.find(q => sc.hit >= q.y0 - 3 && sc.hit <= q.y1 + 3); if (b) sheetPop(b.sh, null, sc.hit); else if (pg.base && sc.hit > baseBand[0] - 3) basePop(); } sc = null; };
  $(id).addEventListener('pointerup', up); $(id).addEventListener('pointercancel', () => sc = null);
}
$('grip').addEventListener('keydown', e => { const k = { ArrowDown: -1, ArrowLeft: -1, ArrowUp: 1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); step(k); } if (e.key === 'Home' || e.key === 'Escape') setCut(null); });
function step(d) { const l = vis(); if (!cut) { if (d > 0 || !l.length) return; return setCut({ i: l.length - 1, k: max(0, M.events(pg, l[l.length - 1]).length - 1) }); } let { i, k } = cut; k += d; if (k < 0) { if (i < 0) return; i--; k = i < 0 ? 0 : M.events(pg, l[i]).length; } else if (i < 0 || k > M.events(pg, l[i]).length) { i++; k = 0; if (i >= l.length) return setCut(null); } setCut({ i, k }); }

/* ── 표제란 ── */
function title() {
  if (!pg) return; $('cMark').setAttribute('aria-pressed', !!pg.bk); $('cMark').setAttribute('aria-label', pg.bk ? '책갈피 빼기' : '책갈피 꽂기'); $('cFit').setAttribute('aria-pressed', T.fw === true); $('cFit').setAttribute('aria-label', T.fw === true ? '한 쪽 다 보기' : '폭에 꽉 맞추기'); const l = vis(), A = act(), s = (id, t) => { $(id).firstElementChild.textContent = t; };
  if (HY.hap) HY.hap.flip(); const q_ = pg.base && (pg.base.type === 'q' ? `${pg.base.n}번 ${pg.base.q.topic || pg.base.q.subject || ''}` : pg.base.type === 'u' && pg.base.title); s('cName', q_ || (st.pages.length > 1 && pg.name || st.title) + (HY.book.is(st) ? pg.kind === 'cover' ? ' 표지' : ` ${pg._no}쪽` : st.pages.length > 1 ? ` ${duo() && row(pi).z > row(pi).a ? `${row(pi).a + 1}~${row(pi).z + 1}` : pi + 1}/${st.pages.length}쪽` : '')); keepMark(); s('cSheet', A ? (L().length > 1 ? `${L().indexOf(A) + 1}번째 장, ${A.name}` : A.name) : '');
  const c = cut && stamp(cut); $('tNow').textContent = c ? c.t ? `${c.l}, ${l.length > 1 ? c.n + '장째 ' : ''}${c.k}획까지` : c.l : '지금'; if (cut) { const v = W.baseIx(pg, cutT()); if (v >= 0) $('tNow').textContent += `, 도면 ${v + 1}판`; } $('tBack').hidden = $('tFwd').hidden = $('tHome').hidden = !cut;
  s('cScale', pg.scale ? `1:${pg.scale}` : '축척'); const isQ = !!pg.base && pg.base.type === 'q'; $('cSheet').hidden = $('cOut').hidden = $('cLeft').hidden = !!cut; $('cAsk').hidden = !!cut || isQ || !window.claude; $('cScale').hidden = isQ; $('cQ').hidden = !isQ || !!cut; if (isQ) { const r = HY.quiz.cur(pg); $('cQ').className = r ? r.ok ? 'ok' : 'no' : ''; $('cQ').firstElementChild.textContent = r ? r.un ? '헷갈림' : r.ok ? '맞음' : '틀림' : '채점'; }
  const lost = cut ? lostNow() : []; $('cLost').hidden = !lost.length; $('cLost').firstElementChild.textContent = `지운 ${lost.length}획 되살리기`;
  const n = { todo: 0, ask: 0, star: 0 }; for (const m of M.marks(pg)) if (!m.done) n[m.k]++; $('cLeft').firstElementChild.innerHTML = ['todo', 'ask', 'star'].map(k => `<em class="${n[k] ? '' : 'nil'}">${ICON[k]}${n[k]}</em>`).join('');
  $('cAsk').firstElementChild.textContent = A && A.type === 'cover' ? '맞춰 보기' : '되묻기';
}

/* 되감은 자리에서 보이지만 지금은 지워진 획 */
function lostNow() { const s = vis()[cut.i]; if (!s || s.type === 'ai') return []; M.events(pg, s); const o = pg.S.filter(q => q.sh === s.id && q.t1 > 0 && q._b < cut.k && q._d >= cut.k); o.sh = s; return o; }
/* ── 도구: 시필지처럼, 그 펜으로 그은 자국이 곧 단추 ── */
const wave = (c, w, o = 1) => `<svg viewBox="0 0 38 30"><rect x=".5" y=".5" width="37" height="29" rx="3" fill="#fff" stroke="rgba(0,0,0,.28)"/><path d="M6 20c3-9 6-11 8-6s4 9 7 2 5-9 7-4 2 4 4 2" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round"/></svg>`;
const ico = d => `<svg viewBox="0 0 38 30" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
function tools() {
  const X = $('tools'); X.textContent = ''; const key = (n, on, html, f, x = {}) => X.append(el('button', { cls: (on ? 'on ' : '') + (x.lock ? 'lock' : '') + (x.cls || ''), 'aria-label': n, title: n, 'aria-pressed': on, disabled: x.dis, html, on: { click: f } }));
  T.pens.forEach((p, i) => key(['검정 펜', '빨강 펜', '파랑 펜'][i], T.tool === 'pen' && T.i === i, wave(p.c, max(1, min(6, p.w * 3))), e => { if (T.tool === 'pen' && T.i === i) return penPop(T.pens[i], e.currentTarget); pick('pen', i); }));
  key('형광펜', T.tool === 'hi', wave(T.hi.c, 6.5, .6), e => T.tool === 'hi' ? penPop(T.hi, e.currentTarget, 1) : pick('hi'));
  key('지우개', T.tool === 'er', ico('<path d="M8 19 20 7l9 8-9 9H13z"/><path d="m14 13 9 8"/>'), e => T.tool === 'er' ? erPop(e.currentTarget) : pick('er'));
  key('올가미', T.tool === 'la', ico('<path d="M19 5c8 0 13 3 13 8s-6 8-13 8S6 18 6 13s5-8 13-8z" stroke-dasharray="4 3.500"/><path d="M12 20c-2 1-3 4 0 6"/>'), () => pick('la'));
  key('가림 테이프', T.tool === 'tp', `<svg viewBox="0 0 38 30"><rect x=".5" y=".5" width="37" height="29" rx="3" fill="#fff" stroke="rgba(0,0,0,.28)"/><path d="M6 14.500c3-6 5-6 7-3s3 6 6 2 5-7 7-3 2 3 6 1" fill="none" stroke="#17181A" stroke-width="1.700" stroke-linecap="round"/><path d="M14 8h19l1.300 2.300L33 12.700l1.300 2.300-1.300 2.300 1.300 2.400L33 22H14l-1.300-2.300 1.300-2.400-1.300-2.300 1.300-2.300-1.300-2.400z" fill="${T.tp.c}"/></svg>`, e => T.tool === 'tp' ? tapePop(e.currentTarget) : pick('tp'));
  for (const k of pins()) { const m = MORE[k]; if (m && (k !== 'tw' || HY.two.can)) key(m[0], lit(k), ico(m[1]), e => { hidePop(); m[2](e.currentTarget); }, { cls: 'pin' }); } if (pins().length % 2) X.append(el('i', { cls: 'pin gap' }));
  key('더 꺼내기', pins().includes('lz') ? false : T.tool === 'lz', ico('<rect x="9" y="5" width="20" height="20" rx="2"/><path d="M19 10v10M14 15h10"/>'), e => addPop(e.currentTarget), { cls: 'more_t' });
  key('되돌리기', false, ico('<path d="M12 8 7 13l5 5"/><path d="M7 13h15a6 6 0 0 1 0 12h-6"/>'), undo, { dis: !U.length }); key('다시', false, ico('<path d="m26 8 5 5-5 5"/><path d="M31 13H16a6 6 0 0 0 0 12h6"/>'), redo, { dis: !R.length, cls: 'rd' });
}
function pick(t, i) { SK.end(); T.back = null; if (t !== 'la') clearSel(); if (HY.hand.RU.on && !['pen', 'hi', 'er'].includes(t)) HY.hand.ruler(false); if (t === 'pen' || t === 'hi') T.was = t; T.tool = t; if (i !== undefined) T.i = i; saveT(); tools(); hidePop(); live(); }
const penNow = () => T.tool === 'hi' ? { k: 'h', ...T.hi } : { k: 'p', c: T.pens[T.i].c, w: T.pens[T.i].w, kd: T.pens[T.i].kd, f: T.pens[T.i].kd === 'n' ? 'n' : undefined };
function undo() { neatQ.length = 0; const o = U.pop(); if (!o) return; if (cut) setCut(null); clearSel(); o.undo(); R.push(o); after(o); }
function redo() { const o = R.pop(); if (!o) return; if (cut) setCut(null); clearSel(); o.redo(); U.push(o); after(o); }
function after(o) { const i = st.pages.indexOf(o.pg); if (o.pg && (o.pg !== pg || st.pages[pi] !== pg)) { if (i >= 0) { setPage(i); glide(home()); } else if (!st.pages.includes(pg)) setPage(max(0, min(pi, st.pages.length - 1))); } act(); edge(); title(); tools(); req(); }
const both = (...o) => ({ undo() { o.slice().reverse().forEach(x => x.undo()); }, redo() { o.forEach(x => x.redo()); }, pg: o[0].pg });

/* ── 장 덮기 · 갈래 ── */
function newSheet(type = 'white', quiet) {
  if (cut) setCut(null); clearSel(); const l = L(), z = l.length ? l[l.length - 1].z + 1 : 1; let nm = day(now()), n = 2; while (l.some(s => s.name === nm)) nm = day(now()) + ' ' + n++;
  const s = M.mkSheet({ name: nm, type, a: type === 'cover' ? 1 : .36, z, t: now() }); push(M.sheetEdit(pg, () => pg.sheets.push(s))); pg.act = s.id; arriving = s; edge(); title(); req();
  requestAnimationFrame(() => flySheets([s], 1, true, () => { arriving = null; req(); })); if (!quiet) toast('새 장을 덮었어요. 아래는 지워지지 않아요', '무르기', undo, '가리고 쓰기', () => { push(M.sheetEdit(pg, () => { s.type = 'cover'; s.a = 1; })); refresh(); toast('아래를 가렸어요. 안 보고 쓴 다음, 손가락으로 꾹 누르면 비쳐 보여요'); }); return s;
}
/* 지난 때에서 쓰기 시작하면: 그때 모습 그대로 새 장에 옮기고, 뒤의 것은 숨겨 둔다 */
function branch() {
  const l = vis(), i = cut.i, s = l[i], ev = i >= 0 ? M.events(pg, s) : [], whole = i < 0 || cut.k >= ev.length, k = cut.k, when = stamp(cut), hide = l.slice(whole ? i + 1 : i), all = L(), z = all[all.length - 1].z + 1;
  const type = whole ? 'white' : s.type === 'ai' ? 'white' : s.type, n = M.mkSheet({ name: (when.t ? when.s.split(' ')[0] : '처음') + ' 갈래', type, a: type === 'direct' ? 0 : s ? s.a : .36, z, t: now() });
  const cp = whole ? [] : pg.S.filter(q => q.sh === s.id && q.t1 !== -1 && q._b < k && q._d >= k).sort((a, b) => a.t0 - b.t0).map((q, j) => M.mkStroke({ sh: n.id, k: q.k, c: q.c, w: q.w, g: q.g, P: q.P, du: q.du, t0: now() + j, o: q.o || q.t0 }));
  cut = null; document.body.classList.remove('past'); const a = M.sheetEdit(pg, () => { hide.forEach(h => h.off = true); pg.sheets.push(n); }), b = M.edit(pg, cp, []); push(both(a, b)); pg.act = n.id; edge(); title(); req();
  toast('그때부터 다른 길로 가는 새 장이에요. 원래 장은 숨겨 두었어요', '무르기', undo);
}

/* ── 고른 획 ── */
function clearSel() { if (sel) { sel = null; $('sel').hidden = true; if (HY.link) HY.link.place(); req(); } }
const wipe = ss => { push(M.edit(pg, [], HY.link ? ss.concat(HY.link.loose(pg, ss)) : ss)); refresh(); };   // 글씨를 지우면 거기 걸린 실도 함께
function select(sh, ss) { if (!ss.length) return clearSel(); let b = null; ss.forEach(s => b = b ? K.uni(b, s.b) : s.b.slice()); sel = { sh, ss, ids: new Set(ss.map(s => s.id)), b, live: null }; selBar(); live(); }
function selBar() {
  const X = $('sel'); X.textContent = ''; const add = (t, f, c) => X.append(el('button', { cls: c, on: { click: f } }, t)), ink = sel.ss.filter(s => s.k !== 'l'), one = ink.length === 1 ? ink[0] : null;
  if (cut) add('지금으로 가져오기', () => bring(), 'main');
  else { add('지우기', () => { const s = sel.ss; clearSel(); wipe(s); }); add('복사', () => HY.hand.copy(sel.ss)); if (one && one.k === 't') add('고치기', () => { const s = one; clearSel(); if (T.back) pick(T.back); SK.write(s); }); if (sel.ss.some(s => s.k !== 'i')) add('색, 굵기', e => selColor(e.currentTarget)); if (sel.ss.filter(HY.neat.isInk).length > 1) add('다듬기', neatSel); add('더 보기', e => selMore(e.currentTarget)); }
  let inf = one && SK.is(one) ? { m: '가림 테이프', i: '사진', t: one.f ? '메모지' : '글 상자' }[one.k] : `획 ${ink.length}개`; if (pg.scale && one && !SK.is(one)) { const cl = one.g === 'R' || one.g === 'E' || hypot(one.P[0] - one.P[one.P.length - 3], one.P[1] - one.P[one.P.length - 2]) < K.lengthOf(one.P) * .15; inf = cl ? `넓이 ${round(K.areaOf(one.P) * pg.scale * pg.scale / 1e6).toLocaleString()}㎡` : `길이 ${fmtM(real(K.lengthOf(one.P)))}`; } else if (one || cut) inf += `, ${day(sel.ss[0].o || sel.ss[0].t0)}`;
  X.append(el('span', { cls: 'inf' }, inf)); X.hidden = false; placeSel();
}
function placeSel() { if (!sel) return; const X = $('sel'), [x0, y0] = P2S(sel.b[0], sel.b[1]), [x1, y1] = P2S(sel.b[2], sel.b[3]), w = X.offsetWidth, a = area(); let y = y0 - 58; if (y < a.t) y = y1 + 16; y = min(ch - 54, max(a.t, y)); X.style.left = max(a.l, min(cw - w - 10, (x0 + x1) / 2 - w / 2)) + 'px'; X.style.top = y + 'px'; if (HY.link) HY.link.place(); }
const refresh = () => { edge(); title(); tools(); req(); };
const copyOf = (ss, f, sh) => ss.slice().sort((a, b) => a.t0 - b.t0).map((s, i) => { const P = f ? f(s.P) : s.P; return M.mkStroke({ sh: sh || s.sh, k: s.k, c: s.c, w: s.w, g: s.g, f: s.f, P, du: s.du, t0: now() + i, o: s.o || s.t0 }); });
function dup(dx, dy) { const c = copyOf(sel.ss, P => P.map((v, i) => i % 3 === 0 ? v + dx : i % 3 === 1 ? v + dy : v)); push(M.edit(pg, c, [])); select(sel.sh, c); refresh(); }
function moveSel() { const m = sel.live, b = sel.b, o = sel.ss; if (!m || (abs(m.dx) < .2 && abs(m.dy) < .2 && m.k === 1 && !m.a)) { sel.live = null; return req(); } const X = (b[0] + b[2]) / 2, Y = (b[1] + b[3]) / 2, co = Math.cos(m.a || 0), si = Math.sin(m.a || 0), c = copyOf(o, P => m.a ? P.map((v, i) => { const j = i - i % 3, x = P[j] - X, y = P[j + 1] - Y; return i % 3 === 0 ? X + x * co - y * si : i % 3 === 1 ? Y + x * si + y * co : v; }) : P.map((v, i) => i % 3 === 0 ? (v - b[0]) * m.k + b[0] + m.dx : i % 3 === 1 ? (v - b[1]) * m.k + b[1] + m.dy : v)); if (m.k !== 1) c.forEach(s => { s.w *= s.k === 't' ? m.k : Math.sqrt(m.k); s.b = K.bboxOf(s.P, s.w / 2); }); push(M.edit(pg, c, o)); select(sel.sh, c); refresh(); }
function bring(all) { const ss = (all || sel.ss).filter(s => s.t1 > 0); if (!ss.length) return toast('고른 획은 지금도 종이에 있어요'); const c = copyOf(ss), from = all ? all.sh : sel.sh, t = L().find(s => s.id === from.id) || act(); c.forEach(s => s.sh = t.id); const n = c.length; setCut(null); if (t.off) { push(both(M.sheetEdit(pg, () => t.off = false), M.edit(pg, c, []))); } else push(M.edit(pg, c, [])); pg.act = t.id; T.tool = 'la'; select(t, c); refresh(); toast(`획 ${n}개를 지금으로 가져왔어요`, '무르기', undo); }
/* 굵기는 누른 만큼 조금씩. 연필 선도, 도형도 */
function selW(a, z) { const o = sel.ss.filter(s => s.k === 'p' || s.k === 'h'); if (!o.length) return; const n = copyOf(o); n.forEach(s => { s.w = max(.1, min(30, s.w * z)); s.path = null; s.b = K.bboxOf(s.P, s.w / 2); }); const keep = sel.ss.filter(s => !o.includes(s)), sh = sel.sh; push(M.edit(pg, n, o)); select(sh, keep.concat(n)); refresh(); selColor(a); }
function selMore(a) {
  const o = sel, go = f => () => { hidePop(); f(); }, ink = o.ss.filter(s => s.k !== 'l'); pop(a, [el('h2', {}, `고른 것 ${ink.length}개`), li('하나 더 놓기', go(() => dup(6, 6)), '이 쪽에'), li('잘라 두기', go(() => { HY.hand.copy(o.ss, 1); clearSel(); wipe(o.ss); }), '다른 노트에 붙이기'), li('장 옮기기', () => selMove(a)), ink.some(s => s.k !== 'm') && li('자주 쓰는 것에 넣기', go(() => HY.hand.keepIt(o.ss)), '어디서나 꺼내기'), li('그림으로 복사', go(() => HY.hand.asPic(o.b)), '카톡, 다른 앱'), (ai || reader()) && ink.some(s => s.k === 'p') && li('글자로 바꾸기', go(readSel)), ink.some(s => s.k === 't' || s.k === 'i') && li('맨 앞으로', go(() => { const c = copyOf(o.ss); push(M.edit(pg, c, o.ss)); select(o.sh, c); refresh(); }))]);
}
function selColor(a) { pop(a, [el('h2', {}, '색과 굵기'), sel.ss.some(s => s.k === 'p' || s.k === 'h') && el('div', { cls: 'seg' }, el('button', { on: { click: () => selW(a, 1 / 1.25) } }, '가늘게'), el('button', { on: { click: () => selW(a, 1.25) } }, '굵게')), cols(null, c => { const n = copyOf(sel.ss); n.forEach(s => s.k === 'l' || (s.c = c)); push(M.edit(pg, n, sel.ss)); hidePop(); select(sel.sh, n); refresh(); })]); }
function selMove(a) { pop(a, [el('h2', {}, '어느 장으로 옮길까요'), ...L().filter(s => s.type !== 'ai' && s !== sel.sh).reverse().map(s => el('button', { cls: 'li', on: { click: () => mv(s) } }, s.name, el('small', {}, s.off ? '숨긴 장' : ''))), el('button', { cls: 'li', on: { click: () => { const o = sel; const s = newSheet('white', true); sel = o; mv(s); } } }, '새 장을 덮어서')]); const mv = s => { const o = sel.ss, c = copyOf(o, null, s.id), e = M.edit(pg, c, o); push(s.off ? both(M.sheetEdit(pg, () => s.off = false), e) : e); pg.act = s.id; hidePop(); select(s, c); refresh(); }; }

/* ── 판 띄우기 ── */
/* 쓰는 법: 처음 한 번 저절로, 그다음은 이름 칸에서 */
function how(a) { LS.set('how', 1); const g = (h, L_) => [el('p', { cls: 'cap' }, h), el('dl', { cls: 'how' }, L_.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]))];
  pop(a, [el('h2', {}, '쓰는 법'), HY.tour ? li('움직이는 그림으로 따라 하기', () => playPop(a), '다섯 가지') : null, ...g('남은 것에 모으기', [['□ 할 일', '할 것 앞에'], ['? 물음표', '모르는 줄 끝에'], ['★ 별', '중요한 줄 앞에']]), ...g('펜', [['긋고 잠깐 멈추기', '곧은 선과 도형'], ['글씨 위를 문지르기', '지우기'], ['동그라미 치고 꾹', '안의 것 고르기'], ['쓰던 펜을 또 누르기', '종류, 색, 굵기'], ['올가미로 두르기', '옮기기, 돌리기, 복사']]), ...g('손가락', [['하나로 밀기', '종이 옮기기'], ['둘로 벌리기', '크게 보기'], ['둘로 톡', '되돌리기'], ['셋으로 톡', '다시'], ['꾹 누르기', '덮인 아래 장 보기']]), ...g('미리보기', [['누르거나 끌기', '그 자리로 가기'], ['되감기', '쓴 순서대로 돌아가기']]), ...neatRow(() => how(a)), li('닫기', () => hidePop(), '이름 칸에서 다시 볼 수 있어요')]); }
function pop(anchor, kids, y) { coach(false); const X = $('pop'); $('toast').hidden = true; X.textContent = ''; X.append(...kids.filter(Boolean)); X.hidden = false; X.style.maxHeight = ch - 16 + 'px'; const r = anchor && anchor.getBoundingClientRect ? box(anchor) : { left: T.left ? cw - $('rail').offsetWidth + 6 : 0, right: T.left ? cw : 0, top: y || 100, bottom: y || 100 }, w = X.offsetWidth, h = X.offsetHeight, flat = anchor && anchor.closest && anchor.closest('#tools') && $('tools').offsetWidth > $('tools').offsetHeight, side = !flat && (r.left < 130 || r.right > cw - 60 && T.left); let x = side ? (T.left ? r.left - w - 10 : max(r.right, $('rail').offsetWidth - 6) + 8) : r.left, yy = side ? r.top - 20 : r.bottom + 8; if (yy + h > ch - 10) yy = side ? ch - h - 10 : max(10, r.top - h - 8); X.style.left = max(8, min(cw - w - 8, x)) + 'px'; X.style.top = max(8, yy) + 'px'; X.style.maxHeight = ch - max(8, yy) - 8 + 'px'; }
const hidePop = () => { $('pop').hidden = true; };
const COLS = ['#17181A', '#CF2A1E', '#1D55B0', '#1B7A4B', '#7A4B2A', '#6C6E6B', '#D9468F', '#E58A00'], HCOLS = ['#FFD400', '#7BE07B', '#4FC3FF', '#FF9BC2', '#FFB04D', '#C9A6FF', '#C8CBC6', '#8FE3D0'];
const cols = (v, f, hi) => el('div', { cls: 'cols' }, [...(hi ? HCOLS : COLS), ...T.cc.filter(c => !(hi ? HCOLS : COLS).includes(c))].map(c => el('button', { cls: c === v ? 'on' : '', css: `background:${c}`, 'aria-label': '색 ' + c, on: { click: () => f(c) } })), el('label', { cls: 'more_', title: '다른 색' }, '다른 색', el('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(v || '') ? v : '#1D55B0', on: { change: e => { const c = e.target.value.toUpperCase(); T.cc = [c, ...T.cc.filter(x => x !== c)].slice(0, 3); saveT(); f(c); } } })));
/* 글씨 다듬기 고르기: 펜 칸과 쓰는 법에서 같이 쓴다 */
const neatRow = go => [el('p', { cls: 'cap' }, '쉬면 글씨 다듬기'), el('div', { cls: 'seg' }, [[0, '끔'], [.5, '살짝'], [.85, '더']].map(([v, n]) => el('button', { cls: (T.neat || 0) === v ? 'on' : '', 'aria-label': '글씨 다듬기 ' + n, on: { click: () => { T.neat = v; neatQ.length = 0; saveT(); go(); } } }, n)))];
function penPop(p, a, hi) { const go = () => { saveT(); tools(); penPop(p, a, hi); }; pop(a, [el('h2', {}, hi ? '형광펜' : '이 펜의 색과 굵기'), cols(p.c, c => { p.c = c; go(); }, hi), el('div', { cls: 'wids' }, (hi ? [3, 4, 5, 7, 10] : p.kd === 'r' ? [.8, 1.2, 1.8, 2.8, 4.5] : p.kd === 'n' ? [.4, .6, 1, 2, 4] : [.3, .42, .55, .8, 1.3]).map((w, _, L_) => el('button', { cls: L_.every(v => abs(w - p.w) <= abs(v - p.w)) ? 'on' : '', 'aria-label': '굵기 ' + w + 'mm', html: `<svg viewBox="0 0 44 30" width="44" height="30"><path d="M8 20c6-12 9-12 14-4s8 4 14-6" fill="none" stroke="${p.c}" stroke-opacity="${hi ? .6 : 1}" stroke-width="${hi ? min(18, w * V.s) : min(12, w * V.s * K.feel(.25) * 1.1 + w * V.s * .5).toFixed(2)}" stroke-linecap="round"/></svg>`, on: { click: () => { p.w = w; go(); } } }))),
  !hi && el('div', { cls: 'seg' }, [['f', '만년필'], ['b', '볼펜'], ['r', '붓'], ['n', '연필']].map(([v, n]) => el('button', { cls: (p.kd || 'f') === v ? 'on' : '', on: { click: () => { if (p.kd === v) return; p.kw = { ...p.kw, [p.kd || 'f']: p.w }; p.kd = v; p.w = p.kw[v] || { f: .55, b: .55, r: 1.8, n: .6 }[v]; go(); } } }, n))), !hi && el('p', {}, { f: '누르는 대로 굵어져요', b: '눌러도 굵기가 같아요', r: '누르면 확 굵어지고 끝은 가늘어요', n: '펜슬을 눕히면 넓게 칠해져요' }[p.kd || 'f']), ...(hi ? [el('p', {}, '지금 보는 크기에서 써질 굵기 그대로예요'), li('책 글줄에 맞춰 칠하기', () => { T.hl = !T.hl; go(); }, T.hl ? '켜짐' : '꺼짐')] : [...neatRow(go), li('문질러 지우기', () => rubPop(a), rubSay()), li('할 일 네모', () => { todoSet(); go(); }, T.todo ? '켜짐' : '꺼짐')])]); }
/* 지우개: 동그라미가 곧 지워지는 크기 */
function erPop(a) { const go = () => { saveT(); tools(); erPop(a); }, E = T.er; pop(a, [el('h2', {}, '지우개'), el('div', { cls: 'ers' }, [4, 7, 10, 17, 27].map((r, i) => el('button', { cls: E.r === r ? 'on' : '', 'aria-label': ['아주 작게', '작게', '보통', '크게', '아주 크게'][i], html: `<svg viewBox="${-r - 1} ${-r - 1} ${2 * r + 2} ${2 * r + 2}" width="${2 * r + 2}" height="${2 * r + 2}"><circle r="${r}" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`, on: { click: () => { E.r = r; go(); } } }))),
  el('div', { cls: 'seg' }, [[false, '닿은 데만'], [true, '획 하나씩']].map(([v, n]) => el('button', { cls: E.whole === v ? 'on' : '', on: { click: () => { E.whole = v; go(); } } }, n))), li('형광펜만 지우기', () => { E.hi = !E.hi; go(); }, E.hi ? '켜짐' : '꺼짐'), li('한 번 지우면 펜으로', () => { E.back = !E.back; go(); }, E.back ? '켜짐' : '꺼짐')]); }
/* 붙이기: 종이에 얹는 것들 */
const li = (t, f, sm) => el('button', { cls: 'li', on: { click: f } }, t, el('small', {}, sm || ''));
/* ── 할 일, 물음표, 별 ── 도구에서 꺼내 종이를 톡 누르면 그 자리에 놓인다. 옆에 쓰면 책상의 남은 것에 모인다 */
const MK = { todo: ['할 일', '할 것 앞에. 끝나면 네모 안에 ✓', '<rect x="10" y="6" width="18" height="18" rx="1.500"/>'], ask: ['물음표', '모르는 줄 끝에. 알고 나면 위에 줄 긋기', '<path d="M13 11c0-8 13-7 12 0-.5 4-6 4-6 9"/><path d="M19 25v.2" stroke-width="3"/>'], star: ['별', '중요한 줄 앞에. 시험 전에 모아 보기', '<path d="m19 4 3.300 7.300 7.700.8-5.800 5.300 1.700 7.900-6.900-4-6.900 4 1.700-7.900L8 12.100l7.700-.8z"/>'] };
let mkAt = null;
function mkInk(k, x, y) {
  const R = HY.paper.row(pg, y, HY.book.is(st)), z = max(4, min(6.6, (R ? R[1] - R[0] : 8) * .62)), cy = R ? (R[0] + R[1]) / 2 : y, X = max(z, min(pg.w - z, x)), Y = max(z, min(pg.h - z, cy)), h = z / 2, c = T.pens[0].c, w = .55, P = (...L_) => L_.flatMap(([u, v]) => [X + u * h, Y + v * h, .5]);
  if (k === 'todo') return [{ k: 'p', f: 'td', c, w, P: P([-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]) }];
  if (k === 'star') { const L_ = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .5 : 1.2; L_.push([r * Math.cos(a), r * Math.sin(a) + .08]); } return [{ k: 'p', f: 'sr', c: '#CF2A1E', w, P: P(...L_) }]; }
  const L_ = []; for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI * 1.35; L_.push([.58 * Math.cos(a), -.6 + .55 * Math.sin(a)]); } L_.push([.08, .15], [0, .5]); return [{ k: 'p', f: 'as', c: '#CF2A1E', w: .7, P: P(...L_) }, { k: 'p', f: 'ad', c: '#CF2A1E', w: 1, P: P([0, 1], [.04, 1.02]) }];
}
function putMark(x, y) {
  mkAt = null; if (cut) setCut(null); const s = act() || (newSheet('white', true), act()), t = now(), k = T.mk || 'todo'; push(M.edit(pg, mkInk(k, x, y).map((q, i) => M.mkStroke({ sh: s.id, ...q, t0: t + i })), [])); pick(T.was || 'pen'); refresh();
  toast({ todo: '옆에 할 일을 쓰세요', ask: '이 줄이 남은 것에 모여요', star: '옆에 쓰면 중요한 것으로 모여요' }[k], '하나 더', () => armMark(k));
}
function armMark(k) { T.mk = k; if (cut) setCut(null); pick('mk'); }
function markPop(k = 'todo') {
  armMark(k); if (HY.tour && HY.tour.on) return; const a = [...$('tools').querySelectorAll('[aria-label="할 일"],.more_t')].find(b => b.offsetWidth);
  pop(a, [el('h2', {}, '어디에 놓을까요'), el('p', { css: 'margin:0 0 6px' }, '하나를 고르고 종이를 톡 누르세요. 그 줄이 책상의 "남은 것"에 모여요'), ...Object.entries(MK).map(([q, [n, d, i]]) => el('button', { cls: 'mkb' + (q === k ? ' on' : ''), 'aria-pressed': q === k, on: { click: () => { armMark(q); toast(`종이를 톡 누르면 ${q === 'star' ? '별이' : q === 'ask' ? '물음표가' : '네모가'} 놓여요`); } } }, el('i', { html: `<svg viewBox="0 0 38 30" aria-hidden="true">${i}</svg>` }), el('b', {}, n), el('small', {}, d))), li('손으로 그린 네모도 할 일로', () => { todoSet(); markPop(k); }, T.todo ? '켜짐' : '꺼짐')]);
}
/* 더 꺼내기의 도구들. 자주 쓰는 것은 펜 옆에 나와 있고, 무엇을 꺼내 둘지는 고를 수 있다 */
const MORE = {
  ph: ['사진', '<rect x="6" y="6" width="26" height="19" rx="2"/><circle cx="13" cy="12.500" r="2.200"/><path d="m8 23 8-7 5 4 4-4 6 6"/>', () => $('fPic').click(), () => '앨범, 카메라'],
  tx: ['글 상자', '<path d="M10 10V6h18v4M19 6v19M15 25h8"/>', () => { if (cut) setCut(null); SK.write(); }, () => '자판으로 쓰기'],
  nt: ['메모지', '<path d="M8 5h22v14l-7 7H8z" fill="#F9E58B" stroke="#17181A"/><path d="M30 19h-7v7M13 11h12M13 16h7" stroke="#17181A"/>', () => { if (cut) setCut(null); SK.write(null, null, true); }, () => '위에 펜으로도 써요'],
  sh: ['자주 쓰는 것', '<path d="M7 12h24v13H7zM7 12l3-7h18l3 7M14 12v3h10v-3"/>', a => HY.hand.shelf(a), () => '내 스티커, 가구', 1],
  ru: ['자', '<rect x="3" y="10" width="32" height="11" rx="1.500"/><path d="M8 10v5M13 10v3.500M18 10v5M23 10v3.500M28 10v5"/>', () => HY.hand.ruler(), () => HY.hand.RU.on ? '치우기' : pg.scale ? `1:${pg.scale} 눈금` : '센티미터 눈금'],
  lz: ['레이저', '<path d="M8 24 20 12"/><path d="M25 7v-4M25 7h4M25 7l3 3M25 7l-3-3M25 7l-1 4" stroke="#D9311F"/>', () => pick('lz'), () => '남지 않는 표시'],
  rb: ['문질러 지우기', '<path d="M7 11c4 1 8-3 12-4s8 0 5 3-14 5-13 8 12-4 16-2-6 7-9 7"/>', a => rubPop(a), () => rubSay(), 1],
  td: ['할 일', '<rect x="9" y="7" width="17" height="17" rx="1.500"/><path d="m13 15 4 5L29 6"/>', () => markPop(), () => '물음표, 별', 1],
  fo: ['확대해서 쓰기', '<circle cx="17" cy="13" r="8"/><path d="m23 19 7 7M13.500 13h7M17 9.500v7"/>', () => { if (T.fol) { T.fol = false; saveT(); tools(); return; } HY.zoom.toggle(); }, () => T.fol || HY.zoom.on ? '켜짐' : '꺼짐'],
  tw: ['노트 하나 더 옆에', '<path d="M5 6h12v18H5zM21 6h12v18H21z"/><path d="M8 11h6M8 15h5M24 11h6M24 15h6M24 19h4"/>', a => HY.two.on ? HY.two.menu(a) : HY.two.choose(a), () => HY.two.on ? '펴 둠' : '보면서 쓰기', 1],
  wi: ['화면 넓게', '<path d="M13 5H6v7M25 5h7v7M13 25H6v-7M25 25h7v-7"/>', () => HY.hand.wide(true), () => '발표, 읽기']
};
/* 종이째 크게 보고 쓰기: 오른쪽 끝에 닿으면 종이가 따라온다 */
const FOL = () => { T.fol = true; saveT(); tools(); if (T.fol) { const f = fitView(); if (V.s < f.s * 1.5) { const z = f.s * 2.4, a_ = area(); glide({ s: z, x: a_.l + 4 - 6 * z, y: ch * .35 - (max(0, (ch * .35 - V.y) / V.s - top(pi)) + top(pi)) * z }); } toast('오른쪽 끝까지 쓰면 종이가 따라와요'); } };
const pins = () => (T.pin && T.pin.join() !== 'ph,nt,tx,ru' ? T.pin : T.pin = ['ph', 'nt', 'tx', 'td']), lit = k => k === 'lz' ? T.tool === 'lz' : k === 'ru' ? HY.hand.RU.on : k === 'fo' ? !!T.fol || HY.zoom.on : k === 'tw' ? HY.two.on : k === 'rb' ? !!T.rub : k === 'td' && T.tool === 'mk';
const rubSay = () => T.rub ? ['', '꼼꼼히', '켜짐', '살짝만'][T.rl] || '켜짐' : '꺼짐';
function rubPop(a) { const go = () => { saveT(); tools(); a = a && a.isConnected ? a : $('tools').querySelector('[aria-label="문질러 지우기"]') || $('tools').querySelector('.more_t'); rubPop(a); }; pop(a, [el('h2', {}, '문질러 지우기'), el('div', { cls: 'seg' }, [[0, '끄기'], [1, '꼼꼼히'], [2, '보통'], [3, '살짝만']].map(([v, n]) => el('button', { cls: (T.rub ? T.rl : 0) === v ? 'on' : '', 'aria-pressed': (T.rub ? T.rl : 0) === v, on: { click: () => { T.rub = !!v; if (v) T.rl = v; go(); } } }, n))), el('p', {}, ['펜으로 문질러도 그대로 써져요', '여러 번 꽉 채워 문질러야 지워져요. 그림을 자주 칠하면 이쪽이 좋아요', '글씨 위를 서너 번 오가면 지워져요', '두세 번만 오가도 지워져요'][T.rub ? T.rl : 0])]); }
function todoSet() { T.todo = !T.todo; M.S.noTodo = !T.todo; D.stacks.forEach(s => s.pages.forEach(p => p._marks = null)); if (pg) pg._mk = new Set(M.marks(pg).map(m => m.id + m.done)); saveT(); tools(); edge(); title(); live(); if (!$('desk').hidden) gather(); toast(T.todo ? '네모를 그리고 옆에 쓰면 할 일이 돼요' : '그린 네모는 모으지 않아요. 도구에서 꺼낸 할 일은 그대로 모여요'); }
function addPop(a) {
  const N = HY.hap && HY.hap.now, q = N && N.t === 'q' && HY.hap.on && !/^h[quv]-/.test(st.id) ? N : null, out = !!$('tools').querySelector('.pin') && $('tools').querySelector('.pin').offsetWidth > 0;
  pop(a, [el('h2', {}, '더 꺼내기'), q && li('지금 푸는 문제', () => { hidePop(); SK.question(q.q, q.n).then(s => s && toast('문제를 붙였어요. 끌어서 옮기고 모서리로 키워요')); }, HY.quiz.EX[q.q.exam] || '합격노트'),
    ...Object.entries(MORE).filter(([k]) => (k !== 'tw' || HY.two.can) && (!out || !pins().includes(k))).map(([, [n, , f, s, stay]]) => li(n, () => { if (!stay) hidePop(); f(a); }, s())), li('밖에 꺼내 둘 것 고르기', () => pinPop(a), `${pins().length}개`)]);
}
function pinPop(a) { pop(a, [el('h2', {}, '펜 옆에 꺼내 둘 것'), ...Object.entries(MORE).map(([k, [n]]) => li(n, () => { const P = pins(), i = P.indexOf(k); if (i >= 0) P.splice(i, 1); else if (P.length >= 6) return toast('여섯 개까지 꺼내 둘 수 있어요'); else P.push(k); saveT(); tools(); pinPop($('tools').querySelector('.more_t')); }, pins().includes(k) ? '꺼내 둠' : '')), el('p', {}, '화면이 좁으면 더 꺼내기 안에 그대로 있어요')]); }
function tapePop(a) { const go = () => { saveT(); tools(); tapePop(a); }, L = SK.tapes(st.pages), shut = L.filter(s => !s._open).length; pop(a, [el('h2', {}, '가림 테이프'), el('div', { cls: 'cols', css: 'grid-template-columns:repeat(5,1fr)' }, SK.TAPE.map(c => el('button', { cls: c === T.tp.c ? 'on' : '', 'aria-label': '테이프 색', css: `background:${c}`, on: { click: () => { T.tp.c = c; go(); } } }))), el('div', { cls: 'seg' }, [[5, '좁게'], [7, '글줄'], [11, '넓게']].map(([w, n]) => el('button', { cls: T.tp.w === w ? 'on' : '', on: { click: () => { T.tp.w = w; go(); } } }, n))), L.length ? li(shut ? '모두 열기' : '모두 가리기', () => { SK.all(!!shut); tapePop(a); }, `${L.length}개`) : el('p', {}, '글자 위를 옆으로 그으세요. 비스듬히 끌면 네모로 덮어요')]); }
function clasp(ss) { const was = T.tool; pick('la'); select(L().find(s => s.id === ss[0].sh) || act(), ss); T.back = was === 'la' ? null : was; }
function sheetPop(s, a, y) {
  const wasCut = cut; if (!s.off && s.type !== 'ai' && !cut) { pg.act = s.id; refresh(); }
  const re = () => { edge(); title(); req(); sheetPop(s, null, y || (B.find(b => b.sh === s) || {}).y0); }, set = f => { push(M.sheetEdit(pg, f)); re(); }, ev = M.events(pg, s), n = ev.filter(e => !e.d && e.s.t1 === 0).length, rect = box($('edge'));
  const name = el('input', { type: 'text', value: s.name, 'aria-label': '장 이름', maxlength: 24, on: { change: e => { const v = e.target.value.trim(); if (v && v !== s.name) { push(M.sheetEdit(pg, () => s.name = v)); edge(); title(); } } } });
  const rg = el('input', { type: 'range', min: 0, max: 100, value: 100 - round(s.a * 100), 'aria-label': '비침', on: { input: e => { s.a = 1 - e.target.value / 100; req(); }, change: () => { s.m = now(); M.touchPage(pg); } } }), l = L(), ix = l.indexOf(s);
  const swap = d => { const o = l[ix + d]; if (o) set(() => { const z = s.z; s.z = o.z; o.z = z; }); };
  pop(null, [name, el('p', { css: 'margin:8px 0 2px' }, s.type === 'ai' ? `Claude 가 되물은 장, ${day(s.t)}` : `${day(s.t)}부터, 획 ${n}개`),
    s.type !== 'direct' && s.type !== 'ai' && el('label', { cls: 'sl' }, '비침', rg, ''),
    s.type !== 'direct' && s.type !== 'ai' && el('div', { cls: 'seg' }, [['white', '흰 종이'], ['yellow', '노란 종이'], ['cover', '안 비침']].map(([t, nm]) => el('button', { cls: s.type === t ? 'on' : '', on: { click: () => set(() => { s.type = t; s.a = t === 'cover' ? 1 : s.a > .9 ? .36 : s.a; }) } }, nm))),
    el('button', { cls: 'li', on: { click: () => { hidePop(); if (wasCut) setCut(null); const fl = !s.off; if (fl) flySheets([s], -1, true); push(M.sheetEdit(pg, () => s.off = !s.off)); if (!s.off && s.type !== 'ai') pg.act = s.id; refresh(); } } }, s.off ? '다시 보이기' : '걷어 두기', el('small', {}, s.off ? '' : '지우지 않고 숨겨요')),
    ix < l.length - 1 && el('button', { cls: 'li', on: { click: () => swap(1) } }, '한 장 위로'), ix > 0 && el('button', { cls: 'li', on: { click: () => swap(-1) } }, '한 장 아래로'),
    l.length > 1 && el('button', { cls: 'li', on: { click: () => { hidePop(); if (cut) setCut(null); flySheets([s], -1, true); push(M.sheetEdit(pg, () => s.gone = now())); refresh(); toast(`"${s.name}" 장을 버렸어요`, '무르기', undo); } } }, '이 장 버리기')], rect.top + (y || 40));
}
let tt = 0; function toast(t, b, f, b2, f2_) { const X = $('toast'); X.className = ''; X.textContent = ''; X.append(el('span', {}, t)); if (b2) X.append(el('button', { on: { click: () => { X.hidden = true; f2_(); } } }, b2)); if (b) X.append(el('button', { on: { click: () => { X.hidden = true; f(); } } }, b)); X.hidden = false; clearTimeout(tt); tt = setTimeout(() => X.hidden = true, b ? 6000 : 3200); }
function coach(on, seen_) { const X = $('coach'); if (!on) { clearTimeout(coachT); coachT = 0; X.hidden = true; if (seen_) LS.set('coach', 1); return; } if (!eOn() || LS.get('coach', 0) || runs().reduce((a, b) => a + b.n, 0) < 12) return; const r = box($('edge')), b = runs()[runs().length - 1]; X.textContent = '검은 금을 잡고 아래로 내려 보세요. 쓴 순서대로 되감기고, 지운 것도 나와요.'; X.hidden = false; const q = box($('gripT')); X.style.left = (T.left ? max(6, q.left - 220) : min(cw - 212, q.right + 14)) + 'px'; X.style.top = r.top + b.y0 - 42 + 'px'; }

/* ── 표식 ── */
function goMark(m) {
  const p = m.pg, s = D.stacks.find(x => x.pages.includes(p)); if (s !== st || !$('desk').hidden) { openStack(s, null, p, () => goMark(m)); return; } if (p !== pg) setPage(st.pages.indexOf(p)); if (cut) setCut(null);
  let b = m.b; m.text.forEach(t => b = K.uni(b, t.b)); const a = area(), z = min(V.s < fitView().s * 1.05 ? V.s * 1.9 : V.s, (cw - a.l - a.r) / (b[2] - b[0] + 24), 9), cx = (b[0] + b[2]) / 2 + left(pi), cy = (b[1] + b[3]) / 2 + top(pi); glide({ s: z, x: a.l + (cw - a.l - a.r) / 2 - cx * z, y: a.t + (ch - a.t - a.b) / 2 - cy * z }, 320, () => { flash = { b, t: performance.now() }; live(); });
}
/* 네모 안에 ✓ 를 진짜 획으로 그어 넣는다. 다시 누르면 그 획을 지운다 */
function toggle(m) {
  const p = m.pg, t = m.sh; if (m.done) return M.edit(p, [], m.chk);
  const b = m.b, z = max(b[2] - b[0], b[3] - b[1]), x = b[0], y = b[1]; const P = m.k === 'todo' ? [[.14, .5, .4], [.28, .72, .5], [.44, .9, .62], [.62, .5, .55], [.88, .02, .45], [1.2, -.42, .28]] : [[-.25, .62, .4], [.3, .52, .5], [.8, .42, .5], [1.35, .3, .3]];
  return M.edit(p, [M.mkStroke({ sh: t.id, k: 'p', c: '#CF2A1E', w: .75, P: P.flatMap(([u, v, q]) => [x + u * z, y + v * (m.k === 'todo' ? z : b[3] - b[1]), q]), du: 220 })], []);
}

/* ── 손동작 ── */
const pt = new Map(); let mode = null, lastPen = 0, tap = null, hold = 0, space = false, pinch = null, longP = 0, eTrail = null;
const press0 = e => e.pointerType === 'mouse' ? .45 : e.pointerType === 'pen' ? kindOf() === 'b' ? .5 : kindOf() === 'n' ? K.feel(e.pressure) + max(0, tilt(e) - 32) / 24 : K.feel(e.pressure) : .5, kindOf = () => T.tool === 'hi' ? '' : T.pens[T.i].kd, tilt = e => e.altitudeAngle !== undefined ? 90 - e.altitudeAngle * 180 / Math.PI : hypot(e.tiltX || 0, e.tiltY || 0);
/* 붓: 같은 힘이라도 굵기 차이를 크게 벌린다 */
const press = e => { const p = press0(e); return kindOf() === 'r' ? max(-.4, (e.pointerType === 'pen' ? max(0, min(1, e.pressure)) : .42) * 2.7 - .4) : p; };
function begin(e) {
  const [x, y] = S2P(e.offsetX, e.offsetY); const at_ = pageAt(e.offsetX, e.offsetY, 5.9), i = at_ < 0 ? pi : at_; if (i !== pi) { setPage(i); return begin(e); }
  hidePop(); coachOnce();
  if (T.tool === 'lz') { mode = 'laser'; return HY.hand.LZ.down(x, y, pi); }
  if (T.tool === 'la') {
    if (sel) { const p = 12 / V.s, b = sel.b; if (!cut) { const [hx, hy] = turnAt(b); if (hypot(x - hx, y - hy) < p * 1.5) { mode = 'turn'; sel.live = { dx: 0, dy: 0, k: 1, a: 0 }; sel.a = Math.atan2(y - (b[1] + b[3]) / 2, x - (b[0] + b[2]) / 2); $('sel').hidden = true; return req(); } } if (!cut && abs(x - b[2] - 5 / V.s) < p * 1.4 && abs(y - b[3] - 5 / V.s) < p * 1.4) { mode = 'scale'; sel.live = { dx: 0, dy: 0, k: 1 }; sel.a = [x, y]; $('sel').hidden = true; return req(); } if (!cut && x > b[0] - p && x < b[2] + p && y > b[1] - p && y < b[3] + p) { mode = 'move'; sel.live = { dx: 0, dy: 0, k: 1 }; sel.a = [x, y]; $('sel').hidden = true; return req(); } clearSel(); if (T.back) { const t = T.back; pick(t); return; } }
    mode = 'lasso'; lasso = [x, y]; return live();
  }
  if (T.tool === 'mk') { if (cut) setCut(null); mode = 'mark'; mkAt = [x, y]; return live(); }
  if (T.tool === 'tp') { if (cut) setCut(null); mode = 'tape'; tape = [x, y, x, y]; return live(); }
  if (T.tool === 'er' && !cut) { mode = 'erase'; hover = [x, y]; eTrail = { x, y, hit: new Set(), parts: new Map() }; rub(x, y); return live(); }
  if (cut) branch();
  const s = act(); if (!s) newSheet('white', true); const p = T.tool === 'er' ? { k: 'p', c: T.pens[T.i].c, w: T.pens[T.i].w } : penNow(); mode = 'draw'; hover = null; cur = { ...p, P: [x, y, p.k === 'h' ? .5 : press(e)], t: now(), at: [e.offsetX, e.offsetY], vx: 0, by: e.pointerType }; { const k = HY.hand.edge(e.offsetX, e.offsetY); if (k) { const q = S2P(...HY.hand.along(e.offsetX, e.offsetY, k)), p = cur.k === 'h' ? .5 : .45; cur.ru = k; cur.snap = { g: 'L', P: [...q, p, ...q, p] }; cur.sx = [e.offsetX, e.offsetY]; return live(); } } if (cur.k === 'h' && T.hl) HY.pdf.ready(pg.base); armHold(); live();
}
let coachN = 0, coachT = 0; const coachOnce = () => { const X = $('coach'); if (X.hidden && !coachT) return; X.hidden = true; clearTimeout(coachT); coachT = ++coachN > 40 ? 0 : setTimeout(() => { coachT = 0; if (!cut && $('desk').hidden && $('pop').hidden && !sel) coach(true); }, 6000); };
function armHold() { clearTimeout(hold); if (!cur || cur.snap) return; hold = setTimeout(() => { if (mode !== 'draw' || !cur || cur.snap || cur.hl) return; const f = K.fitShape(cur.P), s = act(); if (!f && K.lengthOf(cur.P) < 1.2) { const o = pg.S.filter(q => q.t1 === 0 && q.sh === s.id && q.k === 'p').pop(); if (o && now() - o.t0 < 20000 && HY.hand.loop(o.P) && K.hitStroke(o, cur.P[0], cur.P[1], cur.P[0], cur.P[1], 2.5)) rope(o.P, o); return; } if (f) { cur.snap = f; cur.sx = [cur.at[0], cur.at[1]]; const P = cur.P; live(); if (HY.hand.loop(P)) hold = setTimeout(() => { if (mode === 'draw' && cur && cur.snap === f && hypot(cur.at[0] - cur.sx[0], cur.at[1] - cur.sx[1]) < 8) rope(P); }, 800); } }, 430); }
/* 동그라미를 치고 계속 누르고 있으면 안에 든 것이 잡힌다. 떼지 않고 끌면 바로 옮겨진다 */
function rope(P, o) { const s = act(), g = HY.hand.inside(pg, s, P, o); if (!g.length) return; if (o) { push(M.edit(pg, [], [o])); req(); } cur = null; neatQ.length = 0; const at = pt.size ? [...pt.values()].find(q => q.d) : null; clasp(g); void at; mode = 'move'; sel.live = { dx: 0, dy: 0, k: 1 }; sel.a = null; live(); if (navigator.vibrate) navigator.vibrate(12); }
/* 테이프로 가린 글씨는 지우지 않는다. 이번에 문질러 뗀 테이프 밑도 손을 뗄 때까지는 가린 것으로 본다 */
const closest = (P, x, y) => { let b = [P[0], P[1]], d = 1e18; for (let i = 0; i < P.length; i += 3) { const j = min(i + 3, P.length - 3), ax = P[i], ay = P[i + 1], ux = P[j] - ax, uy = P[j + 1] - ay, t = max(0, min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))), px = ax + ux * t, py = ay + uy * t, e = (px - x) ** 2 + (py - y) ** 2; if (e < d) { d = e; b = [px, py]; } } return b; };
function rub(x, y) { const q = eTrail, s = act(), moved_ = q.parts.size > 0; if (!s) return; const Z = L(), z = Z.indexOf(s), cov = pg.S.filter(k => k.k === 'm' && (k.t1 === 0 && !k._open || q.hit.has(k)) && Z.findIndex(o => o.id === k.sh) >= z), hid = k => cov.length && (([a, b]) => cov.some(m => SK.inside(m, a, b, .1)))(closest(k.P, x, y));   // 연 테이프와 사진, 글 상자는 지우개에 걸리지 않는다
  for (const k of pg.S) if (k.t1 === 0 && k.sh === s.id && !q.hit.has(k) && k.k !== 'i' && k.k !== 't' && (!T.er.hi || k.k === 'h') && !(k.k === 'm' && k._open) && (k.k === 'l' ? HY.link.cuts(pg, k, q.x, q.y, x, y, er()) : K.hitStroke(k, q.x, q.y, x, y, k.k === 'm' ? 0 : er()) && (k.k === 'm' || !hid(k)))) { if (!T.er.whole && (k.k === 'p' || k.k === 'h')) { const L_ = K.rubOut(K.openUp(k), q.x, q.y, x, y, rr(k)); if (!L_) continue; q.parts.set(k, L_.map(P => ({ P, g: k.g === 'L' || k.g === 'R' ? 'L' : undefined }))); } q.hit.add(k); k.t1 = -2; q.new = 1; }
  if (moved_) for (const [k, L_] of q.parts) { const n = []; let ch_ = 0; for (const p of L_) { const r = K.rubOut(p.P, q.x, q.y, x, y, rr(k)); if (!r) n.push(p); else { ch_ = 1; r.forEach(P => n.push({ P, g: p.g })); } } if (ch_) q.parts.set(k, n); }
  q.x = x; q.y = y; if (q.new) { q.new = 0; pg._ev = null; req(); } }
const rr = k => er() + k.w * (k.k === 'h' ? .3 : .5);   // 가운데 줄이 아니라 보이는 먹에 닿으면 지운다
function drag(e) {
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null, list = evs && evs.length ? evs : [e], rc = c1.getBoundingClientRect();
  for (const q of list) {
    const ox = q.clientX - rc.left, oy = q.clientY - rc.top, [x, y] = S2P(ox, oy);
    if (mode === 'draw') {
      if (cur.ru) { const q = S2P(...HY.hand.along(ox, oy, cur.ru)); cur.snap.P[3] = q[0]; cur.snap.P[4] = q[1]; continue; }
      if (cur.snap) { if (cur.snap.g === 'L' && hypot(ox - cur.sx[0], oy - cur.sx[1]) > 5) { const P = cur.snap.P; let ex = x, ey = y; const a = abs(Math.atan2(y - P[1], x - P[0]) * 180 / Math.PI); if (a < 2.5 || a > 177.5) ey = P[1]; else if (abs(a - 90) < 2.5) ex = P[0]; P[3] = ex; P[4] = ey; } continue; }
      const P = cur.P, n = P.length, d = hypot(x - P[n - 3], y - P[n - 2]); if (d * es() < .6) { if (n === 3) P[2] = max(P[2], press(q)); continue; }
      let p = cur.k === 'h' ? .5 : press(q); if (q.pointerType === 'mouse' && cur.k !== 'h') { const v = min(1, d * es() / 26); cur.vx = cur.vx * .75 + v * .25; p = cur.kd === 'r' ? 1.25 - cur.vx * 1.5 : cur.kd === 'b' ? .5 : .56 - cur.vx * .3; } P.push(x, y, p); if (hypot(ox - cur.at[0], oy - cur.at[1]) * es() / V.s > 3.2) { cur.at = [ox, oy]; armHold(); }
    } else if (mode === 'erase') rub(x, y);
    else if (mode === 'tape') { tape[2] = x; tape[3] = y; }
    else if (mode === 'lasso') { const n = lasso.length; if (hypot(x - lasso[n - 2], y - lasso[n - 1]) * V.s > 2) lasso.push(x, y); }
    else if (mode === 'laser') HY.hand.LZ.move(x, y);
    else if (mode === 'turn') { const b = sel.b, X = (b[0] + b[2]) / 2, Y = (b[1] + b[3]) / 2; let d = (Math.atan2(y - Y, x - X) - sel.a) * 180 / Math.PI; d = ((d + 180) % 360 + 360) % 360 - 180; const q = round(d / 15) * 15; if (abs(d - q) < 3) d = q; sel.live.a = d * Math.PI / 180; }
    else if (mode === 'move') { if (!sel.a) sel.a = [x, y]; sel.live.dx = x - sel.a[0]; sel.live.dy = y - sel.a[1]; }
    else if (mode === 'scale') { const b = sel.b; sel.live.k = max(.15, min(8, ((x - b[0]) / (sel.a[0] - b[0]) + (y - b[1]) / (sel.a[1] - b[1])) / 2)); }
  }
  hover = mode === 'draw' ? null : S2P(e.offsetX, e.offsetY); if (mode === 'draw' && !cur.snap) ahead(e, rc); hug(); live();
}
/* 펜 끝을 바짝 따라가게: 다음 한 박자를 미리 이어 그린다. 저장하지 않고, 펜이 멈추면 곧 거둔다 */
let aheadT = 0;
function ahead(e, rc) {
  cur.F = null; clearTimeout(aheadT); if (cur.by !== 'pen') return; const P = cur.P, n = P.length; if (n < 9) return;
  let F = []; const pe = e.getPredictedEvents ? e.getPredictedEvents() : [];
  if (pe.length) for (const q of pe.slice(0, 2)) F.push(...S2P(q.clientX - rc.left, q.clientY - rc.top), P[n - 1]);
  else { const ax = P[n - 3] - P[n - 6], ay = P[n - 2] - P[n - 5], bx = P[n - 6] - P[n - 9], by = P[n - 5] - P[n - 8], a = hypot(ax, ay), b = hypot(bx, by); if (a * b && (ax * bx + ay * by) / (a * b) > .9) { const k = min(1.2, 9 / es() / a); F = [P[n - 3] + ax * k, P[n - 2] + ay * k, P[n - 1]]; } }
  if (F.length && hypot(F[F.length - 3] - P[n - 3], F[F.length - 2] - P[n - 2]) * es() < 26) { cur.F = F; aheadT = setTimeout(() => { if (cur && cur.F) { cur.F = null; live(); } }, 34); }
}
function finish() {
  clearTimeout(hold); clearTimeout(aheadT); if (cur) cur.F = null; const m = mode; mode = null;
  if (m === 'tape' && tape) { const q = tape; tape = null; if (hypot(q[2] - q[0], q[3] - q[1]) < 1.8) { const s = SK.at(pg, q[0], q[1], 'm', 1); s ? SK.flip(s) : live(); } else { const s = act() || (newSheet('white', true), act()); push(M.edit(pg, [M.mkStroke({ sh: s.id, k: 'm', c: T.tp.c, w: 0, P: SK.strip(q, T.tp.w, pg) })], [])); refresh(); if (!LS.get('told-tp', 0)) { LS.set('told-tp', 1); toast('톡 치면 열리고, 다시 치면 가려져요'); } } }
  if (m === 'draw' && cur && !cur.snap && cur.k !== 'h' && now() - cur.t < 400 && K.lengthOf(cur.P) < 1.2) { const s = SK.at(pg, cur.P[0], cur.P[1], 'm'); if (s && (!s._open || !T.sawPen)) { cur = null; SK.flip(s); return; } }   // 펜으로 톡: 가린 것이 열린다
  if (m === 'draw' && cur && !cur.snap && now() - cur.t < 400 && K.lengthOf(cur.P) < 1.2 && HY.link) { const h = HY.link.hit(pg, cur.P[0], cur.P[1], cur.by === 'mouse' ? 2 : 1); if (h) { cur = null; live(); HY.link.go(h); return; } }   // 매듭을 톡: 이어진 곳으로
  if (m === 'mark' && mkAt) return putMark(...mkAt);
  if (m === 'laser') return HY.hand.LZ.up();
  if (m === 'draw' && cur) { const L_ = HY.hand.rubbed(cur, pg, act()); if (L_) { cur = null; live(); wipe(L_); if (!LS.get('told-rub', 0)) { LS.set('told-rub', 1); toast('문질러서 지웠어요', '무르기', undo, '이 기능 끄기', () => { undo(); T.rub = false; saveT(); tools(); toast('껐어요. 더 꺼내기에서 다시 켤 수 있어요'); }); } return; } }
  if (m === 'draw' && cur) { putStroke(cur); cur = null; }
  if (m === 'erase') { const q = eTrail; eTrail = null; hover = null; if (q.hit.size) { const k = [...q.hit], t = now(), add = []; k.forEach(s => s.t1 = 0);
    for (const [s, L_] of q.parts) L_.forEach(p => add.push(M.mkStroke({ sh: s.sh, k: s.k, c: s.c, w: s.w, g: p.g, P: p.P, t0: t + add.length, o: s.o || s.t0, du: round(s.du / max(1, L_.length)) })));
    if (add.length) { const v = Object.create(pg); v.S = pg.S.concat(add); push(M.edit(pg, add, HY.link ? k.concat(HY.link.loose(v, k)) : k)); refresh(); } else wipe(k); if (T.er.back) pick(T.was || 'pen'); } }
  if (m === 'lasso') {
    const v = lasso; lasso = null; if (v.length <= 8 && !cut) { const s = SK.at(pg, v[0], v[1], null, 1); if (s) { pg.act = s.sh; edge(); title(); select(vis().find(k => k.id === s.sh), onNote(s)); } else { const n = HY.link && HY.link.hit(pg, v[0], v[1], 1); if (n) return HY.link.go(n); const h = HY.link && HY.link.hit(pg, v[0], v[1], 0), o = h && h.s && vis().find(k => k.id === h.s.sh); if (o) { pg.act = o.id; edge(); title(); select(o, HY.link.ends(pg, h.s)); } } } if (v.length > 8) {
      const b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < v.length; i += 2) { b[0] = min(b[0], v[i]); b[1] = min(b[1], v[i + 1]); b[2] = max(b[2], v[i]); b[3] = max(b[3], v[i + 1]); }
      const l = vis(), top_ = cut ? cut.i : l.length - 1, order = l.slice(0, top_ + 1).reverse().filter(s => s.type !== 'ai'), A = act(); if (!cut && A) { order.splice(order.indexOf(A), 1); order.unshift(A); }
      for (const s of order) { const k = cut && l.indexOf(s) === cut.i ? cut.k : undefined; M.events(pg, s); let g = pg.S.filter(q => q.sh === s.id && q.k !== 'l' && (k === undefined ? q.t1 === 0 : q.t1 !== -1 && q._b < k && q._d >= k) && K.inLasso(q, v, b)); if (!cut && HY.link) g = HY.link.join(pg, g); if (g.length) { if (!cut && s !== A) { pg.act = s.id; edge(); title(); toast(`${s.name} 장에서 골랐어요`); } select(s, g); break; } }
      if (!sel && !cut && order.length) HY.hand.empty(b);
    }
  }
  if (m === 'move' || m === 'scale' || m === 'turn') { moveSel(); if (sel) $('sel').hidden = false; } live();
}
/* ── 글씨 다듬기 ── 펜을 떼는 순간에는 건드리지 않는다. 줄을 다 쓰고 다음 줄로 넘어갔거나 잠깐 쉬었을 때, 그 줄만 스르르 옮긴다 */
const neatQ = []; let neatT = 0;
function neatLater(s) {
  clearTimeout(neatT); if (!T.neat || pg.base && pg.base.type === 'q') { neatQ.length = 0; return; }
  if (neatQ.length && (neatQ[0].pg !== pg || neatQ[0].s.sh !== s.sh)) neatGo(neatQ.splice(0)); if (HY.neat.isInk(s)) neatQ.push({ s, pg });
  neatT = setTimeout(function f() { if (mode || sel) { neatT = setTimeout(f, 500); return; } neatGo(neatQ.splice(0)); }, 1300);
  if (neatQ.length > 5) { const R_ = HY.neat.rows(neatQ.map(q => q.s)); if (R_.length > 1) { const cur_ = R_.find(r => r.L.includes(s)), past = new Set(R_.filter(r => r !== cur_ && r.L.length > 2 && s.b[1] > r.b[3] - (r.b[3] - r.b[1]) * .4).flatMap(r => r.L)); if (past.size) { const go = neatQ.filter(q => past.has(q.s)); neatQ.splice(0, 1e9, ...neatQ.filter(q => !past.has(q.s))); setTimeout(() => neatGo(go), 0); } } }
}
function neatGo(q) {
  q = q.filter(x => x.s.t1 === 0); if (!q.length || cut) return; const p = q[0].pg, ss = q.map(x => x.s), y0 = min(...ss.map(s => s.b[1])) - 12, y1 = max(...ss.map(s => s.b[3])) + 12, I = new Set(ss);
  const N = neatSwap(p, ss, p.S.filter(s => s.t1 === 0 && s.sh === ss[0].sh && !I.has(s) && s.b[3] > y0 && s.b[1] < y1), T.neat); if (!N) return;
  const e = M.edit(p, N.add, N.kill), un = () => N.kill.forEach(s => { s.t1 = -1; p.dd[s.id] = [-1, now()]; }); un(); push({ pg: p, undo: e.undo, redo() { e.redo(); un(); } });   // 되감아도 다듬은 글씨가 쓴 순서대로 나온다
  p._mk = new Set(M.marks(p).map(m => m.id + m.done)); if (p === pg) neatShow(N); if (!LS.get('told-nt', 0)) { LS.set('told-nt', 1); toast('쓴 줄을 살짝 다듬었어요', '무르기', undo); }
}
function neatSwap(p, ss, by, a, t) {
  const m = HY.neat.tidy(ss, by, a), add = [], kill = []; let i = 0;
  for (const s of ss) { const P = m.get(s); if (!P) continue; let d = 0; for (let k = 0; k < P.length; k += 3) d = max(d, hypot(P[k] - s.P[k], P[k + 1] - s.P[k + 1])); if (d < .06) continue; add.push(M.mkStroke({ sh: s.sh, k: s.k, c: s.c, w: s.w, P, du: s.du, t0: t ? t + i++ : s.t0, o: s.o || (t ? s.t0 : undefined) })); kill.push(s); }
  return add.length ? { add, kill } : null;
}
/* 옛 자리에서 새 자리로 0.24초. 저장하는 것은 처음부터 새 자리다 */
function neatShow(N) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return refresh(); const t0 = performance.now(); edge(); title();
  (function f() { const u = min(1, (performance.now() - t0) / 240), e = u * u * (3 - 2 * u); N.add.forEach((s, i) => { s.path = u < 1 ? K.outlinePath(N.kill[i].P.map((v, k) => v + (s.P[k] - v) * e), s.w) : null; }); req(); if (u < 1) requestAnimationFrame(f); else tools(); })();
}
function neatSel() {
  const o = sel, N = neatSwap(pg, o.ss.filter(HY.neat.isInk), [], T.neat || .5, now()); if (!N) return toast('더 다듬을 것이 없어요');
  const K_ = new Set(N.kill); push(M.edit(pg, N.add, N.kill)); neatShow(N); select(o.sh, o.ss.filter(s => !K_.has(s)).concat(N.add));
}
/* 넓어지는 종이: 오른쪽이나 아래 끝에 쓰면 그만큼 이어 붙는다 */
function widen(s) { const w = s.b[2] > pg.w - 30 && pg.w < 2400 ? pg.w + 120 : pg.w, h = s.b[3] > pg.h - 30 && pg.h < 2400 ? pg.h + 120 : pg.h; if (w === pg.w && h === pg.h) return; pg.w = w; pg.h = h; M.arrange(st); st.bv = (st.bv || 0) + 1; M.touchPage(pg); M.touchStack(st); req(); }
function putStroke(c) {
  const raw = c; if (c.hl && !c.snap) { const b = band(c); c = { ...c, w: b.w, snap: { g: 'L', P: b.P } }; }
  const s0 = act(), P = c.snap ? c.snap.P : K.settle(c.P, 1.6 / es(), c.k === 'h' && c.w), s = M.mkStroke({ sh: s0.id, k: c.k, c: c.c, w: c.w, P, f: c.f, g: c.snap ? c.snap.g : undefined, t0: c.t, du: now() - c.t });
  const op = M.edit(pg, [s], []), at = pg; push(op); if (pg.gr) widen(s); neatLater(s); HY.hand.follow(s); if (HY.zoom) HY.zoom.wrote(s); if (raw !== c && !LS.get('told-hl', 0)) { LS.set('told-hl', 1); toast('글줄에 맞춰 칠했어요', '그은 대로', () => { undo(); raw.hl = null; putStroke(raw); }, '늘 그은 대로', () => { T.hl = false; saveT(); undo(); raw.hl = null; putStroke(raw); }); } if (HY.hap) HY.hap.wrote(pg, s); const l = vis(), nx = HY.book.grow(st) || HY.book.is(st) && pg.S.length < 2; if (nx) { st.bv = (st.bv || 0) + 1; title(); }
  if (!nx && l[l.length - 1] === s0 && !peek && Vp && Vp.s === V.s && Vp.x === V.x && Vp.y === V.y && c.k !== 'h') { mm(g0, pi); K.drawStroke(g0, s, 0, HY.paper.dark(pg)); } else req();
  clearTimeout(putStroke.t); putStroke.t = setTimeout(() => {
    if (pg !== at || mode === 'draw') { if (pg === at) putStroke.t = setTimeout(() => { edge(); title(); }, 400); return; } const old = pg._mk; edge(); title(); const ms = M.marks(pg); pg._mk = new Set(ms.map(m => m.id + m.done)); if (pg.base && pg.base.type === 'q') { const r = HY.quiz.now(pg); if (r && r.s === s && pg._gr !== s.id) { pg._gr = s.id; flash = { b: s.b, t: performance.now() }; live(); if (!HY.hap.on && !LS.get('told-q', 0)) { LS.set('told-q', 1); toast(`${r.un ? '헷갈린' : r.ok ? '맞은' : '틀린'} 것으로 적었어요. "보내기"에서 합격노트로 돌려보낼 수 있어요`); } } } if (!old) return;
    const m = ms.find(q => !old.has(q.id + q.done) && now() - q.ink[0].t0 < 60000 || !old.has(q.id + q.done) && q.done); if (!m) return; flash = { b: m.b, t: performance.now() }; live();
    if (!m.done && !LS.get('told-' + m.k, 0)) { LS.set('told-' + m.k, 1); toast({ todo: '네모 뒤에 쓴 글이 할 일이 됐어요. 책상의 "남은 것"에 모여요', ask: '물음표로 끝난 줄을 알아봤어요. 책상의 "남은 것"에 모여요', star: '별을 단 줄을 알아봤어요. 책상의 "남은 것"에 모여요' }[m.k]); }
  }, 300);
}
function cancel() { clearTimeout(hold); clearTimeout(aheadT); if (eTrail) { eTrail.hit.forEach(s => s.t1 = 0); eTrail = null; req(); } cur = null; lasso = null; mkAt = null; if (sel && sel.live) { sel.live = null; req(); } mode = null; live(); }

/* 종이 밖(책상)에서 그으면 쓰지 않고 종이를 민다. 종이 가장자리에서 조금 벗어난 곳까지는 종이로 본다 */
const bare = e => { const M_ = max(5, 12 / V.s), x = (e.offsetX - V.x) / V.s, y = (e.offsetY - V.y) / V.s; return !st.pages.some((p, j) => { const t = y - top(j), u = x - left(j); return u > -M_ && u < p.w + M_ && t > -M_ && t < p.h + M_; }); };
const shove = e => { if (HY.hand.edge(e.offsetX, e.offsetY)) return false; if (T.tool !== 'pen' && T.tool !== 'hi' || !bare(e)) return false; hidePop(); coachOnce(); mode = 'pan'; pt.set(e.pointerId, { x: e.offsetX, y: e.offsetY, v: [] }); cancelAnimationFrame(anim); return true; };
c1.addEventListener('pointerdown', e => {
  e.preventDefault(); if (document.activeElement && document.activeElement.blur && document.activeElement !== document.body) document.activeElement.blur();
  const pen = e.pointerType === 'pen', mouse = e.pointerType === 'mouse'; try { c1.setPointerCapture(e.pointerId); } catch (_) { }
  if (HY.zoom && HY.zoom.grab(e)) { hidePop(); return; }
  if (T.tool !== 'lz' && HY.hand.rDown(e)) { clearTimeout(longP); if (mode === 'touch' || mode === 'pan') { mode = null; pt.clear(); tap = null; } return; }
  if (st.lk && T.tool !== 'lz' && (pen || mouse)) { if (pen) { lastPen = now(); T.sawPen = true; pt.clear(); } mode = 'pan'; pt.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); cancelAnimationFrame(anim); return; }   // 잠긴 노트: 펜도 넘기기만
  if (pen) { lastPen = now(); T.sawPen = true; HY.hap.guard(); if (HY.two) HY.two.guard(); pt.clear(); if ((e.button === 5 || e.buttons & 32) && T.tool !== 'er' && !cut) { const t = T.tool; pick('er'); T.flip = t; }   // 펜 뒤 지우개가 있는 펜
    if (mode === 'pan' || mode === 'pinch' || mode === 'peek') endPeek(); mode = null; if (shove(e)) return; pt.set(e.pointerId, { d: 1 }); return begin(e); }
  if (mouse) { if (e.button === 0 && !space) { if (shove(e)) return; pt.set(e.pointerId, { d: 1 }); return begin(e); } mode = 'pan'; pt.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); cancelAnimationFrame(anim); return; }
  // 손가락: 펜을 쓰는 중이거나 손바닥이면 못 본 척
  if (now() - lastPen < 250 || mode === 'draw' && !pt.get(e.pointerId) && T.sawPen || max(e.width || 0, e.height || 0) > 70) return;
  const p = { x: e.offsetX, y: e.offsetY, x0: e.offsetX, y0: e.offsetY, t: now(), wary: now() - lastPen < 1000 }; pt.set(e.pointerId, p); cancelAnimationFrame(anim); const n = [...pt.values()].filter(q => !q.d).length + [...pt.values()].filter(q => q.d).length;
  p.g = n === 1 && !!sel && !cut && near(p.x, p.y);   // 잡아 둔 것 위에서 손가락을 끌면 그것을 옮긴다
  if (n === 1) { tap = { n: 1, t: now(), ok: true, x: p.x, y: p.y, wary: p.wary }; if (T.finger && !T.sawPen && !st.lk && !bare(e)) { p.d = 1; return begin(e); } mode = 'touch'; clearTimeout(longP); longP = setTimeout(() => { if (mode === 'touch' && tap && tap.ok && !tap.wary) startPeek(); }, T.sawPen ? 460 : 360); }
  else { clearTimeout(longP); if (mode === 'draw' || mode === 'erase' || mode === 'lasso') cancel(); if (tap) tap.n = max(tap.n, n); pt.forEach(q => delete q.d); mode = 'pinch'; startPinch(); }
});
const near = (px, py) => { const [x, y] = S2P(px, py), b = sel.b, m = 16 / V.s; return x > b[0] - m && x < b[2] + m * 1.6 && y > b[1] - m && y < b[3] + m * 1.6; };
function startPinch() { coachOnce(); const a = [...pt.values()].slice(0, 2); if (a.length < 2) return; pinch = { d: hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, cx: (a[0].x + a[1].x) / 2, cy: (a[0].y + a[1].y) / 2, V: { ...V } }; }
c1.addEventListener('pointermove', e => {
  if (HY.zoom && HY.zoom.move(e) || HY.hand.rMove(e)) return; if (e.pointerType === 'pen') { lastPen = now(); if (mode) { HY.hap.guard(); if (HY.two) HY.two.guard(); } } const p = pt.get(e.pointerId);
  if (!p) { hover = S2P(e.offsetX, e.offsetY); if (e.pointerType === 'mouse') { const g = space || (T.tool === 'pen' || T.tool === 'hi') && bare(e) ? 'grab' : HY.link && !cut && T.tool !== 'er' && HY.link.hit(pg, ...hover, 2) ? 'pointer' : ''; if (c1.style.cursor !== g) c1.style.cursor = g; } if ((T.tool === 'er' || T.tool === 'mk') && !mode) live(); return; }
  if (p.d) return mode && drag(e);
  const dx = e.offsetX - p.x, dy = e.offsetY - p.y;
  if (mode === 'touch') { if (hypot(e.offsetX - p.x0, e.offsetY - p.y0) > (p.wary ? 28 : 9)) { clearTimeout(longP); tap && (tap.ok = false); if (p.g && sel) { p.d = 1; mode = null; begin({ offsetX: p.x0, offsetY: p.y0, pointerType: 'touch', pressure: .4 }); return mode && drag(e); } coachOnce(); mode = 'pan'; p.x = e.offsetX; p.y = e.offsetY; p.v = []; } return; }
  p.x = e.offsetX; p.y = e.offsetY;
  if (mode === 'pan') { const tx = abs(p.x - p.x0), ty = abs(p.y - p.y0); if (p.ax === undefined && max(tx, ty) > 10) p.ax = ty > tx * 1.6; if (p.ax && tx > 70 && tx > ty * .8) p.ax = false; if (!p.ax) V.x += dx; V.y += dy; clampV(); (p.v = p.v || []).push([now(), e.offsetX, e.offsetY]); moved(); placeSel(); }
  if (mode === 'pinch') { if (tap && (hypot(p.x - p.x0, p.y - p.y0) > 9)) tap.ok = false; const a = [...pt.values()].slice(0, 2); if (a.length < 2 || tap && tap.ok) return; const d = hypot(a[0].x - a[1].x, a[0].y - a[1].y), cx = (a[0].x + a[1].x) / 2, cy = (a[0].y + a[1].y) / 2, f = fitView().s, s = max(f * .3, min(60, pinch.V.s * d / pinch.d)), k = s / pinch.V.s; V = { s, x: cx - (pinch.cx - pinch.V.x) * k, y: cy - (pinch.cy - pinch.V.y) * k }; moved(); placeSel(); }
});
function up(e) {
  if (HY.zoom && HY.zoom.drop(e) || HY.hand.rUp(e)) return;
  const p = pt.get(e.pointerId); if (!p) return; pt.delete(e.pointerId); if (e.pointerType === 'pen') lastPen = now();
  if (p.d) { if (e.type === 'pointercancel') cancel(); else finish(); if (T.flip) { const t = T.flip; T.flip = 0; pick(t); } return; }
  if (mode === 'peek') { endPeek(); if (!pt.size) mode = null; return; }
  if (pt.size) { if (mode === 'pinch' && pt.size === 1) { const q = [...pt.values()][0]; q.x0 = q.x; q.y0 = q.y; mode = tap && tap.ok ? 'pinch' : 'pan'; } return; }
  clearTimeout(longP); const m = mode; mode = null;
  if (tap && tap.ok && now() - tap.t < 330 && e.type !== 'pointercancel') { const n = tap.n, tap_ = tap; tap = null; if (n === 2) { undo(); return; } if (n >= 3) { redo(); return; } return tap_.wary ? undefined : tapped(e); } tap = null;
  if (m === 'pan' && e.pointerType === 'touch' && !T.finger && !T.sawPen && !LS.get('told-finger', 0) && V.s < fitView().s * 1.1) { LS.set('told-finger', 1); toast('펜으로 쓰고, 손가락은 종이를 옮깁니다', '손가락으로도 쓰기', () => { T.finger = true; saveT(); toast('손가락으로도 써져요. 두 손가락으로 옮겨요'); }); }
  if (m === 'pinch' || m === 'pan') { if (V.s < low() * .62) return toDesk(); if (m === 'pan' && p.v && p.v.length > 2) fling(p.v, p.ax); else settle(); }
}
c1.addEventListener('pointerup', up); c1.addEventListener('pointercancel', up);
function settle() { const x = V.x; clampV(); if (V.s < low() * .8) return glide(home()); pickPage(); const to = sideX(V.x); if (abs(to - x) > 3) { V.x = x; glide({ ...V, x: to }, 160); } else { V.x = to; req(); } }
function fling(v, up) { const t = now(), r = v.filter(q => t - q[0] < 90); if (r.length < 2) return settle(); const a = r[0], b = r[r.length - 1], dt = max(8, b[0] - a[0]); let vx = (b[1] - a[1]) / dt * 16, vy = (b[2] - a[2]) / dt * 16; if (up) vx = 0; if (hypot(vx, vy) < 1.5) return settle(); const go = () => { vx *= .94; vy *= .94; V.x += vx; V.y += vy; clampV(); moved(); placeSel(); if (hypot(vx, vy) > .5) anim = requestAnimationFrame(go); else settle(); }; go(); }
let lastTap = 0;
/* 메모지를 잡으면 그 위에 쓴 글씨도 같이 */
const onNote = s => s.k === 't' && s.f ? [s, ...pg.S.filter(q => q !== s && q.t1 === 0 && q.sh === s.sh && q.t0 > s.t0 && q.k !== 'l' && SK.inside(s, (q.b[0] + q.b[2]) / 2, (q.b[1] + q.b[3]) / 2))] : [s];
function tapped(e) {
  if (T.tool === 'mk' && !st.lk) { hidePop(); const i = pageAt(e.offsetX, e.offsetY, 0); if (i < 0) return; if (i !== pi) setPage(i); return putMark(...S2P(e.offsetX, e.offsetY)); }
  const [x, y] = S2P(e.offsetX, e.offsetY); if (!$('pop').hidden) return hidePop(); if (sel) { const o = !cut && (sel.ss.length === 1 || sel.ss[0].f) && sel.ss[0].k === 't' && SK.at(pg, x, y, 't', 1) === sel.ss[0] ? sel.ss[0] : null; clearSel(); if (T.back) pick(T.back); if (o) SK.write(o); return; } { const s = !cut && SK.at(pg, x, y, 'm', 1.500); if (s) return SK.flip(s); const n = !cut && HY.link && HY.link.hit(pg, x, y, 3); if (n) return HY.link.go(n); const g = !cut && SK.at(pg, x, y, 'it', 1); if (g) return clasp(HY.link ? HY.link.join(pg, onNote(g)) : onNote(g)); }   // 손가락으로 톡: 테이프는 열리고, 사진과 글 상자는 잡힌다
  if (!cut) for (const m of M.marks(pg)) { const p = 9 / V.s; if (m.k !== 'star' && x > m.b[0] - p && x < m.b[2] + p && y > m.b[1] - p && y < m.b[3] + p) { const op = toggle(m); push(op); refresh(); return; } }
  if (!cut && HY.link) { const h = HY.link.hit(pg, x, y, 0); if (h) return HY.link.go(h); }   // 이어 둔 글씨를 톡: 이어진 곳으로
  if (now() - lastTap < 320) { lastTap = 0; const f = home(), w_ = fitWide(); if (V.s > f.s * 1.08) glide(f); else if (w_.s > V.s * 1.12) wideFit(e.offsetY); else { const z = V.s * 2.2; glide({ s: z, x: sideX(e.offsetX - (e.offsetX - V.x) * 2.2, z), y: e.offsetY - (e.offsetY - V.y) * 2.2 }); } } else lastTap = now();
}
/* 꾹: 덮은 종이가 비쳐 아래가 보인다 */
let pk = 0; function startPeek() { coachOnce(); if (cut || !vis().some(s => s.type !== 'direct')) return; mode = 'peek'; pkTo(1); } function endPeek() { pkTo(0); }
function pkTo(v) { cancelAnimationFrame(pk); const f = peek, t0 = performance.now(); const go = t => { const u = min(1, (t - t0) / 170); peek = f + (v - f) * u; req(); if (u < 1) pk = requestAnimationFrame(go); }; pk = requestAnimationFrame(go); }
$('stage').addEventListener('wheel', e => { e.preventDefault(); coachOnce(); if (e.ctrlKey || e.deltaMode || (abs(e.deltaY) >= 80 && !e.deltaX)) { const k = Math.exp(-e.deltaY * (e.ctrlKey ? .011 : e.deltaMode ? .06 : .0018)), f = low(), s = max(f * .55, min(60, V.s * k)), q = s / V.s; V = { s, x: e.offsetX - (e.offsetX - V.x) * q, y: e.offsetY - (e.offsetY - V.y) * q }; } else { if (abs(e.deltaX) > abs(e.deltaY) * .5) V.x -= e.deltaX; V.y -= e.deltaY; clampV(); } moved(); placeSel(); clearTimeout(settle.t); settle.t = setTimeout(() => { if (V.s < low() * .6) toDesk(); else settle(); }, 160); }, { passive: false });
for (const n of ['touchstart', 'touchmove', 'touchend']) $('stage').addEventListener(n, e => { if (e.target.id !== 'addPage' && e.cancelable) e.preventDefault(); }, { passive: false });
$('rail').addEventListener('touchmove', e => e.cancelable && e.preventDefault(), { passive: false });
/* 펜슬로 단추 누르기. 펜슬은 대는 동안 늘 조금 미끄러지고 손바닥도 함께 닿아서, 아이패드가 누름(click)을 만들어 주지 않을 때가 많다.
   잠깐 기다려도 누름이 안 오면 여기서 눌러 준다 */
function penTap(d) {
  let a = null, seen_ = 0, made = 0; const own = e => e.target.closest && !e.target.closest('#c1,#strata,#grip,input,textarea,select,label,iframe') && e.target.closest('button,a,[role=button],[role=tab],summary,[onclick]');
  d.addEventListener('pointerdown', e => { if (e.pointerType !== 'pen') return; const b = own(e); a = b ? { b, x: e.clientX, y: e.clientY, id: e.pointerId, t: now() } : null; }, true);
  d.addEventListener('pointercancel', e => { if (a && a.id === e.pointerId) a = null; }, true);
  d.addEventListener('click', e => { if (!e.isTrusted) return; if (now() - made < 600 && e.pointerType !== 'mouse') { e.preventDefault(); e.stopImmediatePropagation(); return; } seen_ = now(); }, true);
  d.addEventListener('pointerup', e => { const q = a; a = null; if (!q || q.id !== e.pointerId || now() - q.t > 1200) return; const r = q.b.getBoundingClientRect(), m = 14; if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) return;
    const t = now(); setTimeout(() => { if (seen_ >= t || !q.b.isConnected || q.b.disabled) return; made = now(); q.b.click(); }, 45); }, true);
}
penTap(document); HY.penTap = penTap;
for (const n of ['gesturestart', 'gesturechange', 'contextmenu', 'dragstart', 'selectstart']) document.addEventListener(n, e => { if (!/INPUT/.test(e.target.tagName)) e.preventDefault(); }, { passive: false });
c1.addEventListener('pointerleave', () => { hover = null; if (!mode) live(); });
/* 한글 자판이어도 같은 자리 글쇠로 듣는다 */
const keyOf = e => { const k = e.key.toLowerCase(), m = /^Key([A-Z])$/.exec(e.code || ''); return m && !/^[a-z]$/.test(k) ? m[1].toLowerCase() : k; };
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName)) { if (e.key === 'Enter' && !e.target.form) e.target.blur(); return; } const c = e.ctrlKey || e.metaKey, k = keyOf(e);
  if (c && k === 'z' && !$('desk').hidden) { e.preventDefault(); return deskUndo(); }
  if (c && k === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); } if (c && k === 'y') { e.preventDefault(); return redo(); } if (c && $('desk').hidden && sel && !cut) { if (k === 'd') { e.preventDefault(); return dup(6, 6); } if (k === 'c') return HY.hand.copy(sel.ss); if (k === 'x') { const s = sel.ss; HY.hand.copy(s, 1); clearSel(); return wipe(s); } } if (c) return; if (!$('desk').hidden) return deskKey(e, k); if (st.lk && /^([1-4henlk]|delete|backspace)$/.test(k)) return;
  if (e.key === ' ' && e.target === document.body) { space = true; c1.style.cursor = 'grab'; e.preventDefault(); } if (k === 'x' && !e.repeat && mode === null) startPeek();
  if ('123'.includes(k) && k) pick('pen', +k - 1); if (k === 'h' || k === '4') pick('hi'); if (k === 'e') pick('er'); if (k === 'r') HY.hand.ruler(); if (k === 'g') pick('lz'); if (k === 'w') HY.hand.wide(!document.body.classList.contains('wide')); if (k === 'l') pick('la'); if (k === 'b') mark_(); if (k === 'q') recent($('bDesk')); if (k === 'n') newSheet(); if (k === 'f') fitKey(); if (k === 'd' && st.pages.length > 1) setDuo(duoOf() ? 0 : HY.book.is(st) ? 2 : 1); if (k === 'pagedown' || k === 'pageup') { e.preventDefault(); turn(k === 'pagedown' ? 1 : -1); } if (k === '[') step(-1); if (k === ']') step(1);
  if (k === 'escape') { if (!$('pop').hidden) hidePop(); else if (sel) clearSel(); else if (document.body.classList.contains('wide')) HY.hand.wide(false); else if (HY.hand.RU.on) HY.hand.ruler(false); else if (cut) setCut(null); } if ((k === 'delete' || k === 'backspace') && sel && !cut) { const s = sel.ss; clearSel(); wipe(s); } else if (k === 'backspace' && HY.link && HY.link.far) HY.link.back(); if (k === 'k' && sel && !cut && HY.link) { e.preventDefault(); return HY.link.tap(); }
});
addEventListener('keyup', e => { if (e.key === ' ') { space = false; c1.style.cursor = ''; } if (keyOf(e) === 'x' && mode === 'peek') { endPeek(); mode = null; } });
document.addEventListener('pointerdown', e => { if (!$('pop').hidden && !e.target.closest('#pop,#rail,#tb,#sel')) hidePop(); }, true);

/* ── 표제란 칸 누르기 ── */
$('bNew').onclick = () => newSheet(); $('bDesk').onclick = () => toDesk(); $('tHome').onclick = () => setCut(null); $('cLost').onclick = () => { const l = lostNow(); if (l.length) bring(l); }; $('tBack').onclick = () => step(-1); $('tFwd').onclick = () => step(1); $('cLeft').onclick = () => toDesk(true); $('addPage').onclick = addPage;
$('cQ').onclick = () => qPop(); $('cSheet').onclick = () => { const s = act(); if (s) sheetPop(s, null, (B.find(b => b.sh === s) || { y0: 40 }).y0); };
$('cName').onclick = e => {
  if (!e.keep) psel = null; if (psel) return pop(e.currentTarget, pageGrid(e.currentTarget));
  const inp = el('input', { type: 'text', value: st.title, 'aria-label': '종이 이름', maxlength: 40, on: { change: x => { const v = x.target.value.trim(); if (v) { st.title = v; M.touchStack(st); title(); } } } }), a = e.currentTarget;
  const bk = HY.book.is(st), again = () => $('cName').onclick({ currentTarget: a }), bump = () => { st.bv = (st.bv || 0) + 1; M.touchStack(st); req(); again(); };
  const ins = st.pages[0].base && st.pages[0].base.type === 'q' ? null : el('button', { cls: 'li', on: { click: () => { hidePop(); $('fImg').at_ = pg; $('fImg').click(); } } }, '이 쪽 뒤에 끼우기', el('small', {}, 'PDF, 사진, 도면'));
  pop(a, [inp, duoRow(() => hidePop()), ...(st.pages.length > 1 || (st.hid || []).length ? pageGrid(a) : []), ...(bk ? bookSet(bump) : [!pg.base && el('button', { cls: 'li', on: { click: () => HY.pick.open('page', pg) } }, '종이 바꾸기', el('small', {}, HY.paper.label(pg.kind)))]), !bk && el('button', { cls: 'li', on: { click: () => { hidePop(); addPage(); } } }, '다음 쪽 붙이기'), !pg.base && HY.paper.parse(pg.kind).t === 'day' && el('button', { cls: 'li', on: { click: () => { hidePop(); HY.time.set(!HY.time.on()); toast(HY.time.on() ? '쓴 시각과 합격노트를 푼 시각으로 칸을 채워요' : '칸을 비워 뒀어요. 손으로 칠하세요'); } } }, '공부 시간 저절로 칠하기', el('small', {}, HY.time.on() ? '켜짐' : '꺼짐')), pg.kind !== 'cover' && el('div', { cls: 'pair' }, el('span', {}, '이 쪽 한 장 더'), el('button', { on: { click: () => twin(false) } }, '빈 것'), el('button', { on: { click: () => twin(true) } }, '쓴 것까지')), ins, el('button', { cls: 'li', on: { click: () => { hidePop(); mark_(); } } }, pg.bk ? '책갈피 빼기' : '이 쪽에 책갈피 꽂기'), el('button', { cls: 'li', on: { click: () => { hidePop(); lockIt(st, !st.lk); } } }, st.lk ? '잠금 풀기' : '잠그기', el('small', {}, '보기만')),
    ...(srcRows(st) || []), st.pages[0].base && st.pages[0].base.type === 'q' ? null : el('button', { cls: 'li', on: { click: () => { bk ? HY.book.unbind(st) : HY.book.bind(st); st.bv = (st.bv || 0) + 1; hidePop(); setPage(bk ? max(0, st.pages.indexOf(pg)) : 0); V = fitView(); req(); toast(bk ? '노트를 낱장으로 풀었어요. 쓴 것은 그대로예요' : '표지를 씌워 노트로 묶었어요. 표지에 이름을 써 보세요'); } } }, bk ? '낱장으로 풀기' : '노트로 묶기'), hereRow(), HY.two && HY.two.can && li('다른 노트를 옆에 펴기', () => HY.two.choose(a)),
    el('button', { cls: 'li', on: { click: () => putPop(a, ['s:' + st.id]) } }, '폴더에 넣기', el('small', {}, foName(M.homeOf(st.fo)))),
    el('button', { cls: 'li', on: { click: () => { T.left = !T.left; saveT(); hands(); hidePop(); } } }, '왼손으로 쓰기', el('small', {}, T.left ? '켜짐' : '꺼짐')), li('꾸미기', () => HY.look.open(), HY.look.name), el('button', { cls: 'li', on: { click: () => { T.finger = !T.finger; T.sawPen = false; saveT(); hidePop(); toast(T.finger ? '손가락으로도 써져요' : '손가락은 종이를 옮기는 데만 써요'); } } }, '손가락으로 쓰기', el('small', {}, T.finger ? '켜짐' : '꺼짐')), li('쓰는 법', () => how(a)), D.stacks.concat([...D.seed.values()]).some(s => s.id === 'guide') && st.id !== 'guide' && li('사용설명서', () => { hidePop(); openGuide(); }), el('button', { cls: 'li due', on: { click: () => { const s = st; hidePop(); toDesk(); setTimeout(() => del(['s:' + s.id]), calm ? 0 : 520); } } }, bk ? '이 노트 지우기' : '이 종이 지우기') ]);
};
/* PDF가 든 묶음: 인터넷 없이도 펴 보게 이 기기에 늘 두기 */
function hereRow() {
  const n = Object.values(st.files || {}).filter(f => !f.im && !f.site && !f.au).length, R = HY.room; if (!n || !M.S.cloud) return null; const s = st, sm = el('small', {}), b = el('button', { cls: 'li', on: { click: async () => { hidePop(); const on = !(R.pin || {})[s.id]; try { const k = await R.keep(s, on, (i, n) => toast(`PDF를 이 기기에 받는 중이에요 ${i}/${n}`)); toast(on ? '인터넷이 없어도 펴 볼 수 있어요' : '자리가 모자라면 이 기기에서만 치워요'); } catch (e) { toast('다 받지 못했어요. 인터넷이 이어지면 다시 해 주세요'); } } } }, 'PDF를 이 기기에 늘 두기', sm);
  R.load().then(() => sm.textContent = `${size_(R.size(s))}, ${R.pin[s.id] ? '켜짐' : '꺼짐'}`); return b;
}
const size_ = n => n < 1e6 ? '1MB' : n < 1e9 ? `${round(n / 1e6)}MB` : `${(n / 1e9).toFixed(1)}GB`;
/* 노트: 속지와 표지 */
function bookSet(bump) {
  const B = HY.book, cur = pg.kind === 'cover' ? st.book.paper : pg.kind;
  return [pg.base ? null : el('button', { cls: 'li', on: { click: () => HY.pick.open('page', pg) } }, '속지 바꾸기', el('small', {}, HY.paper.label(cur))),
    el('div', { cls: 'cv4' }, Object.entries(B.COVER).map(([k, [n, c]]) => el('button', { cls: st.book.cover === k ? 'on' : '', css: `background:${c}`, 'aria-label': `표지 ${n}`, title: n, on: { click: () => { st.book.cover = k; bump(); } } })))];
}
/* ── 보관: 계정에 올라갔는지 늘 보인다 ── */
function keepMark() { const k = HY.keep.now(); for (const id of ['cKeep', 'keep']) { const b = $(id); if (!b) continue; const key = k.k + k.t + id; if (b._k === key) continue; b._k = key; b.className = k.k; b.setAttribute('aria-label', '보관: ' + k.t); b.innerHTML = `<span>${HY.keep.icon(k.k)}<b>${id === 'keep' ? k.t : { ok: '보관함', go: '올리는 중', here: '이 기기에만', bad: '보관 안 됨', off: '연결 끊김' }[k.k]}</b></span>`; } }
function keepPop(a) {
  const k = HY.keep.now(), L_ = D.stacks.filter(s => !s.gone), nb = L_.filter(HY.book.is).length, pf = new Set(L_.flatMap(s => Object.keys(s.files || {}).filter(k => !s.files[k].im && !s.files[k].au))).size, go = f => ({ on: { click: () => { hidePop(); f(); } } });
  pop(a, [el('h2', { cls: 'kp ' + k.k, html: HY.keep.icon(k.k) }, k.t), el('p', {}, k.d + (M.S.at && k.k !== 'here' ? ` 마지막으로 보관한 때는 ${ago(M.S.at)}이에요.` : '')), el('p', { cls: 'cnt' }, `종이 ${L_.length - nb}묶음, 노트 ${nb}권, PDF ${pf}개`), HY.acct ? HY.acct.row(el, hidePop) : null, HY.home ? HY.home.row(el, hidePop) : null, reader() ? li('쓴 글씨 저절로 읽기', () => { LS.set('read', LS.get('read', 1) ? 0 : 1); keepPop(a); }, LS.get('read', 1) ? '켜짐, 손글씨 찾기' : '꺼짐') : null,
    M.S.cloud && (M.S.left || SEND.length) ? el('button', { cls: 'li', ...go(() => { M.flushCloud(); later(L_.flatMap(s => s.pages)); }) }, '지금 올리기') : null, el('button', { cls: 'li', ...go(() => backup()) }, '전부 백업 받기', el('small', {}, 'PDF와 사진까지')), el('button', { cls: 'li', ...go(() => $('fBak').click()) }, '백업 되살리기'),
    M.S.where === 'claude' ? el('p', { css: 'border-top:1px solid var(--soft);padding-top:10px' }, '시안이라 지금은 내 Claude 계정에 보관해요. 이 시안 페이지를 지우면 보관한 것도 사라지니, 그 전에 백업을 받아 두세요.') : null]);
}
$('cKeep').onclick = e => keepPop(e.currentTarget);
$('cScale').onclick = e => { const set = v => { pg.scale = v; { const p = HY.paper.parse(pg.kind); if (v && !pg.base && (p.t === 'scale' || p.t === 'floors')) pg.kind = HY.paper.name(p.t, v, p.c); } M.touchPage(pg); hidePop(); title(); toast(v ? '긋고 멈추면 선이 곧아지면서 실제 길이가 나와요' : '축척을 뺐어요'); }, inp = el('input', { type: 'number', inputmode: 'numeric', min: 1, max: 100000, value: pg.scale || '', placeholder: '직접 쓰기', 'aria-label': '축척 분모', on: { change: x => { const v = round(+x.target.value); if (v > 0) set(v); } } }); const say_ = el('div'); if (pg.base && pg.base.type === 'pdf') { const at = pg, b = pg.base; HY.pdf.text(b.key).then(o => { const L_ = HY.pdf.scales(o, b.n); if (!L_.length || pg !== at || !say_.isConnected) return; say_.append(el('p', { css: 'margin-top:10px;color:var(--ink)' }, 'PDF에 적힌 축척'), el('div', { cls: 'cols', css: 'margin:6px 0 0' }, L_.map(v => el('button', { cls: pg.scale === v ? 'on' : '', css: 'font-size:15px;font-weight:700', on: { click: () => set(v) } }, '1:' + v)))); }).catch(() => { }); }
  pop(e.currentTarget, [el('h2', {}, '축척'), el('p', {}, '정해 두면 그은 선과 고른 넓이가 실제 치수로 나와요.'), say_, el('div', { cls: 'cols', css: 'margin:12px 0' }, [50, 100, 200, 300, 500, 600, 800, 1000].map(v => el('button', { cls: pg.scale === v ? 'on' : '', css: 'font-size:14px', on: { click: () => set(v) } }, '1:' + v))), inp, pg.scale ? el('button', { cls: 'li', css: 'margin-top:12px', on: { click: () => set(0) } }, '축척 빼기') : null]); };
function hands() { document.body.classList.toggle('lefty', T.left); requestAnimationFrame(() => { edge(); if (st) V = home(); req(); }); }
function addPage(o) { if (HY.book.is(st)) return; const p = st.pages[st.pages.length - 1], n = M.mkPage(o && o.kind ? o : { w: p.base ? 210 : p.w, h: p.base ? 297 : p.h, kind: p.base ? 'grid' : HY.paper.step(p.kind), scale: p.base ? 0 : HY.pick.scaleOf(p.kind) }); n.sheets.push(M.mkSheet({ name: '첫 장', type: 'direct', a: 0, z: 1 })); st.pages.push(n); M.arrange(st); M.touchPage(n); M.touchStack(st); push({ undo: () => putAway(n, true), redo: () => putAway(n, false), pg: n }); setPage(st.pages.length - 1); glide(home()); toast('다음 쪽을 붙였어요', '무르기', undo); }
/* 아무것도 쓰지 않은 종이를 조용히 뺀다. 보던 자리는 그대로 */
function drop(s, p) { const i = s.pages.indexOf(p); if (i < 0) return; const y = s === st && i < pi ? top(pi) : 0; s.pages.splice(i, 1); s.bv = (s.bv || 0) + 1; if (s === st) { pi = max(0, s.pages.indexOf(pg)); if (y) V.y += (y - top(pi)) * V.s; req(); } }
/* 쪽을 치우거나 되돌리기. 지우지 않으므로 필기도 그대로 남는다 */
function putAway(p, on) { const i = st.pages.indexOf(p); p.gone = on ? now() : 0; p.gm = max(now(), (p.gm || 0) + 1); M.arrange(st); M.touchStack(st); st.bv = (st.bv || 0) + 1; const k = st.pages.indexOf(on ? pg : p); setPage(k >= 0 ? k : max(0, min(i, st.pages.length - 1))); }
function movePage(d) { const o = st.pages[pi + d], p = pg, sw = () => { const a = p.ord, t = now(); p.ord = o.ord; o.ord = a; p.om = max(t, (p.om || 0) + 1); o.om = max(t, (o.om || 0) + 1); M.arrange(st); M.touchStack(st); st.bv = (st.bv || 0) + 1; setPage(st.pages.indexOf(p)); }; if (!o) return; sw(); push({ undo: sw, redo: sw, pg: p }); V = home(); req(); }
let psel = null, keepG = null;
/* 쪽 훑기: 표제란의 이름을 누르면 나온다 */
function pageGrid(a) {
  const G = el('div', { cls: 'pgs' + (psel ? ' many' : '') }), bk = HY.book.is(st), go = i => { if (G._aim) return G._aim(st.pages[i]); if (psel) { const p = st.pages[i]; psel.has(p) ? psel.delete(p) : psel.add(p); keepG = G.scrollTop; return $('cName').onclick({ currentTarget: a, keep: 1 }); } hidePop(); setPage(i); glide(home()); }, io = new IntersectionObserver(E => { for (const e of E) if (e.isIntersecting) { io.unobserve(e.target); const c = e.target; W.thumb(c, c.pg_, c.w_, { night: false }); } }, { root: G, rootMargin: '200px' });
  st.pages.forEach((p, i) => { const c = el('canvas'), w = p.w > p.h ? 70 : 52, n = p.S.length ? M.marks(p).filter(m => !m.done).length : 0; c.pg_ = p; c.w_ = w; io.observe(c); G.append(el('button', { cls: (p === pg ? 'on' : '') + (psel && psel.has(p) ? ' got' : '') + (p.bk ? ' mkd' : ''), 'aria-label': bk && !i ? '표지로 가기' : `${bk ? i : i + 1}쪽으로 가기`, on: { click: () => go(i) } }, el('span', { css: `width:${w}px;height:${w * p.h / p.w}px` }, c), el('small', {}, bk && !i ? '표지' : bk ? i : i + 1, n ? el('b', {}, n) : ''))); });
  setTimeout(() => { const o = G.querySelector('.on'); if (keepG !== null) { G.scrollTop = keepG; keepG = null; } else if (o) G.scrollTop = max(0, o.offsetTop - G.offsetTop - 70); }, 0);
  const jump = st.pages.length > 12 ? el('input', { type: 'number', inputmode: 'numeric', min: 1, max: st.pages.length, placeholder: '쪽 번호로 가기', 'aria-label': '쪽 번호로 가기', on: { change: e => { const v = round(+e.target.value) - (bk ? 0 : 1); if (v >= 0 && v < st.pages.length) go(v); } } }) : null, list = el('div', { cls: 'toc', hidden: true });
  const row = (t, n, i, lv) => el('button', { css: lv ? `padding-left:${6 + lv * 12}px` : '', on: { click: () => go(i) } }, t, el('small', {}, n));
  if (bk) { const L_ = HY.book.toc(st); if (L_.length > 1) { list.hidden = false; L_.forEach(q => { const c = el('canvas'); if (q.l) W.inkImage(c, q.l.ss, 26, 168); list.append(row(q.l ? c : el('span', {}, '그림'), `${q.p._no}쪽 ${HY.book.dayOf(q.at).split(' ')[0]}`, st.pages.indexOf(q.p))); }); } }
  else { const f = [...new Set(st.pages.map(p => p.base && p.base.type === 'pdf' ? p.base.key : 0).filter(Boolean))].slice(0, 3); f.forEach(k => HY.pdf.outline(k).then(O => { if (!O.length) return; const at = new Map(st.pages.map((p, i) => [p.base && p.base.key === k ? p.base.n : -1, i])); O.forEach(q => { const i = at.get(q.n); if (i !== undefined) list.append(row(el('span', {}, q.t), i + 1, i, q.lv)); }); list.hidden = !list.children.length; }).catch(() => { })); }
  const again = () => $('cName').onclick({ currentTarget: a }), hid = (st.hid || []).length;
  const BK = st.pages.map((p, i) => [p, i]).filter(([p]) => p.bk);
  if (psel) return [el('div', { cls: 'pkh' }, el('b', {}, psel.size ? `${psel.size}쪽 고름` : '쪽을 누르세요'), el('button', { on: { click: () => { psel = psel.size === st.pages.length ? new Set() : new Set(st.pages); $('cName').onclick({ currentTarget: a, keep: 1 }); } } }, '모두'), el('button', { on: { click: () => { psel = null; again(); } } }, '끝')), G, pagesTool(a, G, psel)];
  return [G, st.pages.length > 1 ? el('button', { cls: 'li', on: { click: () => { psel = new Set(); $('cName').onclick({ currentTarget: a, keep: 1 }); } } }, '여러 쪽 고르기', el('small', {}, '옮기기, 떼기, 보내기')) : null, BK.length ? el('div', { cls: 'bks' }, el('span', {}, '책갈피'), BK.map(([p, i]) => el('button', { on: { click: () => go(i) } }, `${bk ? i : i + 1}쪽`))) : null, jump, list, el('div', { cls: 'seg' }, el('button', { disabled: pi === 0 || bk && pi < 2, on: { click: () => { movePage(-1); again(); } } }, '앞으로'), el('button', { disabled: pi === st.pages.length - 1 || bk && !pi, on: { click: () => { movePage(1); again(); } } }, '뒤로'), el('button', { disabled: st.pages.length < 2 || bk && !pi, on: { click: () => { const p = pg, n = pi + 1; hidePop(); putAway(p, true); push({ undo: () => putAway(p, false), redo: () => putAway(p, true), pg: p }); V = fitView(); req(); toast(`${n}쪽을 치웠어요`, '무르기', undo); } } }, '치우기')), hid ? el('button', { cls: 'li', on: { click: () => { const h = st.hid.slice(); h.forEach(p => putAway(p, false)); push({ undo: () => h.forEach(p => putAway(p, true)), redo: () => h.forEach(p => putAway(p, false)), pg: h[0] }); V = fitView(); req(); again(); } } }, `치운 쪽 ${hid}개 되돌리기`) : null];
}

/* ── 책상 ── */
let fading = false, gf = 'all', showDone = false;
function adopt(s, i) { putNew(s); M.touchStack(s); desk(); openStack(s, $('desk').querySelector(`[data-st="${s.id}"] .im`), s.pages[i || 0]); }
function newBook() { adopt(HY.book.make(`${new Date().getMonth() + 1}월 ${new Date().getDate()}일 노트`), 1); }
function toDesk(focus) {
  if (!st || !$('desk').hidden) return; if (cut) setCut(null, true); clearSel(); hidePop(); coach(false); endPeek(); const [x, y] = P2S(0, 0), from = { x, y, w: pg.w * V.s, h: pg.h * V.s }; for (const p of st.pages) p._thumb = null;
  fading = true; at_ = M.homeOf(st.fo); picks = null; desk(); const D_ = $('desk'); D_.hidden = false; HY.hap && HY.hap.bar(); const im = D_.querySelector(`[data-st="${st.id}"] .im`), done = () => { fading = false; }; if (calm || !im) return done(); im.scrollIntoView && im.scrollIntoView({ block: 'nearest' }); fly2(from, im, true, done);
}
function fly2(from, im, out, done) {
  const r = box(im), gh = document.createElement('canvas'); W.thumb(gh, pg, min(900, max(r.width, from.w))); gh.style.cssText = `position:absolute;left:0;top:0;width:${r.width}px;height:${r.height}px;transform-origin:0 0;z-index:6;border:1px solid rgba(0,0,0,.4)`; APP.append(gh);
  const a = `translate(${from.x}px,${from.y}px) scale(${from.w / r.width},${from.h / r.height})`, b = `translate(${r.left}px,${r.top}px)`; im.style.visibility = 'hidden'; $('desk').animate(out ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
  const A = gh.animate(out ? [{ transform: a }, { transform: b }] : [{ transform: b }, { transform: a }], { duration: 330, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' }); let once = false; const fin = () => { if (once) return; once = true; im.style.visibility = ''; $('desk').getAnimations().forEach(q => q.cancel()); done(); requestAnimationFrame(() => gh.remove()); }; A.onfinish = fin; setTimeout(fin, 480);
}
function openStack(s, im, page, then) {
  clearSel();
  coach(false); const same = st === s; st = s; U.length = R.length = 0; const back = HY.book.is(s) ? HY.book.last(s) : s.pages.find(p => p.id === AT[s.id]); pi = page || back ? max(0, s.pages.indexOf(page || back)) : same ? min(pi, s.pages.length - 1) : 0; pg = st.pages[pi]; cut = null; sel = null; document.body.classList.remove('past'); act(); if (HY.hap) HY.hap.moved(s); size(); V = home(); tools(); title(); locked(); HY.hand.chip(); if (HY.rec) HY.rec.bar(); if (!s.tmp) { LS.set('last', s.id); if (HY.ready && !same) HY.share.news(s); }
  if (FRESH && !HY.tour && HY.ready && !LS.get('how', 0)) setTimeout(() => { if ($('pop').hidden && $('desk').hidden && !mode && !document.querySelector('dialog[open]')) how($('cName')); }, 1200);
  const [x, y] = P2S(0, 0), to = { x, y, w: pg.w * V.s, h: pg.h * V.s }, end = () => { $('desk').hidden = true; edge(); paint(); pg._mk = new Set(M.marks(pg).map(m => m.id + m.done)); then && then(); if (!then) setTimeout(() => coach(true), 500); }; im = im || $('desk').querySelector(`[data-st="${s.id}"] .im`);
  if ($('desk').hidden || calm || !im) return end(); fading = true; edge(); paint(); fly2(to, im, false, () => { fading = false; end(); });
}
/* ── 책상과 폴더 ──
   at_: 지금 펴 놓은 폴더('' 책상, '*' 지운 것) · picks: 정리하는 동안 고른 것 · 하나는 's:묶음' 이나 'f:폴더' 로 가리킨다 */
let at_ = '', picks = null, held_ = null, redrawn = false, gag = 0, popWas = false; const DU = [];
const live_ = () => D.stacks.filter(s => !s.gone), folds = () => Object.values(D.folds).filter(f => !f.gone), foName = id => id === '*' ? '지운 것' : id && D.folds[id] ? D.folds[id].n : '책상', stackOf = id => D.stacks.find(s => s.id === id);
const SORT = { seen: ['최근에 본 것부터', (a, b) => b.seen - a.seen], title: ['이름 차례로', (a, b) => a.title.localeCompare(b.title, 'ko', { numeric: true })], made: ['새로 만든 것부터', (a, b) => b.made - a.made] };
/* 폴더 안의 것 전부 (폴더 안 폴더까지) */
const inside = (id, F = folds(), L = live_()) => { const sub = F.filter(f => M.upOf(f) === id), r = { s: L.filter(s => M.homeOf(s.fo) === id), f: [...sub] }; for (const f of sub) { const q = inside(f.id, F, L); r.s.push(...q.s); r.f.push(...q.f); } return r; };
const putNew = s => { const k = $('desk').hidden ? st ? M.homeOf(st.fo) : '' : at_ === '*' ? '' : at_; if (k) { s.fo = k; s.fm = now(); } D.stacks.push(s); };
const goF = id => { at_ = id; picks = null; hidePop(); if ($('q').value) { $('q').value = ''; } desk(); $('piles').scrollTop = 0; };
const did = (t, f) => { DU.push(f); if (DU.length > 40) DU.shift(); toast(t, '무르기', () => { if (DU[DU.length - 1] === f) deskUndo(); }); };
function deskUndo() { const f = DU.pop(); if (!f) return; $('toast').hidden = true; f(); keepSt(); desk(); }
/* 펴 두었던 것을 지웠으면 다른 것을 편 것으로 친다 */
function keepSt() { if (st && !st.gone && D.stacks.includes(st)) return; const s = live_().sort(SORT.seen[1])[0]; if (!s) return; st = s; pi = 0; pg = s.pages[0]; U.length = R.length = 0; }
const each_ = (K, fs, ff) => K.forEach(k => { const o = k[0] === 's' ? stackOf(k.slice(2)) : D.folds[k.slice(2)]; if (o) (k[0] === 's' ? fs : ff)(o); });
const callOf = K => { if (K.length > 1) return `${K.length}개`; const o = K[0][0] === 's' ? stackOf(K[0].slice(2)).title : foName(K[0].slice(2)); return `"${o.length > 16 ? o.slice(0, 15) + '…' : o}"`; };
const setFo = (s, k) => { s.fo = k; s.fm = max(now(), (s.fm || 0) + 1); M.touchStack(s); }, setUp = (f, k) => { f.up = k; M.touchFold(f); };
function moveTo(K, to, say_) {
  const was = []; each_(K, s => { was.push([setFo, s, s.fo]); setFo(s, to); }, f => { was.push([setUp, f, f.up]); setUp(f, to); }); picks = null; desk();
  did(say_ || (K.length > 1 ? `${K.length}개를 ` : "") + (to ? `폴더 "${foName(to)}"에 넣었어요` : "책상에 꺼냈어요"), () => was.forEach(([fn, o, k]) => fn(o, k)));
}
function del(K, all) {
  const FF = K.filter(k => k[0] === 'f').map(k => k.slice(2)), n = FF.reduce((n, k) => { const q = inside(k); return n + q.s.length; }, 0);
  if (n && all === undefined) { const a = $('piles').querySelector(`[data-fo="${FF[0]}"]`) || $('dh'); return pop(a, [el('h2', {}, FF.length > 1 ? `폴더 ${FF.length}개 지우기` : `폴더 "${foName(FF[0])}" 지우기`), el('p', { css: 'margin-bottom:10px' }, `안에 종이와 노트가 ${n}개 있어요.`), el('button', { cls: 'li', on: { click: () => { hidePop(); del(K, false); } } }, '폴더만 없애기', el('small', {}, '안의 것은 밖으로')), el('button', { cls: 'li due', on: { click: () => { hidePop(); del(K, true); } } }, '안의 것까지 지우기', el('small', {}, `${n}개`))]); }
  const t = now(), S_ = new Set(), F_ = new Set(); each_(K, s => S_.add(s), f => { F_.add(f); if (all) { const q = inside(f.id); q.s.forEach(s => S_.add(s)); q.f.forEach(g => F_.add(g)); } });
  const what = callOf(K); S_.forEach(s => { s.gone = t; M.touchStack(s); }); F_.forEach(f => { f.gone = t; M.touchFold(f); }); if (at_ !== '*' && at_) at_ = M.homeOf(at_); picks = null; keepSt(); desk();
  did(!S_.size ? `폴더 ${what}만 없앴어요` : `${what} 지웠어요`, () => { S_.forEach(s => { s.gone = 0; M.touchStack(s); }); F_.forEach(f => { f.gone = 0; M.touchFold(f); }); });
}
/* 되살리기. 폴더째 지운 것이면 그 폴더도 함께 돌아온다 */
function alive_(L) {
  const was = L.map(s => [s, s.gone]), F_ = []; for (const [s, t] of was) { for (let k = s.fo, f; k && (f = D.folds[k]); k = f.up) if (f.gone === t) { F_.push([f, t]); f.gone = 0; M.touchFold(f); } s.gone = 0; M.touchStack(s); }
  picks = null; if (!D.stacks.some(s => s.gone)) at_ = ''; keepSt(); desk(); later(L.flatMap(s => s.pages)); did(L.length > 1 ? `${L.length}개를 되살렸어요` : M.homeOf(L[0].fo) ? `폴더 "${foName(M.homeOf(L[0].fo))}"에 되살렸어요` : "책상에 되살렸어요", () => { was.forEach(([s, t]) => { s.gone = t; M.touchStack(s); }); F_.forEach(([f, t]) => { f.gone = t; M.touchFold(f); }); });
}
function askName(a, head, val, btn, fn) {
  const inp = el('input', { type: 'text', value: val, 'aria-label': head, maxlength: 40, placeholder: val ? '' : '예: 건축구조', autocomplete: 'off', enterkeyhint: 'done' }), ok = () => { const v = inp.value.trim(); hidePop(); fn(v); };
  inp.addEventListener('keydown', e => { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); ok(); } if (e.key === 'Escape') { e.stopPropagation(); hidePop(); } });
  pop(a, [el('h2', {}, head), inp, el('button', { cls: 'main', on: { click: ok } }, btn)]); inp.focus(); inp.select();
}
function rename(k, a) {
  const s = k[0] === 's' && stackOf(k.slice(2)), f = !s && D.folds[k.slice(2)], old = s ? s.title : f.n, set = v => { if (s) { s.title = v; s.bv = (s.bv || 0) + 1; M.touchStack(s); if (s === st) title(); } else { f.n = v; M.touchFold(f); } };
  askName(a, '이름 바꾸기', old, '바꾸기', v => { if (!v || v === old) return; set(v); desk(); did(`"${v}"로 바꿨어요`, () => set(old)); });
}
function newFold(a, K, up = at_ === '*' ? '' : at_) {
  askName(a, '새 폴더', '', K ? `만들고 ${K.length}개 넣기` : '만들기', v => { const f = M.mkFold(v || '새 폴더', up); if (K) { moveTo(K, f.id); const u = DU.pop(), g = () => { u(); f.gone = now(); M.touchFold(f); }; did(`폴더 "${f.n}"에 ${K.length}개를 넣었어요`, g); } else { desk(); did(`폴더 "${f.n}"을 만들었어요`, () => { f.gone = now(); M.touchFold(f); }); const i = $('piles').querySelector(`[data-fo="${f.id}"]`); i && i.scrollIntoView({ block: 'nearest' }); } });
}
/* 어느 폴더에 넣을지 고르기. 자기 안으로는 들어갈 수 없다 */
function putPop(a, K) {
  const no = new Set(K.filter(k => k[0] === 'f').flatMap(k => [k.slice(2), ...inside(k.slice(2)).f.map(f => f.id)])), at = new Set(); each_(K, s => at.add(M.homeOf(s.fo)), f => at.add(M.upOf(f))); const one = at.size === 1 ? [...at][0] : null, rows = [], F = folds().sort((x, y) => x.n.localeCompare(y.n, 'ko', { numeric: true }));
  const row = (id, d) => rows.push(el('button', { cls: 'li to_', css: `padding-left:${d * 18}px`, disabled: one === id ? '' : undefined, on: { click: () => { hidePop(); $('desk').hidden ? (each_(K, s => setFo(s, id), f => setUp(f, id)), toast(id ? `폴더 "${foName(id)}"에 넣었어요` : '책상에 꺼냈어요')) : moveTo(K, id); } } }, el('span', {}, foName(id)), one === id ? el('small', {}, '지금 여기') : null)), walk = (id, d) => F.filter(f => M.upOf(f) === id && !no.has(f.id)).forEach(f => { row(f.id, d); walk(f.id, d + 1); });
  row('', 0); walk('', 1); pop(a, [el('h2', {}, `${callOf(K)} 넣을 곳`), ...rows, el('button', { cls: 'li hot', on: { click: () => { if ($('desk').hidden) askName(a, '새 폴더', '', '만들고 넣기', v => { const f = M.mkFold(v || '새 폴더', ''); each_(K, s => setFo(s, f.id), () => { }); toast(`폴더 "${f.n}"에 넣었어요`); }); else newFold(a, K); } } }, '새 폴더 만들어 넣기')]);
}
function clones(L, from, id) { const bare = o => o ? Object.fromEntries(Object.entries(o).filter(([k]) => k[0] !== '_')) : null;
  return L.map((p, i) => { const pid = from && p.id.startsWith(from + '-') ? id + p.id.slice(from.length) : M.uid(), re = k => k && k.startsWith(p.id) ? pid + k.slice(p.id.length) : k; return M.mkPage({ id: pid, w: p.w, h: p.h, kind: p.kind, scale: p.scale, name: p.name, auto: p.auto || 0, ord: i, base: bare(p.base), bm: p.bm || 0, hist: (p.hist || []).map(h => ({ until: h.until, base: bare(h.base) })), cloud: p.cloud, tm: p.tm, sheets: p.sheets.map(x => ({ ...x, id: re(x.id) })), S: p.S.map(x => M.mkStroke({ ...x, path: null, sh: re(x.sh), dev: M.dev })), N: p.N.map(x => ({ ...bare(x), sh: re(x.sh) })), dd: { ...p.dd }, tx: { ...p.tx }, ...(p.sr ? { sr: { ...p.sr } } : {}) }); });
}
/* 똑같은 것 하나 더. 쓴 것과 지난 기록까지 함께 */
function dupe(s) {
  const id = M.uid(), names = new Set(live_().map(x => x.title)), base_ = s.title.replace(/ 사본( \d+)?$/, ''); let n = 1, nm = base_ + ' 사본'; while (names.has(nm)) nm = `${base_} 사본 ${++n}`;
  const pages = clones(s.pages, s.id, id);
  const c = M.arrange(M.mkStack({ id, title: nm, pages, files: JSON.parse(JSON.stringify(s.files || {})), book: s.book ? { ...s.book } : null, fo: s.fo, fm: s.fo ? now() : 0 })); D.stacks.push(c); pages.forEach(p => (p.S.length || p.N.length || !p.auto || p.bm) && M.touchPage(p)); M.touchStack(c); later(pages); desk(); did(`"${nm}"을 만들었어요`, () => { c.gone = now(); M.touchStack(c); });
}
/* 길게 누르거나 오른쪽 누름 */
function menu(k, a) {
  const s = k[0] === 's' && stackOf(k.slice(2)), row = (t, f, sm, c) => el('button', { cls: 'li' + (c ? ' ' + c : ''), on: { click: () => { hidePop(); f(); } } }, t, sm ? el('small', {}, sm) : null); if (!s && !D.folds[k.slice(2)]) return;
  if (at_ === '*') return pop(a, [el('h2', {}, s.title), row('되살리기', () => alive_([s])), row('여러 개 고르기', () => { picks = new Set([k]); desk(); })]);
  pop(a, [el('h2', {}, s ? s.title : foName(k.slice(2))), row('이름 바꾸기', () => rename(k, a)), row('폴더에 넣기', () => putPop(a, [k]), foName(s ? M.homeOf(s.fo) : M.upOf(D.folds[k.slice(2)]))), s ? row(s.pin ? '맨 앞에서 빼기' : '맨 앞에 두기', () => pinIt([k])) : null, s ? row(s.lk ? '잠금 풀기' : '잠그기', () => lockIt(s, !s.lk), s.lk ? '' : '보기만') : null, s && !s.sample ? row('사본 만들기', () => dupe(s)) : null, row('여러 개 고르기', () => { picks = new Set([k]); desk(); }), row('지우기', () => del([k]), '', 'due')]);
}
function deskKey(e, k) {
  const b = e.target.closest && e.target.closest('.pile[data-st],.pile[data-fo]'), id = b && keyOf_(b);
  if (k === 'escape') { if (!$('pop').hidden) return hidePop(); if (picks) { picks = null; return desk(); } if (at_) return goF(at_ === '*' ? '' : M.upOf(D.folds[at_])); if (st && !st.gone && D.stacks.includes(st)) openStack(st); return; }
  if (!id || at_ === '*') return; if (k === 'delete' || k === 'backspace') { e.preventDefault(); del(picks && picks.size ? [...picks] : [id]); } if (k === 'f2') { e.preventDefault(); rename(id, b); }
}
const keyOf_ = b => b.dataset.fo ? 'f:' + b.dataset.fo : 's:' + b.dataset.st;
function desk() {
  if (held_ && held_.on) { redrawn = true; return; } if (at_ && at_ !== '*') at_ = M.homeOf(at_); if (at_ === '*' && !D.stacks.some(s => s.gone)) at_ = '';
  const P = $('piles'), z = APP.clientWidth < 760 ? .62 : 1, H = round(206 * z), bin = at_ === '*', keepY = P.scrollTop, F = folds(), all = live_(), by = SORT[LS.get('sort', 'seen')] || SORT.seen;
  const list = bin ? D.stacks.filter(s => s.gone).sort((a, b) => b.gone - a.gone) : all.filter(s => M.homeOf(s.fo) === at_).sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || by[1](a, b)), boxes = bin ? [] : F.filter(f => M.upOf(f) === at_).map(f => { const q = inside(f.id, F, all); return { id: f.id, title: f.n, made: f.made, seen: max(f.made, ...q.s.map(s => s.seen)), q }; }).sort(by[1]);
  if (picks) picks = new Set([...picks].filter(k => k[0] === 's' ? list.some(s => 's:' + s.id === k) : boxes.some(f => 'f:' + f.id === k)));
  P.textContent = ''; P.className = picks ? 'sorting' : ''; P.append(deskHead(list, boxes));
  if (!bin) {
    const mk = el('div', { cls: 'pile make' }, el('div', { cls: 'tk' }, [...HY.pick.recent().slice(0, 3), 'more', 'img'].map(k => el('button', { cls: k === 'more' ? 'mr' : '', on: { click: () => k === 'img' ? $('fImg').click() : k === 'more' ? HY.pick.open('new') : (HY.pick.note(k), create(HY.pick.now(k), null, null, 210, 297, null, HY.pick.scaleOf(k))) } }, k.length > 4 && k !== 'more' || !['more', 'img'].includes(k) ? HY.pick.strip(k, 138, 38) : null, el('span', {}, k === 'img' ? '파일 열기' : k === 'more' ? '종이 고르기' : HY.paper.label(k).replace(/,.*/, '')), k === 'img' && el('small', {}, 'PDF, 워드, 엑셀, 캐드')))), el('strong', {}, '새 종이')); P.append(mk, el('button', { cls: 'pile nb', 'aria-label': '새 노트 만들기', on: { click: newBook } }, el('span', { cls: 'tk', css: `height:${H}px;width:${round(186 * z * 182 / 257) + 4}px` }, el('span', { cls: 'nbk', css: `width:${round(186 * z * 182 / 257)}px;height:${186 * z}px` }, el('i', {}, el('span', {}, '새 노트')))), el('strong', {}, '새 노트'), el('small', {}, '쓰면 다음 쪽이 저절로')));
    if (!at_ && HY.hap && HY.hap.have) P.append(el('button', { cls: 'pile hapt', 'aria-label': '합격노트를 옆에 펴기', on: { click: () => HY.hap.open() } }, el('span', { cls: 'tk', css: `height:${H}px;width:${round(196 * z)}px`, html: `<svg viewBox="0 0 196 186" style="width:${196 * z}px;height:${186 * z}px" aria-hidden="true"><path d="M1 1h92v184H1zM103 1h92v184h-92z" fill="var(--sheet)" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="4 3"/><path d="M12 22h62M12 32h40" stroke="var(--ink)" stroke-width="3"/>${[56, 78, 100, 122].map(y => `<path d="M12.7 ${y - .3}h68.600v15h-68.600z" fill="none" stroke="var(--mut)" stroke-width="1.300"/>`).join('')}<path d="M95.500 82h5v22h-5z" fill="var(--ink)"/><path d="M114 22h40M114 60h30M114 80h36M114 100h26M114 120h32" stroke="var(--soft)" stroke-width="3"/><path d="M106.500 80c0-10 12-13 27-12s27 4 26 13-14 12-28 11-26-4-24-14 9-11 14-11" fill="none" stroke="#B92C1B" stroke-width="2.400" stroke-linecap="round"/></svg>` }), el('strong', {}, '합격노트'), el('small', {}, '옆에 펴고 종이에 풀기')));
  }
  const X_ = (k, nm, w, h) => bin ? null : el('button', { cls: 'x', 'aria-label': nm + ' 지우기', css: `left:${-15}px;top:${H - h - 15}px`, html: '<svg viewBox="0 0 16 16"><path d="m4 4 8 8M12 4l-8 8"/></svg>', on: { click: () => { const K = picks; del([k]); if (K && $('pop').hidden) { K.delete(k); picks = K; const T_ = $('toast').hidden; desk(); $('toast').hidden = T_; } } } });
  const tick = (k, w, h) => picks ? el('span', { cls: 'ck' + (picks.has(k) ? ' on' : ''), css: `left:${w - 34}px;top:${H - h + 8}px`, html: '<svg viewBox="0 0 16 16"><path d="m3 8.500 3.500 3.500L13 4.500"/></svg>' }) : null;
  const tap = (k, f) => e => { if (picks) { picks.has(k) ? picks.delete(k) : picks.add(k); return desk(); } f(e); };
  for (const f of boxes) {
    const w = round(184 * z), h = round(166 * z), k = 'f:' + f.id, L = f.q.s.slice().sort(SORT.seen[1]).slice(0, 3), tk = el('span', { cls: 'tk', css: `height:${H}px;width:${w}px` }), nm = f.q.s.reduce((n, s) => n + s.pages.reduce((n, p) => n + M.marks(p).filter(m => !m.done).length, 0), 0), bx = el('span', { cls: 'fd', css: `width:${w}px;height:${h}px`, html: '<svg viewBox="0 0 184 166" preserveAspectRatio="none" aria-hidden="true"><path class="bk" d="M1 165V7q0-4 4-4h54q3 0 5 2l9 12h106q4 0 4 4v144z"/></svg>' });
    L.reverse().forEach((s, i) => { const p = s.pages[0], r = p.w / p.h, pw = round((r > 1 ? 78 : 56) * z), c = el('canvas', { css: `left:${round((L.length === 1 ? 20 : [14, 58, 104][3 - L.length + i] - (r > 1 ? 6 : 0)) * z)}px;top:${round((34 - [6, 2, 9][i % 3]) * z)}px` }); W.thumb(c, p, pw, { night: false }); bx.append(c); });
    bx.append(el('span', { cls: 'fr' })); tk.append(bx); const t = tick(k, w, h); if (t) tk.append(t);
    P.append(el('div', { cls: 'pile fo' + (picks && picks.has(k) ? ' on' : ''), 'data-fo': f.id }, el('button', { cls: 'op', 'aria-label': `폴더 ${f.title} ` + (picks ? '고르기' : '열기'), 'aria-pressed': picks ? String(picks.has(k)) : undefined, on: { click: tap(k, () => goF(f.id)) } }, tk, el('strong', { css: `max-width:${max(w, z < 1 ? 150 : 180)}px` }, f.title), el('small', {}, f.q.s.length ? `${f.q.s.length}개${nm ? `, 남은 것 ${nm}` : ''}` : '비어 있음')), X_(k, '폴더 ' + f.title, w, h)));
  }
  for (const s of list) {
    const key = 's:' + s.id, bk = HY.book.is(s), p = s.pages[0], r = p.w / p.h, h = (r > 1 ? 156 : 186) * z, w = h * r, n = bk ? 3 : min(6, s.pages.slice(0, 8).reduce((a, q) => a + M.sheetsOf(q).length, 0) + min(8, s.pages.length) - 1), cv = el('canvas', { cls: 'im' }), ms = bin ? [] : s.pages.flatMap(q => M.marks(q)).filter(m => !m.done), tk = el('span', { cls: 'tk', css: `height:${H}px;width:${w + (n - 1) * 2.6 + (ms.length ? 20 : 2)}px` });
    if (bk) tk.append(el('span', { cls: 'pb', css: `width:${w}px;height:${h}px;transform:translate(${min(9, 3 + s.pages.length / 14)}px,${-min(6, 2 + s.pages.length / 20)}px)` })); else for (let i = n - 1; i > 0; i--) tk.append(el('span', { cls: 'sh', css: `width:${w}px;height:${h}px;transform:translate(${i * 2.6}px,${-i * 2.6}px)` })); W.thumb(cv, p, w, { night: false }); tk.append(cv);
    if (ms.length) tk.append(el('span', { cls: 'ix', css: `left:${w + (n - 1) * 2.6 + 1}px;bottom:auto;top:${H - h + (z < 1 ? 2 : 8)}px` }, ms.slice(0, z < 1 ? 4 : 6).map(m => el('i', { html: ICON[m.k] })))); const t = tick(key, w, h); if (t) tk.append(t); if (s.pin && !bin) tk.append(el('span', { cls: 'pn', css: `left:${w / 2 - 9}px;top:${H - h - 9}px`, 'aria-label': '맨 앞에 둠' }));
    const nm = bk ? `쓴 것 ${s.pages.filter(q => q._no && HY.book.inked(q)).length}쪽` : s.pages.length > 1 ? s.pages.length + '쪽' : (c => c > 1 ? `${c}장 겹침` : '한 장')(M.sheetsOf(p).length);
    P.append(el('div', { cls: 'pile' + (picks && picks.has(key) ? ' on' : ''), 'data-st': s.id }, el('button', { cls: 'op', 'aria-label': s.title + (picks ? ' 고르기' : bin ? ' 되살리기' : ' 열기'), 'aria-pressed': picks ? String(picks.has(key)) : undefined, on: { click: tap(key, e => bin ? menu(key, e.currentTarget) : openStack(s, e.currentTarget.querySelector('.im'))) } }, tk, el('strong', { css: `max-width:${max(w, z < 1 ? 150 : 180)}px`, html: '' }, s.title), el('small', {}, s.lk && !bin ? '잠김, ' : '', bin ? `${ago(s.gone)} 지움` : s.id === 'guide' ? nm : `${nm}, ${ago(s.seen)}`)), X_(key, s.title, w, h)));
  }
  if (at_ && !bin && !list.length && !boxes.length) P.append(el('p', { cls: 'none' }, '비어 있어요. 여기서 새로 만들거나, 책상에서 끌어다 넣으세요.'));
  const gone = D.stacks.filter(s => s.gone); P.append(el('div', { id: 'deskfoot' }, el('button', { id: 'keep', on: { click: e => keepPop(e.currentTarget) } }), gone.length && !bin ? el('button', { on: { click: () => goF('*') } }, `지운 것 ${gone.length}개`) : null, !bin && navigator.clipboard && navigator.clipboard.readText ? el('button', { on: { click: e => clip(e.currentTarget) } }, '복사한 PDF 붙이기') : null, !bin && IOS && !LS.get('sc', 0) ? el('button', { on: { click: e => shortcut(e.currentTarget) } }, '공유에서 바로 받기') : null, HY.gd ? el('button', { on: { click: e => HY.share.paste(e.currentTarget) } }, '받은 링크 열기') : null, REAL_ && live_().some(s => s.sample && !/^guide/.test(s.id)) ? el('button', { on: { click: () => del(live_().filter(s => s.sample && !/^guide/.test(s.id)).map(s => 's:' + s.id)) } }, '보기용 종이 치우기') : null, !REAL_ && D.stacks.some(s => s.sample && !s.gone) ? el('span', {}, '필기는 보기용이에요') : null)); keepMark();
  P.scrollTop = keepY; gather();
}
/* 맨 위 한 줄: 지금 어디인지, 그리고 정리 */
function deskHead(list, boxes) {
  const bin = at_ === '*', path = []; for (let k = bin ? '' : at_; k; k = M.upOf(D.folds[k])) path.unshift(k); const B = (t, f, c, dis) => el('button', { cls: c || '', disabled: dis ? '' : undefined, on: { click: e => f(e.currentTarget) } }, t);
  if (picks) { const n = picks.size, K = [...picks], full = n === list.length + boxes.length; return el('div', { id: 'dh', cls: 'pk' }, el('b', {}, n ? `${n}개 고름` : bin ? '되살릴 것을 누르세요' : '고를 것을 누르세요'), el('span', { cls: 'sp' }), B(full ? '모두 풀기' : '모두', () => { picks = new Set(full ? [] : [...boxes.map(f => 'f:' + f.id), ...list.map(s => 's:' + s.id)]); desk(); }), bin ? B('되살리기', () => alive_(K.map(k => stackOf(k.slice(2)))), '', !n) : B('폴더에 넣기', a => putPop(a, K), '', !n), bin ? null : B('지우기', () => del(K), 'due', !n), B('끝', () => { picks = null; desk(); }, 'end')); }
  const cr = [['', '책상'], ...path.map(k => [k, foName(k)]), ...(bin ? [['*', '지운 것']] : [])];
  return el('div', { id: 'dh' }, el('nav', { 'aria-label': '지금 자리' }, cr.flatMap(([k, t], i) => i === cr.length - 1 ? [i ? el('i', {}) : null, el('b', {}, t)] : [i ? el('i', {}) : null, el('button', { 'data-to': k, on: { click: () => goF(k) } }, t)])), el('span', { cls: 'sp' }),
    bin ? null : B('차례', a => pop(a, [el('h2', {}, '놓는 차례'), ...Object.entries(SORT).map(([k, [t]]) => el('button', { cls: 'li', on: { click: () => { LS.set('sort', k); hidePop(); desk(); } } }, t, LS.get('sort', 'seen') === k ? el('small', {}, '지금') : null))])), bin ? null : B('새 폴더', a => newFold(a)), bin ? null : B('꾸미기', () => HY.look.open()), list.length + boxes.length ? B(bin ? '고르기' : '정리', () => { picks = new Set(); hidePop(); desk(); }) : null);
}

/* ── 쓰면서 아쉬운 것들: 책갈피, 맨 앞에 두기, 잠그기, 방금 본 것, 여러 쪽 고르기, 복사한 PDF ── */
function fitKey() { if (abs(V.s / fitWide().s - 1) < .02) { T.fw = 'p'; saveT(); title(); return glide(fitPage()); } wideFit(); }
function wideFit(y) { T.fw = true; saveT(); title(); const w = fitWide(), a = area(), all = pg.h * V.s <= ch - a.t - a.b + 12, c = y === undefined ? ch / 2 : y, k = w.s / V.s, Y = y === undefined && all ? w.y : c - (c - V.y) * k; glide({ s: w.s, x: w.x, y: min(a.t - top(0) * w.s, Y) }); }
$('bPlay').onclick = e => playPop(e.currentTarget); $('cFit').onclick = fitKey; $('cMark').onclick = () => mark_();
function mark_(p = pg) { if (!p) return; p.bk = p.bk ? 0 : 1; p.bt = max(now(), (p.bt || 0) + 1); p._st.bv = (p._st.bv || 0) + 1; M.touchStack(p._st); req(); title(); const n = st.pages.filter(q => q.bk).length; p.bk ? toast('책갈피를 꽂았어요', n > 1 ? `${n}쪽 모아 보기` : '빼기', n > 1 ? () => marksPop($('cMark')) : () => mark_(p)) : toast('책갈피를 뺐어요', '다시 꽂기', () => mark_(p)); }
function marksPop(a) { const bk = HY.book.is(st); pop(a, [el('h2', {}, '책갈피'), ...st.pages.map((p, i) => [p, i]).filter(([p]) => p.bk).map(([p, i]) => { const c = el('canvas'); W.thumb(c, p, 44, { night: false }); return el('button', { cls: 'li bkli' + (p === pg ? ' on' : ''), on: { click: () => { hidePop(); setPage(i); glide(home()); } } }, el('span', { css: `width:44px;height:${44 * p.h / p.w}px` }, c), el('b', {}, bk && !i ? '표지' : `${bk ? i : i + 1}쪽`)); })]); }
(() => { const b = $('cMark'); let t = 0, on = false; const end = () => clearTimeout(t); b.addEventListener('pointerdown', () => { on = false; t = setTimeout(() => { if (!st.pages.some(p => p.bk)) return; on = true; marksPop(b); }, 430); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, end); b.addEventListener('contextmenu', e => { e.preventDefault(); end(); if (!on && st.pages.some(p => p.bk)) marksPop(b); on = true; setTimeout(() => on = false, 400); }); b.addEventListener('click', e => { if (on) { on = false; e.stopImmediatePropagation(); } }, true); })();
const flag = (s, k, v) => { s[k] = v; s.pm = max(now(), (s.pm || 0) + 1); M.touchStack(s); };
function pinIt(K) { const L = [], on = K.some(k => k[0] === 's' && !stackOf(k.slice(2)).pin); each_(K, s => { L.push([s, s.pin || 0]); flag(s, 'pin', on ? now() : 0); }, () => { }); picks = null; desk(); if (on && L[0]) { const i = $('piles').querySelector(`[data-st="${L[0][0].id}"]`); i && i.scrollIntoView({ block: 'nearest' }); } did(on ? '맨 앞에 뒀어요' : '제자리로 돌렸어요', () => L.forEach(([s, v]) => flag(s, 'pin', v))); }
function lockIt(s, on) { flag(s, 'lk', on ? 1 : 0); if (s === st) { clearSel(); locked(); } toast(on ? '잠갔어요. 넘겨 볼 수만 있어요' : '다시 쓸 수 있어요', on ? '풀기' : '', () => lockIt(s, false)); if (!$('desk').hidden) desk(); }
function locked() { const on = !!(st && st.lk); document.body.classList.toggle('lk', on); let b = $('unlk'); if (on && !b) $('stage').append(b = el('button', { id: 'unlk', on: { click: () => lockIt(st, false) } }, '잠긴 노트예요', el('b', {}, '풀고 쓰기'))); if (b) b.hidden = !on; }
/* 방금 본 것: 책상 단추를 길게 누르거나 Q */
function recent(a) { const L = live_().filter(s => s !== st).sort(SORT.seen[1]).slice(0, 7); if (!L.length) return; pop(a, [el('h2', {}, '방금 본 것'), ...L.map(s => el('button', { cls: 'li rc', on: { click: () => { hidePop(); openStack(s); } } }, (() => { const c = el('canvas'), p = s.pages.find(p => p.id === AT[s.id]) || s.pages[0]; W.thumb(c, p, p.w > p.h ? 44 : 30, { night: false }); return c; })(), el('span', {}, s.title), el('small', {}, ago(s.seen))))]); }
(() => { const b = $('bDesk'); let t = 0, on = false; const end = () => clearTimeout(t); b.addEventListener('pointerdown', () => { on = false; t = setTimeout(() => { on = true; recent(b); }, 430); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, end); b.addEventListener('contextmenu', e => { e.preventDefault(); end(); if (!on) recent(b); on = true; }); b.addEventListener('click', e => { if (on) { on = false; e.stopImmediatePropagation(); } }, true); })();
/* 쓰는 동안 화면이 꺼지지 않게. 5분 손대지 않으면 놓는다 */
(() => { if (!navigator.wakeLock) return; let w = null, t = 0, busy = false; const off = () => { w && w.release().catch(() => { }); w = null; }; addEventListener('pointerdown', async () => { clearTimeout(t); t = setTimeout(off, 300000); if (w || busy || !$('desk').hidden) return; busy = true; try { w = await navigator.wakeLock.request('screen'); w.addEventListener('release', () => w = null); } catch (e) { } busy = false; }, true); })();
/* 여러 쪽 고르기: 치우기, 옮기기, 다른 노트로, 고른 것만 보내기 */
function pagesTool(a, G, sel) {
  const s = st, again = () => $('cName').onclick({ currentTarget: a }), K = () => s.pages.filter(p => sel.has(p)), bump = () => { M.arrange(s); M.touchStack(s); s.bv = (s.bv || 0) + 1; };
  const gone_ = (L, on) => { L.forEach(p => { p.gone = on ? now() : 0; p.gm = max(now(), (p.gm || 0) + 1); }); bump(); }, seat = p => { setPage(max(0, s.pages.indexOf(p && !p.gone ? p : pg))); V = fitView(); req(); };
  const B = (t, f, dis) => el('button', { disabled: dis ? '' : undefined, on: { click: e => f(e.currentTarget) } }, t), n = sel.size;
  return el('div', { cls: 'seg' },
    B('옮기기', () => { G.classList.add('aim'); G._aim = q => { const L = K().filter(p => p !== q); if (!L.length || sel.has(q)) return toast('고르지 않은 쪽을 누르면 그 뒤로 옮겨요'); const was = L.map(p => [p, p.ord]), i = s.pages.indexOf(q), rest = s.pages.slice(i + 1).filter(p => !sel.has(p)), b = rest[0] ? rest[0].ord : q.ord + L.length + 1, set = f => { L.forEach((p, k) => { p.ord = f(k); p.om = max(now(), (p.om || 0) + 1); }); bump(); seat(pg); }; const go = () => set(k => q.ord + (b - q.ord) * (k + 1) / (L.length + 1)); go(); push({ undo: () => set(k => was[k][1]), redo: go, pg: L[0] }); hidePop(); toast(`${L.length}쪽을 옮겼어요`, '무르기', undo); }; toast('어느 쪽 뒤에 놓을까요? 그 쪽을 누르세요'); }, !n || n === s.pages.length),
    B('떼기', b => { const L = K(), to = t => { const C = clones(L); t = t || (() => { const x = M.mkStack({ title: s.title + ' 일부', files: {}, m: now() }); putNew(x); return x; })(); const z = M.every(t).reduce((m, p) => max(m, p.ord === undefined ? m : p.ord), -1); C.forEach((p, i) => { p.ord = z + 1 + i; p.om = now(); t.pages.push(p); if (p.base && p.base.key && s.files[p.base.key]) t.files[p.base.key] = { ...s.files[p.base.key] }; }); M.arrange(t); C.forEach(p => M.touchPage(p)); t.bv = (t.bv || 0) + 1; M.touchStack(t); later(C); gone_(L, true); hidePop(); seat(); const back = () => { C.forEach(p => { p.gone = now(); p.gm = max(now(), (p.gm || 0) + 1); }); if (M.every(t).length === C.length) t.gone = now(); M.arrange(t); M.touchStack(t); gone_(L, false); seat(L[0]); }; toast(`${L.length}쪽을 "${short(t.title)}"로 옮겼어요`, '무르기', back, '열어 보기', () => openStack(t, null, C[0])); };
      pop(a, [el('h2', {}, `${n}쪽을 어디로 옮길까요`), el('button', { cls: 'li hot', on: { click: () => to(null) } }, '새 종이로 떼어 내기'), ...live_().filter(x => x !== s && !/^guide/.test(x.id) && !x.lk && !(x.pages[0].base && x.pages[0].base.type === 'q')).sort(SORT.seen[1]).slice(0, 12).map(x => el('button', { cls: 'li', on: { click: () => to(x) } }, el('span', {}, x.title), el('small', {}, foName(M.homeOf(x.fo)))))]); }, !n || n === s.pages.length || HY.book.is(s) && sel.has(s.pages[0])),
    B('보내기', () => { const L = K(); hidePop(); HY.share.menu($('cOut'), L); }, !n),
    B('치우기', () => { const L = K(); hidePop(); gone_(L, true); seat(); push({ undo: () => { gone_(L, false); seat(L[0]); }, redo: () => { gone_(L, true); seat(); }, pg: L[0] }); toast(`${L.length}쪽을 치웠어요`, '무르기', undo); }, !n || n === s.pages.length || HY.book.is(s) && sel.has(s.pages[0])));
}
/* 복사해 둔 PDF 붙이기. 아이패드 단축어는 PDF를 글자(base64)로 바꿔 복사해 준다 */
const IOS = /iPad|iPhone/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1, HEAD = /^\s*JVBERi0/;
function unclip(t) {
  const out = []; for (const x of t.trim().split(/\s*\n(?=JVBERi0)/)) { if (!HEAD.test(x)) return null; let b; try { b = atob(x.replace(/\s+/g, '')); } catch (e) { return null; } const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); if (b.lastIndexOf('%%EOF') < 0) return null; let n = '', m; const R = /\/Title\s*\(((?:\\.|[^\\)]){1,300})\)/g; if (m = R.exec(b)) { n = m[1].replace(/\\([0-7]{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8))).replace(/\\(.)/g, '$1'); if (n.startsWith('\xfe\xff')) n = new TextDecoder('utf-16be').decode(Uint8Array.from(n.slice(2), c => c.charCodeAt(0))); else if (/[\x80-\xff]/.test(n)) n = ''; }
    n = n.replace(/^Microsoft (Word|PowerPoint|Excel) - /, '').replace(/\.(docx?|pptx?|xlsx?|hwpx?|indd|pdf)$/i, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').trim().slice(0, 60); if (/^(untitled|제목 ?없음|문서 ?\d*|document ?\d*|presentation ?\d*|powerpoint .*|슬라이드 1|slide 1)$/i.test(n)) n = ''; const d = new Date(); out.push(new File([u], (n || `받은 PDF ${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}시 ${d.getMinutes()}분`) + '.pdf', { type: 'application/pdf' })); } return out;
}
async function clip(a) {
  hidePop(); let t = ''; const none = () => pop(a, [el('h2', {}, '복사해 둔 것이 없어요'), el('p', { css: 'margin-bottom:10px' }, 'PDF나 그림을 복사한 다음 다시 눌러 주세요.'), IOS ? el('button', { cls: 'li', on: { click: () => shortcut(a) } }, '다른 앱의 공유에서 바로 보내기') : null]);
  try { t = await navigator.clipboard.readText(); } catch (e) { if (e && e.name === 'NotAllowedError') return toast('붙여넣기를 허락해 주세요. 다시 누르면 물어봐요'); }
  if (t) { const id = t.length < 600 && HY.share.linkIn(t); if (id) return HY.share.view(id); if (HEAD.test(t)) { toast('PDF를 받는 중이에요'); await tick(); const F = unclip(t); if (!F) return toast('PDF가 끝까지 복사되지 않았어요. 다시 보내 주세요'); LS.set('sc', 1); return take(F); } }
  try { for (const i of await navigator.clipboard.read()) { const y = i.types.find(x => /^image\//.test(x) || x === 'application/pdf'); if (y) return take([new File([await i.getType(y)], y === 'application/pdf' ? '붙여 넣은 PDF.pdf' : '붙여 넣은 그림.' + y.slice(6), { type: y })]); } } catch (e) { } none();
}
function shortcut(a) {
  const u = 'webapp://' + location.host + location.pathname, st_ = (n, ...k) => el('li', {}, ...k);
  pop(a, [el('h2', {}, '공유에서 바로 보내기'), el('p', {}, '아이패드의 "단축어" 앱에 한 번만 만들어 두면, 아크로뱃이나 오피스의 공유 목록에 나와요.'), el('ol', { cls: 'sc' }, st_(1, '단축어 앱에서 ', el('b', {}, '+'), '를 누르고 이름을 ', el('b', {}, 'hy note로 보내기'), '로 바꿔요'), st_(2, el('b', {}, 'ⓘ'), '를 눌러 ', el('b', {}, '공유 시트에서 보기'), '를 켜요'), st_(3, '동작 찾기에 ', el('b', {}, 'base64'), '를 쳐서 넣고, 줄 바꿈은 ', el('b', {}, '없음'), '으로 해요'), st_(4, el('b', {}, '클립보드에 복사'), '를 찾아 넣어요'), st_(5, el('b', {}, 'URL 열기'), '를 찾아 넣고 아래 주소를 붙여요')), el('button', { cls: 'li hot', on: { click: async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(u); b.firstChild.textContent = '주소를 복사했어요'; } catch (x) { } } } }, '주소 복사하기'), el('p', { css: 'word-break:break-all;font-size:13px' }, u), el('p', { css: 'margin-top:10px' }, '쓸 때는 PDF에서 공유 → hy note로 보내기. 책상이 뜨면 "복사한 PDF 붙이기"를 누르세요.'), LS.get('sc', 0) ? null : el('button', { cls: 'li', on: { click: () => { LS.set('sc', 1); hidePop(); desk(); } } }, '다 만들었어요')]);
}
/* ── 길게 누르기와 끌어다 넣기 ──
   길게 누르면 할 일이 나오고, 그대로 끌면 옮긴다. 마우스는 바로 끌면 된다. 놓기 전에 어디로 가는지 글로 보여 준다 */
(() => {
  const P = $('piles'), own = e => { const b = e.target.closest && e.target.closest('.pile[data-st],.pile[data-fo]'); return b && !e.target.closest('.x') ? b : null; };
  window.addEventListener('pointerdown', e => { popWas = !$('pop').hidden && !(e.target.closest && e.target.closest('#pop')); }, true);
  const drop_ = () => { const h = held_; if (!h) return; clearTimeout(h.t); held_ = null; if (h.g) h.g.remove(); if (h.to) h.to.classList.remove('into'); h.b.classList.remove('up'); P.classList.remove('drag'); if (redrawn) { redrawn = false; desk(); } };
  P.addEventListener('pointerdown', e => { const b = own(e); drop_(); if (!b || e.button || !e.isPrimary) return; const h = held_ = { b, k: keyOf_(b), x: e.clientX, y: e.clientY, id: e.pointerId, ms: e.pointerType === 'mouse', t: 0, on: false, g: null, to: null }; if (popWas) return; h.t = setTimeout(() => { if (held_ !== h) return; h.on = true; b.classList.add('up'); if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { } if (!picks) menu(h.k, b); }, 430); });
  const where = (h, x, y) => { const K = h.K, o = document.elementFromPoint(x, y), c = o && o.closest && o.closest('#dh [data-to]'), b = o && o.closest && o.closest('.pile[data-st],.pile[data-fo]'); if (c) return [c, c.dataset.to, `"${foName(c.dataset.to)}"로 꺼내기`]; if (!b || at_ === '*' || K.includes(keyOf_(b))) return null; if (b.dataset.fo) return [b, b.dataset.fo, `"${foName(b.dataset.fo)}"에 넣기`]; return K.every(k => k[0] === 's') ? [b, null, '새 폴더로 묶기'] : null; };
  const move = e => {
    const h = held_; if (!h || h.id !== e.pointerId) return; const far = Math.hypot(e.clientX - h.x, e.clientY - h.y);
    if (!h.g) { if (far < (h.ms ? 6 : 10)) return; if (!h.on && !h.ms || at_ === '*') { clearTimeout(h.t); if (!h.on) held_ = null; return; } clearTimeout(h.t); h.on = true; hidePop(); h.K = picks && picks.has(h.k) ? [...picks] : [h.k]; try { P.setPointerCapture(h.id); } catch (x) { }
      const src = h.b.querySelector('canvas'), g = h.g = el('div', { id: 'dgh' }); if (src) { const c = el('canvas', { width: src.width, height: src.height }), k = 96 / max(src.width, src.height); c.style.cssText = `width:${src.width * k}px;height:${src.height * k}px`; c.getContext('2d').drawImage(src, 0, 0); g.append(c); } g.append(h.lb = el('span', {})); APP.append(g); h.b.classList.add('up'); P.classList.add('drag'); }
    const r = APP.getBoundingClientRect(), w = where(h, e.clientX, e.clientY); h.g.style.transform = `translate(${e.clientX - r.left + 10}px,${e.clientY - r.top + 8}px)`; if (e.clientX - r.left > r.width - 190) h.g.classList.add('l'); else h.g.classList.remove('l'); if (h.to !== (w && w[0])) { if (h.to) h.to.classList.remove('into'); h.to = w && w[0]; if (h.to) h.to.classList.add('into'); } h.w = w; h.lb.textContent = w ? w[2] : `${callOf(h.K)} 옮기는 중`; h.lb.className = w ? 'ok' : '';
    const q = P.scrollHeight > P.clientHeight + 4 && getComputedStyle(P).overflowY !== 'visible' ? P : $('desk'), v = box(q); const y = e.clientY - r.top; h.sy = y < v.top + 60 ? -9 : y > v.bottom - 60 ? 9 : 0; if (h.sy && !h.roll) { const f = () => { if (held_ !== h || !h.sy) { h.roll = 0; return; } q.scrollTop += h.sy; h.roll = requestAnimationFrame(f); }; h.roll = requestAnimationFrame(f); }
  };
  P.addEventListener('pointermove', move);
  const up = e => { const h = held_; if (!h || h.id !== e.pointerId) return; const w = h.w, K = h.K, on = h.on, g = h.g; if (on) gag = now() + 500; drop_(); if (!g || !w || e.type === 'pointercancel') return; if (w[1] !== null) moveTo(K, w[1]); else newFold($('piles').querySelector(`[data-st="${w[0].dataset.st}"]`) || $('dh'), [w[0], ...K].map(k => typeof k === 'string' ? k : keyOf_(k))); };
  P.addEventListener('pointerup', up); P.addEventListener('pointercancel', up);
  P.addEventListener('touchmove', e => { if (held_ && held_.on && e.cancelable) e.preventDefault(); }, { passive: false });
  P.addEventListener('click', e => { if (own(e) && (now() < gag || popWas)) { popWas = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  P.addEventListener('contextmenu', e => { const b = own(e); if (!b || e.pointerType && e.pointerType !== 'mouse' || picks) return; menu(keyOf_(b), b); });
})();
/* 남은 것에서 지우기: 목록에서만 빼거나, 종이에 쓴 것까지 지우거나 */
const X_ = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>';
function dropPop(a, m) {
  const again = () => $('desk').hidden ? refresh() : desk();
  pop(a, [el('h2', {}, m.k === 'todo' ? '이 할 일 지우기' : m.k === 'ask' ? '이 물음 지우기' : '이 별 지우기'),
    li('목록에서만 빼기', () => { hidePop(); M.unlist(m.pg, [m], 1); again(); toast('목록에서 뺐어요', '무르기', () => { M.unlist(m.pg, [m], 0); again(); }); }, '종이의 글씨는 그대로'),
    li('종이에서도 지우기', () => { hidePop(); const o = M.edit(m.pg, [], [...m.ink, ...m.text, ...m.chk]); if (m.pg === pg) push(o); again(); toast('종이에서도 지웠어요', '무르기', () => { o.undo(); again(); }); }, '글씨까지 없어져요')]);
}
/* 따라 하기를 언제든 다시 */
const PLAY = [['', '처음부터 한 바퀴', '쓰기, 지우기, 할 일, 책상'], ['mark', '할 일, 물음표, 별', '남은 것에 모으기'], ['tie', '필기를 개념에 잇기', '합격노트'], ['past', '쓴 순서대로 되감기', '지운 글씨 찾기'], ['mini', '미리보기로 옮겨 다니기', '크게 쓸 때']];
function playPop(a) {
  const w = LS.get('steps', {}), lost = FRESH && (w.off || Object.keys(STEP).some(k => w['x' + k]));
  pop(a, [el('h2', {}, '따라 하기'), el('p', { css: 'margin:0 0 6px' }, '움직이는 그림을 보면서 해 봐요. 연습한 종이는 저절로 지워져요'), ...PLAY.map(([k, n, d]) => li(n, () => { hidePop(); HY.tour.start(k); }, d)), lost && li('첫걸음 목록 다시 놓기', () => { hidePop(); LS.set('steps', {}); gather(); }, '')]);
}
const GF = { todo: '도구의 할 일을 꺼내 옆에 쓰면 모여요. 끝나면 네모를 누르고, 지우려면 ×를 누르세요.', ask: '모르는 것이 모여요. 줄 끝에 물음표를 쓰거나 도구에서 꺼내 놓으세요. 알게 되면 물음표를 누르세요.', star: '중요한 것이 모여요. 줄 앞에 별을 그리거나 도구에서 꺼내 놓으세요. 시험 전에 모아 보기 좋아요.' };
function gather() {
  const all = D.stacks.filter(s => !s.gone).flatMap(s => s.pages.flatMap(p => M.marks(p).filter(m => !REAL_ || !s.sample || m.ink.some(q => q.dev !== 'seed')).map(m => Object.assign(m, { st: s })))), open = all.filter(m => !m.done).sort((a, b) => a.at - b.at), F = $('gf'); F.textContent = '';
  for (const [k, n] of [['all', '전부'], ['todo', '할 일'], ['ask', '물음'], ['star', '중요']]) F.append(el('button', { role: 'tab', cls: gf === k ? 'on' : '', 'aria-selected': gf === k, on: { click: () => { gf = k; gather(); } } }, `${n} ${k === 'all' ? open.length : open.filter(m => m.k === k).length}`));
  const X = $('gl'), sc_ = X.scrollTop; X.textContent = ''; $('gather').classList.toggle('new', FRESH && !all.length); const W_ = max(180, X.clientWidth - 100 || 250), qq = plain($('q').value); $('qx').hidden = !qq; $('gf').hidden = !!qq;
  if (qq) return found(X, qq, W_);
  const row = m => { const a = el('canvas'), b = el('canvas'), n = dayNo(now()) - dayNo(m.at); W.inkImage(a, m.ink.concat(m.chk), 30, 40); const t = m.text; W.inkImage(b, t, 34, W_); return el('div', { cls: 'g' + (m.done ? ' done' : '') }, el('button', { cls: 'm', 'aria-label': m.k === 'star' ? '중요 표시' : m.done ? '끝냄 지우기' : '끝냄', on: { click: () => { if (m.k === 'star') return goMark(m); const o = toggle(m); if (m.pg === pg) push(o); gather(); const i = $('piles').querySelector(`[data-st="${m.st.id}"] canvas.im`); if (i) W.thumb(i, m.st.pages[0], i.offsetWidth - 2); toast(o && !m.done ? '원래 종이에도 ✓ 를 그었어요' : '다시 남은 것으로 돌렸어요', '무르기', () => { o.undo(); desk(); }); } } }, a), el('button', { cls: 'tx', 'aria-label': '쓴 자리로 가기', on: { click: () => goMark(m) } }, b), el('button', { cls: 'rm', 'aria-label': '지우기', html: X_, on: { click: e => dropPop(e.currentTarget, m) } }), el('small', {}, m.st.title + ', ', n > 2 && !m.done && m.k !== 'star' ? el('b', {}, n + '일째 남아 있음') : ago(m.at))); };
  if (gf !== 'all') X.append(el('p', { cls: 'tip' }, GF[gf])); else if (open.length) X.append(el('p', { cls: 'tip' }, '네모를 누르면 끝난 것으로, ×를 누르면 지워요.'));
  const fs = firstSteps();   // 남은 것이 몇 개 안 되면 첫걸음보다 위에
  const li = open.filter(m => gf === 'all' || m.k === gf), dn = all.filter(m => m.done && (gf === 'all' || m.k === gf)); li.slice(0, 5).forEach(m => X.append(row(m))); if (fs && gf === 'all') X.append(fs); li.slice(5).forEach(m => X.append(row(m)));
  if (!li.length && !(fs && gf === 'all')) X.append(el('p', {}, '남은 것이 없어요.'), gf === 'all' ? el('p', { cls: 'tip' }, '펜 옆의 할 일을 눌러 할 일, 물음표, 별을 꺼내 보세요. 그 옆에 쓴 줄이 여기에 모여요.') : '');
  if (dn.length) { X.append(el('button', { cls: 'more', on: { click: () => { showDone = !showDone; gather(); } } }, showDone ? '끝난 것 접기' : `끝난 것 ${dn.length}개 보기`)); if (showDone) { dn.forEach(m => X.append(row(m))); X.append(el('button', { cls: 'more', on: { click: () => { const G_ = new Map(); dn.forEach(m => G_.set(m.pg, (G_.get(m.pg) || []).concat(m))); const set = v => { G_.forEach((L_, p) => M.unlist(p, L_, v)); desk(); }; set(1); toast(`끝난 것 ${dn.length}개를 목록에서 뺐어요`, '무르기', () => set(0)); } } }, '끝난 것 모두 목록에서 빼기')); } } X.scrollTop = sc_;
}
/* 찾기: 손글씨를 글자로 읽어 두고, 결과는 내 글씨 그대로 보여 준다 */
const plain = t => String(t || '').toLowerCase().replace(/[\s.,!?'"~:;()]/g, '');
function found(X, q, w) {
  const all = D.stacks.filter(s => !s.gone).flatMap(s => s.pages.flatMap(p => M.lines(p).map(l => Object.assign(l, { st: s })))), hit = all.filter(l => l.t && plain(l.t).includes(q)).sort((a, b) => b.at - a.at), un = all.filter(l => l.t === undefined), nm = D.stacks.filter(s => !s.gone && plain(s.title).includes(q));
  for (const s of nm) X.append(el('button', { cls: 'more', css: 'color:#17181A;font-weight:700;font-size:16px', on: { click: () => openStack(s) } }, s.title, M.homeOf(s.fo) && el('small', { css: 'color:var(--mut);font-weight:400;margin-left:8px' }, foName(M.homeOf(s.fo)))));
  for (const f of folds().filter(f => plain(f.n).includes(q))) X.append(el('button', { cls: 'more', css: 'color:#17181A;font-weight:700;font-size:16px', on: { click: () => goF(f.id) } }, f.n, el('small', { css: 'color:var(--mut);font-weight:400;margin-left:8px' }, '폴더')));
  for (const l of hit) { const c = el('canvas'); W.inkImage(c, l.ss, 34, w + 44); X.append(el('div', { cls: 'g', css: 'grid-template-columns:1fr' }, el('button', { cls: 'tx', 'aria-label': l.t + ' 쓴 자리로 가기', on: { click: () => goMark({ pg: l.pg, b: l.b, text: [] }) } }, c), el('small', { css: 'grid-column:1' }, `${l.st.title}, ${ago(l.at)}`))); }
  const tx = D.stacks.filter(s => !s.gone).flatMap(s => s.pages.filter(p => !p.gone).flatMap(p => p.S.filter(b => b.k === 't' && b.t1 === 0 && plain(b.g).includes(q)).map(b => ({ b, p, s })))).sort((a, b) => b.b.t0 - a.b.t0).slice(0, 60);
  for (const { b, p, s } of tx) X.append(el('div', { cls: 'g', css: 'grid-template-columns:1fr' }, el('button', { cls: 'tx', css: 'text-align:left;font-size:16px;line-height:1.4', 'aria-label': b.g.slice(0, 40) + ' 쓴 자리로 가기', on: { click: () => goMark({ pg: p, b: b.b, text: [] }) } }, b.g.replace(/\s+/g, ' ').slice(0, 70)), el('small', { css: 'grid-column:1' }, `${s.title}, ${ago(b.t0)}`)));
  const by = HY.link ? HY.link.found(X, q, w, new Set(hit.flatMap(l => l.ss))) : 0, no = !hit.length && !nm.length && !folds().some(f => plain(f.n).includes(q)) && !by && !tx.length ? el('p', {}, '읽어 둔 글씨 중에는 없어요.') : null; if (no) X.append(no); foundPdf(X, q, no);
  if (un.length && autoRead()) X.append(el('p', { css: 'font-size:14px' }, `방금 쓴 ${un.length}줄은 쉬는 동안 저절로 읽어요.`)); if (un.length) X.append(ai || reader() ? el('button', { cls: 'more', css: 'color:#1C4E8F;font-weight:700', on: { click: e => readLines(un, e.currentTarget) } }, autoRead() ? '지금 바로 읽기' : `아직 안 읽은 글씨 ${un.length}줄 읽기`) : el('p', { css: 'font-size:14px' }, HY.home ? '손글씨는 구글 드라이브에 이으면 글자로 읽어서 찾을 수 있어요.' : `새로 쓴 ${un.length}줄은 아직 글자로 읽지 않았어요. 이 페이지를 Claude 안에서 열면 읽어서 찾을 수 있어요.`));
}
/* PDF 안 글자. 처음 한 번만 읽어 두고, 다음부터는 바로 찾는다 */
async function foundPdf(X, q, no) {
  const by = new Map(), box = el('div', { cls: 'pf' }), msg = el('p', { css: 'font-size:14px' }), my = foundPdf.t = {}, far = []; for (const s of D.stacks) if (!s.gone) for (const p of s.pages) if (p.base && p.base.type === 'pdf') (by.get(p.base.key) || by.set(p.base.key, []).get(p.base.key)).push([s, p]); if (!by.size) return; X.append(box, msg);
  const re = new RegExp([...$('q').value.trim().toLowerCase()].filter(c => HY.pdf.flat(c)).map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s.,!?\'"~:;()·]*'), 'i'), f = HY.pdf.flat($('q').value); let n = 0, blank = 0; if (!f) return;
  const show = (o, L_) => { for (const [s, p] of L_) for (const h of HY.pdf.hits(o, p.base.n, f)) { if (++n > 60) return; const m = re.exec(h.t), i = m ? m.index : 0, j = m ? i + m[0].length : 0, a = h.t.slice(max(0, i - 16), i); box.append(el('button', { cls: 'ph', on: { click: () => goMark({ pg: p, b: h.b, text: [] }) } }, el('span', {}, (i > 16 ? '…' : '') + a, el('b', {}, h.t.slice(i, j)), h.t.slice(j, j + 34)), el('small', {}, `${s.title} ${HY.book.is(s) ? p._no : p._no + 1}쪽`))); } };
  const go = async (k, L_) => { const o = await HY.pdf.text(k, (i, N) => { if (my === foundPdf.t) msg.textContent = `${L_[0][0].title}의 글자를 읽는 중이에요 ${i}/${N}쪽`; }).catch(() => null); if (my !== foundPdf.t || !box.isConnected) return true; if (o) { if (o.empty) blank++; show(o, L_); } if (n && no) no.remove(); return false; };
  for (const [k, L_] of by) { if (!HY.pdf.words.has(k) && !await M.kv.get('tx:' + k) && !await M.kv.get('im:' + k)) { far.push([k, L_]); continue; } if (await go(k, L_)) return; }
  msg.textContent = n > 60 ? '많아서 앞의 60곳만 보여 줘요.' : blank ? `글자가 없는 PDF ${blank}개는 찾지 못해요. 사진처럼 스캔한 파일이에요.` : ''; if (far.length) X.append(el('button', { cls: 'more', on: { click: async e => { e.currentTarget.remove(); for (const [k, L_] of far) if (await go(k, L_)) return; msg.textContent = ''; } } }, `이 기기에 없는 PDF ${far.length}개도 받아서 찾기`));
}
/* Claude 밖에서는 내 구글 드라이브의 글자 읽기로 */
const reader = () => !ai && HY.gd && HY.acct && HY.acct.me && !HY.acct.out && HY.gd.office.hand;
async function readSome(L_) {
  const c = document.createElement('canvas'); c.width = 1000; c.height = L_.length * 46 + 8; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1000, c.height);
  L_.forEach((l, j) => { const h = l.b[3] - l.b[1], w = l.b[2] - l.b[0], k = min(38 / h, 920 / w); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1C4E8F'; g.font = '700 18px sans-serif'; g.fillText(String(j + 1), 8, j * 46 + 32); g.setTransform(k, 0, 0, k, 56 - l.b[0] * k, j * 46 + 6 - l.b[1] * k); l.ss.forEach(s => K.drawStroke(g, s, '#17181A')); });
  const r = !ai ? await reader()(await sheetOf(L_)) : await ai.json('손글씨 줄을 번호를 붙여 세로로 늘어놓은 그림입니다. 번호마다 보이는 그대로 옮겨 적으세요. 글씨가 아니라 그림이나 낙서면 빈 글자로 둡니다. 다음 모양의 JSON 객체만 답하세요: {"1":"옮긴 글","2":""}', { images: [await blobOf(c)] });
  const T_ = new Set(); L_.forEach((l, j) => { l.pg.tx[l.key] = String(r[j + 1] || '').slice(0, 200); T_.add(l.pg); }); T_.forEach(p => M.touchPage(p));
}
const RN = 26;
async function readLines(un, b) {
  b.disabled = true; try { for (let i = 0; i < un.length; i += RN) { b.textContent = `읽는 중 ${i}/${un.length}줄`; await readSome(un.slice(i, i + RN)); } } catch (e) { toast(AIERR[e && e.code] || '읽다가 멈췄어요. 다시 눌러 주세요'); }
  gather();
}
/* 저절로 읽기: 쓰지 않고 쉬는 동안, 쓴 지 좀 지난 줄만 조금씩. 안 되면 점점 뜸하게 다시 해 본다 */
const RD = { busy: false, next: 0, gap: 0 }, autoRead = () => !!reader() && LS.get('read', 1) === 1;
async function readSoon() {
  const t = now(); if (RD.busy || t < RD.next || !HY.ready || !autoRead() || navigator.onLine === false || document.hidden || mode || t - lastPen < 6000 || cut) return;
  const L_ = []; for (const s of D.stacks) { if (s.gone || /^guide|^tmp/.test(s.id)) continue; for (const p of s.pages) { if (p.gone || s.sample && !p.rev || !p.S.length || p._rd === p.ver) continue; let wait = false; for (const l of M.lines(p)) if (l.t === undefined) { if (t - l.at < 40000) wait = true; else L_.push(l); } if (!wait && !L_.length) p._rd = p.ver; if (L_.length >= RN) break; } if (L_.length >= RN) break; }
  if (!L_.length) return; const go = async () => { RD.busy = true; try { await readSome(L_.slice(0, RN)); RD.gap = 0; } catch (e) { RD.gap = min(18e5, max(6e4, RD.gap * 2)); RD.next = now() + RD.gap; } RD.busy = false; if ($('q').value.trim() && !$('desk').hidden) gather(); };
  if (navigator.locks) return navigator.locks.request('hy-read', { ifAvailable: true }, l => l ? go() : null); return go();   // 창이 둘이어도 한 번만
}
$('q').addEventListener('input', () => { clearTimeout(gather.t); gather.t = setTimeout(gather, 120); }); $('qx').onclick = () => { $('q').value = ''; gather(); };
function create(kind, base, title_, w = 210, h = 297, more, scale) { const pgs = more || [M.mkPage({ kind, base: base || null, w, h, scale: scale || 0 })]; pgs.forEach(p => { if (!p.sheets.length) p.sheets.push(M.mkSheet({ name: '첫 장', type: base || more ? 'white' : 'direct', a: base || more ? .12 : 0, z: 1 })); }); const s = M.arrange(M.mkStack({ title: title_ || day(now()) + ' 종이', pages: pgs, m: now() })); putNew(s); pgs.forEach(p => M.touchPage(p)); M.touchStack(s); later(pgs); desk(); openStack(s, $('desk').querySelector(`[data-st="${s.id}"] .im`)); }

/* 사진 · PDF를 밑그림으로 */
async function putImage(blob, name) { const key = M.uid(), bm = await loadImg(blob); W.img.set(key, bm.im); await M.kv.put('im:' + key, blob); const r = bm.w / bm.h, w = r > 1 ? 297 : 210, h = r > 1 ? 210 : 297, iw = min(w, h * r), ih = iw / r; return M.mkPage({ kind: 'plain', w: round(iw), h: round(ih), bm: now(), base: { type: 'img', key, x: 0, y: 0, w: round(iw), h: round(ih) } }); }
const loadImg = blob => new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(blob); im.onload = () => ok({ im, w: im.naturalWidth, h: im.naturalHeight }); im.onerror = no; im.src = u; });
const shrink = (im, w, h, m = 2400) => new Promise(ok => { const k = min(1, m / max(w, h)), c = document.createElement('canvas'); c.width = round(w * k); c.height = round(h * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); c.toBlob(ok, 'image/jpeg', .88); });
/* ── PDF ──
   파일마다 묶음 하나. 쪽은 그려 두지 않고 자리만 잡으므로 몇백 쪽이어도 바로 열리고, 보이는 쪽만 화면만큼 또렷하게 그린다 */
const askPw = again => new Promise(ok => {
  const d = el('dialog', { id: 'pw', cls: 'dlg' }), i = el('input', { type: 'password', 'aria-label': 'PDF 비밀번호', autocomplete: 'off' }), end = v => { d.close(); d.remove(); ok(v); };
  d.append(el('form', { on: { submit: e => { e.preventDefault(); end(i.value || null); } } }, el('h2', {}, '비밀번호가 걸린 PDF예요'), el('p', {}, again ? '맞지 않아요. 다시 적어 주세요.' : '비밀번호는 저장하지 않아요. 앱을 다시 열면 한 번 더 물어요.'), i, el('div', { cls: 'go' }, el('button', { type: 'button', on: { click: () => end(null) } }, '그만두기'), el('button', { type: 'submit' }, '열기'))));
  d.addEventListener('cancel', e => { e.preventDefault(); end(null); }); document.body.append(d); d.showModal(); i.focus();
});
const pdfPg = (r, n, o) => M.lay(M.mkPage({ id: `${r.key}-${n}`, kind: 'plain', w: r.pages[n - 1].w, h: r.pages[n - 1].h, auto: 2, base: { type: 'pdf', key: r.key, n, x: 0, y: 0, w: r.pages[n - 1].w, h: r.pages[n - 1].h }, ...o }), now());
const fileRec = r => ({ [r.key]: { name: r.name, size: r.size, n: r.n, ...(r.h ? { h: r.h } : {}), ...(r.lock ? { lock: 1 } : {}) } });
async function takePdf(list, to, after) {
  const open_ = !$('desk').hidden ? null : { st, pg }; let first = null, n = 0, old = null, got = false;
  for (const f of list) {
    if (!to && !after && !f.anew && await HY.out.ours(f) && await HY.share.open(f).catch(e => { console.warn(e); return false; })) { got = true; continue; }   // 이 앱에서 보낸 PDF: 획이 살아 있는 채로
    const has = t => D.stacks.find(s => !s.gone && Object.entries(s.files || {}).some(([k, q]) => t(q) && s.pages.some(p => p.base && p.base.key === k))); if (!to && !after && !f.anew) { const s = has(q => q.name === f.name && q.size === f.size); if (s) { old = { s, f }; first = first || s; continue; } }
    toast('PDF를 펴는 중이에요'); const r = await HY.pdf.add(f, askPw, (i, N) => { if (N > 80) toast(`PDF ${i}/${N}쪽을 펴는 중이에요`); }); if (!r.kept) toast('이 브라우저가 저장을 막고 있어요. 창을 닫으면 사라지니 백업을 받아 두세요');
    if (to) { newBase(to, r); continue; }
    if (after) { Object.assign(after._st.files, fileRec(r)); slip(r.pages.map((_, i) => pdfPg(r, i + 1)), after); n += r.n; continue; }
    /* 이름과 크기(종이)가 같고 쪽수도 비슷하면 고쳐서 다시 뽑은 도면이다. 필기는 두고 밑그림만 새 판으로 */
    const prev = f.anew ? null : has(q => q.name === f.name && abs(q.n - r.n) <= max(1, q.n * .2)), k0 = prev && Object.keys(prev.files).filter(k => prev.files[k].name === f.name && prev.pages.some(p => p.base && p.base.key === k)).pop(), p0 = k0 && prev.pages.find(p => p.base && p.base.key === k0); if (p0 && abs(p0.w - r.pages[0].w) < 2 && abs(p0.h - r.pages[0].h) < 2 && prev.pages.some(p => p.S.length)) { redraw(prev, k0, r, f); return; }
    const s = M.arrange(M.mkStack({ title: stem(f.name || 'PDF'), files: fileRec(r), pages: r.pages.map((_, i) => pdfPg(r, i + 1)), m: now() })); putNew(s); M.touchStack(s); later(s.pages); first = first || s; n += r.n;
  }
  if (to || after) { if (after) toast(`${n}쪽을 끼웠어요`, '무르기', undo); return; } if (got && !first) return; desk(); if (!first) return; if (list.length > 1) { if (open_) toDesk(); return toast(`PDF ${list.length}개를 책상에 폈어요`); }
  if (st !== first || !$('desk').hidden) openStack(first, $('desk').querySelector(`[data-st="${first.id}"] .im`)); if (old) toast('이미 펴 둔 PDF예요. 필기도 그대로 있어요', '새로 펴기', () => { const f = old.f; Object.defineProperty(f, 'anew', { value: true, configurable: true }); take([f]); });
  else if (open_) toast(`${n}쪽을 폈어요`, `"${short(open_.st.title)}"에 끼우기`, () => { const s = first, a = open_; s.gone = now(); M.touchStack(s); Object.assign(a.st.files, s.files); openStack(a.st, null, a.pg); slip(s.pages.map(p => pdfPg({ key: p.base.key, pages: s.pages }, p.base.n, { id: p.id + 'x' })), a.pg); });
  else first.pages.length && HY.pdf.text(Object.keys(first.files)[0]).then(o => { if (o.empty && st === first) toast('스캔한 PDF라 글자로는 찾을 수 없어요. 쓰는 데는 지장이 없어요'); }).catch(() => { });
}
/* 고쳐서 다시 뽑은 PDF: 쪽마다 밑그림만 바꾸고 예전 판은 되감으면 나온다 */
function redraw(s, k0, r, f) {
  Object.assign(s.files, fileRec(r)); const t = now(), L_ = s.pages.filter(p => p.base && p.base.key === k0), was = L_.map(p => ({ base: p.base, hist: p.hist || [] })), had = new Set(L_.map(p => p.base.n)), more = r.pages.map((_, i) => i + 1).filter(n => !had.has(n)).map(n => pdfPg(r, n));
  const set = on => { L_.forEach((p, i) => { const b = pdfPg(r, min(r.n, p.base.n)).base; if (was[i].base.n > r.n) return; p.base = on ? b : was[i].base; p.hist = on ? [...was[i].hist, { until: t, base: was[i].base }] : was[i].hist; p.bm = max(now(), (p.bm || 0) + 1); M.touchPage(p); }); more.forEach(p => { p.gone = on ? 0 : now(); p.gm = max(now(), (p.gm || 0) + 1); }); M.arrange(s); M.touchStack(s); s.bv = (s.bv || 0) + 1; if (s === st) { setPage(max(0, st.pages.indexOf(pg))); req(); } };
  s.pages.push(...more); set(true); later(s.pages); if (st !== s || !$('desk').hidden) openStack(s, $('desk').querySelector(`[data-st="${s.id}"] .im`)); toast('같은 이름이라 밑그림만 새 판으로 바꿨어요. 필기는 그대로예요', '무르기', () => set(false), '따로 펴기', () => { set(false); Object.defineProperty(f, 'anew', { value: true, configurable: true }); take([f]); });
  return () => set(false);
}
function newBase(at, r) { const s = at._st, o = { base: at.base, hist: at.hist || [], scale: at.scale }, is = { base: { ...pdfPg(r, 1).base, w: at.w, h: at.h }, hist: at.base ? [...o.hist, { until: now(), base: at.base }] : o.hist, scale: at.scale }, set = v => { Object.assign(at, v); at.bm = max(now(), (at.bm || 0) + 1); s.bv = (s.bv || 0) + 1; M.touchPage(at); req(); edge(); }; Object.assign(s.files, fileRec(r)); set(is); push({ undo: () => set(o), redo: () => set(is), pg: at }); M.touchStack(s); later([at]); toast('밑그림을 새 판으로 바꿨어요. 필기는 그대로예요', '무르기', undo); }
const short = t => { t = t.replace(/\s*\([^)]*\)\s*$/, ''); return t.length > 13 ? t.slice(0, 12).trim() + '…' : t; };
/* 쪽 뒤에 끼우기 */
function slip(pages, at) {
  const s = at._st || st, L_ = s.pages, i = L_.indexOf(at), a = at.ord, b = L_[i + 1] ? L_[i + 1].ord : a + pages.length + 1, t = now(); pages.forEach((p, k) => { p.ord = a + (b - a) * (k + 1) / (pages.length + 1); p.om = t; L_.push(p); }); M.arrange(s); pages.forEach(p => { if (!p.auto) M.touchPage(p); }); M.touchStack(s); later(pages);
  const on = v => { pages.forEach(p => { p.gone = v ? 0 : now(); p.gm = max(now(), (p.gm || 0) + 1); }); M.arrange(s); M.touchStack(s); s.bv = (s.bv || 0) + 1; setPage(max(0, s.pages.indexOf(v ? pages[0] : at))); V = fitView(); req(); }; push({ undo: () => on(false), redo: () => on(true), pg: pages[0] }); s.bv = (s.bv || 0) + 1; setPage(s.pages.indexOf(pages[0])); V = fitView(); edge(); req();
}
/* 이 쪽 한 장 더: 같은 종이와 밑그림을 바로 뒤에. 받은 양식을 종이처럼 거듭 쓸 때 */
function twin(ink) {
  hidePop(); const p = pg, q = M.mkPage({ w: p.w, h: p.h, kind: p.kind, scale: p.scale, name: p.name, base: p.base ? { ...p.base, st: undefined } : null, hist: undefined }), Z = new Map(), t = now(); if (q.base) { for (const k in q.base) if (k[0] === '_' || q.base[k] === undefined) delete q.base[k]; q.bm = t; }
  for (const s of M.sheetsOf(p)) if (s.type !== 'ai' && (ink || !Z.size)) { const n = M.mkSheet({ name: ink ? s.name : '첫 장', type: s.type, a: ink ? s.a : 0, z: s.z, off: ink ? s.off : false, t }); if (!ink) { n.type = 'direct'; n.a = 0; } q.sheets.push(n); Z.set(s.id, n.id); } if (!q.sheets.length) q.sheets.push(M.mkSheet({ name: '첫 장', type: 'direct', a: 0, z: 1 }));
  if (ink) { q.S.push(...copyOf(p.S.filter(s => s.t1 === 0 && Z.has(s.sh)))); q.S.forEach(s => s.sh = Z.get(s.sh)); } slip([q], p); toast(ink ? '쓴 것까지 한 장 더 만들었어요' : '같은 종이를 한 장 더 붙였어요', '무르기', undo);
}
/* 내용이 겹치지 않게 막아 둔 PDF를 다시 열 때 */
HY.pdf.onlock = async key => { for (let a = false; ;) { const pw = await askPw(a); if (!pw) return; if (await HY.pdf.unlock(key, pw)) { D.stacks.forEach(s => { if (s.files && s.files[key]) s.bv = (s.bv || 0) + 1; }); req(); if (!$('desk').hidden) desk(); return; } a = true; } };
HY.pdf.ondraw = b => { if (!st || !$('desk').hidden && !fading) return; let hit = false; each(p => { const c = W.baseAt(p, p === pg ? cutT() : 0); if (c && c.key === b.key && c.n === b.n) hit = true; }); if (hit) { st.bv = (st.bv || 0) + 1; req(); } };
HY.pdf.onsmall = b => { for (const c of document.querySelectorAll('canvas')) { const p = c._pg; if (p && p.base && p.base.key === b.key && p.base.n === b.n) { p._thumb = null; W.thumb(c, p, c._w, c._o); } } HY.pdf.ondraw(b); };
/* ── 파일을 받는 한 곳: 고르기 · 끌어 놓기 · 붙여 넣기가 모두 여기로 온다 ── */
/* 캐드 리습이 쓴 글은 판에 따라 UTF-8 이거나 CP949 다 */
const textOf = buf => { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('euc-kr').decode(buf); } };
const say = t => { throw { say: t }; }, tick = () => new Promise(r => setTimeout(r, 30)), stem = n => n.replace(/\.[^.]+$/, '').slice(0, 40), J = t => { try { return JSON.parse(t.replace(/^\uFEFF/, '')); } catch (e) { return null; } };
const shot = u => { const [h, b] = u.split(','), s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: (h.match(/data:([^;]+)/) || [])[1] || 'image/png' }); };
/* 스케치업 화면: 나란히 보기(평행 투영)면 카메라 높이로 축척을 안다 */
async function viewPage(j, blob) {
  const o = await loadImg(blob), cam = j.camera || {}, flat = cam.perspective === false && cam.height > 0, W0 = 420, H0 = 297, Hm = flat ? cam.height * 1000 : 0, r = o.w / o.h, sc = flat ? HY.cad.fitScale(Hm * r, Hm) : 0, h = flat ? Hm / sc : min(H0 - 20, (W0 - 20) / r), w = h * r, key = M.uid(), b2 = await shrink(o.im, o.w, o.h, 3200); W.img.set(key, (await loadImg(b2)).im); const name = j.name || (j.model && j.model.title) || '스케치업 화면';
  return { w: W0, h: H0, scale: sc, name, blob: b2, base: { type: 'img', key, id: j.id || null, name, file: j.file || (j.model && j.model.path ? j.model.path.split(/[\\/]/).pop() : ''), from: 'sketchup', at: Date.parse(j.at || j.created || '') || now(), cam: j.camera || null, x: (W0 - w) / 2, y: (H0 - h) / 2, w, h } };
}
/* 워드 · 파워포인트 · 엑셀: 내 드라이브가 PDF로 바꿔 준다. 원본은 구글 문서로 남아 거기서 고칠 수 있다 */
const inOff = () => HY.gd && HY.acct && HY.acct.me && !HY.acct.out && HY.gd.office;
async function office(L, to, after) {
  const O = inOff(); for (const [f, x] of L) if (/^(pages|key|numbers)$/.test(x)) say('이 파일은 아이패드 앱에서 PDF로 보내기를 해서 열어 주세요');
  if (!O) { if (!HY.gd) say('오피스 파일은 PDF로 저장해서 다시 골라 주세요'); toast('오피스 파일을 열려면 구글 드라이브에 이어야 해요. 드라이브가 PDF로 바꿔 줘요', '잇기', () => HY.acct.login()); return; }
  for (const [f, x] of L) {
    const had = !f.anew && D.stacks.find(s => !s.gone && Object.values(s.files || {}).some(q => q.src && q.src.n === f.name && q.src.z === f.size)); if (had && !to && !after) { openStack(had); toast('이미 펴 둔 문서예요', '새로 펴기', () => { Object.defineProperty(f, 'anew', { value: true, configurable: true }); take([f]); }); continue; }
    toast(`"${short(stem(f.name))}"을 PDF로 바꾸는 중이에요`); clearTimeout(tt); let r; try { r = await O.add(f, x); } catch (e) { if (e && e.say) throw e; console.warn(e); say(e && e.code === 'quota_exceeded' ? '구글 드라이브가 꽉 차서 바꾸지 못했어요' : e && e.code === 'bad' ? '구글이 이 파일을 읽지 못했어요. PDF로 저장해서 열어 주세요' : '인터넷이 이어지면 다시 해 주세요'); }
    const p = new File([r.b], stem(f.name) + '.pdf', { type: 'application/pdf' }); Object.defineProperty(p, 'anew', { value: true, configurable: true }); await takePdf([p], to, after); const src = { ...r.d, n: f.name, z: f.size };
    for (const s of D.stacks) for (const k in s.files || {}) { const q = s.files[k]; if (!q.src && q.name === p.name && q.size === p.size) { q.src = { ...src }; q.gm = now(); M.touchStack(s); if (s === st) title(); } }
    $('toast').hidden = true; if (!to && !after) toast(`원본은 내 드라이브에도 뒀어요. 고치려면 이름을 누르세요`);
  }
}
const srcOf = s => { const L = Object.entries(s.files || {}).filter(([k, f]) => f.src && s.pages.some(p => p.base && p.base.key === k)); return L.length ? L[L.length - 1] : null; };
/* 원본에서 고친 것을 가져온다. 필기는 그대로고 바탕만 새것으로 */
async function fresh_(s, loud) {
  const O = inOff(), r = srcOf(s); if (!r) return; if (!O) return loud && toast('구글 드라이브에 이어야 해요', '잇기', () => HY.acct.login()); const [k0, f] = r, d = f.src; if (d.busy) return;
  Object.defineProperty(d, 'busy', { value: 1, configurable: true, writable: true }); try {
    const i = await O.meta(d); if (i.trashed) { if (loud) toast('드라이브에서 원본을 찾지 못했어요. 지웠거나 옮긴 것 같아요'); return; } if (i.modifiedTime === d.at) { if (loud) toast('고친 것이 없어요'); return; }
    if (!loud) { if (s === st && $('desk').hidden) toast('원본을 고쳤네요', '바탕 바꾸기', () => fresh_(s, true)); return; }
    toast('고친 것을 가져오는 중이에요'); clearTimeout(tt); const b = await O.pdf(d), p = new File([b], f.name, { type: 'application/pdf' }), q = await HY.pdf.add(p, askPw, null), nd = { ...d, at: i.modifiedTime }; if (q.key === k0) { f.src = nd; f.gm = now(); M.touchStack(s); toast('보이는 것은 바뀌지 않았어요'); return; }
    const back = redraw(s, k0, q, p), g = s.files[q.key]; g.src = nd; g.gm = now(); M.touchStack(s); toast('고친 것으로 바탕을 바꿨어요. 필기는 그대로예요', '무르기', back);
  } catch (e) { console.warn(e); if (loud) toast(e && e.say || '인터넷이 이어지면 다시 해 주세요'); } finally { d.busy = 0; }
}
let went = null; addEventListener('focus', () => { if (went) { const s = went; went = null; setTimeout(() => fresh_(s), 1500); } }); document.addEventListener('visibilitychange', () => { if (!document.hidden && went) { const s = went; went = null; setTimeout(() => fresh_(s), 1500); } });
function srcRows(s) {
  const r = srcOf(s), O = HY.gd && HY.gd.office; if (!r || !O) return null; const d = r[1].src, K = O.KIND[d.k];
  return [el('a', { cls: 'li', href: O.url(d), target: '_blank', rel: 'noopener', on: { click: () => { hidePop(); went = s; } } }, '원본 고치기', el('small', {}, K.w)), el('button', { cls: 'li', on: { click: () => { hidePop(); fresh_(s, true); } } }, '고친 것 가져오기', el('small', {}, '필기는 그대로')), el('button', { cls: 'li', on: { click: async () => { hidePop(); if (!inOff()) return toast('구글 드라이브에 이어야 해요'); toast('파일을 만드는 중이에요'); try { save(stem(d.n) + '.' + K.x, await O.back(d)); } catch (e) { toast('인터넷이 이어지면 다시 해 주세요'); } } } }, `${{ doc: '워드', sheet: '엑셀', slide: '파워포인트' }[d.k]} 파일로 받기`)];
}
async function take(files, to, after) {
  const F = [...files].filter(Boolean); if (!F.length) return; let got = [], title_ = '', drew = false;
  try {
    const T_ = [], pics = [], pdfs = [], offs = [];
    for (const f of F) {
      const n = f.name || '', x = (n.match(/\.([^.]+)$/) || [])[1] || ''; if (/^dwg$/i.test(x)) say('DWG 는 바로 못 읽어요. 캐드에서 DXF 로 저장해서(명령 DXFOUT) 다시 골라 주세요'); if (/^skp$/i.test(x)) say('SKP 는 바로 못 읽어요. 스케치업에서 그림(PNG)이나 PDF로 내보내 주세요');
      if (!/^dxf$/i.test(x) && /^image\//.test(f.type) || /^(png|jpe?g|webp|gif|heic)$/i.test(x)) { pics.push(f); continue; } if (/pdf$/i.test(f.type) || /^pdf$/i.test(x)) { pdfs.push(f); continue; } if (/^(hwpx?|docx?|rtf|odt|pptx?|ppsx|odp|xlsx?|xlsm|ods|csv|pages|key|numbers)$/i.test(x)) { offs.push([f, x.toLowerCase()]); continue; } if (/^zip$/i.test(x)) { await openBak(f); return; }
      const buf = await f.arrayBuffer(), dxf = /^dxf$/i.test(x) || !/^(json|txt)$/i.test(x) ? HY.cad.dxfTextOf(buf) : null; T_.push({ n, dxf, t: dxf ? null : textOf(buf) });
    }
    if (offs.length) { await office(offs, to, after); if (!T_.length && !pics.length && !pdfs.length) return; }
    const geom = T_.find(q => q.t && /^V \d+\s/.test(q.t) && /\nY \d/.test(q.t)), js = T_.map(q => ({ q, j: q.t && q.t.trim()[0] === '{' || q.t && q.t.trim()[0] === '[' ? J(q.t) : null })).filter(q => q.j);
    if (T_.some(q => q.dxf) || geom) { toast('도면을 펴는 중이에요'); await tick(); }
    for (const q of T_) if (q.dxf) { got.push(...HY.cad.fromDxf(q.dxf, q.n)); title_ = title_ || stem(q.n); }
    for (const { q, j } of js) {
      if (j.app === 'hy-gyeop') { restore(j); return; }
      if (j.hy === 'note') { toast('보낸 것을 펴는 중이에요'); await tick(); for (const p of j.pages || [j]) { const o = { ...j, ...p, pages: undefined }; if (o.geom) got.push(HY.cad.fromJob(o, o.geom)); else if (o.dxf) got.push(...HY.cad.fromDxf(o.dxf, o.file || o.name || '캐드')); else if (o.image) got.push(await viewPage(o, shot(o.image))); } title_ = title_ || String(j.name || j.file || '').slice(0, 40); continue; }
      if (geom && (j.window || j.layers)) { got.push(HY.cad.fromJob(j, geom.t)); title_ = title_ || got[got.length - 1].name; geom.used = true; continue; }
      if (j.passes && pics.length) { const nm = String(j.passes.beauty || j.passes.clay || '').toLowerCase(), i = max(0, pics.findIndex(p => p.name.toLowerCase() === nm)); got.push(await viewPage(j, pics.splice(i, 1)[0])); title_ = title_ || got[got.length - 1].name; pics.length = 0; continue; }
      if (HY.quiz.isHap(j)) { if (j.v === 1 && HY.hap.have) backAsk(j); else await takeQuiz(j); return; } say('모르는 JSON 이에요. 노트로 보내기, 합격노트, 이 앱의 백업을 열 수 있어요');
    }
    if (geom && !geom.used) { got.push(HY.cad.fromJob({}, geom.t)); title_ = title_ || stem(geom.n); }
    for (const f of pics) { const o = await loadImg(f), b = await shrink(o.im, o.w, o.h); got.push(await putImage(b)); title_ = title_ || stem(f.name || '사진'); drew = true; }
    if (pdfs.length) { await takePdf(pdfs, to, after); if (!got.length) return; }
    if (!got.length) say('이 파일은 열지 못했어요. 캐드(DXF), PDF, 사진, 합격노트 파일인지 확인해 주세요');
    await place(got, title_, to, after);
  } catch (e) { if (!e || !e.say) console.error(e); toast(e && e.say || '이 파일은 열지 못했어요. 캐드(DXF), PDF, 사진, 합격노트 파일인지 확인해 주세요'); }
}
async function keepHeavy(p) { // 무거운 것은 이 기기에, 열려 있으면 계정에도
  const b = p.base; if (p.D) { b.key = M.uid(); HY.cad.data.set(b.key, p.D); await M.kv.put('im:' + b.key, { ...p.D, P: undefined }); } else if (p.blob) await M.kv.put('im:' + b.key, p.blob);
}
/* 계정에 올리기는 뒤에서 하나씩. 올리는 동안에도 바로 쓰고, 끊기면 조금 있다 다시 한다 */
const SEND = []; let sending = false;
const line_ = (k, go, big) => { if (!SEND.some(q => q.k === k)) SEND.push({ k, go, big }); }, up_ = async (k, name, wrap) => { const v = await M.kv.get('im:' + k); return v ? HY.files.put(wrap ? wrap(v) : v, name) : null; };
/* 드라이브에서 파일을 지웠으면 이 기기에 있는 것으로 다시 올린다 */
const kept_ = a => a && !(HY.gd && HY.gd.S.synced && !HY.gd.S.lost && !HY.gd.here(a));
function later(pages) {
  for (const p of pages) for (const b of [p.base, ...(p.hist || []).map(h => h.base)]) if (b && (b.type === 'img' || b.type === 'cad') && !kept_(b.asset) && !b.seed) line_(b.key, async () => { const s = p._st, a = await up_(b.key, `${s ? s.title : '종이'} ${b.type === 'cad' ? '도면' : '사진'}`, b.type === 'cad' ? v => new Blob([JSON.stringify({ ...v, P: undefined })], { type: 'application/json' }) : null); if (a && a !== b.asset) { b.asset = a; p.bm = max(now(), (p.bm || 0) + 1); M.touchPage(p); } });
  for (const s of new Set(pages.map(p => p._st).filter(Boolean))) for (const k in s.files || {}) { if (s.files[k].site) continue; const f = s.files[k], one = s.pages.find(p => p.base && p.base.key === k && p.base.n === 1);
    if (one && !f.cover && !f.lock) line_('c:' + k, async () => { const v = await HY.pdf.sharp(one.base, one.w, one.h, 520 / max(one.w, one.h)); if (!v) return; const b = await new Promise(r => { const c = document.createElement('canvas'), z = 520 / max(v.cv.width, v.cv.height); c.width = round(v.cv.width * z); c.height = round(v.cv.height * z); c.getContext('2d').drawImage(v.cv, 0, 0, c.width, c.height); if (!v.keep) v.cv.width = v.cv.height = 0; c.toBlob(r, 'image/jpeg', .82); }), a = await HY.files.put(b, '표지 ' + (f.name || ''), 'c'); if (a) { f.cover = a; M.touchStack(s); } });
    if (!kept_(f.asset) && !f.big) line_(k, async () => { const a = await up_(k, f.name); if (a && a !== f.asset) { f.asset = a; M.touchStack(s); } }, () => { f.big = 1; M.touchStack(s); }); }
  pump();
}
async function pump() {
  const F_ = HY.keep.files; F_.left = SEND.length; keepMark(); if (sending || !SEND.length || !M.S.cloud) return; sending = true; clearTimeout(pump.t);
  try { while (SEND.length) { const q = SEND[0]; try { await q.go(); } catch (e) { if (!/too_large|unsupported_type/.test(e && e.code)) throw e; q.big && q.big(); } SEND.shift(); pump.n = 0; F_.stuck = ''; F_.left = SEND.length; keepMark(); } }
  catch (e) { F_.stuck = e && e.code || 'off'; pump.n = min(6, (pump.n || 0) + 1); pump.t = setTimeout(pump, 8000 * 2 ** pump.n); } sending = false; F_.left = SEND.length; keepMark();
}
const dataOf = async b => HY.cad.data.get(b.key) || await M.kv.get('im:' + b.key) || null;
/* 같은 도면을 다시 보내면 필기는 두고 밑그림만 새 판으로 */
async function place(got, title_, to, after) {
  const fresh = []; let up = null;
  for (const p of got) {
    let at = to || null; if (!at && p.base && p.base.id) for (const s of D.stacks) if (!s.gone) for (const q of s.pages) if (q.base && q.base.id === p.base.id) at = q; if (!at || !p.base || !p.D && !p.blob || abs(at.w - p.w) > 1 || abs(at.h - p.h) > 1) { fresh.push(p); continue; }
    const old = at.base, A = p.D && old && old.type === 'cad' ? await dataOf(old) : null, d = A ? HY.cad.diff(A, p.D) : null; if (d && !d.n) { up = up || { pg: at, n: 0 }; continue; } await keepHeavy(p); if (old && old.type === 'cad' && p.base.type === 'cad') Object.assign(p.base, { off: [...new Set([...(old.off || []), ...p.base.off])], tone: old.tone, col: old.col });
    const was = { base: old, hist: at.hist || [], cloud: at.cloud || null, scale: at.scale }, is = { base: p.base, hist: old ? [...was.hist, { until: now(), base: old }] : was.hist, cloud: d && !d.all && d.r.length ? { r: d.r, on: true } : null, scale: p.scale || at.scale }, s = D.stacks.find(x => x.pages.includes(at)), set = o => { Object.assign(at, o); at.bm = max(now(), (at.bm || 0) + 1); s.bv = (s.bv || 0) + 1; M.touchPage(at); }; set(is); later([at]); up = { pg: at, st: s, n: d ? d.all ? -1 : d.r.length : -1, op: { undo: () => set(was), redo: () => set(is), pg: at } };
  }
  if (fresh.length) {
    const pages = []; for (const p of fresh) { if (p.sheets) { pages.push(p); continue; } await keepHeavy(p); pages.push(M.mkPage({ kind: 'plain', w: p.w, h: p.h, scale: p.scale, name: p.name, base: p.base, bm: now() })); } if (after) { pages.forEach(p => { if (!p.sheets.length) p.sheets.push(M.mkSheet({ name: '첫 장', type: 'white', a: .12, z: 1 })); }); slip(pages, after); return toast(`${pages.length}쪽을 끼웠어요`, '무르기', undo); } const mine = up && up.st || (f => f && D.stacks.find(s => !s.gone && s.pages.some(q => q.base && q.base.file === f)))(pages[0].base && pages[0].base.file);
    if (mine) { pages.forEach(p => { if (!p.sheets.length) p.sheets.push(M.mkSheet({ name: '첫 장', type: 'white', a: .12, z: 1 })); mine.pages.push(p); M.touchPage(p); }); M.touchStack(mine); later(pages); if (!up) { openStack(mine, null, pages[0]); toast(`${pages.length}장을 더 붙였어요`); return; } }
    else { create('plain', null, title_ || fresh[0].name, 0, 0, pages); if (pages[0].base && pages[0].base.type === 'cad') toast(pages.length > 1 ? `도곽 ${pages.length}개를 축척대로 폈어요. 되감기를 누르고 맨 아래 칸을 누르면 레이어를 끄고 켜요` : `1:${pages[0].scale} 로 폈어요. 되감기를 누르고 맨 아래 칸을 누르면 레이어를 끄고 켜요`); else if (pages[0].base && pages[0].base.from === 'sketchup') toast(pages[0].scale ? `나란히 보기 화면이라 1:${pages[0].scale} 축척까지 맞췄어요. 긋고 멈추면 실제 길이가 나와요` : '스케치업 화면을 폈어요. 투시라서 축척은 없어요'); return; }
  }
  if (up) { if (!up.n) return toast('앞에 보낸 것과 같은 도면이에요'); openStack(up.st, null, up.pg, () => { push(up.op); toast(up.n > 0 ? `도면만 새 판으로 바꿨어요. 필기는 그대로고, 달라진 ${up.n}곳에 구름을 둘렀어요` : '밑그림만 새 판으로 바꿨어요. 필기는 그대로예요', '무르기', undo); }); }
}
/* 합격노트 백업: 합칠지, 틀린 문제만 종이로 펼지 */
function backAsk(j) {
  let n = 0, w = 0; for (const x in j.q) for (const i in j.q[x]) { const t = j.q[x][i]; if (!t) continue; n++; if (t.box != null && !t.done) w++; }
  pop($('bHap'), [el('h2', {}, '합격노트 백업이에요'), el('p', {}, `${n}문제의 기록이 들어 있어요.`), el('button', { cls: 'main', on: { click: async () => { hidePop(); const ok = await HY.hap.restore(JSON.stringify(j)); toast(ok ? '합격노트에 합쳤어요. 겹치는 기록은 한 번만 남아요' : '합치지 못했어요. 합격노트에서 받은 백업 파일인지 확인해 주세요'); } } }, '합격노트에 합치기'), w ? el('button', { cls: 'li', on: { click: () => { hidePop(); takeQuiz(j); } } }, '틀린 문제를 종이로', el('small', {}, `${w}문제`)) : null]);
}
async function takeQuiz(j) {
  toast('문제를 펴는 중이에요'); const r = await HY.quiz.read(j), MAX = 40; if (!r.items.length) say(r.kind === 'back' ? r.miss ? `틀린 문제 ${r.miss}개를 이 앱의 문제은행에서 찾지 못했어요` : '이 백업에는 다시 풀 틀린 문제가 없어요' : '이 파일에 문제가 없어요');
  const L_ = r.items.slice(0, MAX), exs = [...new Set(L_.map(i => HY.quiz.EX[i.q.exam] || i.q.exam))], pages = L_.map((i, n) => { const base = { type: 'q', q: i.q, st: i.st, n: n + 1, from: 'hapnote' }, p = M.mkPage({ kind: 'plain', w: 210, h: HY.quiz.height(base), base, bm: now() }); p.sheets.push(M.mkSheet({ name: '1회', type: 'white', a: 0, z: 1 })); return p; });
  create('plain', null, (exs.length > 1 ? '합격노트' : exs[0]) + (r.kind === 'back' ? ' 틀린 문제' : ' 문제'), 0, 0, pages); toast(`${r.items.length > MAX ? `${r.items.length}문제 가운데 먼저 볼 ${MAX}문제를` : L_.length + '문제를'} 종이로 폈어요${r.miss ? `. ${r.miss}문제는 찾지 못했어요` : ''}`);
}
$('fImg').onchange = e => { const f = [...e.target.files], to = $('fImg').to, af = $('fImg').at_; e.target.value = ''; $('fImg').to = $('fImg').at_ = null; take(f, to, af); };
addEventListener('dragover', e => { if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); document.body.classList.add('drop'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); }); addEventListener('drop', e => { document.body.classList.remove('drop'); if (e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); const r = c1.getBoundingClientRect(); onto(e.dataTransfer.files, S2P(e.clientX - r.left, e.clientY - r.top)) || take(e.dataTransfer.files); } });
/* 종이를 펴 놓고 그림을 넣으면 그 종이에 붙는다 */
function onto(F, at_) { const L_ = [...F]; if (!st || st.lk || !$('desk').hidden || cut || !L_.every(f => /^image\//.test(f.type))) return false; SK.photo(L_, at_).then(o => o && toast(o.length > 1 ? `사진 ${o.length}장을 붙였어요` : '사진을 붙였어요', '새 종이로 펴기', () => { undo(); take(L_); })); return true; }
$('fPic').onchange = e => { const F = [...e.target.files]; e.target.value = ''; SK.photo(F); };
addEventListener('paste', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; const c = e.clipboardData; if (HY.hand.clip && $('desk').hidden && !(c && c.files && c.files.length)) { e.preventDefault(); return HY.hand.paste(); } if (!c) return; if (c.files && c.files.length) { e.preventDefault(); return onto(c.files) || take(c.files); } const t = c.getData('text/plain'); if (HEAD.test(t)) { e.preventDefault(); const F = unclip(t); return F ? take(F) : toast('PDF가 끝까지 복사되지 않았어요'); } const id = t.length < 600 && HY.share.linkIn(t); if (id) { e.preventDefault(); return HY.share.view(id); } if (t && t.length > 40) { e.preventDefault(); take([new File([t], /^\s*0\s+SECTION/.test(t) ? '붙여 넣은 도면.dxf' : '붙여 넣은 것.json', { type: 'text/plain' })]); } });
/* 다른 기기에서 받은 것: 이 기기에 없으면 계정에서 가져온다 */
async function loadBases() {
  for (const s of D.stacks) for (const p of s.pages) for (const b of [p.base, ...(p.hist || []).map(h => h.base)]) { if (!b || b.type !== 'img' && b.type !== 'cad' || (b.type === 'img' ? W.img : HY.cad.data).has(b.key)) continue; try { let v = await M.kv.get('im:' + b.key); if (b.type === 'cad') { if (!v && b.asset) { v = await HY.files.get(b.asset).then(async r => r ? JSON.parse(await r.text()) : null); if (v) M.kv.put('im:' + b.key, v); } if (!v) continue; HY.cad.data.set(b.key, v); } else { if (!v && b.asset) { v = await HY.files.get(b.asset); if (v) await M.kv.put('im:' + b.key, v); } const o = v ? await loadImg(v) : null; if (!o) continue; W.img.set(b.key, o.im); } s.bv = (s.bv || 0) + 1; if (s === st) req(); else if (!$('desk').hidden) desk(); } catch (e) { } }
}
HY.quiz.onpic = () => { if (st) { st.bv = (st.bv || 0) + 1; req(); } };

/* ── 밑그림 판: 옆면 맨 아래를 누르면 ── */
const FROM = { autocad: '캐드', sketchup: '스케치업', hapnote: '합격노트' };
function basePop() {
  const b = pg.base, r = box($('edge')), H = pg.hist || [], re = () => { st.bv = (st.bv || 0) + 1; pg.bm = max(now(), (pg.bm || 0) + 1); M.touchPage(pg); edge(); req(); }; if (!b) return; if (b.type === 'q') return qPop();
  const D_ = b.type === 'cad' ? HY.cad.data.get(b.key) : null, off = new Set(b.off || []), rg = el('input', { type: 'range', min: 12, max: 100, value: round((b.tone === undefined ? 1 : b.tone) * 100), 'aria-label': '밑그림 진하기', on: { input: e => { b.tone = e.target.value / 100; st.bv = (st.bv || 0) + 1; req(); }, change: re } });
  const uo = b.type === 'u'; pop(null, [el('h2', {}, uo ? b.title : b.name || st.title), el('p', {}, uo ? b.sub : [b.type === 'pdf' && st.files && st.files[b.key] ? `${st.files[b.key].name || 'PDF'} ${b.n}쪽` : b.file || '', b.at ? `${day(b.at)} ${clock(b.at)}에 ${FROM[b.from] || ''}에서 받음` : ''].filter(Boolean).join(', ') || '밑그림'), el('label', { cls: 'sl' }, '진하기', rg, ''),
    b.type === 'cad' && el('div', { cls: 'seg' }, [['ink', '먹색'], ['cad', '캐드 색']].map(([k, n]) => el('button', { cls: (b.col || 'ink') === k ? 'on' : '', on: { click: () => { b.col = k; re(); basePop(); } } }, n))),
    H.length ? el('p', { css: 'padding:8px 0 10px' }, `도면 ${H.length + 1}판. ${H.map((h, i) => `${i + 1}판은 ${day(h.until)}까지`).join(', ')}. 되감으면 그때 도면이 나와요.`) : null,
    pg.cloud && el('button', { cls: 'li', on: { click: () => { pg.cloud.on = !pg.cloud.on; re(); basePop(); } } }, '달라진 곳에 구름', el('small', {}, pg.cloud.on ? '켜짐' : '꺼짐')),
    uo && !b.voc && HY.hap.have && li('합격노트에서 보기', () => { hidePop(); HY.hap.show(pg); }, '이 단원'), b.type !== 'vec' && !uo && el('button', { cls: 'li', on: { click: () => { hidePop(); $('fImg').to = pg; $('fImg').click(); } } }, '새 판으로 바꾸기', el('small', {}, '필기는 그대로')),
    D_ && el('div', { cls: 'lays' }, D_.L.map(l => el('button', { cls: off.has(l.n) ? '' : 'on', 'aria-pressed': !off.has(l.n), on: { click: e => { off.has(l.n) ? off.delete(l.n) : off.add(l.n); b.off = [...off]; e.currentTarget.classList.toggle('on'); re(); } } }, el('i'), el('span', {}, l.n), el('small', {}, l.k))))], r.bottom - 60);
}
/* ── 합격노트 문제: 채점 칸 ── */
/* 다시 풀기: 앞에 푼 장은 걷어 두고 새 장을 깐다 */
function again() { const n = L().filter(s => s.type !== 'ai').length + 1, a = M.sheetEdit(pg, () => vis().forEach(s => s.off = true)), s = newSheet('white', true), i = U.pop(); s.name = n + '회'; s.a = 0; push(both(a, i)); refresh(); toast(`${n}회째예요. 앞에 푼 장은 걷어 두었어요`, '무르기', undo); }
function qPop() {
  const b = pg.base, A = HY.quiz.attempts(pg), stampQ = k => { const s = act() || newSheet('white', true), m = HY.quiz.stamp(k, s.id, now(), b); push(M.edit(pg, [m], [])); HY.hap.wrote(pg, m); hidePop(); refresh(); };
  pop($('cQ'), [el('h2', {}, A.length ? A.map((a, i) => `${i + 1}회 ${a.un ? '헷갈림' : a.ok ? '맞음' : '틀림'}`).join(', ') : '번호 위에 ○ 나 / 를 그으면 채점돼요'), A.length ? el('p', {}, `마지막은 ${day(A[A.length - 1].t)}, 푸는 데 ${max(1, round(A[A.length - 1].ms / 60000))}분쯤 걸렸어요.`) : null,
    el('div', { cls: 'seg' }, [['o', '맞음'], ['d', '헷갈림'], ['x', '틀림']].map(([k, n]) => el('button', { on: { click: () => stampQ(k) } }, n))),
    el('button', { cls: 'li', on: { click: () => { hidePop(); again(); } } }, '다시 풀기', el('small', {}, '앞에 푼 것은 걷어 둬요')),
    el('button', { cls: 'li', on: { click: () => { const t = HY.quiz.answer(b.q); pop($('cQ'), [el('h2', {}, '답과 해설'), el('p', { css: 'white-space:pre-wrap;color:var(--ink);-webkit-user-select:text;user-select:text' }, t || '해설이 없는 문제예요')]); } } }, '답과 해설 보기'),
    el('button', { cls: 'li', on: { click: () => { hidePop(); outHap(); } } }, '합격노트로 돌려보내기', el('small', {}, `${HY.quiz.back(st.pages).n}문제`))]);
}

/* ── 되묻기 (Claude) ── */
let ai = null, aiBusy = false;
const blobOf = c => new Promise(ok => c.toBlob(ok, 'image/jpeg', .9));
const AIERR = { not_granted: 'Claude 쓰기를 허락해야 되묻기를 할 수 있어요', sampling_disabled: '이 계정에서는 Claude 를 부를 수 없어요', rate_limited: '지금은 요청이 많아요. 조금 뒤에 다시 눌러 주세요', session_expired: '로그인이 풀렸어요. 다시 로그인한 뒤 눌러 주세요', images_unavailable: '여기서는 그림을 보낼 수 없어요' };
$('cAsk').onclick = async () => {
  if (aiBusy) return; if (!ai) { const s = pg.sheets.find(x => x.type === 'ai' && !x.gone); if (s) { if (s.off) { push(M.sheetEdit(pg, () => s.off = false)); refresh(); } toast('보기용 되물음이에요. Claude 안에서 열면 지금 쓴 것을 읽고 되물어요'); } else toast('되묻기는 이 페이지를 Claude 안에서 열었을 때 돼요'); return; }
  const A = act(), cover = A && A.type === 'cover'; aiBusy = true; $('cAsk').classList.add('busy'); $('cAsk').firstElementChild.textContent = '읽는 중'; toast(cover ? '원본과 맞춰 보는 중이에요' : '쓴 것을 읽는 중이에요. 잠깐 걸려요');
  try {
    let ims, p;
    if (cover) { const l = L(), i = l.indexOf(A); ims = [await blobOf(await W.pageShot(pg, 1500, { bare: true, only: l.slice(0, i).filter(s => !s.off).map(s => s.id) })), await blobOf(W.pageCanvas(pg, 1500, { only: [A.id], noBase: true }))]; p = '첫 번째 그림은 공부한 원본이고, 두 번째 그림은 원본을 가리고 외워서 다시 쓴 종이입니다. 두 번째 종이에서 빠졌거나 틀린 것만 골라 주세요. 맞은 것은 말하지 않습니다. 한 가지는 45자 안쪽, 쉬운 존댓말. 많아야 6개. x, y 는 두 번째 그림에서 그 내용이 있어야 할 자리(0~1 비율).'; }
    else { ims = [await blobOf(await W.pageShot(pg, 1568, { bare: true }))]; p = '이 그림은 사람이 펜으로 쓴 종이 한 장입니다. 도면 위에 쓴 것일 수도, 공부나 할 일 메모일 수도 있습니다. 손글씨와 그림을 먼저 꼼꼼히 읽고, 쓴 사람이 아직 답하지 않았거나 놓친 것을 콕 집어 되물어 주세요. 칭찬, 요약, 뻔한 조언은 하지 않습니다. 종이에 적힌 낱말이나 그려진 것을 짚어서 묻습니다. 한 물음은 50자 안쪽, 쉬운 존댓말. 많아야 4개. x, y 는 그 물음이 가리키는 자리(그림 왼쪽 위가 0,0 오른쪽 아래가 1,1).'; }
    const r = await ai.json(p + ' 다음 모양의 JSON 배열만 답하세요: [{"q":"물음","x":0.42,"y":0.18}]', { images: ims, cache: false }), a = (Array.isArray(r) ? r : []).filter(q => q && typeof q.q === 'string').slice(0, 6); if (!a.length) throw { code: 'empty_completion' };
    const s = M.mkSheet({ name: cover ? '빠진 것' : '되물음', type: 'ai', a: 0, z: L()[L().length - 1].z + 1 }), t = now(), ns = placeNotes(a.map((q, i) => ({ id: M.uid(), sh: s.id, q: q.q.slice(0, 160), ax: max(0, min(1, +q.x || 0)) * pg.w, ay: max(0, min(1, +q.y || 0)) * pg.h, t0: t + i, t1: 0 })));
    push(M.sheetEdit(pg, () => { pg.sheets.push(s); pg.N.push(...ns); })); refresh(); toast(`${a.length}가지를 따로 한 장에 얹었어요. 내 글씨는 그대로예요`, '걷어 내기', () => { push(M.sheetEdit(pg, () => s.off = true)); refresh(); });
  } catch (e) { toast(AIERR[e && e.code] || '이번에는 읽지 못했어요. 다시 눌러 주세요'); if (e && /not_granted|sampling_disabled|not_declared|capability/.test(e.code)) ai = null; }
  aiBusy = false; $('cAsk').classList.remove('busy'); title();
};
/* 쪽지 자리: 글씨와 도면을 덜 가리는 가까운 빈 곳 */
function placeNotes(ns) {
  const gw = 70, k = gw / pg.w, gh = Math.ceil(pg.h * k), c = W.pageCanvas(pg, max(gw, gh)), im = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, dark = (x, y) => { const i = (min(c.height - 1, floor(y * c.width / pg.w)) * c.width + min(c.width - 1, floor(x * c.width / pg.w))) * 4; return (765 - im[i] - im[i + 1] - im[i + 2]) / 765; }, z = pg.w > 300 ? 4.4 : 3.9, w = min(pg.w * .4, pg.w > 300 ? 84 : 72), g = g1, out = [];
  for (const n of ns) { g.font = `500 ${z}px ${W.FONT}`; const h = Math.ceil(g.measureText(n.q).width / (w - 5.2) + .35) * z * 1.42 + 4; let best = null; for (let y = 5; y + h < pg.h - 4; y += 7) for (let x = 5; x + w < pg.w - 4; x += 9) { let d = 0, m = 0; for (let v = 0; v <= h; v += 4) for (let u = 0; u <= w; u += 5) { d += dark(x + u, y + v); m++; } const cx = max(x, min(x + w, n.ax)), cy = max(y, min(y + h, n.ay)), far = hypot(cx - n.ax, cy - n.ay); let cst = d / m * 900 + far * .5 + (far < 6 ? 30 : 0); for (const o of out) if (x < o.x + o.w + 3 && x + w + 3 > o.x && y < o.y + o._h + 3 && y + h + 3 > o.y) cst += 1e4; if (!best || cst < best.c) best = { c: cst, x, y }; } out.push(Object.assign(n, { x: best.x, y: best.y, w, z, _h: h })); }
  return out;
}
async function readSel() {
  const ss = sel.ss, c = document.createElement('canvas'), b = sel.b, k = min(14, 1400 / max(b[2] - b[0], b[3] - b[1])); c.width = (b[2] - b[0] + 6) * k; c.height = (b[3] - b[1] + 6) * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, (3 - b[0]) * k, (3 - b[1]) * k); ss.forEach(s => K.drawStroke(g, s)); toast('글씨를 읽는 중이에요');
  try { const { text } = !ai ? { text: await reader()(await new Promise(r => c.toBlob(r, 'image/png')), 1) } : await ai('그림의 손글씨를 보이는 그대로 글자로 옮겨 주세요. 줄바꿈은 살리고, 설명이나 따옴표 없이 옮긴 글만 답하세요.', { images: [await blobOf(c)] }); $('toast').hidden = true; const t = el('p', { css: 'white-space:pre-wrap;color:var(--ink);font-size:16px;-webkit-user-select:text;user-select:text;padding-bottom:10px' }); t.textContent = text.trim(); pop($('sel'), [el('h2', {}, '글자로 옮긴 것'), t, el('button', { cls: 'li', on: { click: async () => { try { await navigator.clipboard.writeText(text.trim()); toast('복사했어요'); hidePop(); } catch (e) { toast('글을 길게 눌러 복사해 주세요'); } } } }, '복사하기')]); }
  catch (e) { toast(AIERR[e && e.code] || '이번에는 읽지 못했어요. 다시 눌러 주세요'); }
}

/* ── 내보내기 ── */
$('cOut').onclick = e => HY.share.menu(e.currentTarget);
const fileName = x => st.title.replace(/[^0-9A-Za-z가-힣 ._-]/g, '').trim().replace(/\s+/g, '_') + x;
async function save(name, data, say = '내려받았어요') { try { const d = window.claude && await window.claude.use('downloads'); if (d) { await d.save({ filename: name, data }); return toast(say || '내려받았어요'); } } catch (e) { return toast(e.code === 'declined' ? '내려받지 않았어요' : '이 화면에서는 이 형식을 내려받을 수 없어요'); } if (HY.home && HY.home.give) return HY.home.give(name, data, say); const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = el('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 12e4); toast(say || '내려받았어요'); }
/* 보낼 쪽: 노트 맨 뒤의 빈 쪽은 뺀다. 그림 · PDF · 링크는 share.js */
const outPages = () => st.pages.filter((p, i, a) => !(HY.book.is(st) && i > 1 && i === a.length - 1 && !HY.book.inked(p) && !p.base));
async function outPdfImg(P, say) {
  const enc = new TextEncoder(), out = [], at = []; let len = 0; const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; out.push(b); len += b.length; }, obj = (n, ...x) => { at[n] = len; add(`${n} 0 obj\n`); x.forEach(add); add('\nendobj\n'); }, pt = v => (v * 72 / 25.4).toFixed(2), N = P.length;
  add('%PDF-1.4\n%\u00e2\u00e3\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${N} /Kids [${P.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}] >>`);
  for (let i = 0; i < N; i++) {
    say && say(i + 1); await tick(); const p = P[i], c = await W.pageShot(p, min(3900, max(p.w, p.h) * 11.8)), j = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .9))).arrayBuffer()), w = c.width, h = c.height, k = 3 + i * 3, s = `q ${pt(p.w)} 0 0 ${pt(p.h)} 0 0 cm /I Do Q`; c.width = c.height = 0;
    obj(k, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(p.w)} ${pt(p.h)}] /Resources << /XObject << /I ${k + 2} 0 R >> >> /Contents ${k + 1} 0 R >>`); obj(k + 1, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`); obj(k + 2, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.length} >>\nstream\n`, j, '\nendstream');
  }
  const x = len, n = 3 + N * 3; add(`xref\n0 ${n}\n0000000000 65535 f \n`); for (let i = 1; i < n; i++) add(String(at[i]).padStart(10, '0') + ' 00000 n \n'); add(`trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`); return new Blob(out, { type: 'application/pdf' });
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), f2 = v => +v.toFixed(3);
const shown = sh => M.events(pg, sh).filter(e => !e.d && e.s.t1 === 0).map(e => e.s);
function svgText(bg = '') {
  const d = s => { const P = s.P, n = P.length / 3; let q = `M${f2(P[0])} ${f2(P[1])}`; if (n === 1) return q + 'h.01'; if (s.g === 'L' || s.g === 'R') for (let i = 1; i < n; i++) q += `L${f2(P[i * 3])} ${f2(P[i * 3 + 1])}`; else { for (let i = 1; i < n - 1; i++) q += `Q${f2(P[i * 3])} ${f2(P[i * 3 + 1])} ${f2((P[i * 3] + P[i * 3 + 3]) / 2)} ${f2((P[i * 3 + 1] + P[i * 3 + 4]) / 2)}`; q += `L${f2(P[n * 3 - 3])} ${f2(P[n * 3 - 2])}`; } return q + (s.g === 'R' || s.g === 'E' ? 'Z' : ''); };
  const b = pg.base; let base = bg ? `<image x="0" y="0" width="${pg.w}" height="${pg.h}" href="${bg}"/>` : b ? '' : HY.paper.svg(pg.kind, pg.w, pg.h, HY.book.is(st)) + HY.time.svg(pg); const dk_ = HY.paper.dark(pg); if (b && b.type === 'plan') base = `<g transform="translate(${b.x} ${b.y}) scale(${b.k})">` + b.plan.items.map(i => `<path d="${i.d}" fill="${i.f || 'none'}"${i.s ? ` stroke="${i.s}" stroke-width="${i.w}" stroke-linecap="round" stroke-linejoin="round"` : ''}${i.da ? ` stroke-dasharray="${i.da}"` : ''}/>`).join('') + b.plan.trees.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#8A8A8A" stroke-width=".8"/>`).join('') + '</g>'; if (b && b.type === 'vec') base = b.items.map(i => `<path d="${i.d}" fill="none" stroke="${i.s}" stroke-width="${i.w}"/>`).join(''); if (b && b.text) base += b.text.map(([x, y, z, s]) => `<text x="${x}" y="${y}" font-size="${z}" font-family="Pretendard">${esc(s)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pg.w}mm" height="${pg.h}mm" viewBox="0 0 ${pg.w} ${pg.h}">\n<g id="밑그림">${base}</g>\n` + vis().map((sh, i) => `<g id="${`L${i + 1}_${sh.name}`.replace(/[^0-9A-Za-z가-힣_-]+/g, '_')}" fill="none" stroke-linecap="round" stroke-linejoin="round">` + shown(sh).sort((a, b) => (b.k === 'i') - (a.k === 'i')).map(s => s.k === 'l' ? HY.link.svg(pg, s, dk_) : SK.is(s) ? stuck(s, dk_) : s.q ? `<text x="${s.x + 2}" y="${s.y + 6}" font-size="${s.z || 4.1}" fill="#1B6B57" font-family="Pretendard">${esc(s.q)}</text>` : `<path d="${d(s)}" stroke="${dk_ ? HY.paper.lift(s.c) : s.c}" stroke-width="${f2(s.w)}"${s.k === 'h' ? ' stroke-opacity=".42" stroke-linecap="butt"' : ''}/>`).join('') + '</g>').join('\n') + '\n</svg>';
}
function stuck(s, dk) {
  const F = SK.frame(s); if (F.a) return `<g transform="rotate(${f2(F.a * 180 / Math.PI)} ${f2(F.x)} ${f2(F.y)})">${stuck({ ...s, P: SK.quad(F.x, F.y, F.x + F.w, F.y + F.h) }, dk)}</g>`; if (s.f) { const { f: bg, ...q } = s; return `<rect x="${f2(F.x)}" y="${f2(F.y)}" width="${f2(F.w)}" height="${f2(F.h)}" fill="${bg}"/>` + (s.g ? stuck({ ...q, P: SK.quad(F.x + SK.PAD, F.y + SK.PAD, F.x + F.w - SK.PAD, F.y + F.h) }, false) : ''); }
  const b = SK.boxOf(s), w = b[2] - b[0], h = b[3] - b[1]; if (s.k === 'i') return `<image x="${f2(b[0])}" y="${f2(b[1])}" width="${f2(w)}" height="${f2(h)}" preserveAspectRatio="none" href="${SK.url(s.g)}"/>`;
  if (s.k === 't') return `<text fill="${dk ? HY.paper.lift(s.c) : s.c}" font-family="Pretendard" font-weight="500" font-size="${f2(s.w)}">${SK.lines(s.g, s.w, w).map((l, i) => `<tspan x="${f2(b[0])}" y="${f2(b[1] + s.w * (1.065 + i * SK.LH))}">${esc(l) || ' '}</tspan>`).join('')}</text>`;
  let d = ''; SK.edge({ moveTo: (x, y) => d += `M${f2(x)} ${f2(y)}`, lineTo: (x, y) => d += `L${f2(x)} ${f2(y)}`, closePath: () => d += 'Z' }, b[0], b[1], w, h); return `<path d="${d}" fill="${s.c}"${s._open ? ` fill-opacity=".2" stroke="${SK.shade(s.c)}" stroke-width=".28" stroke-dasharray="1.3 1.1"` : ''}/>`;
}
/* 밑그림이 사진, PDF, 도면, 합격노트 종이면 그림 한 장으로 맨 아래 레이어에 넣는다. 쓴 것은 모두 선이다 */
async function outSvg() {
  await SK.need(pg); let bg = ''; const t = pg.base && pg.base.type; if (t && t !== 'plan' && t !== 'vec' || pg.kind === 'cover') { const c = await W.pageShot(pg, min(3900, max(pg.w, pg.h) * 8), { only: [] }); bg = c.toDataURL(t === 'img' || t === 'pdf' ? 'image/jpeg' : 'image/png', .9); c.width = c.height = 0; }
  return save(fileName('.svg'), svgText(bg));
}
/* 캐드: R12 DXF, 장마다 레이어. 축척이 있으면 실제 mm, 없으면 종이 mm. 원점은 종이 왼쪽 아래 */
function dxfText() {
  const bw = pg.base && pg.base.type === 'cad' ? pg.base : null, k = bw ? pg.scale / bw.unit : pg.scale || 1, OX = bw ? bw.win[0] : 0, OY = bw ? bw.win[1] : 0, o = [], w = (...a) => { for (let i = 0; i < a.length; i += 2) o.push(a[i], a[i + 1]); }, aci = c => { const n = parseInt(c.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, m = max(r, g, b), l = min(r, g, b); return m - l < 40 ? 7 : r === m ? (g > 120 ? (g > 180 ? 2 : 30) : b > 100 ? 6 : 1) : g === m ? 3 : g > 150 ? 4 : 5; }, l = vis().filter(s => s.type !== 'ai'), nm = (s, i) => { const d = new Date(s.t); return `HY_${String(i + 1).padStart(2, '0')}_${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; }, C = [1, 5, 3, 6, 4, 30];
  w(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, bw ? { 1: 4, 10: 5, 1000: 6, 25.4: 1 }[bw.unit] || 4 : 4, 9, '$EXTMIN', 10, OX, 20, OY, 30, 0, 9, '$EXTMAX', 10, OX + pg.w * k, 20, OY + pg.h * k, 30, 0, 0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 1, 0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0, 0, 'ENDTAB', 0, 'TABLE', 2, 'LAYER', 70, l.length + 1, 0, 'LAYER', 2, '0', 70, 0, 62, 7, 6, 'CONTINUOUS'); l.forEach((s, i) => w(0, 'LAYER', 2, nm(s, i), 70, 0, 62, C[i % 6], 6, 'CONTINUOUS')); w(0, 'ENDTAB'); if (l.some(sh => shown(sh).some(s => s.k === 't'))) w(0, 'TABLE', 2, 'STYLE', 70, 1, 0, 'STYLE', 2, 'HY', 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 2.5, 3, 'malgun.ttf', 4, '', 0, 'ENDTAB'); w(0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  l.forEach((sh, i) => { for (const s of shown(sh)) { if (s.k === 'i' || s.k === 'm' || s.k === 'l') continue; if (s.k === 't') { const b = SK.boxOf(s); SK.lines(s.g, s.w, b[2] - b[0]).forEach((t, n) => t && w(0, 'TEXT', 8, nm(sh, i), 62, aci(s.c), 10, f2(OX + b[0] * k), 20, f2(OY + (pg.h - b[1] - s.w * (1.065 + n * SK.LH)) * k), 30, 0, 40, f2(s.w * .72 * k), 1, [...t].map(c => c.charCodeAt(0) < 128 ? c : [...c].map(u => u.codePointAt(0) > 65535 ? '?' : '\\U+' + u.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join('')).join(''), 7, 'HY')); continue; } const P = K.simplify(s.P, s.g ? 0 : .05, 9), cl = s.g === 'R' || s.g === 'E' ? 1 : 0; w(0, 'POLYLINE', 8, nm(sh, i), 62, aci(s.c), 66, 1, 10, 0, 20, 0, 30, 0, 70, cl); const n = cl && s.g === 'E' ? P.length - 3 : P.length; for (let j = 0; j < n; j += 3) w(0, 'VERTEX', 8, nm(sh, i), 10, f2(OX + P[j] * k), 20, f2(OY + (pg.h - P[j + 1]) * k), 30, 0); w(0, 'SEQEND', 8, nm(sh, i)); } }); w(0, 'ENDSEC', 0, 'EOF'); return o.join('\r\n') + '\r\n';
}
/* Claude 안에서는 .dxf 를 바로 못 내려받으므로 압축 파일(.zip, 압축 없이 담기만)에 넣어 준다 */
function zip(name, text) {
  const E = new TextEncoder(), n = E.encode(name), d = E.encode(text); let c = -1; for (let i = 0; i < d.length; i++) { c ^= d[i]; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } c = (c ^ -1) >>> 0;
  const t = new Date(), tm = t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1, dt = t.getFullYear() - 1980 << 9 | t.getMonth() + 1 << 5 | t.getDate(), le = (v, k) => { const o = []; for (let i = 0; i < k; i++) o.push(v >>> 8 * i & 255); return o; }, H = [...le(20, 2), ...le(2048, 2), ...le(0, 2), ...le(tm, 2), ...le(dt, 2), ...le(c, 4), ...le(d.length, 4), ...le(d.length, 4), ...le(n.length, 2), ...le(0, 2)];
  const L_ = [80, 75, 3, 4, ...H], C = [80, 75, 1, 2, ...le(20, 2), ...H, ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(0, 4)], z = L_.length + n.length + d.length;
  return new Blob([new Uint8Array(L_), n, d, new Uint8Array(C), n, new Uint8Array([80, 75, 5, 6, 0, 0, 0, 0, 1, 0, 1, 0, ...le(C.length + n.length, 4), ...le(z, 4), 0, 0])], { type: 'application/zip' });
}
async function outHap() { const r = HY.quiz.back(st.pages); if (!r.n) return toast('아직 채점한 문제가 없어요. 문제 번호에 ○ 나 / 를 그어 주세요'); const know = st.pages.some(p => p.base && p.base.st); const j = JSON.stringify(r.j); await save('합격노트_hy note에서.json', j); toast(`${r.n}문제를 담았어요. 합격노트의 "내 기록"에서 "백업 불러오기"로 고르면 ${know ? '복습 날짜까지' : '푼 기록이'} 이어져요`, '글로 복사', async () => { try { await navigator.clipboard.writeText(j); toast('복사했어요. 합격노트의 "백업 붙여 넣기"에 붙여 넣으세요'); } catch (e) { toast('여기서는 복사가 막혀 있어요. 내려받은 파일로 불러와 주세요'); } }); }
async function outDxf() { const t = dxfText(), d = window.claude && await window.claude.use('downloads').catch(() => null); if (d) save(fileName('_DXF.zip'), zip(fileName('.dxf'), t)); else save(fileName('.dxf'), t); }
async function backup(one) {
  const L_ = one ? [one] : D.stacks.filter(s => !s.gone), d = new Date(); toast('백업을 만드는 중이에요');
  try { const z = await HY.keep.pack(L_, (i, n) => { if (n > 8) toast(`백업에 담는 중이에요 ${i}/${n}`); }); await save((one ? fileName('_백업') : `hy note_백업_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`) + '.zip', z); if (z.miss) toast(`백업을 받았어요. 파일 ${z.miss}개는 아직 이 기기에 없어서 빠졌어요`); } catch (e) { console.error(e); toast('백업이 너무 커요. 종이를 하나씩 열어 "보내기"에서 따로 받아 주세요'); }
}
/* 백업에 있는 것은 치웠던 것이어도 되살린다 */
/* ── 처음 쓰는 사람 ──
   나눠 쓰는 판은 빈 책상에서 시작한다. 할 일 목록 자리에 첫걸음을 놓고, 해 보면 저절로 체크된다. 설명서는 앱에 딸려 와서 늘 최신이다 */
const REAL_ = !!document.querySelector('meta[name="hy:fresh"]');   // 나눠 쓰는 판. 보기용 종이에 미리 쓰여 있던 할 일은 남은 것에 넣지 않는다
const stepDone = k => { const w = LS.get('steps', {}); w[k] = 1; LS.set('steps', w); };
const FRESH = !!document.querySelector('meta[name="hy:fresh"]') && !LS.get('demo', 0);
/* 앱에 딸린 책: 판|쪽수|크기|파일|표지|이름|번호 */
const GUIDES = ((document.querySelector('meta[name="hy:guide"]') || {}).content || '').split(';').filter(Boolean).map(g => { const [v, n, size, file, face, name, id] = g.split('|'); return { v, n: +n, size: +size, file, face, name, id, key: `${id}-${v}` }; });
const own_ = () => live_().filter(s => !s.sample);
function guide(g, i) {
  const t = Date.UTC(2026, 11, 26) - i * 6e4; return M.arrange(M.mkStack({ id: g.id, title: g.name, sample: 1, made: t, seen: t, files: { [g.key]: { name: g.name + '.pdf', size: g.size, n: g.n, site: g.file, face: g.face } },
    pages: Array.from({ length: g.n }, (_, i) => M.lay(M.mkPage({ id: g.id + '-' + (i + 1), kind: 'plain', w: 210, h: 297, auto: 2, ord: i, base: { type: 'pdf', key: g.key, n: i + 1, x: 0, y: 0, w: 210, h: 297 } }), t)) }));
}
/* 설명서가 새로 나오면 쓴 것은 그대로 두고 바탕만 새것으로 */
async function tidyGuide() {
  const K = GUIDES.map(g => g.key); for (const { id, key } of GUIDES) { const g = D.stacks.find(s => s.id === id); if (!g) continue; for (const p of M.every(g)) if (p.base && p.base.key !== key) { if (p.S.some(s => !s.t1)) p.base = null; else p.gone = p.gone || 1; } M.arrange(g); for (const k in g.files) if (k !== key) delete g.files[k]; }
  for (const q of ['im:', 'th:', 'tx:']) for (const k of await M.kv.keys(q + 'guide-')) if (!K.some(x => k.startsWith(q + x))) await M.kv.del(k);
}
const hasGuide = id => GUIDES.some(g => g.id === id);
function openGuide(id = 'guide') { let g = D.stacks.find(s => s.id === id); if (!g) { const i = GUIDES.findIndex(x => x.id === id); if (i < 0) return; D.stacks.push(g = guide(GUIDES[i], i)); } if (g.gone) { g.gone = 0; M.touchStack(g); } openStack(g); }
const STEP = {
  note: ['새 노트 만들기', '펜으로 바로 써 보세요', () => newBook(), () => own_().some(s => s.pages.some(p => p.S.some(q => !q.t1)))],
  mark: ['할 일, 물음표, 별', '쓴 줄이 여기에 모여요', () => HY.tour.start('mark'), () => own_().some(s => s.pages.some(p => M.marks(p).length)), 0, 1],
  pdf: ['강의 자료 펴기', 'PDF, 사진, 도면 위에 써요', () => $('fImg').click(), () => own_().some(s => Object.keys(s.files || {}).length || s.pages.some(p => p.base))],
  hap: ['합격노트와 같이 쓰기', '옆에 펴면 문제, 채점, 오답이 이 종이와 이어져요', () => HY.hap.open(), () => HY.hap && HY.hap.on, () => HY.hap && HY.hap.have],
  tie: ['필기를 개념에 잇기', '다음에 그 개념을 펴면 내 글씨가 나와요', () => HY.tour.start('tie'), () => own_().some(s => s.pages.some(p => p.S.some(q => q.k === 'l' && !q.t1))), 0, 1],
  past: ['쓴 순서대로 되감기', '지운 글씨도 다시 꺼내요', () => HY.tour.start('past'), () => 0, 0, 1],
  mini: ['미리보기로 옮겨 다니기', '크게 키워 쓸 때 길을 안 잃어요', () => HY.tour.start('mini'), () => 0, 0, 1],
  drive: ['구글 드라이브에 잇기', '다른 기기에서도 이어 쓰고 지워지지 않아요', () => HY.acct.login(), () => HY.acct && HY.acct.me, () => HY.acct && HY.acct.login],
  fold: ['폴더로 묶기', '종이를 길게 눌러 끌어다 넣으세요', () => newFold($('dh')), () => folds().length]
};
function firstSteps() {
  if (!FRESH) return null; const w = LS.get('steps', {}); if (w.off) return null; let ch = false; const L = Object.entries(STEP).filter(([k, s]) => !w['x' + k] && (!s[4] || s[4]())); for (const [k, s] of L) if (!w[k] && !(HY.tour && HY.tour.on) && s[3]()) { w[k] = 1; ch = true; } if (L.every(([k]) => w[k])) { w.off = 1; ch = true; } if (ch) LS.set('steps', w); if (w.off) return null;
  return el('div', { cls: 'steps' }, el('h2', {}, '첫걸음', el('button', { on: { click: () => { w.off = 1; LS.set('steps', w); gather(); toast('첫걸음을 지웠어요', '무르기', () => { delete w.off; LS.set('steps', w); gather(); }); } } }, '모두 지우기')), HY.tour ? el('button', { cls: 'do', on: { click: () => HY.tour.start() } }, '1분만 따라 해 보기') : null, L.map(([k, [t, d, f, , , tr]]) => el('div', { cls: 'spw' }, el('button', { cls: 'sp1' + (w[k] ? ' done' : ''), 'aria-label': t + (w[k] ? ' 해 봤어요' : ''), on: { click: () => f() } }, el('i', { html: '<svg viewBox="0 0 26 26" aria-hidden="true"><path class="q" d="M4.500 5.200c5-.9 11-.8 16.800-.4.7 5.200.6 10.600.2 16.200-5.600.7-11.200.6-16.700.2-.6-5.200-.7-10.600-.3-16z"/><path class="v" d="M7.500 13.500c1.800 1.900 3 3.600 4.200 5.700C14.500 13 18 7.500 24 2.500"/></svg>' }), el('b', {}, t, tr ? el('em', {}, '따라 하기') : null), el('small', {}, d)), el('button', { cls: 'rm', 'aria-label': t + ' 지우기', html: X_, on: { click: () => { w['x' + k] = 1; LS.set('steps', w); gather(); toast('첫걸음에서 지웠어요', '무르기', () => { delete w['x' + k]; delete w.off; LS.set('steps', w); gather(); }); } } }))));
}
function restore(o, say_ = true) {
  M.mergeFolds(o.folds); for (const { s } of o.stacks) for (let k = s.fo, f; k && (f = D.folds[k]); k = f.up) { const b = (o.folds || {})[k]; if (f.gone && b && !b.gone) f.gone = 0; M.touchFold(f); }
  for (const { s, p } of o.stacks) { const k = M.mergeStack(s), t = now(), R_ = new Map((s.pages || []).map(q => [q.id, q])); if (k.gone && !s.gone) { k.gone = 0; k.m = max(t, (k.m || 0) + 1); } for (const g of M.every(k)) { const q = R_.get(g.id); if (g.gone && q && !q.gone) { g.gone = 0; g.gm = max(t, (g.gm || 0) + 1); } if (p[g.id]) { const had = new Set(g.S.map(x => x.id)); M.mergePage(g, p[g.id]); g.S.forEach(x => { if (!had.has(x.id)) x.dev = M.dev; }); M.touchPage(g); } } M.arrange(k); M.touchStack(k); k.bv = (k.bv || 0) + 1; }
  if (!$('desk').hidden) desk(); else { act(); edge(); title(); req(); } loadBases(); later(D.stacks.flatMap(s => s.pages)); if (say_) $('desk').hidden ? toast(`종이 ${o.stacks.length}묶음을 되살렸어요`, '책상 보기', () => toDesk()) : toast(`종이 ${o.stacks.length}묶음을 되살렸어요`);
}
async function openBak(f) { toast('백업을 여는 중이에요'); try { await HY.keep.open(f, o => restore(o)); } catch (e) { toast(e && e.say || '이 앱에서 받은 백업 파일이 아니에요'); } }
$('fBak').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) openBak(f); };

/* ── 켜기 ── */
/* 드라이브가 읽을 그림: 줄마다 번호표를 크게 달아 두어 어느 줄인지 되찾는다 */
async function sheetOf(L_) { const c = document.createElement('canvas'), H = 84; c.width = 1500; c.height = L_.length * H + 20; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); L_.forEach((l, j) => { const h = l.b[3] - l.b[1], w = l.b[2] - l.b[0], k = min(58 / h, 1300 / w); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.font = '700 34px sans-serif'; g.fillText(`[${j + 1}]`, 12, j * H + 58); g.setTransform(k, 0, 0, k, 130 - l.b[0] * k, j * H + 16 - l.b[1] * k); l.ss.forEach(s => K.drawStroke(g, s, '#000')); }); return new Promise(r => c.toBlob(r, 'image/png')); }
HY.app = { left, duo, setDuo, turn, inky, req, S2P, calm, act, setCut, sync(o) { const w = T.tool; Object.assign(T, o); if (T.tool !== w && sel) clearSel(); M.S.noTodo = !T.todo; tools(); if (st) live(); }, penned(far) { lastPen = now(); T.sawPen = true; if (!far) { HY.hap.guard(); if (HY.two) HY.two.guard(); } }, lastPen: () => lastPen, ink: { begin, drag, finish }, followOn: () => FOL(), readSoon, edge, desk, penSaved: () => { saveT(); tools(); }, stepDone, shutEdge: () => { eOpen = false; if (cut) setCut(null); else if (st) edge(); }, lost: () => cut ? lostNow().length : 0, home: () => home(), wideFit, finger: () => { T.finger = true; T.sawPen = false; saveT(); }, guide: openGuide, hasGuide, again, cancel, live, gather: () => gather(), clearSel, select, get ai() { return ai; }, outSvg, later: p => later(p), hold: ss => clasp(ss), shift: (x, y) => { V.x += x; V.y += y; clampV(); req(); }, take_: f => take(f), adopt, create, addPage, undo, LS, box, area, top, setPage, glide, relayout: q => relayout(q), refresh, tools, push, drop, takeQuiz, putAway, el, toast, pop, hidePop, keepMark, take, out: { pages: outPages, name: fileName, save, img: outPdfImg, svg: outSvg, dxf: outDxf, hap: outHap, backup }, basePop, qPop, get s() { return { st, pg, pi, cut, V, T, sel, mode, U, R, B, cw, ch }; }, setCut, step, newSheet, toDesk, openStack, fitView, paint, desk, goMark, toggle, dxfText, svgText, undo, redo, pick, req, act, S2P, P2S, create, get cost() { return cost; } };
/* quick: 나눔선을 끄는 동안. 보던 자리를 지키며 폭만 맞춘다 */
/* 화면을 돌리거나 폭이 바뀌면 도구 자리가 먼저 바뀌어 버린다. 그래서 어떻게 보고 있었는지를 그릴 때마다 적어 둔다 */
let WAS = null; function was() { if ($('stage').clientWidth !== cw || $('stage').clientHeight !== ch) return; const a = area(); WAS = { id: st.id, w: (cw - a.l - a.r) / V.s, u: (a.t - V.y) / V.s, wide: V.s > fitView().s * 1.02 && !(T.fw && abs(V.s / home().s - 1) < .02) }; }
const relayout = quick => { if (!st) return; if (HY.zoom && HY.zoom.on) { size(); HY.zoom.lay(); } if (!WAS || WAS.id !== st.id) was(); const k = WAS ? WAS.w : 0, u = max(-4, WAS ? WAS.u : 0), wide = WAS && WAS.wide; size(); if (quick || wide && k) { const b = area(); V = { s: (cw - b.l - b.r) / k, x: 0, y: 0 }; V.x = b.l + (cw - b.l - b.r - row(pi).w * V.s) / 2 - row(pi).x * V.s; V.y = b.t - u * V.s; clampV(); } else V = home(); edge(); title(); quick ? paint() : req(); if (!$('desk').hidden) desk(); };
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => HY.hap && HY.hap.on || HY.two && HY.two.on || relayout(), 60); });
new MutationObserver(() => { if (st) { edge(); req(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { if (st) { edge(); req(); } });
(async function boot() {
  if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));   // 기기에 둔 자료가 뒤쪽 스크립트보다 먼저 올 수 있다
  if (!HY.pane) HY.share.boot();   // 링크로 받은 것이면 책상을 펴는 동안 먼저 보여 준다
  const get = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.json(); }); const no = () => null, [hand, plan, quiz, ...note] = await Promise.all([get('data/hand.json').catch(() => ({})), null, null, ...['note/plan_1', 'note/plan_2', 'note/elev'].map(n => get(`data/${n}.json`).catch(no))]);
  if (note[2]) { const im = new Image(); im.onload = () => { W.img.set('seed-elev', im); const s = D.stacks.find(q => q.id === 'sE'); if (!s) return; s.bv = (s.bv || 0) + 1; if (s === st) req(); if (!$('desk').hidden) desk(); }; im.src = note[2].image; }
  if (HY.gd) HY.gd.S.onsend = p => { HY.keep.files.pct = p; keepMark(); };
  if (HY.gd) HY.gd.S.onmissing = () => setTimeout(() => later(D.stacks.filter(s => !s.gone).flatMap(s => s.pages)), 500 + Math.random() * 6000);   // 드라이브에서 지운 파일은 가지고 있는 기기가 다시 올린다
  if (HY.gd) HY.gd.S.onprog = (k, n) => { Object.assign(HY.keep.got, { k, n }); keepMark(); };
  if (HY.acct) await HY.acct.boot().catch(() => { });
  HY.glyph = hand; const seeds = HY.buildSample(hand, plan, quiz, note), gd_ = GUIDES.map(guide); D.stacks = FRESH ? [] : seeds; if (FRESH) seeds.forEach(s => D.seed.set(s.id, s)); D.stacks.push(...gd_); await M.loadLocal().catch(() => { }); if (gd_.length) await tidyGuide().catch(() => { }); const last = HY.pane || LS.get('last', 'sA'); size(); document.body.classList.toggle('lefty', T.left); { const s = D.stacks.find(s => s.id === last && !s.gone) || own_().sort(SORT.seen[1])[0] || (FRESH ? null : live_()[0]); openStack(s || D.seed.get('sD') || D.stacks[0]); if (!s) { desk(); $('desk').hidden = false; } } loadBases();
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load(`500 16px "Pretendard Variable"`, '가나다 m'), document.fonts.load(`700 16px "Pretendard Variable"`, '벽돌')]).then(() => { HY.quiz.clear(); D.stacks.forEach(s => s.bv = (s.bv || 0) + 1); edge(); title(); req(); }).catch(() => { });
  M.S.onchange = () => { loadBases(); if (!$('desk').hidden) desk(); else { st.bv = (st.bv || 0) + 1; if (st.pages[pi] !== pg) { const i = st.pages.indexOf(pg); setPage(i >= 0 ? i : max(0, min(pi, st.pages.length - 1))); } act(); edge(); title(); req(); } }; M.S.eye = () => { const L_ = []; if (st && $('desk').hidden) each(p => L_.push(p.id)); return L_; }; let ks = ''; M.S.onstate = s => { keepMark(); if (s === ks) return; ks = s; if (s === 'none' || s === 'full') toast(HY.keep.now().d); if (s === 'cloud') pump(); }; keepMark(); if (HY.acct) await HY.acct.carry(o => restore(o, false)).catch(() => { });
  M.connect().then(() => { if (M.S.cloud) later(D.stacks.filter(s => !s.gone).flatMap(s => s.pages)); }).catch(() => { });
  if (window.claude && window.claude.use) window.claude.use('sample').then(async s => { if (!s) return; const c = await s.limits().catch(() => null); if (c && c.images) { ai = s; title(); } }).catch(() => { });
  HY.hap.start(); HY.time.boot(); HY.ready = true; setInterval(readSoon, 12000); if (HY.pane) return; if (FRESH && HY.tour) HY.tour.auto(own_); if (!LS.get('how', 0) && !(FRESH && HY.tour)) setTimeout(() => { if ($('pop').hidden && $('desk').hidden && !mode && !document.querySelector('dialog[open]')) how($('cName')); }, 1200); if (HY.acct) HY.acct.hello(); if (HY.home) HY.home.hello(); HY.share.news(st); HY.rec.rescue().catch(() => { });
})();
})();
