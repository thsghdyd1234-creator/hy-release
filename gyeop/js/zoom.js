/* zoom.js — 확대 칸: 아래 칸에 크게 쓰면 종이에는 제 크기로 들어간다
   칸에 닿은 펜을 종이의 자리로 바꿔 app.js 의 긋기에 그대로 넘긴다. 그래서 도형, 문질러 지우기, 되감기, 녹음이 종이에서 쓸 때와 똑같이 된다 */
(function () {
'use strict';
const HY = window.HY, { min, max, round, abs } = Math, W = HY.view, M = HY.store, A = () => HY.app, S = () => A().s, $ = id => document.getElementById(id), now = () => Date.now();
const dpr = () => min(2, window.devicePixelRatio || 1), BAR = 46, EDGE = .78;
let on = false, box = null, base = null, top_ = null, B = { x: 0, y: 0, w: 0, h: 0 }, R = { x: 10, y: 10 }, wide = 72, pg = null, line = null, ft = 0, raf = 0, part = null, pt = 0, seq = 0, grab_ = null;
const s = () => B.w / wide, rw = () => wide, rh = () => (B.h - BAR) / s();
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function build() {
  const el = A().el, k = (n, f, h, c) => el('button', { cls: c || '', 'aria-label': n, title: n, on: { click: f }, ...(h ? { html: h } : {}) }, h ? '' : n);
  box = el('section', { id: 'zm', 'aria-label': '확대 칸' }, el('div', { cls: 'zb', role: 'toolbar', 'aria-label': '확대 칸 도구' },
    k('왼쪽으로', () => step(-1), icon('M15 5l-7 7 7 7')), k('오른쪽으로', () => step(1), icon('M9 5l7 7-7 7')), k('다음 줄', () => next(), icon('M19 5v7a3 3 0 0 1-3 3H5M9 10.500 4.500 15 9 19.500') + '<span>다음 줄</span>', 't'), el('i'),
    k('작게 보기', () => size(1.25), icon('M5 12h14')), k('크게 보기', () => size(.8), icon('M5 12h14M12 5v14')), k('종이째 크게', () => { close(); A().followOn(); }, '', 't'), k('확대 칸 닫기', () => close(), icon('M6 6l12 12M18 6 6 18'))),
    el('div', { cls: 'zc' }, base = el('canvas'), top_ = el('canvas', { 'aria-label': '크게 쓰는 칸' })));
  $('app').append(box); listen();
}
/* 자리: 도구와 표제란을 뺀 나머지의 아래쪽 */
function lay() {
  if (!on) return; const a = A().area(1), { cw, ch } = S(), h = round(max(BAR + 118, min(BAR + 250, (ch - a.t) * .37))); B = { x: a.l, y: ch - a.b + (a.b > 40 ? 0 : 6) - h, w: cw - a.l - a.r, h };
  box.style.cssText = `left:${B.x}px;top:${B.y}px;width:${B.w}px;height:${h}px`; const r = dpr(); for (const c of [base, top_]) { c.width = round(B.w * r); c.height = round((h - BAR) * r); c.style.width = B.w + 'px'; c.style.height = h - BAR + 'px'; }
}
const pad = a => on ? { ...a, b: max(a.b, S().ch - B.y + 8) } : a;
function keep() { if (!pg) return; R.x = max(-2, min(pg.w - rw() + 2, R.x)); R.y = max(-2, min(max(-2, pg.h - rh() + 2), R.y)); if (rw() > pg.w + 4) R.x = (pg.w - rw()) / 2; }
const row = y => HY.paper.row(pg, y, HY.book.is(pg._st));
const level = y => { const q = !pg.base && row(y), m = q ? (q[0] + q[1]) / 2 : y; R.y = m - rh() * .52; };
/* 처음 자리: 마지막에 쓴 글씨 다음, 없으면 지금 보이는 곳의 왼쪽 위 */
function home() {
  const { V } = S(), a = A().area(), L = pg.S.filter(q => q.t1 === 0 && q.k === 'p'), l = L.length ? L.reduce((x, y) => y.t0 > x.t0 ? y : x) : null, v0 = (a.t - V.y) / V.s - A().top(S().pi), v1 = (S().ch - a.b - V.y) / V.s - A().top(S().pi); line = null;
  if (l && now() - l.t0 < 36e5 && l.b[1] > v0 && l.b[3] < v1) { R.x = l.b[2] > pg.w - 26 ? 6 : l.b[2] - rw() * .3; level((l.b[1] + l.b[3]) / 2); } else { const free = y => !pg.S.some(q => q.t1 === 0 && q.b[1] < y + 4.5 && q.b[3] > y - 4.5 && q.b[0] < 6 + rw() && q.b[2] > 6); let y = max(24, v0 + (v1 - v0) * .22); if (!pg.base) for (let k = max(20, v0 + 8); k < min(pg.h - 12, v1); k += 3) if (free(k)) { y = k; break; } R.x = 6; level(y); } keep();
}
function look(ms = 200) {                                  // 네모가 보이게 종이를 민다
  const { V, pi, cw, ch } = S(), a = A().area(), y0 = (R.y + A().top(pi)) * V.s + V.y, y1 = y0 + rh() * V.s, x0 = (R.x + A().left(pi)) * V.s + V.x, x1 = x0 + rw() * V.s; let dx = 0, dy = 0;
  if (y1 > ch - a.b - 10) dy = ch - a.b - 10 - y1; if (y0 + dy < a.t + 6) dy = a.t + 6 - y0; if (rw() * V.s < cw - a.l - a.r) { if (x1 > cw - a.r) dx = cw - a.r - x1; if (x0 + dx < a.l) dx = a.l - x0; } if (abs(dx) > 1 || abs(dy) > 1) A().glide({ s: V.s, x: V.x + dx, y: V.y + dy }, ms);
}
function open() { if (on) return; if (!box) build(); on = true; box.hidden = false; pg = S().pg; const w = A().LS.get('zoom', 0); lay(); wide = w || max(46, min(96, B.w / 9)); home(); look(); A().tools(); A().req(); if (!A().LS.get('told-zm', 0)) { A().LS.set('told-zm', 1); A().toast('아래 칸에 크게 쓰면 종이에는 작게 들어가요. 오른쪽 끝까지 쓰면 저절로 넘어가요'); } }
function close() { if (!on) return; clearTimeout(ft); on = false; box.hidden = true; part = null; A().tools(); A().req(); A().live(); }
function size(k) { const c = [R.x, R.y + rh() / 2]; wide = max(30, min(150, wide * k)); A().LS.set('zoom', wide); R.x = c[0]; R.y = c[1] - rh() / 2; keep(); look(); paint(); A().live(); }
function to(x, y, ms = 190) { cancelAnimationFrame(raf); const f = { ...R }, t0 = performance.now(), g = { x, y }; const o = { ...R }; R.x = x; R.y = y; keep(); g.x = R.x; g.y = R.y; Object.assign(R, o); if (A().calm) ms = 0; (function go() { const u = ms ? min(1, (performance.now() - t0) / ms) : 1, e = 1 - (1 - u) ** 3; R.x = f.x + (g.x - f.x) * e; R.y = f.y + (g.y - f.y) * e; paint(); A().live(); if (u < 1) raf = requestAnimationFrame(go); else look(); })(); }
const step = d => { clearTimeout(ft); to(R.x + d * rw() * .6, R.y); };
function next() { clearTimeout(ft); const m = R.y + rh() * .52, q = !pg.base && row(m), g = q ? q[1] - q[0] : line ? max(7, (line.b - line.y) * 1.7) : max(7, rh() * .5), x = line ? line.x - 4 : 6; line = null; to(x, R.y + g); }
/* 오른쪽 끝까지 쓰고 잠깐 쉬면 다음 자리로. 줄 끝이면 다음 줄 처음으로 */
function wrote(q) {
  if (!on || !busy_ || q.k !== 'p' || q.g) return; clearTimeout(ft); const b = q.b; if (!line || line.pg !== pg || abs(line.y - b[1]) > 14 || b[0] < line.x - 2) line = { pg, x: b[0], y: b[1], b: b[3] }; else { line.y = min(line.y, b[1]); line.b = max(line.b, b[3]); }
  if (b[2] < R.x + rw() * EDGE || b[2] - b[0] > rw() * .7) return; const e = b[2]; ft = setTimeout(() => { if (S().mode || !on || S().pg !== pg) return; e > pg.w - 16 ? next() : to(e - rw() * .13, R.y); }, 460);
}

/* 그리기 */
function part_(px) {                                      // PDF는 이 자리만 또렷하게 따로 그린다
  const b = pg.base; if (!b || b.type !== 'pdf') { part = null; return; } const r = [max(0, R.x), max(0, R.y), min(pg.w, R.x + rw()), min(pg.h, R.y + rh())], k = b.key + ':' + b.n;
  if (part && part.k === k && part.s > px * .9 && r[0] >= part.r[0] - .1 && r[1] >= part.r[1] - .1 && r[2] <= part.r[2] + .1 && r[3] <= part.r[3] + .1) return; clearTimeout(pt); const my = ++seq, at = pg;
  pt = setTimeout(async () => { const mx = rw() * .5, my_ = rh() * .4, q = [max(0, r[0] - mx), max(0, r[1] - my_), min(at.w, r[2] + mx), min(at.h, r[3] + my_)]; try { const cv = await HY.pdf.shot(b, at.w, at.h, px, q); if (my !== seq || !cv || !on) return; part = { k, cv, r: q, s: px }; paint(); } catch (e) { } }, 120);
}
function mm(g, r) { const k = s() * r; g.setTransform(k, 0, 0, k, -R.x * k, -R.y * k); }
function paint() {
  if (!on || !box) return; const o = S(); if (o.pg !== pg) { pg = o.pg; part = null; line = null; home(); look(); } const r = dpr(), g = base.getContext('2d'), px = s() * r, n = HY.look.night;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = getComputedStyle(document.body).getPropertyValue('--desk') || '#D9D8D4'; g.fillRect(0, 0, base.width, base.height); mm(g, r); part_(px); W.drawPaper(g, pg, px, { night: n, part });
  const L = M.sheetsOf(pg).filter(q => !q.off), act = A().act(); L.forEach(q => W.drawSheet(g, pg, q, px, { noVeil: q !== act && L.indexOf(q) > L.indexOf(act), hide: o.sel && o.sel.live ? o.sel.ids : null }));
}
function live() {
  if (!on || !box) return; const r = dpr(), g = top_.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, top_.width, top_.height); const x = top_.width * EDGE; g.fillStyle = 'rgba(28,78,143,.07)'; g.fillRect(x, 0, top_.width - x, top_.height); mm(g, r); A().inky(g, s());
}
/* 종이 위의 네모. 손가락으로 네모를 끌거나, 펜으로 귀퉁이 손잡이를 끌면 옮겨진다 */
function frame(g, px) { if (!on || !pg || S().pg !== pg) return; g.save(); g.strokeStyle = '#1C4E8F'; g.lineWidth = 2 / px; g.strokeRect(R.x, R.y, rw(), rh()); const [x, y, q] = knob(px); g.fillStyle = '#1C4E8F'; g.beginPath(); g.roundRect ? g.roundRect(x, y, q, q, 4 / px) : g.rect(x, y, q, q); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.7 / px; g.lineCap = 'round'; const m = q / 2, e = q * .3; g.beginPath(); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + m + u * e, Y = y + m + v * e, t = q * .13; g.moveTo(x + m, y + m); g.lineTo(X, Y); g.moveTo(X - u * t - v * t, Y - v * t - u * t); g.lineTo(X, Y); g.lineTo(X - u * t + v * t, Y - v * t + u * t); } g.stroke(); g.restore(); }
const knob = px => { const q = 26 / px; return [min(R.x + rw() - q / 2, pg.w - q), R.y - q / 2, q]; };
function grab(e) {
  if (!on) return false; const V = S().V, [x, y] = A().S2P(e.offsetX, e.offsetY), k = knob(V.s), m = 9 / V.s, hit = x > k[0] - m && x < k[0] + k[2] + m && y > k[1] - m && y < k[1] + k[2] + m, inn = e.pointerType === 'touch' && !(S().T.finger && !S().T.sawPen) && now() - A().lastPen() > 600 && x > R.x && x < R.x + rw() && y > R.y && y < R.y + rh(); if (!hit && !inn) return false;
  grab_ = { id: e.pointerId, dx: x - R.x, dy: y - R.y }; clearTimeout(ft); cancelAnimationFrame(raf); line = null; return true;
}
function move(e) { if (!grab_ || e.pointerId !== grab_.id) return false; const [x, y] = A().S2P(e.offsetX, e.offsetY); R.x = x - grab_.dx; R.y = y - grab_.dy; keep(); paint(); A().live(); return true; }
function drop(e) { if (!grab_ || e.pointerId !== grab_.id) return false; grab_ = null; const m = R.y + rh() * .52; if (!pg.base && row(m)) { const y0 = R.y; level(m); const y = R.y; R.y = y0; to(R.x, y, 120); } else look(); return true; }

