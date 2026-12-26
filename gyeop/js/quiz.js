/* quiz.js — 합격노트와 주고받기
   받기: 합격노트의 '기록 백업'(틀린 문제) 또는 문제 JSON → 문제 하나가 종이 한 장
   풀기: 번호 위에 ○ 맞음 · / 틀림 · △ 헷갈림 을 그으면 채점. 푼 시간은 획에 남은 시각에서 센다
   돌려보내기: 합격노트가 지금 그대로 읽는 백업 모양(v 1)으로. 복습 날짜 규칙은 합격노트 applyNote 와 같다 */
(function () {
'use strict';
const HY = window.HY, { min, max, abs, hypot, atan2, PI, round, ceil } = Math, DAY = 864e5, FONT = () => HY.view.FONT;
const ABC = new Set(['rc', 'toeic']), NEG = /(옳지 않은|않은 것|않는 것|아닌 것|거리가 먼|틀린 것|해당하지 않는|적절하지 않은|옳지 않게)/g;
const EX = { arch: '건축기사 필기', archp: '건축기사 실기', history: '한국사', comp: '컴활 필기', ncs: 'NCS', rc: '토익 RC', toeic: '토익 단어' }, OPEN = new Set(['archp']), CIRC = '①②③④⑤';
const NO = [22, 24], SM = 150;                            // 문제 번호 한가운데 (종이 mm). 나란히 놓고 풀 때는 폭 150mm 종이라 반쪽 화면에서도 글자가 크다
const no = b => b && b.w ? [15, 19] : NO;

/* ── 문제은행: 합격노트에 든 문제를 오늘 판으로 복사해 둔 것. 처음 쓸 때만 읽는다 ── */
let bankP = null; const bank = async () => HY.hap && HY.hap.real ? (HY.hap.hn() || { BANK: { all: new Map() } }).BANK.all : bankP = bankP || Promise.all(['arch', 'archp', 'history', 'comp', 'ncs'].map(f => fetch('hap/data/' + f + '.json').then(r => r.ok ? r.json() : []).catch(() => []))).then(L => { const m = new Map(); L.forEach(a => (Array.isArray(a) ? a : a.questions || []).forEach(q => m.set(q.id, q))); return m; });
const KEEP = ['id', 'exam', 'subject', 'topic', 'stem', 'passage', 'choices', 'answer', 'explanation', 'fig', 'kind', 'blanks', 'model', 'points'];
const slim = q => { const o = {}; for (const k of KEEP) if (q[k] !== undefined) o[k] = q[k]; return o; };
const isHap = j => !!j && typeof j === 'object' && (j.v === 1 && j.q && typeof j.q === 'object' || (Array.isArray(j) ? j : j.questions || []).some(q => q && q.stem && q.subject));
/* → { items: [{q, st}], miss, kind } */
async function read(j) {
  if (j.v === 1 && j.q) {
    const B = await bank(), own = new Map(); for (const k in j.bankQ || {}) for (const q of j.bankQ[k] || []) if (q && q.id && q.stem) own.set(String(q.id), q); const items = []; let miss = 0;
    for (const ex in j.q) for (const id in j.q[ex]) { const st = j.q[ex][id]; if (!st || st.box == null || st.done) continue; const q = own.get(id) || B.get(id); if (!q) { miss++; continue; } items.push({ q: slim({ ...q, exam: q.exam || ex }), st }); }
    items.sort((a, b) => (a.st.due || 0) - (b.st.due || 0)); return { items, miss, kind: 'back' };
  }
  const L = (Array.isArray(j) ? j : j.questions).filter(q => q && q.stem && q.id); return { items: L.map(q => ({ q: slim({ ...q, exam: q.exam || j.exam || 'arch' }), st: null })), miss: 0, kind: 'bank' };
}

/* ── 문제 한 장 짜기 ── */
const C = document.createElement('canvas').getContext('2d'), lay = new WeakMap(), pics = new Map();
function fold(t, w, font) { C.font = font; const out = []; for (const para of String(t).split('\n')) { let l = ''; for (const tok of para.match(/\s+|[^\s]+/g) || ['']) { if (C.measureText(l + tok).width <= w) { l += tok; continue; } if (!tok.trim()) continue; if (l.trim() && C.measureText(tok).width <= w) { out.push(l.trimEnd()); l = tok; continue; } for (const ch of tok) { if (C.measureText(l + ch).width > w && l) { out.push(l.trimEnd()); l = ''; } l += ch; } } out.push(l.trimEnd()); } return out; }
const F = (z, w = 400) => `${w} ${z}px ${FONT()}`;
function layout(b) {
  if (lay.has(b)) return lay.get(b); const q = b.q, O = [], ch = [], X = b.w ? 28 : 34, W = b.w ? b.w - 38 : 160; let y = b.w ? 19 : 24, at = 0;
  const say = (t, x, w, z, wt = 400, col = '#17181A', lh = 1.56) => { for (const l of fold(t, w, F(z, wt))) { O.push(['t', l, x, y + z * .36, z, wt, col]); y += z * lh; } };
  O.push(['t', [EX[q.exam] || q.exam, q.subject, q.topic].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', '), b.w ? 10 : 14, b.w ? 9 : 12.5, 3.3, 500, '#6B6C69']);
  O.push(['n', String(b.n)]); const o0 = O.length; say(q.stem + (q.points && OPEN.has(q.exam) ? `  (${q.points}점)` : ''), X, W, 5, 600);
  C.font = F(5, 600); for (const o of O.slice(o0)) for (const m of o[1].matchAll(NEG)) { const x = o[2] + C.measureText(o[1].slice(0, m.index)).width; O.push(['l', x, o[3] + 1.35, x + C.measureText(m[0]).width, o[3] + 1.35, '#17181A', .36]); }   // 옳지 않은 것을 묻는 문제
  if (q.passage) { y += 2; const y0 = y - 2; y += 3; say(q.passage, X + 4, W - 8, 4.3, 400, '#17181A', 1.6); O.push(['r', X, y0, W, y - y0]); y += 5; }
  for (const f of q.fig || []) {
    y += 2; if (f.title) say(f.title, X, W, 3.7, 600, '#4A4B48');
    if (f.t === 'grid' || f.t === 'sheet') {
      const R = (f.rows || []).map(r => r.map(String)), H = f.t === 'sheet' ? null : f.head, n = max(1, ...R.map(r => r.length), H ? H.length : 0), all = H ? [H.map(String), ...R] : R, z = 3.7, cw = []; for (let i = 0; i < n; i++) { let m = 0; all.forEach((r, k) => { C.font = F(z, H && !k ? 600 : 400); m = max(m, C.measureText(r[i] || '').width); }); cw.push(m + 5); } let tot = cw.reduce((a, c) => a + c, 0); if (tot > W) { cw.forEach((c, i) => cw[i] = c * W / tot); tot = W; }
      if (f.t === 'sheet') { const c0 = (f.c0 || 'A').charCodeAt(0); let x = X + 7; for (let i = 0; i < n; i++) { O.push(['t', String.fromCharCode(c0 + i), x + cw[i] / 2 - 1, y + 1.5, 3, 500, '#6B6C69']); x += cw[i]; } y += 4; }
      const x0 = f.t === 'sheet' ? X + 7 : X; all.forEach((r, k) => { const ls = cw.map((c, i) => fold(r[i] || '', c - 4, F(z, H && !k ? 600 : 400))), h = max(...ls.map(l => l.length)) * z * 1.42 + 2.6; if (H && !k) O.push(['f', x0, y - 2, tot, h, '#F1F1ED']); let x = x0; cw.forEach((c, i) => { ls[i].forEach((t, m) => O.push(['t', t, x + 2, y - 2 + 1.5 + z * .92 + m * z * 1.42, z, H && !k ? 600 : 400, '#17181A'])); x += c; }); O.push(['l', x0, y - 2 + h, x0 + tot, y - 2 + h]); if (f.t === 'sheet') O.push(['t', String((f.r0 || 1) + k), X + 1, y + 2.6, 3, 500, '#6B6C69']); y += h; }); const top = y - 2; void top; y += 4;
    } else if (f.t === 'code') { const y0 = y - 2; y += 3; say(f.x, X + 4, W - 8, 3.7, 400, '#17181A', 1.5); O.push(['r', X, y0, W, y - y0]); y += 5; }
    else { const g = HY.fig(f); if (g) { let k = .36; if (g.w * k > W) k = W / g.w; const key = b.q.id + '/' + y; if (!pics.has(key)) { const im = new Image(); pics.set(key, { im, ok: false }); im.onload = () => { pics.get(key).ok = true; HY.quiz.onpic && HY.quiz.onpic(); }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(g.svg); } O.push(['p', key, X, y - 2, g.w * k, g.h * k]); y += g.h * k + 2; } }
    if (f.cap) say(f.cap, X, W, 3.4, 400, '#6B6C69');
  }
  if (q.choices) { y += 3; at = y; const z = 4.7, abc = ABC.has(q.exam); C.font = F(z); const two = q.choices.every(c => C.measureText(String(c)).width < W / 2 - 12); let yy = y; q.choices.forEach((c, i) => { const col = two && i % 2, x = X + (col ? W / 2 : 0); if (two && col) y = yy; else yy = y; ch.push([i + 1, x + (abc ? 3.1 : z * .47), y]); O.push(['t', abc ? `(${'ABCDE'[i]})` : CIRC[i] || i + 1, x, y + z * .36, z, 500, '#17181A']); say(c, x + (abc ? 8.6 : 7), (two ? W / 2 : W) - 9, z); y += 1.6; }); }
  if (q.blanks) { y += 4; at = at || y; q.blanks.forEach(a => { const z = 4.4; C.font = F(z); const w = C.measureText(a.label).width; O.push(['t', a.label, X, y + 2, z, 500, '#17181A'], ['l', X + w + 4, y + 3.4, X + w + 54, y + 3.4], ['t', a.unit || '', X + w + 57, y + 2, z, 400, '#17181A']); y += 10; }); }
  const L = { O, ch, at: at || y - 6, y: max(y + 2, b.w ? 36 : 60) }; lay.set(b, L); return L;
}
const height = b => b.w ? max(212, ceil((layout(b).y + 130) / 10) * 10) : max(297, ceil((layout(b).y + 150) / 10) * 10);
function draw(g, pg, b) {
  const L = layout(b); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.beginPath(); for (let y = ceil(L.y / 5) * 5 + 5; y < pg.h - 4; y += 5) for (let x = 5; x < pg.w; x += 5) g.rect(x - .17, y - .17, .34, .34); g.fillStyle = 'rgba(40,60,80,.24)'; g.fill();
  for (const o of L.O) { const k = o[0]; if (k === 't') { g.font = F(o[4], o[5]); g.fillStyle = o[6]; g.fillText(o[1], o[2], o[3]); } else if (k === 'n') { g.font = F(String(o[1]).length > 2 ? 6.6 : 9, 800); g.fillStyle = '#17181A'; g.textAlign = 'center'; g.fillText(o[1], no(b)[0], no(b)[1] + 3.2); g.textAlign = 'left'; } else if (k === 'l') { g.strokeStyle = o[5] || '#A9AAA5'; g.lineWidth = o[6] || .25; g.beginPath(); g.moveTo(o[1], o[2]); g.lineTo(o[3], o[4]); g.stroke(); } else if (k === 'r') { g.strokeStyle = '#8A8B87'; g.lineWidth = .3; g.strokeRect(o[1], o[2], o[3], o[4]); } else if (k === 'f') { g.fillStyle = o[5]; g.fillRect(o[1], o[2], o[3], o[4]); } else if (k === 'p') { const p = pics.get(o[1]); if (p && p.ok) g.drawImage(p.im, o[2], o[3], o[4], o[5]); } }
  g.font = F(2.8); g.fillStyle = '#8A8B87'; g.fillText(`합격노트 ${b.q.id}`, b.w ? 10 : 14, pg.h - 7);
}

/* 보기 번호를 부르는 말: 토익은 A B C D */
const named = (q, n) => ABC.has(q.exam) ? 'ABCDE'[n - 1] || n : n + '번';

/* ── 번호 위에 그은 채점 표시 ── */
function mark(s, at = NO) {
  const b = s.b, w = b[2] - b[0], h = b[3] - b[1], z = max(w, h), P = s.P, n = P.length, [cx, cy] = at; if (s.k !== 'p' || z < 8 || z > 62 || b[0] > cx + 3 || b[2] < cx - 3 || b[1] > cy + 3 || b[3] < cy - 3) return null;
  const end = hypot(P[0] - P[n - 3], P[1] - P[n - 2]), len = HY.ink.lengthOf(P);
  if (end / len > .92) { const a = abs(atan2(P[n - 2] - P[1], P[n - 3] - P[0])) * 180 / PI, t = a > 90 ? 180 - a : a, d = HY.ink.segDist(cx, cy, P[0], P[1], P[n - 3], P[n - 2]); return t > 18 && t < 80 && d < 5 ? 'x' : null; }
  if (end > z * .45 || len < z * 2 || min(w, h) < z * .45) return null; const V = []; for (let i = 0; i < n; i += 3) V.push(P[i], P[i + 1]); if (!HY.ink.inPoly(cx, cy, V)) return null;
  const q = HY.ink.simplify(P, z * .13, 1e9), m = q.length; let c = m / 3 - 1; const a = atan2(q[4] - q[1], q[3] - q[0]) - atan2(q[m - 2] - q[m - 5], q[m - 3] - q[m - 6]); if (abs(atan2(Math.sin(a), Math.cos(a))) < .55) c--; return c <= 3 ? 'd' : 'o'; // 변 가운데서 시작한 세모도 세모
}
const sheetOk = (pg, id) => { const s = pg.sheets.find(q => q.id === id); return s && !s.gone && s.type !== 'ai'; };
/* → [{t, ok, un, ms, s}] 오래된 것부터 */
function attempts(pg) {
  if (!pg.base || pg.base.type !== 'q') return []; if (pg._at && pg._at.v === pg.ver) return pg._at.a; const L = pg.S.filter(s => s.t1 === 0 && sheetOk(pg, s.sh)).sort((a, b) => a.t0 - b.t0), out = [], last = {};
  for (const s of L) { const m = mark(s, no(pg.base)); if (!m) continue; let ms = 0, p = null; for (const q of L) { if (q.sh !== s.sh || q.t0 > s.t0 || q.t0 <= (last[s.sh] || 0)) continue; ms += q.du; if (p && q.t0 - p < 6e4) ms += max(0, q.t0 - p); p = q.t0 + q.du; } last[s.sh] = s.t0; out.push({ t: s.t0, ok: m !== 'x', un: m === 'd', ms, s, sh: s.sh }); }
  pg._at = { v: pg.ver, a: out }; return out;
}
const now_ = pg => { const a = attempts(pg); return a.length ? a[a.length - 1] : null; };
/* 다시 푸는 중이면(채점한 장은 걷혔고 그 위에 새 장이 있다) 지난 점수를 지금 점수처럼 보이지 않는다 */
const cur = pg => { const a = now_(pg), q = a && pg.sheets.find(s => s.id === a.sh); return q && q.off && pg.sheets.some(s => !s.gone && !s.off && s.type !== 'ai' && s.z > q.z) ? null : a; };

/* 채점 표시를 획으로. t 는 채점한 때: 합격노트와 같은 때를 적어 두 번 세지 않는다 */
function stamp(k, sh, t = Date.now(), at = NO, z = 1) {
  const [x, y] = at, P = []; if (k === 'x') P.push(x + 10, y - 10, .4, x + 4, y - 3.5, .5, x - 3, y + 4, .5, x - 9, y + 10, .35); else if (k === 'o') for (let i = 0; i <= 34; i++) { const a = -2 + i / 34 * 6.6, r = 9.5 + i * .02; P.push(x + r * Math.cos(a), y + r * Math.sin(a), .45); } else for (const [u, v] of [[0, -10.5], [-10, 7.5], [10, 7.5], [.4, -10]]) P.push(x + u, y + v, .45);
  if (z !== 1) for (let i = 0; i < P.length; i += 3) { P[i] = x + (P[i] - x) * z; P[i + 1] = y + (P[i + 1] - y) * z; }   // 폭이 좁은 문제 종이에서는 작게: 머리글과 위 막대에 걸리지 않게
  return HY.store.mkStroke({ sh, k: 'p', c: '#CF2A1E', w: .75, P, g: { o: undefined, d: 'R', x: 'L' }[k], du: 260, t0: t });
}
/* 보기 번호에 친 동그라미(또는 V)면 그 번호. 빗금이나 X 는 '이건 아니다'일 때가 많아 고른 것으로 치지 않는다 */
function chosen(b, s) {
  if (s.k !== 'p' || !b.q.choices) return 0; const B = s.b, w = B[2] - B[0], h = B[3] - B[1], z = max(w, h), P = s.P, n = P.length, L = layout(b).ch; if (z < 3 || z > 26) return 0;
  const hit = f => { const a = L.filter(f); return a.length === 1 ? a[0][0] : 0; }; if (s.g === 'E' || s.g === 'R') return hit(c => c[1] > B[0] && c[1] < B[2] && c[2] > B[1] && c[2] < B[3]);
  const gap = hypot(P[0] - P[n - 3], P[1] - P[n - 2]), len = HY.ink.lengthOf(P); if (gap < max(2.4, z * .5) && len > z * 1.9 && min(w, h) > z * .35) { const V = []; for (let i = 0; i < n; i += 3) V.push(P[i], P[i + 1]); return hit(c => HY.ink.inPoly(c[1], c[2], V)); }
  const q = HY.ink.simplify(P, z * .16, 1e9); if (q.length === 9 && q[4] > q[1] + z * .12 && q[4] > q[7] + z * .4 && q[6] > q[3] && q[3] >= q[0] - z * .1) return hit(c => hypot(c[1] - q[3], c[2] - q[4]) < 5.5 || c[1] > B[0] && c[1] < B[2] && c[2] > B[1] && c[2] < B[3]);
  return 0;
}

/* ── 개념 단원 종이: 왼쪽에 열쇠말만 찍혀 있고 오른쪽은 빈칸. 떠올려 쓴 다음 뜻을 비춰 견준다 ── */
function unit(u, ex, h) {
  const day = u.day && typeof u.day === 'object' ? u.day.n : u.day, ord = h && h.STUDY.order ? h.STUDY.order.indexOf(u.id) : 0, t = s => String(s || '').replace(/\*\*|==|__/g, '').trim();
  return { type: 'u', id: u.id, ex, w: SM, o: max(0, ord), sub: [EX[ex] || ex, day ? day + '일차' : t(u.era)].filter(Boolean).join(', '), title: t(u.title), keys: (u.keys || []).slice(0, 30).map(k => ({ k: t(k.k), d: t(k.d) })) };
}
/* 단어 쓰기 종이: 왼쪽 단어, 오른쪽은 따라 쓰는 칸. 뜻은 그 단어를 맞히거나 틀린 다음에 나온다 */
const words = (L, o) => ({ type: 'u', voc: 1, w: SM, o: 0, ...o, keys: L.map(q => ({ id: q.id, k: q.v ? q.v.w : q.stem, d: q.v ? q.v.ko : '' })) });
function layU(b) {
  if (b.voc && !lay.has(b)) { let y = 26; const R = b.keys.map(k => { const K = fold(k.k, 38, F(4.7, 700)), D = fold(k.d, 38, F(3.3, 500)), h = max(15, K.length * 6 + D.length * 4.500 + 4), r = { K, D, y, h }; y += h; return r; }); lay.set(b, { T: [b.title], R, top: 26, y, h: ceil(max(212, y + 14)) }); }
  if (lay.has(b)) return lay.get(b); let y = 26; const T = fold(b.title, b.w - 20, F(6.2, 700)); y += (T.length - 1) * 8; const top = y, R = b.keys.map(k => { const K = fold(k.k, 38, F(4.5, 700)), D = fold(k.d, 86, F(3.3, 500)), h = max(16, K.length * 6.2 + 4) + 3 + D.length * 4.7, r = { K, D, y, h }; y += h; return r; });
  const L = { T, R, top, y, h: max(212, ceil(y + 26)) }; lay.set(b, L); return L;
}
function drawUnit(g, pg, b) {
  const L = layU(b), W = pg.w, ink = '#17181A'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.font = F(3.3, 500); g.fillStyle = '#6B6C69'; g.fillText(b.sub, 10, 9); g.font = F(6.2, 700); g.fillStyle = ink; L.T.forEach((t, i) => g.fillText(t, 10, 17.5 + i * 8));
  g.beginPath(); for (let y = L.top + 5; y < pg.h - 4; y += 5) for (let x = 55; x < W - 4; x += 5) g.rect(x - .17, y - .17, .34, .34); g.fillStyle = 'rgba(40,60,80,.24)'; g.fill();
  g.strokeStyle = '#17181A'; g.lineWidth = .3; g.beginPath(); g.moveTo(10, L.top - 3); g.lineTo(W - 8, L.top - 3); g.moveTo(10, L.y); g.lineTo(W - 8, L.y); g.moveTo(51, L.top - 3); g.lineTo(51, L.y); g.stroke(); g.strokeStyle = '#B9BAB5'; g.lineWidth = .2; g.beginPath(); L.R.slice(1).forEach(r => { g.moveTo(10, r.y - 2); g.lineTo(W - 8, r.y - 2); }); g.stroke();
  if (b.voc) {
    L.R.forEach((r, i) => { const k = b.keys[i], on = pg._show === undefined ? k.g : pg._show; if (pg._now === i) { g.fillStyle = ink; g.fillRect(0, r.y - 2, 1.5, r.h); } g.fillStyle = 'rgba(40,60,80,.16)'; g.fillRect(55, r.y + r.h - 6.4, W - 63, .16); g.font = F(4.7, 700); g.fillStyle = ink; r.K.forEach((t, n) => g.fillText(t, 10, r.y + 4.6 + n * 6)); if (on) { g.font = F(3.3, 500); g.fillStyle = '#4A4B48'; r.D.forEach((t, n) => g.fillText(t, 10, r.y + r.K.length * 6 + 3 + n * 4.5)); }
      if (k.g) { const x = 5.6, y = r.y + 3; g.lineWidth = .55; g.strokeStyle = k.g === 1 ? '#1B6B57' : '#C5261F'; g.beginPath(); if (k.g === 1) g.arc(x, y, 1.7, 0, 7); else if (k.g === 2) { g.moveTo(x, y - 1.9); g.lineTo(x + 1.9, y + 1.500); g.lineTo(x - 1.9, y + 1.5); g.closePath(); } else { g.moveTo(x + 1.7, y - 1.9); g.lineTo(x - 1.7, y + 1.9); } g.stroke(); } }); return;
  }
  for (const r of L.R) { g.font = F(4.5, 700); g.fillStyle = ink; r.K.forEach((t, i) => g.fillText(t, 10, r.y + 4.4 + i * 6.2)); if (pg._show) { const h = r.D.length * 4.7, y = r.y + r.h - h - 3; g.fillStyle = 'rgba(255,255,255,.82)'; g.fillRect(52, y - 1, W - 60, h + 1.4); g.font = F(3.3, 500); g.fillStyle = '#1B6B57'; r.D.forEach((t, i) => g.fillText(t, 54, y + 3 + i * 4.7)); } }
  g.font = F(3.3, 500); g.fillStyle = '#6B6C69'; g.fillText('한 줄로 줄이면', 10, L.y + 6);
}

/* ── 합격노트로 돌려보내기 ── */
const IV = [1, 3, 7];
function note(st, ok, un, t) { const on = st.box != null && !st.done; if (!ok) { st.box = 0; st.done = 0; st.due = t + DAY; st.wr = (st.wr || 0) + 1; st.lw = t; return; } if (un) { if (on) st.due = t + DAY; else { st.box = 0; st.done = 0; st.due = t + DAY; } return; } if (on) { st.box += 1; if (st.box >= 3) { st.done = 1; st.dt = t; } else st.due = t + IV[st.box] * DAY; } }
/* 그 장에서 a 와 b 사이에 마지막으로 동그라미 친 번호 */
const picked = (p, sh, a, b) => { let n = 0; for (const s of p.S) if (s.sh === sh && s.t1 === 0 && s.t0 > a && s.t0 < b) n = chosen(p.base, s) || n; return n; };
function back(pages, own) {
  const q = {}; let n = 0;
  for (const pg of pages) { const A = attempts(pg); if (!A.length) continue; const b = pg.base, had = b.st, st = had ? JSON.parse(JSON.stringify(had)) : { a: [] }; st.a = st.a || []; let k = 0; for (const a of A) { if (own && a.s.seed || st.a.some(x => x[0] === a.t) || st.a.length > 11 && a.t < st.a[0][0]) continue; st.a.push([a.t, picked(pg, a.sh, max(0, ...A.filter(x => x.sh === a.sh && x.t < a.t).map(x => x.t)), a.t), a.ok ? 1 : 0, a.un ? 1 : 0, round(a.ms)]); note(st, a.ok, a.un, a.t); if (had) st.m = max(st.m || 0, a.t); k++; } if (!k) continue; if (!had) st.m = 1; st.a.sort((x, y) => x[0] - y[0]); st.a = st.a.slice(-12); (q[b.q.exam] = q[b.q.exam] || {})[b.q.id] = st; n++; } // 백업 없이 받은 문제는 m 을 낮춰, 합격노트에 이미 있는 메모와 복습 날짜를 덮지 않는다
  return { n, j: { v: 1, q, sessions: {}, banks: [], bankQ: {}, from: 'hy note', exportedAt: new Date().toISOString() } };
}
const answer = q => { const o = []; if (q.choices && q.answer) o.push(`답 ${CIRC[q.answer - 1] || q.answer} ${q.choices[q.answer - 1] || ''}`); if (q.blanks) o.push(q.blanks.map(a => `${a.label} ${(+a.a).toLocaleString('ko-KR')}${a.unit || ''}`).join(', ')); if (q.model) o.push('모범 답안: ' + q.model); if (q.explanation) o.push(q.explanation); return o.join('\n\n'); };
/* 그림이 든 문제는 그림이 다 읽힌 뒤에 조각을 낸다 */
const ready = b => Promise.all(layout(b).O.filter(o => o[0] === 'p').map(o => { const p = pics.get(o[1]); return !p || p.ok ? 0 : new Promise(r => { p.im.addEventListener('load', r, { once: true }); p.im.addEventListener('error', r, { once: true }); setTimeout(r, 3000); }); }));
HY.quiz = { picked, named, ready, endOf: b => layout(b).y, words, rowOf: (b, i) => layU(b).R[i], EX, NO, SM, no, stamp: (k, sh, t, b) => stamp(k, sh, t, no(b), b && b.w ? .78 : 1), chosen, unit, unitH: b => layU(b).h, drawUnit, fresh: b => lay.delete(b), isHap, read, bank, height, draw, layout, attempts, now: now_, cur, back, answer, slim, clear() { /* 글꼴이 바뀌면 다시 짠다 */ HY.store.D.stacks.forEach(s => s.pages.forEach(p => p.base && (p.base.type === 'q' || p.base.type === 'u') && lay.delete(p.base))); } };
})();
