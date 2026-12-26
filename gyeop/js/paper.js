/* paper.js — 종이
   종이 한 장의 무늬는 이름 하나로 정해진다:  <종류>[:<값>][~<종이색>]   예) grid:7~cream, scale:200, day:20261225
   화면, PDF, SVG가 모두 여기 적힌 같은 선과 글을 쓴다. 단위는 mm */
(function () {
'use strict';
const HY = window.HY = window.HY || {}, { max, min, round, floor, ceil, abs, tan, cos, sin, PI } = Math;
const COLOR = { white: ['흰 종이', '#FFFFFF'], cream: ['미색', '#FAF4E4'], gray: ['연회색', '#ECEDEA'], sky: ['하늘색', '#E8F0F6'], pink: ['연분홍', '#FAECE7'], mint: ['연두', '#EAF3EC'], lilac: ['연보라', '#F0ECF7'], trace: ['노란 트레이싱지', '#F9EEB8'], kraft: ['크라프트', '#D6BC95'], black: ['검은 종이', '#26282B'] };
/* 선과 글의 색: 옅은 모눈 a, 줄 b, 점 c, 칸 테두리 d, 칸 안 선 e, 붉은 줄 r, 글 t, 작은 글 u */
const INK = { a: [60, 110, 150, .17], b: [40, 90, 140, .28], c: [40, 60, 80, .24], s: [60, 110, 150, .3], v: [60, 110, 150, .075], d: [46, 62, 78, .66], e: [46, 62, 78, .3], r: [176, 58, 44, .42], t: [38, 48, 58, .88], u: [46, 58, 70, .66] };
const LIT = { a: [170, 200, 225, .17], b: [175, 205, 230, .28], c: [205, 220, 232, .32], s: [170, 200, 225, .28], v: [170, 200, 225, .08], d: [226, 232, 238, .62], e: [226, 232, 238, .28], r: [255, 146, 124, .5], t: [242, 244, 246, .9], u: [226, 232, 238, .66] };
const D0 = ['일', '월', '화', '수', '목', '금', '토'], p2 = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}`, day = s => { const m = /^(\d{4})(\d\d)(\d\d)?$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +(m[3] || 1)) : new Date(); };
const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), mon = d => add(d, -((d.getDay() + 6) % 7));

/* ── 그리는 도구 ── */
function kit(w, h, bk) {
  const I = [], m = round(min(w, h, 230) * .057), o = {
    w, h, bk, m, W: w - 2 * m, I,
    l(c, t, ...p) { I.push({ k: 'l', c, w: t, p }); return o; }, dash(c, t, d, ...p) { I.push({ k: 'l', c, w: t, p, d }); return o; },
    f(c, ...p) { I.push({ k: 'f', c, p }); return o; }, t(x, y, z, s, c = 'u', a = 'l', b) { I.push({ k: 't', c, x, y, z, s: String(s), a, b }); return o; },
    hs(c, t, x0, x1, y0, y1, g, q) { const p = []; for (let y = y0; y <= y1 + .01; y += g) p.push(x0, y, x1, y); if (p.length) I.push({ k: 'l', c, w: t, p, q }); return o; },
    vs(c, t, x0, x1, y0, y1, g, q) { const p = []; for (let x = x0; x <= x1 + .01; x += g) p.push(x, y0, x, y1); if (p.length) I.push({ k: 'l', c, w: t, p, q }); return o; },
    box(c, t, x, y, W, H) { return o.l(c, t, x, y, x + W, y, x + W, y, x + W, y + H, x + W, y + H, x, y + H, x, y + H, x, y); },
    dots(x0, y0, x1, y1, g) { const p = []; for (let y = y0; y <= y1 + .01; y += g) for (let x = x0; x <= x1 + .01; x += g) p.push(x, y); if (p.length) I.push({ k: 'd', c: 'c', w: .34, p }); return o; },
    ck(x, y, s = 3.6) { return o.box('d', .22, x, y, s, s); },
    /* 한 줄 빈칸: 이름표와 밑줄 */
    fld(x, y, W, s) { o.t(x, y, 3.2, s); return o.l('e', .16, x + s.length * 3.05 + 1.8, y + 1.4, x + W, y + 1.4); },
    /* 이름표가 달린 칸. a: dot 점 바탕, line 줄 바탕 */
    cell(x, y, W, H, s, a) { o.box('d', .2, x, y, W, H); if (s) o.t(x + 2.2, y + 5.1, 3.2, s); if (a === 'dot') { const n = floor((W - 6) / 5), k = floor((H - 11) / 5); if (n > 0 && k > 0) o.dots(x + (W - n * 5) / 2, y + 9, x + (W + n * 5) / 2, y + 9 + k * 5, 5); } if (a === 'line') o.hs('b', .14, x + 3, x + W - 3, y + 14, y + H - 4, 8); return o; },
    /* 종이를 벗어나는 선은 잘라서 */
    ray(L, x0, y0, x1, y1) { let a = 0, b = 1; const dx = x1 - x0, dy = y1 - y0; for (const [p, q] of [[-dx, x0], [dx, w - x0], [-dy, y0], [dy, h - y0]]) { if (abs(p) < 1e-9) { if (q < 0) return; continue; } const r = q / p; if (p < 0) { if (r > b) return; if (r > a) a = r; } else { if (r < a) return; if (r < b) b = r; } } L.push(x0 + a * dx, y0 + a * dy, x0 + b * dx, y0 + b * dy); }
  }; return o;
}

/* ── 종이들 ── */
const TY = {}, def = (t, g, n, f, x) => { TY[t] = { t, g, n, f, ...x }; };
const rule = g => o => { const e = o.bk ? 9 : 12; o.hs('b', .16, e, o.w - e, 24, o.h - 8.01, g); };
def('plain', 'base', '백지', () => { });
def('grid', 'base', '모눈', (o, v) => { const g = +v || 5; o.vs('a', .13, g, o.w - .01, 0, o.h, g); o.hs('a', .13, 0, o.w, g, o.h - .01, g); }, { v: [4, 5, 7, 10], d: 5, u: 'mm' });
def('dot', 'base', '점', (o, v) => { const g = +v || 5; o.dots(g, g, o.w - .01, o.h - .01, g); }, { v: [4, 5, 7, 10], d: 5, u: 'mm' });
def('line', 'base', '줄', (o, v) => rule(+v || 8)(o), { v: [5, 6, 7, 8, 10], d: 8, u: 'mm' });
def('graph', 'base', '방안지', o => { const { w, h } = o; o.vs('a', .07, 1, w - .01, 0, h, 1, 2.4); o.hs('a', .07, 0, w, 1, h - .01, 1, 2.4); o.vs('a', .11, 5, w - .01, 0, h, 5); o.hs('a', .11, 0, w, 5, h - .01, 5); o.vs('b', .16, 10, w - .01, 0, h, 10); o.hs('b', .16, 0, w, 10, h - .01, 10); });
def('legal', 'base', '여백 줄', o => { const x = round(o.w * .16); o.hs('b', .16, 0, o.w, 30, o.h - 10, 8).l('r', .2, x, 0, x, o.h, x + 1.2, 0, x + 1.2, o.h); });
def('two', 'base', '두 단', o => { const { w, h, m } = o, c = w / 2; o.hs('b', .15, m, c - 4, 24, h - 10, 7).hs('b', .15, c + 4, w - m, 24, h - 10, 7).l('e', .2, c, 16, c, h - 10); });
def('half', 'base', '위 그림 아래 줄', o => { const { w, h, m, W } = o, y = round(h * .5); o.box('e', .2, m, m + 4, W, y - m - 4).hs('b', .16, m, w - m, y + 12, h - 9, 8); });

def('cornell', 'study', '코넬', o => { const { w, h } = o, b = h - 45; o.hs('b', .16, 56, w - (o.bk ? 9 : 12), 24, b - .01, 7).l('r', .24, 52, 17, 52, b, 9, b, w - 9, b); });
def('wrong', 'study', '오답 노트', o => {
  const { w, h, m, W } = o; let y = m + 6; o.fld(m, y, W * .4, '시험').fld(m + W * .44, y, W * .2, '번호').fld(m + W * .68, y, W * .32, '날짜'); y += 6;
  const A = round((h - 2 * m) * .27); o.cell(m, y, W, A, '문제', 'dot'); y += A; o.cell(m, y, W / 2, 15, '내가 쓴 답').cell(m + W / 2, y, W / 2, 15, '바른 답'); y += 15;
  o.box('d', .2, m, y, W, 12).t(m + 2.2, y + 7.3, 3.2, '틀린 까닭'); const R = ['몰랐다', '헷갈렸다', '잘못 읽음', '계산 실수', '시간 부족'], s = (W - 20) / 5; R.forEach((t, i) => { const x = m + 19 + i * s; o.ck(x, y + 4.2).t(x + 5, y + 7.3, 2.9, t, 't'); }); y += 12;
  const b = h - m - 27; o.cell(m, y, W, b - y, '바른 풀이', 'dot'); o.box('d', .2, m, b, W, 12).t(m + 2.2, b + 7.3, 3.2, '다시 볼 날'); const q = (W - 20) / 4; ['1일 뒤', '3일 뒤', '7일 뒤', '14일 뒤'].forEach((t, i) => { const x = m + 19 + i * q; o.ck(x, b + 4.2).t(x + 5, b + 7.3, 2.9, t, 't').l('e', .16, x + 14.500, b + 8.6, x + q - 3, b + 8.6); }); o.cell(m, b + 12, W, 15, '한 줄로 기억하기');
});
def('concept', 'study', '개념 정리', o => {
  const { h, m, W } = o; let y = m + 7; o.t(m, y, 3.2, '개념'); y += 7; o.l('d', .4, m, y, m + W, y); o.cell(m, y, W, 19, '한 줄 뜻'); y += 19;
  const H = h - m - y, a = round(H * .36), b = round(H * .2), c = round(H * .24); o.cell(m, y, W * .55, a, '그림').cell(m + W * .55, y, W * .45, a, '왜 그런가', 'line'); y += a; o.cell(m, y, W / 2, b, '맞는 예').cell(m + W / 2, y, W / 2, b, '아닌 예'); y += b;
  o.box('d', .2, m, y, W, c).t(m + 2.2, y + 5.3, 3.2, '헷갈리는 것'); const x1 = m + W * .24, x2 = m + W * .62, rh = (c - 8) / 3; o.l('e', .16, x1, y, x1, y + c, x2, y, x2, y + c).t(x1 + 2.2, y + 5.3, 3.2, '이것').t(x2 + 2.2, y + 5.3, 3.2, '저것'); for (let i = 0; i < 3; i++) o.l('e', .16, m, y + 8 + i * rh, m + W, y + 8 + i * rh); y += c; o.cell(m, y, W, h - m - y, '시험에 나온 말', 'line');
});
def('recall', 'study', '암기 두 단', o => {
  const { w, h, m, W } = o, y = m + 14, x1 = m + 9, x2 = m + 9 + (W - 26) * .4, x3 = w - m - 17; o.fld(m, m + 6, W * .6, '주제').fld(m + W * .66, m + 6, W * .34, '날짜'); o.l('d', .24, m, y, w - m, y).t(x1 + 2, y - 2, 3.2, '보고 떠올릴 것').t(x2 + 3, y - 2, 3.2, '답은 가리고 외우기').t(x3 + 8.5, y - 2, 3.2, '확인', 'u', 'c');
  const n = floor((h - m - y) / 10); for (let i = 0; i < n; i++) { const Y = y + i * 10; o.t(x1 - 2.500, Y + 6.2, 2.7, i + 1, 'u', 'r'); for (let k = 0; k < 3; k++) o.box('e', .16, x3 + 1.6 + k * 5, Y + 3.3, 3.4, 3.4); } o.hs('b', .15, m, w - m, y + 10, y + n * 10, 10).dash('r', .3, 1.6, x2, y, x2, y + n * 10).l('e', .15, x3, y, x3, y + n * 10);
});
def('blank', 'study', '백지 복습', o => {
  const { w, h, m, W } = o, y = m + 11, x = w - m - W * .26, b = h - m - 16; o.fld(m, m + 6, W * .46, '주제').fld(m + W * .5, m + 6, W * .22, '시작').fld(m + W * .76, m + 6, W * .24, '끝');
  o.box('d', .2, m, y, W, b - y).l('d', .2, x, y, x, b).t(m + 2.2, y + 4.8, 3.2, '책을 덮고 떠오르는 대로').t(x + 2.2, y + 4.8, 3.2, '빠뜨린 것', 'r'); o.cell(m, b, W * .74, 16, '다음에 먼저 볼 것').cell(x, b, W * .26, 16, '떠올린 몫');
});
def('timeline', 'study', '연표', o => {
  const { w, h, m, W } = o, y = m + 14, x = m + 25, x2 = x + (W - 25) * .56, n = floor((h - m - y) / 8), P = []; o.fld(m, m + 6, W * .7, '주제'); o.t(m, y - 2, 3.2, '때').t(x + 4, y - 2, 3.2, '있었던 일').t(x2 + 3, y - 2, 3.2, '까닭과 결과');
  o.hs('b', .14, x + 4, w - m, y + 8, y + n * 8, 8); for (let i = 0; i <= n; i++) P.push(x - (i % 5 ? 1.4 : 3), y + i * 8, x, y + i * 8); o.l('d', .22, ...P).l('d', .5, x, y - 6, x, y + n * 8).l('e', .15, x2, y - 6, x2, y + n * 8);
});
def('vocab', 'study', '단어장', o => {
  const { w, h, m, W } = o, y = m + 8, x1 = m + 8, x2 = x1 + (W - 25) * .3, x3 = x2 + (W - 25) * .27, x4 = w - m - 17, n = floor((h - m - y) / 9); o.t(x1 + 2, y - 2, 3.2, '단어').t(x2 + 2, y - 2, 3.2, '뜻').t(x3 + 2, y - 2, 3.2, '예문').t(x4 + 8.5, y - 2, 3.2, '확인', 'u', 'c').l('d', .3, m, y, w - m, y);
  o.hs('b', .15, m, w - m, y + 9, y + n * 9, 9).l('e', .15, x2, y, x2, y + n * 9, x3, y, x3, y + n * 9, x4, y, x4, y + n * 9); for (let i = 0; i < n; i++) { o.t(x1 - 1.6, y + i * 9 + 5.7, 2.5, i + 1, 'u', 'r'); for (let k = 0; k < 3; k++) o.box('e', .16, x4 + 1.6 + k * 5, y + i * 9 + 2.8, 3.4, 3.4); }
});
def('answer', 'study', '필답 답안지', o => {
  const { w, h, m, W } = o, n = h > 240 ? 4 : 3, y = m + 12, H = (h - m - y) / n; o.fld(m, m + 6, W * .34, '회차').fld(m + W * .38, m + 6, W * .28, '시간').fld(m + W * .7, m + 6, W * .3, '맞은 점수');
  for (let i = 0; i < n; i++) { const Y = y + i * H; o.box('d', .24, m, Y, W, H).l('d', .2, m + 15, Y, m + 15, Y + H, w - m - 17, Y, w - m - 17, Y + H).t(m + 7.5, Y + 5, 2.7, '번호', 'u', 'c').t(w - m - 8.5, Y + 5, 2.7, '득점', 'u', 'c').t(w - m - 8.5, Y + H - 3, 2.7, '점', 'u', 'c').hs('b', .13, m + 18, w - m - 20, Y + 11, Y + H - 4, 8); }
});
def('calc', 'study', '계산 용지', o => {
  const { w, h, m, W } = o, n = 2, H = (h - 2 * m) / n, c = m + W * .38; for (let i = 0; i < n; i++) { const y = m + i * H, b = y + H - 14, x1 = w - m; o.box('d', .24, m, y, W, H - 3).l('d', .2, c, y, c, b, m, b, x1, b).t(m + 2.2, y + 4.8, 3.2, '주어진 것과 식').t(m + 2.2, b + 7, 3.2, '답'); const gx = c + 5, k = floor((x1 - gx) / 5 - .01), r = floor((b - y) / 5 - .01); o.vs('a', .12, gx, c + k * 5, y, b, 5).hs('a', .12, c, x1, y + 5, y + r * 5, 5); }
});

def('crit', 'work', '크리틱 기록', o => {
  const { w, h, m, W } = o; let y = m + 6; o.fld(m, y, W * .42, '작업').fld(m + W * .46, y, W * .24, '날짜').fld(m + W * .74, y, W * .26, '누구'); y += 6; const a = round((h - m - y) * .5), x = m + W * .6, b = y + a; o.cell(m, y, W * .6, a, '그 자리에서 그린 것').cell(x, y, W * .4, a, '들은 말', 'line');
  const q = m + 6 + (W - 6) * .72, n = floor((h - m - 24 - b) / 9); o.box('d', .2, m, b, W, h - m - b).t(m + 2.2, b + 5, 3.2, '바꿀 것').t(q + 2.2, b + 5, 3.2, '언제까지').l('e', .16, q, b, q, b + 8 + n * 9); for (let i = 0; i < n; i++) o.ck(m + 3, b + 10.4 + i * 9); o.hs('b', .15, m, w - m, b + 8, b + 8 + n * 9, 9).t(m + 2.2, b + 13 + n * 9, 3.2, '다음에 들고 갈 것');
});
def('visit', 'work', '답사 기록', o => {
  const { w, h, m, W } = o; let y = m + 6; o.fld(m, y, W * .42, '곳').fld(m + W * .46, y, W * .24, '날짜').fld(m + W * .74, y, W * .26, '날씨'); y += 6; const H = h - m - y, a = round(H * .24), b = round(H * .29), c = m + W * .5;
  o.cell(m, y, W * .5, a, '어디', '').cell(c, y, W * .5, a, '왜 갔나', 'line'); { const k = floor((W * .5) / 5 - .01), r = floor(a / 5 - .01), nx = c - 7, ny = y + 8; o.vs('a', .12, m + 5, m + k * 5, y, y + a, 5).hs('a', .12, m, c, y + 5, y + r * 5, 5).l('d', .3, nx, ny + 4, nx, ny - 4, nx, ny - 4, nx - 1.6, ny - .5, nx, ny - 4, nx + 1.6, ny - .5); } y += a;
  o.cell(m, y, W * .5, b, '멀리서').cell(c, y, W * .5, b, '들어가며').cell(m, y + b, W * .5, b, '안에서').cell(c, y + b, W * .5, b, '가까이서'); y += 2 * b; const t = W / 3; o.cell(m, y, t, h - m - y, '잰 치수').cell(m + t, y, t, h - m - y, '재료와 빛').cell(m + 2 * t, y, t, h - m - y, '내 설계에 쓸 것');
});
def('iso', 'work', '아이소 30', (o, v) => { const g = +v || 5, { w, h } = o, k = tan(PI / 6), A = [], B = []; for (let b = -ceil(w * k / g) * g; b < h + w * k; b += g) { const L = round(b / g) % 5 ? A : B; o.ray(L, 0, b, w, b + w * k); o.ray(L, 0, b, w, b - w * k); } const s = g * cos(PI / 6); o.vs('a', .13, s, w - .01, 0, h, s).l('s', .13, ...A).l('b', .18, ...B); }, { v: [5, 7, 10], d: 5, u: 'mm' });
def('axo', 'work', '엑소노 45', (o, v) => { const g = (+v || 5) * 1.41421, { w, h } = o, A = []; for (let b = -ceil(w / g) * g; b < h + w; b += g) { o.ray(A, 0, b, w, b + w); o.ray(A, 0, b, w, b - w); } o.l('s', .13, ...A).vs('a', .12, g, w - .01, 0, h, g); }, { v: [5, 7, 10], d: 5, u: 'mm' });
def('persp1', 'work', '한 점 투시', o => { const { w, h } = o, x = w / 2, y = round(h * .45), A = [], R = w + h, P = []; for (let i = 0; i < 48; i++) { const a = i * PI / 24; if (i % 24) o.ray(A, x, y, x + R * cos(a), y + R * sin(a)); } for (let k = .86; k > .08; k *= .78) P.push(x - x * k, y - y * k, x + x * k, y - y * k, x + x * k, y - y * k, x + x * k, y + (h - y) * k, x + x * k, y + (h - y) * k, x - x * k, y + (h - y) * k, x - x * k, y + (h - y) * k, x - x * k, y - y * k); o.l('s', .13, ...A).l('b', .16, ...P).l('r', .26, 0, y, w, y).l('d', .26, x - 2.5, y, x + 2.5, y, x, y - 2.5, x, y + 2.5).t(o.m, y - 1.8, 2.7, '눈높이', 'r'); });
def('persp2', 'work', '두 점 투시', o => { const { w, h } = o, y = round(h * .44), a0 = -w * .1, b0 = w * 1.1, A = [], R = (w + h) * 2; for (let i = -14; i <= 14; i++) { if (!i) continue; const a = i * PI / 36; o.ray(A, a0, y, a0 + R * cos(a), y + R * sin(a)); o.ray(A, b0, y, b0 - R * cos(a), y + R * sin(a)); } o.l('s', .14, ...A).vs('a', .12, 10, w - .01, 0, h, 10).l('r', .26, 0, y, w, y).l('d', .4, w / 2, y - h * .2, w / 2, y + h * .2).t(o.m, y - 1.8, 2.7, '눈높이', 'r'); });
def('scale', 'work', '축척 모눈', (o, v) => {
  const { w, h } = o, N = +v || 200, mm = 1000 / N, S = [.1, .5, 1, 5, 10, 50, 100, 500], a = S.find(s => s * mm >= 1.9) || 500, i = S.indexOf(a), b = S[min(i + 1, 7)], c = S[min(i + 2, 7)], big = c * mm > min(w, h) * .55 ? b : c, sh = m => m >= 1000 ? m / 1000 + ' km' : m + ' m';
  o.vs('a', .1, a * mm, w - .01, 0, h, a * mm, 2).hs('a', .1, 0, w, a * mm, h - .01, a * mm, 2); if (b !== big) o.vs('a', .14, b * mm, w - .01, 0, h, b * mm).hs('a', .14, 0, w, b * mm, h - .01, b * mm); o.vs('b', .2, big * mm, w - .01, 0, h, big * mm).hs('b', .2, 0, w, big * mm, h - .01, big * mm);
  for (let x = big, k = 0; x * mm < w - 9 && k < 40; x += big, k++) o.t(x * mm + 1, 3.6, 2.5, +x.toFixed(1)); for (let y = big, k = 0; y * mm < h - 12 && k < 40; y += big, k++) o.t(1.2, y * mm - 1, 2.5, +y.toFixed(1));
  const L = big * mm, x = w - o.m - L, y = h - o.m; o.f('d', x, y - 1.4, L / 2, 1.4).box('d', .2, x, y - 1.4, L, 1.4).t(x + L, y - 3, 3.2, sh(big), 't', 'r').t(x - 3, y, 3.2, '1:' + N, 't', 'r', 1);
}, { v: [50, 100, 200, 300, 500, 1000], d: 200, u: '1:' });
def('floors', 'work', '층 단면', (o, v) => {
  const { w, h, m } = o, N = +v || 200, f = 4000 / N, g = round(h * .7), x = m + 21, A = [], up = floor((g - m - 4) / f), dn = floor((h - m - g) / f), k = 8000 / N;
  for (let i = -dn; i <= up; i++) { const y = g - i * f; if (i) A.push(m, y, w - m, y); if (f > 5 || i % 2 === 0) { o.t(m, y - 1.3, 3, i < 0 ? 'B' + -i : i === up ? '지붕' : i + 1 + '층', 't', 'l', 1); if (f > 9) o.t(m, y + 3.4, 2.3, i ? (i > 0 ? '+' : '-') + (abs(i) * 4000).toLocaleString('en-US') : '±0'); } }
  o.l('b', .2, ...A).l('d', .6, m, g, w - m, g); const V = []; for (let q = x; q <= w - m + .01; q += k) V.push(q, g - up * f, q, g + dn * f); o.dash('a', .16, 2.4, ...V); o.t(w - m, m, 2.7, `1:${N}, 층고 4 m, 기둥 사이 8 m`, 'u', 'r');
}, { v: [100, 200, 300, 500], d: 200, u: '1:' });
def('story', 'work', '스토리보드', o => { const { h, m, W } = o, c = o.w > h ? 3 : 2, g = 7, cw = (W - g * (c - 1)) / c, fh = cw * 9 / 16, n = max(1, round((h - 2 * m) / (fh + 30))), rh = (h - 2 * m) / n; for (let r = 0; r < n; r++) for (let i = 0; i < c; i++) { const x = m + i * (cw + g), y = m + r * rh; o.box('d', .26, x, y, cw, fh).t(x, y + fh + 5.6, 3.4, r * c + i + 1, 't', 'l', 1).hs('b', .15, x + 7, x + cw, y + fh + 7, y + rh - 6, 7); } });
def('panel', 'work', '패널 시안', o => { const { w, h, m, W } = o, c = w > h ? 4 : 2, g = 9, cw = min((W - g * (c - 1)) / c, ((h - 2 * m) / 2 - 12) / 1.4142), R = cw * 1.4142, n = max(1, floor((h - 2 * m + 4) / (R + 14))), ox = m + (W - c * cw - g * (c - 1)) / 2; for (let r = 0; r < n; r++) for (let i = 0; i < c; i++) { const x = ox + i * (cw + g), y = m + r * (R + 14), e = cw * .05, iw = cw - 2 * e, ih = R - 2 * e; o.box('d', .28, x, y, cw, R).vs('a', .13, x + e, x + e + iw, y + e, y + e + ih, iw / 6).hs('a', .13, x + e, x + e + iw, y + e, y + e + ih, ih / 8).t(x, y + R + 5, 3.2, `시안 ${r * c + i + 1}`).l('e', .15, x + 13, y + R + 6.2, x + cw, y + R + 6.2); } });
def('alt', 'work', '대안 아홉 칸', o => { const { h, m, W } = o, g = 6, cw = (W - 2 * g) / 3, ch = (h - 2 * m) / 3 - 13; for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { const x = m + i * (cw + g), y = m + r * (ch + 13 + 13 / 2 * 0); o.box('d', .24, x, y, cw, ch); const n = floor((cw - 3) / 5), k = floor((ch - 3) / 5); o.dots(x + (cw - n * 5) / 2, y + (ch - k * 5) / 2, x + (cw + n * 5) / 2, y + (ch + k * 5) / 2, 5).t(x, y + ch + 5.500, 2.9, r * 3 + i + 1, 't', 'l', 1).l('e', .15, x + 6, y + ch + 6.500, x + cw - 6, y + ch + 6.500).ck(x + cw - 3.6, y + ch + 2.8); } });

def('day', 'plan', '하루', (o, v) => {
  const { w, h, m, W } = o, d = day(v), s = d.getDay(), y = m + 13, x = m + W * .44, H = (h - m - y - 5) / 24, lx = x + 9, cw = (w - m - lx) / 6; o.t(m, m + 7, 7, `${d.getMonth() + 1}월 ${d.getDate()}일`, 't', 'l', 1).t(m + 7 * (String(d.getMonth() + 1).length + String(d.getDate()).length) * .58 + 18, m + 7, 4.4, D0[s] + '요일', s ? 'u' : 'r').l('d', .4, m, y, w - m, y);
  o.t(m, y + 6, 3.2, '할 일'); const n = floor((h - m - y - 9) * .62 / 9), L = x - 5; for (let i = 0; i < n; i++) o.ck(m, y + 11.500 + i * 9, 3.8); o.hs('b', .15, m, L, y + 18, y + 9 + n * 9, 9); const yy = y + 17 + n * 9; o.t(m, yy, 3.2, '오늘 알게 된 것').l('e', .2, m, yy + 2.500, L, yy + 2.500).hs('b', .15, m, L, yy + 11, h - m, 8);
  o.t(lx, y + 4, 2.4, '10분').t(w - m, y + 4, 2.4, '60분', 'u', 'r'); const Y = y + 5; for (let i = 0; i < 24; i++) { const k = (i + 6) % 24; o.t(lx - 2, Y + i * H + H / 2 + 1.1, 2.9, k, k === 12 || k === 0 || k === 18 || k === 6 ? 't' : 'u', 'r', k % 6 ? 0 : 1); } o.hs('e', .15, lx, w - m, Y, Y + 24 * H, H).vs('b', .13, lx, w - m, Y, Y + 24 * H, cw).l('d', .3, ...[0, 6, 12, 18, 24].flatMap(i => [lx, Y + i * H, w - m, Y + i * H]));
}, { date: 'day' });
def('week', 'plan', '한 주', (o, v) => {
  const { w, h, m, W } = o, a = mon(day(v)), b = add(a, 6), y = m + 11; o.t(m, m + 5, 4.8, `${a.getMonth() + 1}월 ${a.getDate()}일부터 ${b.getMonth() + 1}월 ${b.getDate()}일`, 't', 'l', 1);
  if (w > h) { const c = W / 7; for (let i = 0; i < 7; i++) { const d = add(a, i), x = m + i * c; o.t(x + 2, y + 6, 4.2, d.getDate(), i === 6 ? 'r' : 't', 'l', 1).t(x + c - 2, y + 6, 2.9, D0[d.getDay()], i === 6 ? 'r' : 'u', 'r'); } const s = h - m - 30; o.vs('e', .18, m, w - m, y, s, c).l('d', .4, m, y, w - m, y).hs('b', .14, m, w - m, y + 9, s, 8).l('d', .24, m, s, w - m, s).t(m, s + 6, 3.2, '이번 주에 꼭').hs('b', .14, m, w - m, s + 14, h - m, 8); return; }
  const x = m + W * .7, H = (h - m - y) / 7; for (let i = 0; i < 7; i++) { const d = add(a, i), Y = y + i * H; o.l('d', i ? .2 : .4, m, Y, x - 5, Y).t(m, Y + 7, 5.2, d.getDate(), i === 6 ? 'r' : 't', 'l', 1).t(m, Y + 12, 2.9, D0[d.getDay()] + '요일', i === 6 ? 'r' : 'u').hs('b', .14, m + 17, x - 5, Y + 8, Y + H - 3, 7.500); } o.l('d', .4, x, y, w - m, y).t(x, y + 6, 3.2, '이번 주에 꼭'); const n = 8; for (let i = 0; i < n; i++) o.ck(x, y + 11 + i * 9, 3.8); o.hs('b', .14, x, w - m, y + 17, y + 8 + n * 9, 9).t(x, y + 22 + n * 9, 3.2, '적어 두기').dots(x + 1, y + 28 + n * 9, w - m, h - m, 5);
}, { date: 'week' });
def('month', 'plan', '한 달', (o, v) => {
  const { w, h, m, W } = o, d = day(v), a = new Date(d.getFullYear(), d.getMonth(), 1), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), s = a.getDay(), R = ceil((s + n) / 7), y = m + 20, c = W / 7, foot = h > w ? 34 : 0, H = (h - m - y - foot) / R;
  o.t(m, m + 8, 9, `${a.getMonth() + 1}월`, 't', 'l', 1).t(w - m, m + 8, 4, a.getFullYear(), 'u', 'r'); for (let i = 0; i < 7; i++) o.t(m + i * c + 2, y - 2, 2.9, D0[i], i ? 'u' : 'r'); for (let i = 1; i <= n; i++) { const k = s + i - 1; o.t(m + (k % 7) * c + 2, y + floor(k / 7) * H + 5.2, 3.7, i, k % 7 ? 't' : 'r', 'l', 1); }
  o.hs('e', .18, m, w - m, y + H, y + R * H, H).vs('e', .16, m + c, w - m - c + .1, y, y + R * H, c).l('d', .4, m, y, w - m, y); if (foot) o.t(m, h - m - 26, 3.2, '이번 달에').hs('b', .15, m, w - m, h - m - 18, h - m, 9);
}, { date: 'month' });
def('plan5', 'plan', '다섯 주 공정표', (o, v) => {
  const { w, h, m, W } = o, a = mon(day(v)), y = m + 12, x = m + W * .24, c = (w - m - x) / 35, H = 9, n = floor((h - m - y) / H); o.t(m, m + 5, 3.2, '할 일'); for (let k = 0; k < 5; k++) { const d = add(a, k * 7); o.t(x + k * 7 * c + 1, m + 5, 3, `${d.getMonth() + 1}.${d.getDate()}`, 't', 'l', 1); } for (let i = 0; i < 35; i++) { const d = add(a, i); if (c > 3.4 || i % 7 === 0) o.t(x + (i + .5) * c, y - 2, 2, c > 5 ? d.getDate() : D0[d.getDay()], i % 7 === 6 ? 'r' : 'u', 'c'); }
  for (let k = 0; k < 5; k++) o.f('v', x + (k * 7 + 5) * c, y, 2 * c, n * H); o.vs('a', .12, x, w - m, y, y + n * H, c).hs('b', .14, m, w - m, y + H, y + n * H, H).l('d', .4, m, y, w - m, y); const V = []; for (let k = 0; k < 6; k++) V.push(x + k * 7 * c, m + 1, x + k * 7 * c, y + n * H); o.l('e', .2, ...V);
}, { date: 'plan5' });
def('meet', 'plan', '회의록', o => {
  const { w, h, m, W } = o; let y = m + 6; o.fld(m, y, W * .56, '무엇').fld(m + W * .6, y, W * .4, '날짜'); y += 9; o.fld(m, y, W, '누가'); y += 6; const a = round((h - m - y) * .2), t = h - m - round((h - y) * .26), n = floor((h - m - t - 8) / 9); o.cell(m, y, W, a, '정한 것', 'line'); y += a; o.cell(m, y, W, t - y, '나온 이야기', 'line');
  const x1 = m + W * .56, x2 = m + W * .78; o.box('d', .2, m, t, W, h - m - t).t(m + 2.2, t + 5, 3.2, '할 일').t(x1 + 2.2, t + 5, 3.2, '맡은 사람').t(x2 + 2.2, t + 5, 3.2, '언제까지').l('e', .16, x1, t, x1, h - m, x2, t, x2, h - m).hs('b', .15, m, w - m, t + 8, t + 7 + n * 9, 9); for (let i = 0; i < n; i++) o.ck(m + 3, t + 10.7 + i * 9);
});

def('english', 'hand', '영어 네 줄', o => { const { w, h, m } = o, g = 3.6, P = 3 * g + 7, A = [], B = [], R = []; for (let y = m + 8; y + 3 * g < h - m; y += P) { A.push(m, y, w - m, y, m, y + 3 * g, w - m, y + 3 * g); B.push(m, y + g, w - m, y + g); R.push(m, y + 2 * g, w - m, y + 2 * g); } o.l('b', .16, ...A).dash('b', .15, 1.2, ...B).l('r', .22, ...R); });
def('wongo', 'hand', '원고지', o => { const { w, h, m, W } = o, c = W / 20, g = c * .36, n = floor((h - 2 * m - 6) / (c + g)), A = [], V = [], T = m + 4; for (let r = 0; r < n; r++) { const y = T + r * (c + g); A.push(m, y, w - m, y, m, y + c, w - m, y + c); for (let i = 0; i <= 20; i++) V.push(m + i * c, y, m + i * c, y + c); } const b = T + n * (c + g) - g; o.l('r', .16, ...A, ...V).box('r', .5, m, T - g, W, b - T + 2 * g).t(w - m, b + g + 4.2, 2.5, `20 x ${n}`, 'r', 'r'); });
def('hangul', 'hand', '한글 칸', (o, v) => { const { w, h, m, W } = o, c = +v || 14, k = floor(W / c), n = floor((h - 2 * m) / c), x = (w - k * c) / 2, y = (h - n * c) / 2, G = []; for (let i = 0; i < k; i++) G.push(x + (i + .5) * c, y, x + (i + .5) * c, y + n * c); for (let i = 0; i < n; i++) G.push(x, y + (i + .5) * c, x + k * c, y + (i + .5) * c); o.dash('a', .14, 1, ...G).vs('b', .18, x, x + k * c, y, y + n * c, c).hs('b', .18, x, x + k * c, y, y + n * c, c); }, { v: [10, 14, 20], d: 14, u: 'mm' });
def('staff', 'hand', '오선지', o => { const { w, h, m } = o, g = 1.9, n = floor((h - 2 * m) / 22), sp = (h - 2 * m - n * 4 * g) / max(1, n - 1), L = [], E = []; for (let i = 0; i < n; i++) { const y = m + i * (4 * g + sp); for (let k = 0; k < 5; k++) L.push(m, y + k * g, w - m, y + k * g); E.push(m, y, m, y + 4 * g, w - m, y, w - m, y + 4 * g); } o.l('d', .13, ...L).l('d', .2, ...E); });

const GROUP = [['base', '기본'], ['study', '공부'], ['work', '설계'], ['plan', '계획'], ['hand', '글씨와 악보']], ORDER = Object.keys(TY);
const SIZE = { a4: [210, 297, 'A4'], a4w: [297, 210, 'A4 가로'], b5: [182, 257, 'B5'], a5: [148, 210, 'A5'], a1w: [841, 594, 'A1 가로'], gr: [420, 297, '넓어지는 종이'] };

/* ── 이름 읽기 ── */
const OLD = { line6: 'line:6', line7: 'line:7' }, memo = new Map();
function parse(kind) {
  let r = memo.get(kind); if (r) return r; const [a, c] = String(kind || 'plain').split('~'), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), [t0, v0] = (own(OLD, a) ? OLD[a] : a).split(':'), T = own(TY, t0) ? TY[t0] : TY.plain;
  let v = v0; if (T.v) { v = +v > 0 ? +v : T.d; v = T.u === '1:' ? max(10, min(10000, v)) : max(3, min(40, v)); } else if (!T.date) v = undefined; else if (!/^\d{6}(\d\d)?$/.test(v)) v = '';   /* 남이 보낸 파일에서 온 이름일 수 있다 */ r = { t: T.t, v: v === undefined ? '' : T.v ? +v : v, c: own(COLOR, c) ? c : 'white', T, dark: c === 'black' }; if (memo.size > 400) memo.clear(); memo.set(kind, r); return r;
}
/* 값과 색을 이름으로. 예전 이름이 있는 것은 예전 이름으로 적어 옛 판에서도 보이게 */
function name(t, v, c) { let s = t; const T = TY[t]; if (T.v && v && +v !== T.d) s = t + ':' + v; if (t === 'scale' || t === 'floors') s = t + ':' + (v || T.d); if (T.date) s = t + ':' + (v || stamp(t, new Date())); if (s === 'line:6') s = 'line6'; if (s === 'line:7') s = 'line7'; return s + (c && c !== 'white' ? '~' + c : ''); }
const stamp = (t, d) => t === 'month' ? ymd(d).slice(0, 6) : ymd(t === 'day' ? d : mon(d));
/* 다음 쪽의 종이: 날짜가 있는 종이는 날짜가 넘어간다 */
function step(kind, n = 1) { const p = parse(kind); if (!p.T.date) return kind; const d = day(p.v); return name(p.t, stamp(p.t, p.t === 'month' ? new Date(d.getFullYear(), d.getMonth() + n, 1) : add(p.t === 'day' ? d : mon(d), n * (p.t === 'day' ? 1 : p.t === 'week' ? 7 : 35))), p.c); }
const when = kind => { const p = parse(kind); if (!p.T.date) return ''; const d = day(p.v); return p.t === 'month' ? `${d.getMonth() + 1}월` : p.t === 'day' ? `${d.getMonth() + 1}월 ${d.getDate()}일 ${D0[d.getDay()]}` : `${d.getMonth() + 1}월 ${d.getDate()}일부터`; };
const label = kind => { const p = parse(kind); return p.T.n + (p.T.u === 'mm' ? ` ${p.v}mm` : p.T.u === '1:' ? ` 1:${p.v}` : '') + (p.T.date ? ', ' + when(kind) : ''); };

/* ── 그리기 ── */
const cache = new Map();
function items(kind, w, h, bk) { const k = `${kind}|${w}|${h}|${bk ? 1 : 0}`; let r = cache.get(k); if (!r) { const p = parse(kind), o = kit(w, h, bk); p.T.f(o, p.v); r = o.I; if (cache.size > 60) cache.delete(cache.keys().next().value); cache.set(k, r); } return r; }
const col = (p, c) => { const q = (p.dark ? LIT : INK)[c]; return p.c === 'kraft' ? [q[0] * .7, q[1] * .6, q[2] * .5, min(1, q[3] * 1.5)] : q; }, css = q => `rgba(${q.slice(0, 3).map(round)},${q[3]})`;
const path = i => { if (!i.path) { const p = i.path = new Path2D(), a = i.p; for (let k = 0; k < a.length; k += 4) { p.moveTo(a[k], a[k + 1]); p.lineTo(a[k + 2], a[k + 3]); } } return i.path; };
const font = (z, b) => `${b ? 700 : 500} ${z}px ${HY.view ? HY.view.FONT : 'sans-serif'}`;
function word(g, i, c) { g.font = font(i.z, i.b); g.fillStyle = c; g.textAlign = i.a === 'r' ? 'right' : i.a === 'c' ? 'center' : 'left'; g.textBaseline = 'alphabetic'; g.fillText(i.s, i.x, i.y); g.textAlign = 'left'; }
/* px: 1mm 가 몇 점인가. thick: 작은 그림에서 선이 사라지지 않게 */
function draw(g, kind, w, h, px, o = {}) {
  const p = parse(kind); for (const i of items(kind, w, h, o.bk)) {
    if (i.q && px < i.q) continue; const c = css(col(p, i.c));
    if (i.k === 'l') { g.strokeStyle = c; g.lineWidth = o.thick ? max(i.w, .62 / px) : min(i.w, max(.07, 4.3 * i.w / px)); if (i.d) g.setLineDash([i.d, i.d]); g.stroke(path(i)); if (i.d) g.setLineDash([]); }
    else if (i.k === 'd') { const d = max(i.w, (o.thick ? .95 : .8) / px), a = i.p; g.fillStyle = c; g.beginPath(); for (let k = 0; k < a.length; k += 2) g.rect(a[k] - d / 2, a[k + 1] - d / 2, d, d); g.fill(); }
    else if (i.k === 'f') { g.fillStyle = c; for (let k = 0; k < i.p.length; k += 4) g.fillRect(i.p[k], i.p[k + 1], i.p[k + 2], i.p[k + 3]); }
    else if (i.z * px > 2.6) word(g, i, c);
  }
}
const paint = kind => COLOR[parse(kind).c][1], rgbOf = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
/* 어두운 종이 위의 펜: 어두운 색은 밝게, 빛깔은 그대로 */
const TONE = new Map();
function lift(c) {
  let r = TONE.get(c); if (r) return r; const s = c.slice(1), [R, G, B] = rgbOf('#' + (s.length === 3 ? s.replace(/./g, '$&$&') : s.slice(0, 6))).map(v => v / 255), a = max(R, G, B), b = min(R, G, B), l = (a + b) / 2, d = a - b, S = d ? d / (1 - abs(2 * l - 1)) : 0; let H = 0; if (d) H = a === R ? ((G - B) / d + 6) % 6 : a === G ? (B - R) / d + 2 : (R - G) / d + 4;
  const L = l > .74 ? l : S > .25 ? max(.7, .86 - l * .25) : .95 - l * .25, C = (1 - abs(2 * L - 1)) * min(S, .92), X = C * (1 - abs(H % 2 - 1)), m = L - C / 2, q = [[C, X, 0], [X, C, 0], [0, C, X], [0, X, C], [X, 0, C], [C, 0, X]][floor(H) % 6]; r = '#' + q.map(v => p2h(v + m)).join(''); TONE.set(c, r); return r;
}
const p2h = v => max(0, min(255, round(v * 255))).toString(16).padStart(2, '0');
const VEIL = { white: '44,47,50', cover: '38,40,43', yellow: '74,66,34' };
const dark = pg => !!pg && !pg.base && pg.kind !== 'cover' && parse(pg.kind).dark;

/* ── 내보내기 ── */
const f = v => String(round(v * 1000) / 1000);
/* PDF: 선은 선으로, 글은 또렷한 조각 그림으로. put(그리는 함수, 상자, 열쇠) */
async function pdf(pg, bk, put) {
  const p = parse(pg.kind), bg = rgbOf(paint(pg.kind)), mix = q => q.slice(0, 3).map((v, i) => f((bg[i] + (v - bg[i]) * q[3]) / 255)).join(' '); let s = p.c === 'white' ? '' : `${bg.map(v => f(v / 255)).join(' ')} rg 0 0 ${f(pg.w)} ${f(pg.h)} re f\n`;
  const T = HY.time.items(pg); if (T) { for (const [x, y, w, h, c] of T.R) s += `${rgbOf(c).map(v => f(v / 255)).join(' ')} rg ${[x, y, w, h].map(f).join(' ')} re f\n`; for (const [x, y, z, t, c, b] of T.X) { const i = { s: t, z, b, x, y, a: 'l' }, B = box(i); s += await put((g, X, Y) => word(g, { ...i, x: X + (i.x - B[0]), y: Y + (i.y - B[1]) }, c), B, ['T', t, z, b, c].join('|')); } }
  for (const i of items(pg.kind, pg.w, pg.h, bk)) {
    const q = col(p, i.c), c = mix(q), a = i.p;
    if (i.k === 'l') { const L = []; for (let k = 0; k < a.length; k += 4) L.push(`${f(a[k])} ${f(a[k + 1])} m ${f(a[k + 2])} ${f(a[k + 3])} l`); s += `${c} RG ${f(i.w)} w ${i.d ? `[${i.d} ${i.d}] 0 d ` : ''}${L.join(' ')} S${i.d ? ' [] 0 d' : ''}\n`; }
    else if (i.k === 'd') { const L = [], d = i.w; for (let k = 0; k < a.length; k += 2) L.push(`${f(a[k] - d / 2)} ${f(a[k + 1] - d / 2)} ${f(d)} ${f(d)} re`); s += `${c} rg ${L.join(' ')} f\n`; }
    else if (i.k === 'f') { for (let k = 0; k < a.length; k += 4) s += `${c} rg ${a.slice(k, k + 4).map(f).join(' ')} re f\n`; }
    else { const b = box(i), key = [i.s, i.z, i.b ? 1 : 0, i.c, p.c].join('|'); s += await put((g, x, y) => word(g, { ...i, x: x + (i.x - b[0]), y: y + (i.y - b[1]) }, css(q)), b, key); }
  } return s;
}
let mg; const box = i => { mg = mg || document.createElement('canvas').getContext('2d'); mg.font = font(i.z * 10, i.b); const w = mg.measureText(i.s).width / 10, x = i.a === 'r' ? i.x - w : i.a === 'c' ? i.x - w / 2 : i.x; return [x - .3, i.y - i.z * 1.02, x + w + .3, i.y + i.z * .32]; };
const esc = s => s.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
function svg(kind, w, h, bk) {
  const p = parse(kind), O = []; O.push(`<rect id="종이" width="${w}" height="${h}" fill="${paint(kind)}"/>`);
  for (const i of items(kind, w, h, bk)) { const q = col(p, i.c), c = `rgb(${q.slice(0, 3).map(round)})`, a = i.p; if (i.k === 'l') { const L = []; for (let k = 0; k < a.length; k += 4) L.push(`M${f(a[k])} ${f(a[k + 1])}L${f(a[k + 2])} ${f(a[k + 3])}`); O.push(`<path d="${L.join('')}" fill="none" stroke="${c}" stroke-opacity="${q[3]}" stroke-width="${i.w}"${i.d ? ` stroke-dasharray="${i.d}"` : ''}/>`); } else if (i.k === 'd') { const L = []; for (let k = 0; k < a.length; k += 2) L.push(`M${f(a[k] - .17)} ${f(a[k + 1] - .17)}h.34v.34h-.34z`); O.push(`<path d="${L.join('')}" fill="${c}" fill-opacity="${q[3]}"/>`); } else if (i.k === 'f') { for (let k = 0; k < a.length; k += 4) O.push(`<rect x="${f(a[k])}" y="${f(a[k + 1])}" width="${f(a[k + 2])}" height="${f(a[k + 3])}" fill="${c}" fill-opacity="${q[3]}"/>`); } else O.push(`<text x="${f(i.x)}" y="${f(i.y)}" font-family="Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif" font-size="${i.z}" font-weight="${i.b ? 700 : 500}" text-anchor="${{ l: 'start', c: 'middle', r: 'end' }[i.a]}" fill="${c}" fill-opacity="${q[3]}">${esc(i.s)}</text>`); }
  return O.join('\n');
}
/* 가로줄이 있는 종이에서 그 높이가 든 줄 칸 [위, 아래]. 없으면 null */
function row(pg, y, bk) { const Y = new Set(); for (const i of items(pg.kind, pg.w, pg.h, bk)) if (i.k === 'l') for (let k = 0; k < i.p.length; k += 4) if (i.p[k + 1] === i.p[k + 3] && abs(i.p[k + 2] - i.p[k]) > pg.w * .5) Y.add(round(i.p[k + 1] * 100) / 100); const L = [...Y].sort((a, b) => a - b), n = L.findIndex(v => v > y); if (n < 1) return null; const g = L[n] - L[n - 1]; return g > 4.4 && g < 13 ? [L[n - 1], L[n]] : null; }
/* '하루' 종이의 10분 칸이 놓인 자리. time.js 가 이 위에 칠한다 */
function frame(pg) { const o = kit(pg.w, pg.h, HY.book.is(pg._st)), { w, h, m, W } = o, y = m + 13, x = m + W * .44, H = (h - m - y - 5) / 24, lx = x + 9; return { m, y, lx, H, cw: (w - m - lx) / 6, Y: y + 5 }; }
/* 달력에 찍힌 날짜마다 그 자리: { v 날짜, b 칸(손가락), n 숫자(마우스), at 매듭 자리 } */
function dates(pg) {
  const p = parse(pg.kind), R = []; if (pg.base || p.t !== 'month' && p.t !== 'week') return R; const { w, h, m, W } = kit(pg.w, pg.h, HY.book.is(pg._st)), D = day(p.v), put = (d, x, y, X, Y, tx, ty, z) => R.push({ v: ymd(d), b: [x, y, X, Y], n: [tx - 1.5, ty - z, tx + String(d.getDate()).length * z * .6 + 4.6, ty + 1.8], at: [tx + String(d.getDate()).length * z * .6 + 1.7, ty - z * .34] });
  if (p.t === 'month') { const a = new Date(D.getFullYear(), D.getMonth(), 1), n = new Date(D.getFullYear(), D.getMonth() + 1, 0).getDate(), s = a.getDay(), y = m + 20, c = W / 7, H = (h - m - y - (h > w ? 34 : 0)) / ceil((s + n) / 7); for (let i = 1; i <= n; i++) { const k = s + i - 1, x = m + (k % 7) * c, Y = y + floor(k / 7) * H; put(add(a, i - 1), x, Y, x + c, Y + min(9, H), x + 2, Y + 5.2, 3.7); } return R; }
  const a = mon(D), y = m + 11; if (w > h) { const c = W / 7; for (let i = 0; i < 7; i++) put(add(a, i), m + i * c, y, m + (i + 1) * c, y + 9, m + i * c + 2, y + 6, 4.2); return R; }
  const H = (h - m - y) / 7; for (let i = 0; i < 7; i++) put(add(a, i), m, y + i * H, m + 16, y + i * H + min(14, H), m, y + i * H + 7, 5.2); return R;
}
/* 하루 종이의 날짜 제목 */
const head = pg => { const p = parse(pg.kind); if (pg.base || p.t !== 'day') return null; const { m } = kit(pg.w, pg.h, HY.book.is(pg._st)), d = day(p.v), x = m + 7 * (String(d.getMonth() + 1).length + String(d.getDate()).length) * .58 + 18 + 4.4 * 2.9; return { v: ymd(d), b: [m - 2, m - 2, x + 5, m + 10], n: [m - 1, m, x + 4, m + 8.5], at: [x + 1.8, m + 5.6] }; };
HY.paper = { row, frame, dates, head, TY, GROUP, ORDER, SIZE, COLOR, parse, name, step, when, label, stamp, day, ymd, draw, paint, lift, dark, VEIL, pdf, svg, items };
})();
