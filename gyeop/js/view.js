/* view.js — 종이를 그리는 곳 (화면, 작은 그림, 내보내기가 모두 여기를 쓴다) */
(function () {
'use strict';
const HY = window.HY, { sheetsOf, events } = HY.store, { drawStroke } = HY.ink, { min, max, round, hypot } = Math;
const FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const PAPER = { day: '#FFFFFF', night: '#EFEEE9' };
const TINT = { white: [250, 251, 249], yellow: [247, 229, 150], cover: [250, 250, 247], ai: [255, 255, 255], direct: null };
const img = new Map();                                    // 사진 밑그림

/* 트레이싱지 한 장의 가장자리: 손으로 놓아서 조금씩 어긋나고, 윗변은 롤에서 찢은 자리 */
const edges = new WeakMap();
function edge(pg, sh) {
  const c0 = edges.get(sh); if (c0) return c0;
  let h = 0; for (const c of sh.id + pg.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const R = () => (h = (h * 16807 + 11) % 2147483647) / 2147483647;
  const q = new Path2D(), l = -1 - R() * 2.2, r = pg.w + 1.5 + R() * 5, t = -1.5 - R() * 3.5, b = pg.h + 1 + R() * 4.5, k = (R() - .5) * 2.4, n = round(pg.w / 5);
  q.moveTo(l, t); for (let i = 1; i < n; i++) q.lineTo(l + (r - l) * i / n, t + k * i / n + (R() - .5) * .9); q.lineTo(r, t + k); q.lineTo(r - k * .5, b); q.lineTo(l - k * .4, b - k); q.closePath();
  edges.set(sh, q); return q;
}

/* 그때의 밑그림: 도면을 새로 받으면 앞 판이 hist 에 남는다 */
function baseIx(pg, t) { if (t && pg.hist) for (let i = 0; i < pg.hist.length; i++) if (t < pg.hist[i].until) return i; return -1; }
function baseAt(pg, t) { const i = baseIx(pg, t); return i < 0 ? pg.base : pg.hist[i].base; }
function drawPaper(g, pg, px, o = {}) {
  const W = pg.w, H = pg.h, hair = max(.09, .55 / px);
  if (!o.flat) { g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(.9, 1.2, W, H); g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(2, 2.8, W, H); }
  if (pg.kind === 'cover') { HY.book.cover(g, pg, px, o); if (o.night) { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = PAPER.night; g.fillRect(0, 0, W, H); g.restore(); } return; }
  const pp = HY.paper; g.fillStyle = pg.base ? PAPER.day : pp.paint(pg.kind); g.fillRect(0, 0, W, H); if (!o.flat && pp.dark(pg)) { g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = hair; g.strokeRect(0, 0, W, H); }   // 어두운 책상 위의 검은 종이도 끝이 보이게
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  if (HY.time.is(pg)) HY.time.draw(g, pg);
  if (px > .9 || o.flat) pp.draw(g, pg.kind, W, H, px, { bk: HY.book.is(pg._st) });
  if (HY.book.is(pg._st) && pg._no > 0 && (px > .9 || o.flat)) HY.book.foot(g, pg);
  const b = baseAt(pg, o.t), old = b !== pg.base;
  if (b && !o.noBase) {
    g.globalAlpha = b.tone === undefined || b.type === 'cad' ? 1 : b.tone;
    if (b.type === 'img') { const I = img.get(b.key); if (I) g.drawImage(I, b.x || 0, b.y || 0, b.w, b.h); }
    if (b.type === 'pdf') { HY.pdf.draw(g, b, px, W, H, o); if (o.part) { const q = o.part, r = q.r; g.drawImage(q.cv, r[0], r[1], r[2] - r[0], r[3] - r[1]); } }
    if (b.type === 'cad') HY.cad.draw(g, b, px);
    if (b.type === 'q') HY.quiz.draw(g, pg, b, px);
    if (b.type === 'u') HY.quiz.drawUnit(g, pg, b);
    if (b.type === 'plan' && b.plan) { const late = it => it.v && it.v > (b.ver || 9);
      g.save(); g.translate(b.x, b.y); g.scale(b.k, b.k);
      for (const it of b.plan.items) if (!late(it)) paint(g, it, px * b.k);
      g.beginPath(); for (const [x, y, r] of b.plan.trees) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832); } g.fillStyle = 'rgba(176,176,176,.18)'; g.fill(); g.strokeStyle = '#8A8A8A'; g.lineWidth = .8; g.stroke();
      // 방위와 줄자
      g.strokeStyle = g.fillStyle = '#111'; g.lineWidth = 1.5; g.beginPath(); g.arc(1168, 560, 20, 0, 6.2832); g.stroke(); g.beginPath(); g.moveTo(1168, 544); g.lineTo(1175, 569); g.lineTo(1168, 564); g.lineTo(1161, 569); g.fill();
      g.lineWidth = 1.2; const u = 10 / b.plan.m_per_unit; for (let i = 0; i < 5; i++) { g.beginPath(); g.rect(930 + i * u, 606, u, 7); if (i % 2 === 0) g.fill(); g.stroke(); }
      g.font = `500 11px ${FONT}`; g.textAlign = 'center'; g.fillText('0', 930, 600); g.fillText('50 m', 930 + 5 * u, 600); g.textAlign = 'left';
      g.restore();
    }
    if (b.type === 'vec') for (const it of b.items) paint(g, it, px);
    for (const [x, y, z, s, w] of b.text || []) { g.font = `${w} ${z}px ${FONT}`; g.fillStyle = z < 3.5 ? '#6B6C69' : '#17181A'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); }
  }
  g.globalAlpha = 1; if (pg.cloud && pg.cloud.on && !old && !o.noCloud) HY.cad.cloud(g, pg.cloud.r, px);
  if (o.night) { g.globalCompositeOperation = 'multiply'; g.fillStyle = PAPER.night; g.fillRect(0, 0, W, H); }
  g.restore();
}
function paint(g, it, px) {
  if (!it.p) it.p = new Path2D(it.d);
  if (it.f) { g.fillStyle = it.f; g.fill(it.p); }
  if (it.s) { g.strokeStyle = it.s; g.lineWidth = max(it.w, .45 / px); g.lineCap = g.lineJoin = 'round'; g.setLineDash(it.da || []); g.stroke(it.p); g.setLineDash([]); }
}