/* 칸에 닿은 펜 → 종이의 자리 */
let id = null, busy_ = false;
function listen() {
  const ev = e => { const r = top_.getBoundingClientRect(), c = $('c1').getBoundingClientRect(), one = q => { const V = S().V, ox = (R.x + (q.clientX - r.left) / s() + A().left(S().pi)) * V.s + V.x, oy = (R.y + (q.clientY - r.top) / s() + A().top(S().pi)) * V.s + V.y; return { offsetX: ox, offsetY: oy, clientX: ox + c.left, clientY: oy + c.top, pointerType: q.pointerType, pressure: q.pressure, altitudeAngle: q.altitudeAngle, tiltX: q.tiltX, tiltY: q.tiltY }; }; return { ...one(e), getCoalescedEvents: () => (e.getCoalescedEvents ? e.getCoalescedEvents() : []).map(one), getPredictedEvents: () => (e.getPredictedEvents ? e.getPredictedEvents() : []).map(one) }; };
  top_.addEventListener('pointerdown', e => {
    e.preventDefault(); const T = S().T, pen = e.pointerType === 'pen'; if (id !== null && !pen || e.pointerType === 'touch' && !(T.finger && !T.sawPen) || e.pointerType === 'mouse' && e.button) return; if (S().st.lk || T.tool === 'lz') return A().toast(S().st.lk ? '잠긴 노트예요' : '레이저는 종이 위에서 써요'); clearTimeout(ft); cancelAnimationFrame(raf); if (S().cut) A().setCut(null);
    if (id !== null) A().cancel(); try { top_.setPointerCapture(e.pointerId); } catch (_) { } id = e.pointerId; busy_ = true; if (pen) A().penned(); A().ink.begin(ev(e));
  });
  top_.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (e.pointerType === 'pen') A().penned(); if (S().mode) A().ink.drag(ev(e)); });
  const up = e => { if (e.pointerId !== id) return; id = null; if (e.pointerType === 'pen') A().penned(); if (e.type === 'pointercancel') A().cancel(); else A().ink.finish(); busy_ = false; paint(); A().live(); };
  top_.addEventListener('pointerup', up); top_.addEventListener('pointercancel', up); for (const n of ['touchstart', 'touchmove', 'touchend']) top_.addEventListener(n, e => e.cancelable && e.preventDefault(), { passive: false });
}
HY.zoom = { open, close, toggle: () => on ? close() : open(), lay() { if (on) { lay(); keep(); } }, pad, paint, live, frame, grab, move, drop, wrote, next, get on() { return on; }, get s() { return busy_ ? s() : 0; }, get r() { return { x: R.x, y: R.y, w: rw(), h: rh() }; } };
})();
