/* link.js — 실: 필기를 다른 곳에 꿰어 둔다
   고른 필기 옆의 바늘을 끌어다 놓으면 이어진다. 합격노트의 개념과 문제, 내 다른 종이(수업 PDF, 도면), 웹 주소가 모두 한 가지 방법이다.
   · 실도 획 하나다(k:'l'). P 는 덮은 네모, g 는 '주소\n이름'. 그래서 올가미, 되돌리기, 되감기, 보관, 보내기가 펜으로 쓴 것과 똑같이 된다
   · 밑에 글씨가 있는 동안만 산다. 글씨를 지우면 실도 같이 지워진다
   · 양쪽으로 간다. 개념을 펴면 거기에 꿴 내 글씨가 모이고, 종이 위쪽에는 어느 종이가 이리로 이었는지 가름끈이 달린다
   · 합격노트를 옆에 펴 두고 쓰면 그때 보던 자리가 저절로 적힌다(쪽의 sr). 종이 왼쪽의 세로 실이 그것이다
   주소: hn:u/시험/단원#자리 · hn:q/문제 · gy:묶음/쪽 · https://… */
(function () {
'use strict';
const HY = window.HY, { min, max, abs, round, hypot, PI } = Math, A_ = HY.app, M = HY.store, D = M.D, SK = HY.stick, W = HY.view, K = HY.ink, el = A_.el, $ = id => document.getElementById(id);
const APP = $('app'), P = $('hap'), INK = '#7A3E9D', LIT = '#CFA6EC', col = dk => dk ? LIT : INK, HOME = 'https://thsghdyd1234-creator.github.io/hy-release/';
const C = Object.assign({ trail: true, last: [] }, A_.LS.get('link', {})), save = () => A_.LS.set('link', C);

/* ── 주소 ── */
const RE = [
  [/^hn:u\/([a-z]{2,10})\/([\w.-]{1,40})(?:#([khf]:.{1,90}))?$/, m => ({ t: 'u', ex: m[1], id: m[2], spot: m[3] || '' })], [/^hn:q\/([\w.-]{1,60})$/, m => ({ t: 'q', id: m[1] })],
  [/^gy:([\w@+.:-]{1,160})\/([\w@+.:-]{1,160})$/, m => ({ t: 'p', st: m[1], pg: m[2] })], [/^https?:\/\/[^\s<>"'`\\]{3,1900}$/, m => ({ t: 'w', url: m[0] })]];
const parse = a => { for (const [r, f] of RE) { const m = r.exec(a); if (m) return f(m); } return null; };
const of = s => { const g = String(s.g || ''), i = g.indexOf('\n'); return i < 0 ? { a: g, n: '' } : { a: g.slice(0, i), n: g.slice(i + 1) }; };
const good = g => typeof g === 'string' && g.length < 2200 && g.split('\n').length < 3 && !!parse(of({ g }).a), tidy = (t, n = 80) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
const paper = (st, p) => `gy:${st.src || st.id}/${p.src || p.id}`, no = (st, p) => { const i = st.pages.indexOf(p) + 1; return p.name || !p.base && HY.paper.when(p.kind) || (HY.book.is(st) ? p._no ? p._no + '쪽' : '표지' : st.pages.length > 1 ? i + '쪽' : ''); };
const nameOf = (st, p) => tidy([st.title, no(st, p)].filter(Boolean).join(', ')), near = (st, p) => p.base && p.base.type === 'q' ? `${p.base.n}번 문제` : p.base && p.base.type === 'u' && p.base.title ? tidy(p.base.title) : st === A_.s.st && no(st, p) || nameOf(st, p);   // 같은 묶음 안에서는 쪽만 말한다
/* 이어진 곳의 이름. 종이는 옮기거나 이름을 바꿔도 지금 이름으로 */
const called = o => { const t = parse(o.a), f = t && t.t === 'p' && find(t); return f ? near(f.st, f.pg) : o.n; };

/* ── 실 한 가닥 ── */
const mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
function under(p, s, L) {
  const q = SK.boxOf(s), I = L.filter(t => { if (t.k === 'l' || t.k === 'm' || !t.P) return false; const [x, y] = mid(t.b); return x > q[0] - .6 && x < q[2] + .6 && y > q[1] - .6 && y < q[3] + .6; }), own = I.filter(t => t.sh === s.sh);
  if (own.length || !I.length) return own; const h = p.sheets.find(h => h.id === s.sh); if (!h || !h.by) return own; const off = new Set(p.sheets.filter(h => h.off || h.gone).map(h => h.id)); return I.filter(t => !off.has(t.sh));   // 친구가 내 글씨에 걸어 준 실은 친구 장에 있다
}
/* 밑줄 자리: 덮은 글씨를 줄로 묶는다 → [왼쪽, 오른쪽, 위, 밑] */
function rows(p, s, L) {
  const R = [], I = under(p, s, L).sort((a, b) => mid(a.b)[1] - mid(b.b)[1]);
  for (const { b } of I) { const r = R.find(r => min(r[3], b[3]) - max(r[2], b[1]) > .35 * min(r[3] - r[2], b[3] - b[1]) || mid(b)[1] > r[2] && mid(b)[1] < r[3]); if (r) { r[0] = min(r[0], b[0]); r[1] = max(r[1], b[2]); r[2] = min(r[2], b[1]); r[3] = max(r[3], b[3]); } else R.push([b[0], b[2], b[1], b[3]]); }
  R.sort((a, b) => a[2] - b[2]); for (let i = 1; i < R.length; i++) if (R[i][2] - R[i - 1][3] < 1) { const a = R[i - 1], b = R[i]; R.splice(--i, 2, [min(a[0], b[0]), max(a[1], b[1]), a[2], max(a[3], b[3])]); }
  const big = R.filter(r => r[1] - r[0] > 2.5); return big.length ? big : R;
}
const rowsOf = (p, s) => { const v = p.ver || 0; return s._rw && s._rw.v === v ? s._rw.r : (s._rw = { v, r: rows(p, s, p.S.filter(t => t.t1 === 0)) }).r; };
const knot = (R, w) => { const r = R[R.length - 1]; return [min(r[1] + 1.7, (w || 1e9) - 3), r[3] + .95]; };
/* 캔버스, PDF, SVG 가 같은 길을 쓴다 */
const seam = (g, R) => { for (const r of R) { g.moveTo(r[0], r[3] + .95); g.lineTo(max(r[1], r[0] + 3), r[3] + .95); } };
const dot = (g, x, y) => { g.moveTo(x + .78, y); g.arc(x, y, .78, 0, PI * 2); };
const tail = (g, x, y) => { g.moveTo(x + .5, y + .4); g.quadraticCurveTo(x + 1.3, y + .9, x + 1.2, y + 2.1); g.moveTo(x + .6, y + .1); g.quadraticCurveTo(x + 1.9, y + .3, x + 2.5, y + 1.3); };
function draw(g, p, s, dk, L) {
  const R = L ? rows(p, s, L) : rowsOf(p, s); if (!R.length) return; const [x, y] = knot(R, p.w); g.save(); g.strokeStyle = g.fillStyle = col(dk); g.lineCap = 'butt'; g.lineWidth = .42; g.setLineDash([1.7, 1.05]); g.beginPath(); seam(g, R); g.stroke();
  g.setLineDash([]); g.beginPath(); dot(g, x, y); g.fill(); g.lineCap = 'round'; g.lineWidth = .34; g.beginPath(); tail(g, x, y); g.stroke(); g.restore();
}
const live = p => { const v = p.ver || 0, c = p._lx; if (c && c.v === v && c.n === p.S.length) return c.L; const on = new Set(M.sheetsOf(p).filter(s => !s.off).map(s => s.id)); return (p._lx = { v, n: p.S.length, L: p.S.filter(s => s.k === 'l' && s.t1 === 0 && on.has(s.sh)) }).L; };
/* 고른 것 가운데 실: 덮은 글씨를 모두 골랐을 때만 함께 고른다 */
function join(p, G) { const I = new Set(G), sh = G[0] && G[0].sh, ink = G.filter(s => s.k !== 'l'); if (!ink.length) return []; return ink.concat(p.S.filter(s => { if (s.k !== 'l' || s.t1 !== 0 || s.sh !== sh) return false; const u = under(p, s, p.S.filter(t => t.t1 === 0)); return u.length && u.every(t => I.has(t)); })); }
/* 지우개는 매듭에만 걸린다: 매듭을 문지르면 실이 풀린다 */
const cuts = (p, s, ax, ay, bx, by, r) => { const R = rowsOf(p, s); if (!R.length) return false; const [x, y] = knot(R, p.w), ux = bx - ax, uy = by - ay, t = max(0, min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))); return hypot(ax + ux * t - x, ay + uy * t - y) < r * .8 + .6; };
const ends = (p, s) => under(p, s, p.S.filter(t => t.t1 === 0)).concat(s);
/* 지운 뒤 밑이 빈 실도 같이 지운다 */
const loose = (p, dead) => { const X = new Set(dead), L = p.S.filter(t => t.t1 === 0 && !X.has(t)); return L.filter(s => s.k === 'l' && !under(p, s, L).length); };

/* ── 쓸 때 보던 곳 ── sr = { 때: [주소, 이름] }. 보던 곳이 바뀔 때만 적는다. 0 은 풀어 둔 것, 빈 주소는 옆에 아무것도 없이 쓴 것 */
const keys = p => { const k = p.sr ? Object.keys(p.sr) : []; return !k.length ? null : p._sk && p._sk.length === k.length ? p._sk : (p._sk = k.map(Number).sort((a, b) => a - b)); };
const when = (p, t) => { const k = keys(p); if (!k) return null; let a = 0, b = k.length; while (a < b) { const m = a + b >> 1; if (k[m] <= t) a = m + 1; else b = m; } const e = a && p.sr[k[a - 1]]; return e && e[0] ? e : null; };
function bands(p) {
  const k = keys(p); if (!k) return []; const v = `${p.ver || 0}/${k.length}/${p._sv || 0}`; if (p._bd && p._bd.v === v) return p._bd.L;
  const on = new Set(M.sheetsOf(p).filter(s => !s.off && !s.by && s.type !== 'ai').map(s => s.id)), R = [];
  for (const s of p.S.filter(s => s.t1 === 0 && s.k !== 'l' && s.k !== 'm' && on.has(s.sh)).sort((a, b) => a.b[1] - b.b[1])) { const e = when(p, s.o || s.t0); if (!e) continue; const a = e[0].split('#')[0], r = R.filter(r => r.a === a).pop(); if (r && s.b[1] - r.y1 < 11) { r.y1 = max(r.y1, s.b[3]); r.ss.push(s); r.t = max(r.t, s.t0); } else R.push({ a, n: e[1], y0: s.b[1], y1: s.b[3], ss: [s], t: s.t0 }); }
  const L = R.filter(r => r.y1 - r.y0 > 2.4 || r.ss.length > 3); L.forEach((r, i) => { const used = L.slice(0, i).filter(q => q.y1 + 2 > r.y0 && q.y0 < r.y1 + 2).map(q => q.at); let n = 0; while (used.includes(n)) n++; r.at = n; r.x = 3.2 + n * 2.6; }); p._bd = { v, L }; return L;
}
/* 펜을 뗄 때마다: 옆에 보이던 자리가 바뀌었으면 적는다 */
let hc = null; function here(quick) { if (!HY.hap.on) return null; const t = Date.now(); if (quick && hc && t - hc.t < 700) return hc.v; let v = null; try { const d = HY.hap.doc(), k = HY.hap.now; if (d && k && !k.voc && (k.t === 'u' || k.t === 'q' || k.t === 'v')) { const w = d.defaultView, y = w.innerHeight * .36; if (k.t !== 'u') v = ofQ(k.q); else {
    const at = y => spotAt(d, k, d.elementFromPoint(w.innerWidth * .5, y) || d.body, y), seen = e => { if (!e || !e.isConnected) return false; const r = e.getBoundingClientRect(); return r.height > 0 && r.top > 50 && r.top < w.innerHeight - 40; };
    if (!d._tie) { d._tie = 1; d.addEventListener('click', e => { try { const k = HY.hap.now, r = e.target.closest('tr.un-w,tr.un-x,#view figure,.un-film button'); if (r && k && k.t === 'u') { const h = spotAt(d, k, r, e.clientY); if (h.a.includes('#')) { d._row = { h, id: k.id }; hc = null; HY.hap.look(); } } } catch (_) { } }, true); }
    const m = d._row; if (m && m.id === k.id && !m.h.e.isConnected) { const s = parse(m.h.a); m.h.e = s && s.spot && spotEl(d, s.spot) || m.h.e; } if (m && m.id === k.id && seen(m.h.e)) v = m.h; else for (const o of [0, 34, 68, 102, 136, 170, 204, 238, -34, -68]) { v = at(y + o); if (v.a.includes('#')) break; } now_(d, v && /#k:/.test(v.a) && !HY.hap.cfg.quiet ? v.e : null);
  } } } catch (e) { } hc = { t, v }; return v; }
/* 지금 잇게 될 낱말 줄 앞에 보라색 금 */
function now_(d, e) { const o = d._now; if (o === e) return; if (o) o.classList.remove('hy-now'); d._now = e; if (e) { dress(d); e.classList.add('hy-now'); } }
function saw(p, s) {
  if (s.k === 'l' || !C.trail || p.base && (p.base.type === 'u' || p.base.type === 'q')) return; const h = here(true), k = keys(p), e = k && p.sr[k[k.length - 1]], was = e ? e[0] : ''; if ((h ? h.a : '') === was) { if (h) soon(); return; }
  if (!h && !was) return; (p.sr = p.sr || {})[s.t0] = h ? [h.a, h.u || h.n] : ['', '']; p._sk = null; M.touchPage(p); soon(); if (h && !A_.LS.get('told-trail', 0)) { A_.LS.set('told-trail', 1); setTimeout(() => { A_.toast('옆에 펴 둔 곳을 종이 왼쪽에 실로 적어 둬요. 누르면 그 자리로 가요'); if (A_.s.pg === p) clear(s.b); }, 1200); }
}
let sn = 0; const soon = () => { clearTimeout(sn); sn = setTimeout(A_.req, 500); };
const cutTrail = (p, a) => { let n = 0; for (const t in p.sr || {}) if (p.sr[t] && p.sr[t][0].split('#')[0] === a) { p.sr[t] = 0; n++; } if (n) { p._sv = (p._sv || 0) + 1; M.touchPage(p); A_.refresh(); } return n; };

/* ── 어디서 이리로 이었나 ── */
let IX = null;
function index() {
  let h = 0, n = 0; for (const s of D.stacks) if (!s.gone) for (const p of s.pages) { h = (h * 31 + (p.ver || 0) * 7 + p.S.length + (p._sv || 0)) | 0; n++; } const sig = h + ':' + n; if (IX && IX.sig === sig) return IX;
  const U = new Map(), G = new Map(), A = [], Y = new Map(), add = (m, k, v) => { m.has(k) ? m.get(k).push(v) : m.set(k, [v]); };
  for (const st of D.stacks) if (!st.gone) for (const p of st.pages) {
    const k = p.base ? null : HY.paper.parse(p.kind); if (k && k.T.date) add(Y, k.t + HY.paper.stamp(k.t, HY.paper.day(k.v)), { st, pg: p });
    for (const s of live(p)) { const { a, n } = of(s), t = parse(a); if (!t || !rowsOf(p, s).length) continue; A.push({ st, pg: p, s, n, a, t: s.o || s.t0 }); if (t.t === 'u') add(U, t.ex + '/' + t.id, { st, pg: p, s, n, spot: t.spot, t: s.o || s.t0 }); else if (t.t === 'p') add(G, t.pg, { st, pg: p, s, n, t: s.o || s.t0 }); }
    if (p.sr) for (const b of bands(p)) { const t = parse(b.a); A.push({ st, pg: p, band: b, n: b.n, a: b.a, t: b.t }); if (t && t.t === 'u') add(U, t.ex + '/' + t.id, { st, pg: p, band: b, spot: '', t: b.t }); }
  }
  return IX = { sig, U, G, A, Y };
}
/* 날짜끼리: 달력의 날짜는 그날 종이로, 하루 종이의 날짜는 그달(없으면 그 주) 종이로. 있는 곳에만 매듭이 보인다 */
const dated = (p, k, v) => { const L = (index().Y.get(k + v) || []).filter(r => r.pg !== p); return L.find(r => r.st === p._st) || L.sort((a, b) => b.st.seen - a.st.seen)[0] || null; };
const above = p => { const h = HY.paper.head(p), d = h && HY.paper.day(h.v); return h && (dated(p, 'month', HY.paper.stamp('month', d)) || dated(p, 'week', HY.paper.stamp('week', d))); };
const cal = p => { const h = HY.paper.head(p), u = h && above(p); return h ? u ? [{ ...h, to: u }] : [] : HY.paper.dates(p).map(d => ({ ...d, to: dated(p, 'day', d.v) })); };
const into = p => (index().G.get(p.src || p.id) || []).filter(r => r.pg !== p);

/* ── 종이 가장자리: 세로 실과 가름끈 ── */
function margin(g, p, px) {
  const dk = HY.paper.dark(p), c = col(dk); for (const b of bands(p)) {
    g.save(); g.strokeStyle = g.fillStyle = c; g.lineWidth = .42; g.setLineDash([1.7, 1.05]); g.beginPath(); g.moveTo(b.x, b.y0); g.lineTo(b.x, max(b.y1, b.y0 + 4)); g.stroke(); g.setLineDash([]); g.beginPath(); dot(g, b.x, b.y0 - .4); g.fill();
    if (px > 1.6 && !b.at) { g.font = `600 2.500px ${W.FONT}`; const room = b.y1 - b.y0 - 1.5, full = tidy(b.n, 40), short = full.split(/[:,(]/)[0].trim(), t = [full, short].find(t => t && g.measureText(t).width < room); if (t) { g.translate(b.x + 2.9, b.y0 + .5 + g.measureText(t).width); g.rotate(-PI / 2); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(t, 0, 0); } } g.restore();
  }
  for (const d of cal(p)) if (d.to) { g.save(); g.strokeStyle = g.fillStyle = c; g.lineCap = 'round'; g.lineWidth = .34; g.beginPath(); dot(g, ...d.at); g.fill(); g.beginPath(); tail(g, ...d.at); g.stroke(); g.restore(); }
  const n = into(p).length; if (n) { g.save(); g.fillStyle = c; g.beginPath(); g.moveTo(5, 0); g.lineTo(10.6, 0); g.lineTo(10.6, 11); g.lineTo(7.8, 8.7); g.lineTo(5, 11); g.closePath(); g.fill(); g.fillStyle = dk ? '#17181A' : '#fff'; g.font = `700 3.600px ${W.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 7.8, 4.6); g.restore(); }
}
/* 눌린 것. 손가락은 이어 둔 글씨 어디를 눌러도, 펜(1)과 마우스(2)는 매듭만 (글씨 위에 계속 쓸 수 있게). 3 은 손가락인데 매듭만 */
function hit(p, x, y, pen) {
  const z = A_.s.V.s, e = !pen || pen === 3 ? max(2.4, 17 / z) : max(1.9, (A_.s.T.sawPen || pen === 2 ? 9 : 15) / z);
  for (const s of live(p).slice().reverse()) { const R = rowsOf(p, s); if (!R.length) continue; const [kx, ky] = knot(R, p.w); if (hypot(x - kx - .5, y - ky - .4) < e || !pen && R.some(r => x > r[0] - 1.2 && x < r[1] + 1.2 && y > r[2] - 1 && y < r[3] + 2.4)) return { ...of(s), s, pg: p }; }
  if (pen === 3) return null; if (into(p).length && x > 5 - e && x < 10.6 + e && y > -e && y < 11 + (pen ? 0 : e)) return { from: into(p), pg: p, n: '이 쪽으로 이은 글씨' };
  for (const b of bands(p)) if (abs(x - b.x) < (pen ? 1.8 : max(3, 13 / z)) && y > b.y0 - 2 && y < b.y1 + 2) { let near = null, d = 1e9; for (const s of b.ss) { const q = abs(mid(s.b)[1] - y); if (q < d) { d = q; near = s; } } const w = when(p, near.o || near.t0); return { a: w ? w[0] : b.a, n: b.n, band: b, pg: p }; }
  if (pen !== 1) { const f = pen ? 0 : 1.5; for (const d of cal(p)) { const b = pen ? d.n : d.b; if (x > b[0] - f && x < b[2] + f && y > b[1] - f && y < b[3] + f && (d.to || !pen)) return { day: d, pg: p }; } const t = HY.time.at(p, x, y); if (t) return { time: t, pg: p }; }
  return null;
}

/* ── 합격노트 안의 자리 ── 단원 화면은 정리(표의 줄), 설명(대목), 그림, 문제로 나뉜다. 번호가 아니라 이름으로 적어 두어, 내용이 늘어 번호가 밀려도 이어진다 */
const HEAD = '#view header.un-hd', txt = n => tidy(n && n.textContent, 60), cap = f => txt(f.querySelector('figcaption b') || f.querySelector('figcaption')), chap = h => txt(h.querySelector('span') || h), chaps = r => [...r.querySelectorAll('[data-ch]')].map(n => n.matches('h2') ? n : n.querySelector('h2')).filter(Boolean);
const rowName = r => { const y = (r.dataset.i || '')[0] === 'y' && r.querySelector('td .an'); if (!y) return txt(r.querySelector('.un-n')); const c = y.cloneNode(true); c.querySelectorAll('small').forEach(n => n.remove()); return txt(c); };   // 연표의 줄은 해가 아니라 일의 이름으로
const ofQ = q => q && { a: 'hn:q/' + q.id, n: tidy(q.stem, 26) + (String(q.stem).length > 26 ? '…' : ''), sub: `${HY.quiz.EX[q.exam] || '합격노트'} 문제` };
function spotAt(d, k, e, y) {
  const a = `hn:u/${k.ex}/${k.id}`, u = tidy(k.u.title), X = HY.quiz.EX[k.ex] || '합격노트', at = (t, n, e) => ({ a: `${a}#${t}:${n}`, n, sub: `${X}, ${u}`, u, e });
  const x = e.closest('tr.un-x'), r = x ? x.previousElementSibling : e.closest('tr.un-w'), n = r && rowName(r); if (n) return at('k', n, r);
  const f = e.closest('#view figure'), c = f && cap(f); if (c) return at('f', c, f);
  const b = e.closest('.un-film button'), t = b && tidy((b.getAttribute('aria-label') || '').replace(/^\d+\.\s*/, ''), 60); if (t) return at('f', t, b);
  const p = e.closest('.un-read'), h = p && chaps(p).filter(h => h.getBoundingClientRect().top <= y + 6).pop(); if (h && chap(h)) return at('h', chap(h), h);
  return { a, n: u, sub: X, u, e: d.querySelector(HEAD) };
}
function onHap(x, y) {
  const d = HY.hap.doc(), h = HY.hap.hn(), k = HY.hap.now, e = d && d.elementFromPoint(x, y); if (!e || !h) return null;
  const r = e.closest('[data-r^="study/"],[href^="#study/"]'), id = r && (r.dataset.r || r.getAttribute('href')).replace(/^#?study\//, '').split('/')[0]; if (id) for (const ex in h.COURSES) { const u = h.COURSES[ex].units.get(id); if (u) return { a: `hn:u/${ex}/${id}`, n: tidy(u.title), e: r }; }
  if (!k || k.voc) return null; if (k.t === 'u') return spotAt(d, k, e, y); if (k.t === 'q' || k.t === 'v') return { ...ofQ(k.q), e: d.getElementById('qstem') || e.closest('section,article,li') };
  return null;
}
const spotEl = (d, spot) => {
  const t = spot.slice(2), all = q => [...d.querySelectorAll('#view ' + q)]; if (!t) return null; if (spot[0] === 'k') return all('tr.un-w').find(r => rowName(r) === t) || null; if (spot[0] === 'f') return all('figure').find(f => cap(f) === t || txt(f.querySelector('figcaption')) === t) || null;
  const v = d.getElementById('view'); return chaps(v).find(h => chap(h) === t || txt(h) === t) || all('.un-h').find(h => txt(h) === t) || null;
};
/* 그 자리가 있는 탭을 펴고 찾는다: 낱말은 정리에, 대목과 그림은 설명에 있다 */
function spotIn(d, spot) {
  const q = s => d.querySelector('#view ' + s), tab = v => { const b = d.getElementById('unt-' + v); if (b && b.getAttribute('aria-selected') !== 'true') HY.hap.press({ act: 'untab', v }); };
  for (const v of spot[0] === 'k' ? ['sum', 'read'] : ['read', 'sum']) {
    tab(v); let e = spotEl(d, spot); if (e) return e; const b = v === 'sum' ? q('.un-ff [data-v="all"][aria-pressed="false"]') : q('.un-read .dmore'); if (b) { b.click(); e = spotEl(d, spot); if (e) return e; }   // 깃발 꽂은 줄만 보고 있거나, 자세한 설명이 접혀 있으면 편다
  }
  if (spot[0] === 'f') { tab('pic'); const b = [...d.querySelectorAll('#view .un-film button')].find(b => tidy((b.getAttribute('aria-label') || '').replace(/^\d+\.\s*/, ''), 60) === spot.slice(2)); if (b) { b.click(); return q('.un-stage figure') || q('.un-stage'); } }
  tab('sum'); return null;
}

/* ── 따라가기 ── */
const wait = async (f, ms = 20000) => { for (const t = Date.now(); Date.now() - t < ms;) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 60)); } return null; };
const web = u => { const a = el('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }); document.body.append(a); a.click(); a.remove(); };
const ready = async () => { if (!HY.hap.on) HY.hap.open(); return wait(() => HY.hap.on && P.classList.contains('up') && HY.hap.hn()); };
async function go(h) {
  if (HY.link.lab) return HY.link.lab.go(h); hush(); if (h.day) return toDay(h); if (h.time) { const f = h.time.to(); if (!f) return A_.toast('이때는 합격노트만 봤어요'); if (f.pg !== h.pg) leave(); return see(f.st, f.pg, f.b); } if (h.from) return sources(h); const t = parse(h.a); if (!t) return A_.toast('이 실은 이어진 곳을 읽을 수 없어요'); if (t.t === 'w') return web(t.url); if (t.t === 'p') return toPage(t, h);
  if (!HY.hap.have) return web(HOME + (t.t === 'u' ? '#study/' + t.id : ''));   // 안에 합격노트가 없는 판에서는 따로 쓰는 합격노트를 연다
  HY.hap.stay($('desk').hidden ? A_.s.st : null, t.t === 'q' ? t.id : null); const n = await ready(); if (!n) return A_.toast('합격노트를 펴지 못했어요. 다시 눌러 주세요');
  if (t.t === 'q') { const a = n.getU().active, i = a ? a.qids.indexOf(t.id) : -1, w = HY.hap.doc().defaultView, q = n.BANK.all.get(t.id); if (!q) return A_.toast('합격노트에 없는 문제예요'); if (i >= 0) { HY.hap.act('resume'); return HY.hap.act('jump', { i }); } w.eval('setExam')(q.exam); return w.eval('start').call(null, 'one', '이어 둔 문제', [t.id]); }
  const k = HY.hap.now; if (!k || k.t !== 'u' || k.id !== t.id || k.voc) HY.hap.press({ act: 'cgo', ex: t.ex, id: t.id }); const d = HY.hap.doc();
  if (!await wait(() => { HY.hap.look(); const k = HY.hap.now; return k && k.t === 'u' && k.id === t.id && d.querySelector(HEAD); }, 6000)) return A_.toast('이 단원은 지금 합격노트에 없어요'); dress(d); const e = t.spot && spotIn(d, t.spot); HY.hap.look(); shine(e && e.isConnected ? e : t.spot && spotEl(d, t.spot) || d.querySelector(HEAD), !e);
}
function shine(e, top) {
  if (!e) return; const w = e.ownerDocument.defaultView, r = e.getBoundingClientRect(), b = e.closest('.un-l,.un-r'); if (top) w.scrollTo(0, 0); else if (b && b.scrollHeight > b.clientHeight + 2 && w.getComputedStyle(b).overflowY !== 'visible') b.scrollTop += r.top - b.getBoundingClientRect().top - max(60, (b.clientHeight - r.height) * .36); else w.scrollTo(0, max(0, w.scrollY + r.top - max(120, (w.innerHeight - r.height) * .36))); e.classList.remove('hy-spot'); void e.offsetWidth; e.classList.add('hy-spot'); setTimeout(() => e.classList.remove('hy-spot'), 2400); }
const find = t => { let r = null; for (const s of D.stacks) if (!s.gone) for (const p of s.pages) if ((p.id === t.pg || p.src === t.pg) && (!r || s.id === t.st || s.src === t.st)) r = { st: s, pg: p }; return r; };
function toPage(t) { const f = find(t); if (!f) return A_.toast('그 종이는 여기에 없어요. 치웠거나 함께 받지 않은 종이예요'); leave(); see(f.st, f.pg); }
/* 달력의 날짜를 톡: 그날 종이로. 아직 없으면 만들지 묻는다 */
function toDay({ day: d, pg: p }) {
  if (d.to) { leave(); return see(d.to.st, d.to.pg); } const n = HY.paper.name('day', d.v, HY.paper.parse(p.kind).c), w = HY.paper.when(n), { V, st } = A_.s, a = APP.getBoundingClientRect(), y0 = V.y + A_.top(st.pages.indexOf(p)) * V.s, lx = V.x + A_.left(st.pages.indexOf(p)) * V.s, r = { left: a.left + lx + d.b[0] * V.s, right: a.left + lx + d.b[2] * V.s, top: a.top + y0 + d.b[1] * V.s, bottom: a.top + y0 + d.b[3] * V.s, width: 1, height: 1 };
  A_.pop({ getBoundingClientRect: () => r }, [el('button', { cls: 'li', on: { click: () => { A_.hidePop(); leave(); if (HY.book.is(st) || /^h[quv]-/.test(st.id) || st.from) A_.create(n, null, w + ' 종이', p.w > p.h ? p.h : p.w, p.w > p.h ? p.w : p.h); else A_.addPage({ kind: n, w: min(p.w, p.h), h: max(p.w, p.h), scale: 0 }); } } }, w + ' 종이 만들기')]);
}
const hush = () => { $('toast').hidden = true; };   // 넘어가면 앞의 알림은 걷는다
function see(st, pg, b) { hush(); HY.hap.stay(st); if (b) return A_.goMark({ pg, b, text: [] }); const s = A_.s; if (s.cut) A_.setCut(null); if (st !== s.st || !$('desk').hidden) return A_.openStack(st, null, pg); A_.setPage(st.pages.indexOf(pg)); A_.glide(A_.fitView()); }
/* 돌아가기: 실을 따라온 만큼 되짚는다 */
const TR = []; let bt = 0;
function leave() { const { st, pg, V } = A_.s; if (!st || !$('desk').hidden) return; TR.push({ st, pg, V: { ...V } }); if (TR.length > 20) TR.shift(); chip(); }
function chip() { let b = $('back'); clearTimeout(bt); const r = TR[TR.length - 1]; if (!r) return b && b.remove(); if (!b) $('tb').prepend(b = el('button', { id: 'back', on: { click: ret } })); b.textContent = ''; b.append(el('span', { html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5.500 8 12l6.500 6.500" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>' }), el('b', {}, near(r.st, r.pg))); b.setAttribute('aria-label', near(r.st, r.pg) + ' 돌아가기'); bt = setTimeout(() => { TR.length = 0; chip(); }, 180000); }
function ret() { hush(); const r = TR.pop(); chip(); if (!r || r.st.gone || !r.st.pages.includes(r.pg)) return; HY.hap.stay(r.st); const f = () => { const V = A_.s.V; if (abs(V.s - r.V.s) > .01 || abs(V.y - r.V.y) > 2) A_.glide({ ...r.V }); }; if (r.st !== A_.s.st || !$('desk').hidden) A_.openStack(r.st, null, r.pg, f); else { A_.setPage(r.st.pages.indexOf(r.pg)); f(); } }
const anchor = (p, x, y) => { const [X, Y] = A_.P2S(x, y), a = APP.getBoundingClientRect(); return { getBoundingClientRect: () => new DOMRect(a.left + X, a.top + Y - 8, 8, 16) }; };
function sources(h) { if (h.from.length === 1) { const r = h.from[0]; leave(); return see(r.st, r.pg, r.s.b); } A_.pop(anchor(h.pg, 10, 10), [el('h2', {}, '이 쪽으로 이은 글씨'), ...h.from.slice().sort((a, b) => b.t - a.t).slice(0, 30).map(r => { const c = el('canvas'); flow(c, r, 24, 216, 2); return el('button', { cls: 'lkr', on: { click: () => { A_.hidePop(); leave(); see(r.st, r.pg, r.s.b); } } }, el('span', { cls: 'scrap' }, c), el('small', {}, nameOf(r.st, r.pg))); })]); }

/* ── 잇기 ── */
const boxOf = ss => { let b = null; for (const s of ss) if (s.k !== 'l') b = b ? K.uni(b, s.b) : s.b.slice(); return b; };
function tie(p, ss, a, n) {
  const ink = ss.filter(s => s.k !== 'l' && s.k !== 'm'), b = boxOf(ink); if (!b || !parse(a)) return; const was = ss.filter(s => s.k === 'l' && s.t1 === 0), s = M.mkStroke({ sh: ink[0].sh, k: 'l', c: INK, w: 0, g: a + '\n' + tidy(n), P: SK.quad(...b) });
  A_.push(M.edit(p, [s], was)); if (!HY.link.lab) { C.last = [{ a, n: tidy(n) }, ...C.last.filter(q => q.a !== a)].slice(0, 6); save(); } A_.clearSel(); A_.refresh(); HY.hap.look(); A_.toast(`"${tidy(called({ a, n }), 24)}"에 이었어요`, '무르기', A_.undo); clear(b); if (A_.s.T.back) A_.pick(A_.s.T.back); return s;
}
/* 알림이 방금 이은 글씨를 덮으면 아래로 비킨다 */
function clear(b) { const T = $('toast'), t = T.getBoundingClientRect(), a = APP.getBoundingClientRect(), [x0, y0] = A_.P2S(b[0], b[1]), [x1, y1] = A_.P2S(b[2] + 4, b[3] + 4); if (x0 < t.right - a.left && x1 > t.left - a.left && y0 < t.bottom - a.top && y1 > t.top - a.top) T.classList.add('low'); }
/* 옆에 보이는 개념에 바로 */
const spot = () => { const h = here(); return h && parse(h.a) ? h : null; };
function tieHere(ss) { const h = spot(); if (h) tie(A_.s.pg, ss, h.a, h.n); }
/* 방금 쓴 글줄: 올가미로 고르지 않아도 된다 */
function fresh() { const { pg, cut } = A_.s; if (!pg || cut || HY.book.is(A_.s.st) && !pg._no && pg.kind === 'cover') return null; const L = pg.S.filter(s => s.t1 === 0 && s.k === 'p' && s.dev === M.dev), s = L[L.length - 1]; if (!s || Date.now() - s.t0 > 18e4) return null; const l = M.lines(pg).find(l => l.ss.includes(s)); if (!l || l.ss.length < 2) return null; const b = boxOf(l.ss), on = pg.S.some(q => q.k === 'l' && q.t1 === 0 && under(pg, q, l.ss).length); return b && !on ? l.ss : null; }
/* 지금 보는 낱말과 뜻을 메모지로. 붙이면서 그 개념에 이어 둔다 */
function card() { const h = spot(), k = HY.hap.now; if (!h || !k || k.t !== 'u' || !/#k:/.test(h.a)) return null; const r = h.e && h.e.isConnected && h.e.matches('tr') ? h.e : null, d = r && [...r.children].map(c => { const x = c.cloneNode(true); x.querySelectorAll('button,svg,canvas,.hy-ink').forEach(n => n.remove()); return tidy(x.textContent, 200); }).filter(x => x && x !== h.n && !h.n.includes(x)).join(', '); return d ? { h, d: tidy(d, 160) } : null; }
function stick() {
  const c = card(); if (!c) return; const { pg, V, ch } = A_.s, ar = A_.area(), t = A_.top(A_.s.st.pages.indexOf(pg)), w = 58, n = Math.ceil(c.d.length * 4.1 / (w - 8)) + 1, H = max(24, 9 + n * 6.2), y0 = max(6, (ar.t - V.y) / V.s - t + 6), y1 = (ch - ar.b - V.y) / V.s - t - H - 6, x = pg.w - w - 8; let y = y0; const hits = y => pg.S.some(s => s.t1 === 0 && s.b[2] > x && s.b[0] < x + w && s.b[3] > y && s.b[1] < y + H); while (hits(y) && y < y1) y += 4; y = max(4, min(y, pg.h - H - 4));
  const sh = A_.act(), s = M.mkStroke({ sh: sh.id, k: 't', c: '#17181A', w: 4.4, g: c.h.n + '\n' + c.d, f: SK.NOTE ? SK.NOTE[0] : '#F9E58B', P: SK.quad(x, y, x + w, y + H) }); A_.push(M.edit(pg, [s], [])); tie(pg, [s], c.h.a, c.h.n); A_.toast('메모지로 붙이고 이어 뒀어요', '무르기', () => { A_.undo(); A_.undo(); }); clear(s.b);
}
const tied = ss => ss.find(s => s.k === 'l') || null;
function untie(p, s) { A_.push(M.edit(p, [], [s])); const L = A_.s.sel ? A_.s.sel.ss.filter(q => q !== s) : []; if (L.length) A_.select(A_.s.sel.sh, L); A_.refresh(); HY.hap.look(); A_.toast('실을 풀었어요', '무르기', A_.undo); clear(boxOf(L.length ? L : [s]) || SK.boxOf(s)); }

/* 바늘: 고른 것 옆에 뜬다. 끌면 실이 따라오고, 누르면 목록 */
const NEEDLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><path d="M3.500 20.500 14 10"/><path d="M14 10c-.9-1.800-.2-4 1.700-5.500s3.900-1.500 4.700-.7.800 2.800-.7 4.700S15.800 10.900 14 10Z"/><path d="M17.300 6.800c3.600 1.300 4.200 5.200 1.600 7.600-2.300 2.100-6.200 1.200-6.900 3.700-.4 1.500.6 2.600 2 2.900"/></g></svg>';
const B = el('button', { id: 'knot', hidden: true, html: NEEDLE + '<span></span>' }), Y = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), TAG = el('div', { id: 'yarntag', hidden: true }); Y.id = 'yarn'; Y.setAttribute('aria-hidden', 'true'); Y.innerHTML = '<rect/><path class="th"/><g><path d="M0 0 14.500-14.500" stroke-width="3"/><path d="M14.500-14.500c-1.500-3 0-6.500 3-9s6.500-2.500 7.800-1.300 1.300 4.800-1.300 7.800-6.500 4-9.500 2.500Z" stroke-width="2.400"/></g>'; Y.style.display = 'none'; APP.append(B); document.body.append(Y, TAG);
const atLeft = () => HY.hap.on && P.getBoundingClientRect().left < APP.getBoundingClientRect().left - 9;
function place() {
  const { sel, cut, cw, ch } = A_.s, on = !!sel && !cut && !sel.live && sel.ss.some(s => s.k !== 'l' && s.k !== 'm'); B.hidden = !on; if (!on) return;
  const h = HY.hap.on ? here(true) : null, hk = h ? h.a : ''; if (B._of !== sel.ss || B._h !== hk) { B._of = sel.ss; B._h = hk; const t = tied(sel.ss), n = t && called(of(t)); B.lastChild.textContent = t ? n || '이어진 곳' : h ? `${tidy(h.n.replace(/\s*[(:].*$/, ''), 10)}에 잇기` : '잇기'; B.setAttribute('aria-label', t ? `${n}에 이어져 있어요. 누르면 펴거나 풀 수 있어요` : '잇기. 끌어서 합격노트나 다른 쪽에 놓거나, 눌러서 고르세요'); B._on = !!t; } const a = A_.area(), [x0, y0] = A_.P2S(sel.b[0], sel.b[1]), [x1, y1] = A_.P2S(sel.b[2], sel.b[3]), w = B.offsetWidth, X = $('sel'), t = X.offsetTop, l = X.offsetLeft;
  let lf = atLeft(), x = lf ? x0 - w - 22 : x1 + 22; if (lf && x < a.l || !lf && x > cw - w - 8) { lf = !lf; x = lf ? x0 - w - 22 : x1 + 22; } const far = x < a.l || x > cw - w - 8; x = max(a.l, min(cw - w - 8, x)); let y = max(a.t, min(ch - 44, (y0 + y1) / 2 - 17));
  if (far) y = y1 + 14 < ch - 44 && !(t > y1 && x < l + X.offsetWidth && x + w > l) ? y1 + 14 : max(a.t, y0 - 104); B.className = (far ? 'far' : lf ? 'lf' : '') + (B._on ? ' on' : ''); B.style.left = x + 'px'; B.style.top = y + 'px';
}
let aim = null; const mark = e => { if (aim === e) return; if (aim) aim.classList.remove('hy-aim'); aim = e || null; if (aim) { dress(aim.ownerDocument); aim.classList.add('hy-aim'); } };
/* 창 좌표에서 놓을 곳 찾기. 합격노트의 위아래 끝에 대면 저절로 넘어간다 */
function seek(x, y) {
  const r = P.getBoundingClientRect(); if (HY.hap.on && x > r.left && x < r.right && y > r.top && y < r.bottom) { const d = HY.hap.doc(), w = d && d.defaultView, v = y - r.top, H = r.height; if (w) { const s = v < 58 ? v - 58 : v > H - 58 ? v - H + 58 : 0; if (s) w.scrollBy(0, s * .32); } const g = onHap(x - r.left, v); mark(g && g.e); return g; }
  if (HY.link.lab) { mark(null); return HY.link.lab.at(x, y); }   // 따라 해 보기의 연습 개념
  mark(null); const a = APP.getBoundingClientRect(), { st, pg, V } = A_.s, X = x - a.left, Z = y - a.top; for (let i = 0; i < st.pages.length; i++) { const p = st.pages[i], x0 = V.x + A_.left(i) * V.s, y0 = V.y + A_.top(i) * V.s, w = p.w * V.s, h = p.h * V.s; if (p !== pg && X > x0 && X < x0 + w && Z > max(0, y0) && Z < y0 + h && Z < a.height && X < a.width) return { a: paper(st, p), n: nameOf(st, p), say: near(st, p), box: [a.left + x0, a.top + y0, w, h] }; } return null;
}
function yarn(x0, y0, x, y, g) {
  const [R, Q, G] = Y.children, f = x < x0 ? 1 : -1, ex = x + f * 20, ey = y - 20, sag = min(90, hypot(ex - x0, ey - y0) * .28); Q.setAttribute('d', `M${x0} ${y0}Q${(x0 + ex) / 2} ${(y0 + ey) / 2 + sag} ${ex} ${ey}`); G.setAttribute('transform', `translate(${x} ${y}) scale(${f} 1)`); if (g && g.box) { R.setAttribute('x', g.box[0] + 3); R.setAttribute('y', g.box[1] + 3); R.setAttribute('width', max(0, g.box[2] - 6)); R.setAttribute('height', max(0, g.box[3] - 6)); } R.style.display = g && g.box ? '' : 'none';
  TAG.hidden = !g; if (g) { const n = g.say || g.n; if (TAG.textContent !== n) TAG.textContent = n; const w = TAG.offsetWidth; TAG.style.left = max(6, min(innerWidth - w - 6, x - w / 2)) + 'px'; TAG.style.top = (y > 90 ? y - 72 : y + 34) + 'px'; }
}
B.addEventListener('pointerdown', e => {
  if (e.button) return; e.preventDefault(); e.stopPropagation(); A_.hidePop(); try { B.setPointerCapture(e.pointerId); } catch (_) { } const { sel, pg } = A_.s; if (!sel) return; const ss = sel.ss, r = B.getBoundingClientRect(), a = APP.getBoundingClientRect(), b = sel.b, lf = B.classList.contains('lf'), [sx, sy] = A_.P2S(lf ? b[0] : b[2], (b[1] + b[3]) / 2), X0 = a.left + sx, Y0 = a.top + sy, x0 = e.clientX, y0 = e.clientY; let on = false, g = null, x = x0, y = y0, raf = 0;
  const loop = () => { g = seek(x, y); yarn(X0, Y0, x, y, g); raf = requestAnimationFrame(loop); };
  const mv = q => { x = q.clientX; y = q.clientY; if (!on && hypot(x - x0, y - y0) < 7) return; if (!on) { on = true; document.body.classList.add('dragging', 'sewing'); Y.style.display = ''; loop(); } };
  const end = q => { for (const [n, f] of [['pointermove', mv], ['pointerup', end], ['pointercancel', end]]) B.removeEventListener(n, f); cancelAnimationFrame(raf); document.body.classList.remove('dragging', 'sewing'); Y.style.display = 'none'; TAG.hidden = true; mark(null); if (q.type === 'pointercancel') return; if (!on) return HY.link.lab ? 0 : tap(); if (g) tie(pg, ss, g.a, g.n); else A_.toast(HY.hap.on ? '개념이나 문제 위에 놓으면 이어져요' : '이을 곳이 옆에 없으면 바늘을 눌러 고르세요'); };
  B.addEventListener('pointermove', mv); B.addEventListener('pointerup', end); B.addEventListener('pointercancel', end);
});
B.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); tap(); } });
/* 이미 이어진 글씨의 바늘을 누르면: 펴기, 바꾸기, 풀기 */
function tap() {
  const { sel, pg } = A_.s, s = sel && tied(sel.ss); if (!sel) return; if (!s) return HY.hap.on && spot() ? tieHere(sel.ss) : menu(); const o = of(s), t = parse(o.a), li = (n, f, m) => el('button', { cls: 'li', on: { click: () => { A_.hidePop(); f(); } } }, n, m ? el('small', {}, m) : '');
  A_.pop(B, [el('h2', {}, called(o) || '이어진 곳'), el('p', {}, t ? { u: '합격노트의 개념', q: '합격노트의 문제', p: '내 종이', w: '웹 주소' }[t.t] : '읽을 수 없는 곳'), li('펴기', () => { A_.clearSel(); if (A_.s.T.back) A_.pick(A_.s.T.back); go({ ...o, s, pg }); }), li('다른 곳에 잇기', () => menu()), li('실 풀기', () => untie(pg, s))]);
}

/* 목록: 옆에 펴 둔 곳, 최근에 이은 곳, 내 종이, 찾기 */
let DX = null, DN = 0; const plain = t => String(t || '').toLowerCase().replace(/[\s.,!?'"~:;()·]/g, '');
/* 찾을 말의 목록. 설치해서 쓰는 합격노트를 옆에 편 판에서는 그 창이 들고 있는 단원에서 바로 뽑는다 (파일로 따로 두지 않는다) */
const books = async () => { if (!HY.hap.real) return (await fetch(P.dataset.src.replace(/[^/]*$/, 'idx.json'))).json(); const h = HY.hap.hn(), j = {}; if (h) for (const ex in h.COURSES) j[ex] = [...h.COURSES[ex].units.values()].map(u => [u.id, u.title, (u.keys || []).map(k => [k.k, String(k.d || '').slice(0, 60)])]); return j; };
const dict = async () => { if (DX || !HY.hap.have || HY.hap.real && !HY.hap.hn()) return DX || []; try { const j = await books(), L = []; for (const ex in j) for (const [id, n, ks] of j[ex]) { const s = HY.quiz.EX[ex] || ex; L.push({ a: `hn:u/${ex}/${id}`, n, sub: s, k: plain(n), z: 0 }); for (const [k, d] of ks) L.push({ a: `hn:u/${ex}/${id}#k:${tidy(k, 60)}`, n: tidy(k), sub: `${s}, ${n}`, k: plain(k), d: plain(d), z: 1 }); } if (L.length) DX = L; return L; } catch (e) { return []; } };
const score = (x, q) => x.k === q ? 0 : x.k.startsWith(q) ? 1 + x.z * .1 : x.k.includes(q) ? 2 + x.z * .1 : x.d && x.d.includes(q) ? 3 : 9;
const papers = q => D.stacks.filter(s => !s.gone && (!q || plain(s.title).includes(q))).sort((a, b) => b.seen - a.seen);
function menu(q0) {
  const { sel, pg, st } = A_.s; if (!sel) return; const ss = sel.ss, X = el('div', { cls: 'lkl' }), I = el('input', { type: 'text', id: 'lkq', placeholder: HY.hap.have ? '개념, 낱말, 내 종이, 웹 주소' : '내 종이 이름, 웹 주소', 'aria-label': '이을 곳 찾기', autocomplete: 'off', enterkeyhint: 'search' }); let turn = 0;
  const to = o => { A_.hidePop(); tie(pg, ss, o.a, o.n); }, row = o => el('button', { cls: 'lkr', on: { click: () => o.f ? o.f() : to(o) } }, el('b', {}, o.n), o.sub && el('small', {}, o.sub)), sheets = s => s.pages.length > 1 ? { n: s.title, sub: `${s.pages.length}쪽 가운데 고르기`, f: () => pages(s, to, () => menu(I.value)) } : { a: paper(s, s.pages[0]), n: s.title, sub: '내 종이' };
  const fill = async () => {
    const my = ++turn, raw = I.value.trim(), q = plain(raw), O = []; if (!q) {
      const h = here(), u = h && h.u && h.a.includes('#') ? { a: h.a.split('#')[0], n: h.u, sub: '옆에 펴 둔 단원' } : null; if (h) O.push({ a: h.a, n: h.n, sub: u ? '옆에 보이는 자리' : h.sub ? '옆에 펴 둔 곳' : '' }); if (u) O.push(u); for (const l of C.last) if (O.length < 6 && !O.some(o => o.a === l.a) && parse(l.a)) O.push({ ...l, n: called(l), sub: '최근에 이은 곳' });
      if (st.pages.length > 1) O.push({ ...sheets(st), n: '이 묶음의 다른 쪽' }); for (const s of papers('').filter(s => s !== st).slice(0, max(2, 7 - O.length))) O.push(sheets(s)); if (A_.ai && ss.some(s => s.k === 'p')) O.unshift({ n: '글씨를 읽어서 찾기', sub: 'Claude 가 읽고 맞는 개념을 찾아요', f: read });
    } else {
      if (/^(https?:\/\/|www\.)\S+$|^([a-z\d-]+\.)+[a-z]{2,}([/?#]\S*)?$/i.test(raw)) { const a = /^http/i.test(raw) ? raw : 'https://' + raw; if (parse(a)) O.push({ a, n: a.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60), sub: '웹 주소' }); }
      const L = (await dict()).map(x => [score(x, q), x]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].k.length - b[1].k.length).slice(0, 9); if (my !== turn) return; O.push(...L.map(x => x[1]), ...papers(q).slice(0, 5).map(sheets));
    }
    if (HY.hap.real && !HY.hap.hn()) O.push({ n: '합격노트를 옆에 펴고 찾기', sub: '단원과 낱말도 찾을 수 있어요', f: () => { HY.hap.open(); wait(() => HY.hap.hn() && P.classList.contains('up')).then(h => h && $('pop').contains(X) && fill()); } });
    X.textContent = ''; X.append(...O.map(row)); if (!O.length) X.append(el('p', {}, '맞는 곳이 없어요. 다른 낱말로 찾아 보세요'));
  };
  const read = async () => { const c = el('canvas'), I_ = ss.filter(s => s.k !== 'l'); W.inkImage(c, I_, 420, 1300); const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); I.placeholder = '글씨를 읽는 중이에요'; try { const b = await new Promise(r => c.toBlob(r, 'image/png')), { text } = await A_.ai('그림의 손글씨를 읽고, 시험 공부 노트에서 찾을 낱말 하나만 답하세요. 설명이나 따옴표 없이 낱말만.', { images: [b] }); I.value = tidy(text, 40).replace(/^["']|["'.]$/g, ''); } catch (e) { A_.toast('이번에는 읽지 못했어요. 낱말을 써서 찾아 주세요'); } I.placeholder = '개념, 낱말, 내 종이, 웹 주소'; fill(); };
  I.addEventListener('input', fill); I.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const b = X.querySelector('.lkr'); e.preventDefault(); if (I.value.trim() && b) b.click(); } if (e.key === 'Escape') A_.hidePop(); }); const t = ss.find(s => s.k === 't'); I.value = typeof q0 === 'string' ? q0 : t ? tidy(t.g, 24) : '';
  A_.pop(B, [el('h2', {}, '어디에 이을까요'), I, X]); $('pop').classList.add('wide'); fill().then(() => { if ($('pop').contains(X)) A_.pop(B, [...$('pop').childNodes]), $('pop').classList.add('wide'); }); if (matchMedia('(pointer:fine)').matches) I.focus();
}
function pages(s, to, back) {
  const L = s.pages.filter(p => p.kind !== 'cover'), G = el('div', { cls: 'pgs' }), more = n => { for (const p of L.slice(n, n + 30)) { const c = el('canvas'), r = min(1.45, p.h / p.w); G.append(el('button', { 'aria-label': nameOf(s, p), on: { click: () => to({ a: paper(s, p), n: nameOf(s, p) }) } }, el('span', { css: `width:${64}px;height:${round(64 * r)}px;overflow:hidden` }, c), el('small', {}, no(s, p) || '1쪽'))); W.thumb(c, p, 64, { night: false }); c.style.cssText = 'width:100%;height:auto'; } if (L.length > n + 30) { const m = el('button', { cls: 'li', on: { click: () => { m.remove(); more(n + 30); } } }, '더 보기'); G.append(m); } };
  more(0); A_.pop(B, [el('h2', {}, s.title), G, el('button', { cls: 'li', on: { click: back } }, '다른 곳 고르기')]); $('pop').classList.add('wide');
}

/* ── 합격노트 화면에 내 글씨 얹기 ── 개념을 펴면 거기에 이은 필기와, 그 단원을 보며 쓴 필기가 모인다 */
const NIGHT = r => `${r} :is(.hy-scrap,.hy-ink){background:#EFEEE9;border-color:transparent transparent ${INK}}${r} .hy-mine>b{color:${LIT}}${r} .hy-cram{background:none;border-color:${LIT};color:${LIT}}${r} .hy-aim{outline-color:${LIT}!important}${r} .hy-spot{animation-name:hyspotd}`;
const CSS = `tr.hy-now>*:first-child{box-shadow:inset 4px 0 0 ${INK}}.hy-mine{display:flex;gap:10px;align-items:stretch;margin:18px 0 0;padding:0 2px 6px;overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}
.hy-mine>b{flex:none;align-self:center;font-size:14px;line-height:1.35;color:${INK};max-width:3.2em}
.hy-scrap{flex:none;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;gap:8px;min-height:74px;max-width:236px;padding:10px 12px 8px;margin:0;border:1px solid #cfc9d3;border-bottom:2px dashed ${INK};border-radius:4px 4px 0 0;background:#fff;color:#3c3c42;font:500 13px/1.3 inherit;font-family:inherit;text-align:left;cursor:pointer}
.hy-scrap canvas{display:block;max-width:100%}.hy-scrap span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.un-w .hy-ink{margin:7px 0 0}.un-rg.on .cv:not(.pk) .hy-ink{visibility:hidden}body[data-un="2"] .un>.hy-mine{flex:none;margin:0;padding:10px 28px 8px;border-bottom:1px solid var(--line2)}
.hy-ink{display:block;max-width:100%;margin:2px 0 0;padding:5px 8px 4px;border:0;border-bottom:2px dashed ${INK};background:#fff;border-radius:3px 3px 0 0;cursor:pointer;text-align:left}
.hy-ink canvas{display:block;max-width:100%}.hy-scrap:active,.hy-ink:active{background:#f4eef8}.hy-scrap:focus-visible,.hy-ink:focus-visible{outline:2px solid ${INK};outline-offset:2px}
.hy-cram{flex:none;align-self:center;min-height:36px;padding:6px 11px;margin:0;border:1px solid #cfc9d3;border-radius:4px;background:#fff;color:${INK};font:600 14px/1.3 inherit;font-family:inherit;cursor:pointer}.hy-cram:active{background:#f4eef8}.hy-cram:focus-visible{outline:2px solid ${INK};outline-offset:2px}
#modal .modal-box:has(.hy-mine){max-height:calc(100vh - 28px)}body[data-navtop] #modal .modal-box:has(.hy-mine){max-height:calc(100vh - 140px)}#modal .hy-mine{margin:16px 0 0}#modal .modal-box:has(.hy-mine) .modal-act{position:sticky;bottom:-22px;z-index:1;margin:14px -22px -22px;padding:12px 22px 22px;background:var(--paper)}
.hy-col{flex-direction:column;gap:8px;padding:0;overflow:visible}.hy-col>b{align-self:flex-start;max-width:none;font-size:15px}.hy-col .hy-scrap{max-width:none;min-height:0;gap:2px;padding:8px 12px 7px}.hy-col .hy-scrap span{align-self:flex-end}.hy-col>i{font-style:normal;font-size:14px;color:inherit;opacity:.75}
.hy-aim{outline:2.5px dashed ${INK}!important;outline-offset:4px;border-radius:4px}
@keyframes hyspot{0%,45%{box-shadow:0 0 0 6px rgba(122,62,157,.2),0 0 0 7.500px ${INK}}to{box-shadow:0 0 0 6px rgba(122,62,157,0),0 0 0 7.500px rgba(122,62,157,0)}}.hy-spot{animation:hyspot 2.2s ease-out;border-radius:3px}
@media(prefers-color-scheme:dark){${NIGHT(':root:not([data-theme=light])')}}${NIGHT(':root[data-theme=dark]')}
@keyframes hyspotd{0%,45%{box-shadow:0 0 0 6px rgba(207,166,236,.16),0 0 0 7.500px ${LIT}}to{box-shadow:0 0 0 6px rgba(207,166,236,0),0 0 0 7.500px rgba(207,166,236,0)}}`;
const dress = d => { if (!d.getElementById('hy-st')) { const s = d.createElement('style'); s.id = 'hy-st'; s.textContent = CSS; d.head.append(s); } };
const lineOf = (p, ss) => { const I = new Set(ss), l = M.lines(p).filter(l => l.ss.length > 2 && l.ss.some(s => I.has(s))).sort((a, b) => a.b[1] - b.b[1])[0]; return l ? l.ss : ss.slice(0, 40); };
const inkOf = r => r.s ? under(r.pg, r.s, r.pg.S.filter(t => t.t1 === 0)) : lineOf(r.pg, r.band ? r.band.ss : r.pg.S.filter(s => s.t1 === 0 && s.k === 'p'));
/* 긴 줄은 깨알처럼 줄이지 않고 낱말 사이에서 접어 쓴다. 그림이면 조금 크게 */
function flow(c, r, H, wide, most = 3) {
  const ss = inkOf(r), b = boxOf(ss); if (!b) return; const R = r.s ? rowsOf(r.pg, r.s) : [[b[0], b[2], b[1], b[3]]]; if (!R.length) return W.inkImage(c, ss, H, wide); const hs = R.map(q => q[3] - q[2]).sort((a, b) => a - b), h = max(2.6, hs[hs.length >> 1]) + 1, k = min(H / h, 7.5);
  if (R.length < 2 && h > 14) return W.inkImage(c, ss, H * 2.6, wide); if (R.length < 2 && (b[2] - b[0] + 1) * k <= wide) return W.inkImage(c, ss, H, wide);
  const out = [], near_ = y => R.reduce((m, q, i) => abs((q[2] + q[3]) / 2 - y) < abs((R[m][2] + R[m][3]) / 2 - y) ? i : m, 0), I = R.map(() => []); for (const s of ss) I[near_(mid(s.b)[1])].push(s);
  I.forEach((L, i) => { let w = null, l = null; const Q = []; for (const s of L.sort((a, b) => a.b[0] - b.b[0])) if (w && s.b[0] - w.x1 < h * .3) { w.ss.push(s); w.x1 = max(w.x1, s.b[2]); } else Q.push(w = { ss: [s], x0: s.b[0], x1: s.b[2] }); for (const w of Q) if (!l || (w.x1 - l.x0 + 1) * k > wide) out.push(l = { x0: w.x0, x1: w.x1, y: (R[i][2] + R[i][3]) / 2, ss: w.ss.slice() }); else { l.x1 = w.x1; l.ss.push(...w.ss); } });
  const T = out.slice(0, most), step = H * 1.18, r_ = min(2, window.devicePixelRatio || 1), cw = min(wide, max(...T.map(l => (l.x1 - l.x0 + 1) * k))), ch = step * T.length; c.width = Math.ceil(cw * r_); c.height = Math.ceil(ch * r_); c.style.width = cw + 'px'; c.style.height = ch + 'px';
  const g = c.getContext('2d'); T.forEach((l, i) => { const z = min(1, wide / ((l.x1 - l.x0 + 1) * k)) * k; g.setTransform(z * r_, 0, 0, z * r_, (.5 - l.x0) * z * r_, ((i + .5) * step - l.y * z) * r_); for (const s of l.ss) K.drawStroke(g, s); });
  if (out.length > T.length) { const l = T[T.length - 1], x = min(cw - 9, (l.x1 - l.x0 + 1) * k + 3); g.setTransform(r_, 0, 0, r_, 0, 0); g.fillStyle = '#fff'; g.fillRect(x - 3, (T.length - 1) * step, cw - x + 3, step); g.fillStyle = INK; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + i * 3.6, (T.length - .5) * step + H * .16, 1.05, 0, PI * 2); g.fill(); } }
}
const day = t => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
/* 찾기: 글자로 읽지 않은 손글씨도, 이어 둔 이름이나 그때 펴 두었던 단원 이름으로 나온다 */
function found(X, q, w, skip) {
  const T = new Map((DX || []).filter(x => !x.z).map(x => [x.a, x])), L = []; if (!DX && HY.hap.have) dict().then(() => $('q').value && DX && A_.gather()); for (const r of index().A) { const u = T.get(r.a.split('#')[0]), hit = plain(r.n).includes(q) ? r.n : u && u.k.includes(q) ? u.n : ''; if (!hit) continue; const ss = inkOf(r); if (!ss.length || ss.some(s => skip.has(s))) continue; ss.forEach(s => skip.add(s)); L.push({ r, hit }); }
  L.sort((a, b) => b.r.t - a.r.t); for (const { r, hit } of L.slice(0, 40)) { const c = el('canvas'); flow(c, r, 34, w + 44, 2); X.append(el('div', { cls: 'g', css: 'grid-template-columns:1fr' }, el('button', { cls: 'tx', 'aria-label': `${hit}에 이어 둔 글씨로 가기`, on: { click: () => see(r.st, r.pg, boxOf(ss_(r))) } }, c), el('small', { css: 'grid-column:1' }, el('b', { cls: 'yn' }, hit), ` ${r.band ? '보며 쓴 글' : '이은 글'}, ${nameOf(r.st, r.pg)}, ${day(r.t)}`))); }
  return L.length;
}
const ss_ = r => { const L = inkOf(r); if (!r.band) return L; const y = min(...L.map(s => s.b[1])); return L.filter(s => s.b[1] < y + 24); };   // 길게 쓴 것은 처음 몇 줄에 맞춘다
/* 이 단원에 이은 글씨와 이 단원을 보며 쓴 글씨. 지금 펴 둔 종이에 저절로 적힌 것은 옆에 보이므로 뺀다 */
function mineOf(ex, id) {
  const cur = A_.s.pg, R = (index().U.get(ex + '/' + id) || []).filter(r => r.s || r.pg !== cur);
  for (const st of D.stacks) if (!st.gone) for (const p of st.pages) if (p !== cur && p.base && p.base.type === 'u' && p.base.id === id && !p.base.voc && p.S.some(s => s.t1 === 0 && s.k === 'p')) R.push({ st, pg: p, own: 1, spot: '', t: max(...p.S.filter(s => s.t1 === 0).map(s => s.t0)) });
  return R;
}
const keyOf = R => R.map(r => r.s ? r.s.id + of(r.s).a + rowsOf(r.pg, r.s).map(q => q.map(round)) : r.pg.id + (r.pg.ver || 0) + (r.band ? round(r.band.y0) : '')).join();
function scrap(d, r, cls, H, w, most) { const c = d.createElement('canvas'), b = d.createElement('button'); flow(c, r, H, w, most); b.type = 'button'; b.className = cls; b.append(c); b.setAttribute('aria-label', `내 필기 펴기: ${r.st.title}`); b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (A_.s.pg !== r.pg) leave(); see(r.st, r.pg, r.s ? r.s.b : r.band ? boxOf(inkOf(r)) : null); }); return b; }
/* 틀린 문제에 나온 낱말에 이어 둔 필기를 앞에 놓는다 */
const about = (r, T) => T ? (r.spot || '').slice(2).split(/[^0-9A-Za-z가-힣]+/).map(w => w.length > 2 ? w.replace(/[은는이가을를의과와도로에]$/, '') : w).filter(w => w.length > 1 && T.includes(w)).length : 0;
function strip(d, R, col, T) {   // col: 창 안에서는 옆으로 넘기지 않고 아래로 쌓는다 (셋까지)
  dress(d); const X = d.createElement('section'); X.className = 'hy-mine' + (col ? ' hy-col' : ''); X.setAttribute('aria-label', '내 필기'); if (!R.length) return X; const t = d.createElement('b'); t.textContent = '내 필기'; X.append(t);
  for (const r of R.slice().sort((a, b) => about(b, T) - about(a, T) || b.t - a.t).slice(0, col ? 3 : 14)) { const b = scrap(d, r, 'hy-scrap', col ? 27 : 30, col || 208, col ? 4 : 3), s = d.createElement('span'); s.textContent = [no(r.st, r.pg), r.st === A_.s.st ? day(r.t) : r.st.title].filter(Boolean).join(', '); b.append(s); X.append(b); } if (col && R.length > 3) { const s = d.createElement('i'); s.textContent = `${R.length - 3}곳 더 있어요. 단원 전체 보기에서 다 볼 수 있어요`; X.append(s); } return X;
}
/* 문제에서 개념을 폈을 때 뜨는 창에도 내 필기를 넣는다. 창이 낮으면 (휴대폰, 세로 아이패드) 낱말 위에 한 줄로 놓아 바로 보이게 한다 */
function pocket(d) { const m = d.getElementById('modal'), v = m && !m.hidden && m.querySelector('.cv'), g = v && v.querySelector('[data-act="cgo"]'); if (!g || v._hy) return; v._hy = 1; const R = mineOf(g.dataset.ex, g.dataset.id); if (!R.length) return; const k = v.querySelector('.cv-k'), low = k && d.documentElement.clientHeight < 640, n = HY.hap.now, X = strip(d, R, low ? 0 : max(180, v.clientWidth - 28), n && n.t === 'q' && n.q ? JSON.stringify(n.q) : ''); if (low) k.before(X); else (k || v.querySelector('h2')).after(X); }
function mirror(k) {
  const d = HY.hap.doc(); if (!d) return; pocket(d); const head = d.querySelector(HEAD), un = d.querySelector('#view .un'); if (!head || !k || k.t !== 'u' || k.voc || un && un.dataset.u !== k.id) return; const cur = A_.s.pg, key = k.ex + '/' + k.id, R = mineOf(k.ex, k.id).filter(r => !r.s || !inkOf(r).every(s => s.k === 't' && s.f && String(s.g).startsWith(r.n + '\n')));   // 거기서 붙여 온 메모지는 다시 보여 주지 않는다
  const cram = !!cur && !(cur.base && cur.base.type === 'u' && cur.base.id === k.id), none = !R.length && !cram, sig = key + '|' + cram + '|' + keyOf(R), old = d.getElementById('hy-mine'), view = d.getElementById('view');
  if (view._hy === sig && (old && old.isConnected || none)) { if (none || old.previousElementSibling === head) return; } if (old) old.remove(); d.querySelectorAll('.hy-ink').forEach(n => n.remove()); view._hy = sig; if (none) return;
  const X = strip(d, R); X.id = 'hy-mine'; if (cram) { const b = d.createElement('button'); b.type = 'button'; b.className = 'hy-cram'; b.textContent = '외우는 종이'; b.title = '이 단원의 낱말을 가리고 손으로 써 보는 종이'; b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); leave(); HY.hap.sheet(); }); X.append(b); } head.after(X);
  for (const r of R) if (r.s && r.spot) { const e = spotEl(d, r.spot); if (e) (e.matches('h2') ? n => e.after(n) : e.matches('tr') ? n => e.lastElementChild.append(n) : n => e.append(n))(scrap(d, r, 'hy-ink', 24, 230)); }
}
/* 틀린 문제에서 개념으로. 합격노트에서 풀던 중이면 그 위에 얹어 보여 준다 */
async function idea(q) { const h = await ready(); if (!h) return; const u = await wait(() => h.COURSES[q.exam] && h.BANK.ready && h.BANK.all.get(q.id) && (h.unitFor(h.BANK.all.get(q.id)) || 'x'), 5000); if (!u || u === 'x') return A_.toast('이 문제에 맞는 단원을 찾지 못했어요'); HY.hap.stay(A_.s.st); HY.hap.press({ act: 'cview', q: q.id }); }

/* ── 밖으로 나갈 때 ── PDF 에서는 진짜 링크가 된다: 개념과 웹은 주소로, 함께 나간 쪽은 문서 안 자리로 */
function pdf(p, q, Path, rgb) { const R = rowsOf(p, q); if (!R.length) return ''; const c = rgb(col(HY.paper.dark(p))), [x, y] = knot(R, p.w), a = new Path(), b = new Path(), t = new Path(); seam(a, R); dot(b, x, y); tail(t, x, y); return `q ${c} RG ${c} rg .42 w 0 J [1.7 1.05] 0 d\n${a.s}S\n[] 0 d\n${b.s}f\n.34 w 1 J\n${t.s}S Q\n`; }
const areas = p => { const on = new Set(HY.out.shown(p).map(s => s.id)); return live(p).filter(q => on.has(q.sh)).flatMap(q => { const R = rowsOf(p, q), to = parse(of(q).a); return to ? R.map((r, i) => ({ to, b: [r[0] - 1, r[2] - 1, r[1] + (i === R.length - 1 ? 4 : 1), r[3] + 2.6] })) : []; }).concat(cal(p).filter(d => d.to).map(d => ({ to: { t: 'p', st: d.to.st.src || d.to.st.id, pg: d.to.pg.src || d.to.pg.id }, b: d.n }))); };   // 달력의 날짜도 보낸 PDF에서 그날 쪽으로 넘어간다
const href = t => t.t === 'w' ? new URL(t.url).href.replace(/[()\\]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase()) : t.t === 'u' ? HOME + '#study/' + t.id : t.t === 'q' ? HOME : '';
class Svg { constructor() { this.d = ''; } moveTo(x, y) { this.d += `M${+x.toFixed(2)} ${+y.toFixed(2)}`; } lineTo(x, y) { this.d += `L${+x.toFixed(2)} ${+y.toFixed(2)}`; } quadraticCurveTo(a, b, x, y) { this.d += `Q${[a, b, x, y].map(v => +v.toFixed(2)).join(' ')}`; } arc(x, y, r) { this.d += `a${r} ${r} 0 1 1 ${-2 * r} 0a${r} ${r} 0 1 1 ${2 * r} 0z`; } }
function svg(p, s, dk) { const R = rowsOf(p, s); if (!R.length) return ''; const c = col(dk), [x, y] = knot(R, p.w), a = new Svg(), b = new Svg(), t = new Svg(); seam(a, R); dot(b, x, y); tail(t, x, y); return `<path d="${a.d}" stroke="${c}" stroke-width=".42" stroke-linecap="butt" stroke-dasharray="1.7 1.05"/><path d="${b.d}" fill="${c}"/><path d="${t.d}" stroke="${c}" stroke-width=".34"/>`; }

/* 나눠 쓰는 판에서는 종이마다 주소가 있다 (#p/묶음/쪽). 캐드, 스케치업, 일정, 카톡 어디에 붙여도 그 종이가 펴진다 */
const own = () => !!document.querySelector('meta[name^="hy:"]'), url = (st, p) => `${location.origin}${location.pathname}#p/${encodeURIComponent(st.src || st.id)}/${encodeURIComponent(p.src || p.id)}`;
async function knock() { const m = /^#p\/([^/]+)\/([^/]+)$/.exec(location.hash); if (!m) return; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } const t = { st: decodeURIComponent(m[1]), pg: decodeURIComponent(m[2]) }; await wait(() => HY.ready); const f = await wait(() => find(t), 12000); if (f) { leave(); see(f.st, f.pg); } else A_.toast('그 종이가 이 기기에 없어요' + (HY.gd ? '. 같은 아이디로 들어왔는지 봐 주세요' : '')); }
addEventListener('hashchange', knock); knock();

HY.link = { found, INK, C, parse, of, good, draw, join, loose, cuts, ends, hit, go, saw, margin, tied, untie, tie, menu, tap, back: ret, mirror, idea, pdf, areas, svg, href, get far() { return TR.length; }, find, bands, index, into, here, spot, tieHere, fresh, card, stick, place, cutTrail, own, url, rows: rowsOf, get trail() { return C.trail; }, set trail(v) { C.trail = v; save(); A_.req(); } };
})();