/* 장 하나 — o.k: 몇 번째 일까지 보일지(되감기), o.lift: 비침 정도(1=그대로, 0=투명) */
/* 비치는 종이도 여러 장 덮이면 맨 아래가 안 보인다. 다 합쳐 58% 넘게는 가리지 않도록 장마다 조금씩 옅게 한다 */
const CLEAR = .42;
function veil(pg, sh) {
  if (sh.type === 'cover' || sh.off || !sh.a) return sh.a;
  const l = sheetsOf(pg).filter(s => !s.off && s.type !== 'ai'), i = l.indexOf(sh); let a = i, b = i, p = 1; if (i < 0) return sh.a;
  while (a > 0 && l[a - 1].type !== 'cover') a--; while (b < l.length - 1 && l[b + 1].type !== 'cover') b++;
  for (let k = a; k <= b; k++) p *= 1 - min(.95, l[k].a); return p >= CLEAR ? sh.a : 1 - Math.pow(1 - min(.95, sh.a), Math.log(CLEAR) / Math.log(p));
}
function drawSheet(g, pg, sh, px, o = {}) {
  const dk = HY.paper.dark(pg), T = dk && HY.paper.VEIL[sh.type] || TINT[sh.type], lift = o.lift === undefined ? 1 : o.lift;
  if (T && !o.noVeil) {
    const E = edge(pg, sh);
    g.save(); g.globalAlpha = lift;
    if (sh.type !== 'ai') { g.fillStyle = `rgba(${T},${veil(pg, sh)})`; g.fill(E); g.strokeStyle = 'rgba(0,0,0,.20)'; g.lineWidth = max(.12, .5 / px); g.stroke(E); }
    g.restore();
  }
  const k = o.k, E = events(pg, sh), see = s => s.t1 !== -1 && !s._hide && (k === undefined ? s.t1 === 0 : s._b < k && s._d >= k) && !(o.hide && o.hide.has(s.id));
  g.save(); g.globalAlpha = lift;
  let n = 0;
  if (E.length) {
    const L = E.filter(e => !e.d && e.s.P && see(e.s));
    if (o.lost) { g.lineCap = g.lineJoin = 'round'; for (const e of L) if (e.s.t1 > 0 && e.s.k !== 'l') { g.strokeStyle = 'rgba(64,140,255,.30)'; g.lineWidth = e.s.w + max(1.6, 7 / px); g.stroke(HY.ink.centerPath(e.s.P, !e.s.g || e.s.g === 'E', e.s.g === 'R' || e.s.g === 'E')); } }
    for (const e of L) if (e.s.k === 'i') { drawStroke(g, e.s, 0, dk); n++; }   // 사진은 글씨 밑에, 테이프는 붙인 때까지 쓴 것 위에
    for (const e of L) if (e.s.k === 'h') { drawStroke(g, e.s, 0, dk); n++; }
    for (const e of L) if (e.s.k !== 'h' && e.s.k !== 'i' && e.s.k !== 'l' && !(o.bare && e.s.k === 'm')) { drawStroke(g, e.s, 0, dk); n++; }
    if (HY.link) for (const e of L) if (e.s.k === 'l') HY.link.draw(g, pg, e.s, dk, k === undefined ? null : L.map(e => e.s));   // 이어 둔 글씨 밑의 실
    for (const e of E) if (!e.d && e.s.q && see(e.s)) { drawNote(g, e.s, px); n++; }
  }
  g.restore(); return n;
}

/* 되물음 쪽지: 손글씨와 섞이지 않게 활자로, 가리키는 자리와 가는 선으로 잇는다 */
function wrap(g, s, w) { if (s.includes('\n')) return s.split('\n').flatMap(q => wrap(g, q, w)); const o = []; let l = ''; for (const t of s.split(/(\s+)/)) { if (g.measureText(l + t).width > w && l.trim()) { o.push(l.trim()); l = t.trim() ? t : ''; } else l += t; } if (l.trim()) o.push(l.trim()); return o; }
function drawNote(g, n, px) {
  const z = n.z || 4.1, pad = 2.6; g.font = `500 ${z}px ${FONT}`; const L = wrap(g, n.q, n.w - pad * 2), h = L.length * z * 1.42 + pad * 2 - z * .3; n._h = h;
  if (n.ax !== undefined) {
    const cx = max(n.x, min(n.x + n.w, n.ax)), cy = max(n.y, min(n.y + h, n.ay));
    g.strokeStyle = '#1B6B57'; g.lineWidth = .3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(n.ax, n.ay); g.stroke(); g.fillStyle = '#1B6B57'; g.fillRect(n.ax - .9, n.ay - .9, 1.8, 1.8);
  }
  g.fillStyle = '#FFFFFF'; g.fillRect(n.x, n.y, n.w, h); g.strokeStyle = '#1B6B57'; g.lineWidth = .3; g.strokeRect(n.x, n.y, n.w, h);
  g.fillStyle = '#123F34'; g.textBaseline = 'top'; L.forEach((t, i) => g.fillText(t, n.x + pad, n.y + pad + i * z * 1.42)); g.textBaseline = 'alphabetic';
}

/* 작은 그림 */
function thumb(cv, pg, cssW, o = {}) {
  cv._pg = pg; cv._w = cssW; cv._o = o;                  // PDF는 그림이 나중에 온다 → 오면 다시 그린다
  const r = min(2, window.devicePixelRatio || 1), s = cssW / pg.w; cv.width = round(cssW * r); cv.height = round(pg.h * s * r); cv.style.width = cssW + 'px'; cv.style.height = pg.h * s + 'px';
  const g = cv.getContext('2d'); g.setTransform(s * r, 0, 0, s * r, 0, 0); drawPaper(g, pg, s * r, { flat: true, ...o });
  for (const sh of sheetsOf(pg)) if (!sh.off) drawSheet(g, pg, sh, s * r);
}
/* 획 몇 개만 — 모은 종이의 한 줄, 고른 획 보내기 */
function inkImage(cv, ss, H, maxW, color) {
  let b = null; for (const s of ss) b = b ? HY.ink.uni(b, s.b) : s.b; if (!b) return 0;
  const w = b[2] - b[0] + 1, h = b[3] - b[1] + 1, k = min(H / h, maxW / w), r = min(2, window.devicePixelRatio || 1);
  cv.width = Math.ceil(w * k * r); cv.height = Math.ceil(h * k * r); cv.style.width = w * k + 'px'; cv.style.height = h * k + 'px';
  const g = cv.getContext('2d'); g.setTransform(k * r, 0, 0, k * r, (.5 - b[0]) * k * r, (.5 - b[1]) * k * r); for (const s of ss) drawStroke(g, s, color); return k;
}
/* 종이 한 장을 그림으로 (Claude 에게 보여 주거나 PNG 로) */
function pageCanvas(pg, long, o = {}) {
  const s = long / max(pg.w, pg.h), cv = document.createElement('canvas'); cv.width = round(pg.w * s); cv.height = round(pg.h * s);
  const g = cv.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0); drawPaper(g, pg, s, { flat: true, noBase: o.noBase, bmp: o.bmp });
  for (const sh of sheetsOf(pg)) if (o.only ? o.only.includes(sh.id) : !sh.off) drawSheet(g, pg, sh, s, o); return cv;
}
/* PDF 밑그림은 그 크기로 새로 그린 뒤에 */
async function pageShot(pg, long, o = {}) {
  await HY.stick.need(pg);
  const b = pg.base, s = long / max(pg.w, pg.h), bmp = b && b.type === 'pdf' && !o.noBase ? await HY.pdf.sharp(b, pg.w, pg.h, s) : null, cv = pageCanvas(pg, long, { ...o, bmp });
  if (bmp && !bmp.keep) bmp.cv.width = bmp.cv.height = 0; return cv;
}
HY.view = { pageShot, veil, baseIx, baseAt, FONT, TINT, drawPaper, drawSheet, drawNote, thumb, inkImage, pageCanvas, edge, img };
})();
