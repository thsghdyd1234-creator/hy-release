/* book.js — 필기용 노트
   표지가 있고, 마지막 쪽에 쓰기 시작하면 다음 쪽이 저절로 붙는다. 쓴 날과 쪽 번호도 저절로 적힌다.
   쪽 이름을 <노트>-<몇째> 로 정해 두어서, 두 기기가 따로 다음 쪽을 붙여도 같은 쪽이 된다 */
(function () {
'use strict';
const HY = window.HY, M = HY.store, { max, min, round } = Math, day = ['일', '월', '화', '수', '목', '금', '토'];
const COVER = { kraft: ['크라프트', '#C2A177', '#FBFAF6'], board: ['그레이보드', '#A9ACA9', '#FBFAF6'], kent: ['켄트지', '#EFEEE9', '#FFFFFF'], green: ['풀색 천', '#4F7060', '#FBFAF6'], sky: ['하늘', '#93B3C8', '#FBFAF6'], brick: ['벽돌', '#B5654E', '#FBFAF6'], lilac: ['라벤더', '#A99BC4', '#FBFAF6'], navy: ['남색', '#2B3A55', '#FBFAF6'], ink: ['먹', '#2D2F31', '#FBFAF6'] };
const SIZE = { b5: [182, 257, 'B5'], a5: [148, 210, 'A5'], a4: [210, 297, 'A4'] };
const num = p => +((/-(\d+)$/.exec(p.id) || [])[1] || 0), nextN = st => M.every(st).reduce((m, p) => max(m, num(p)), 0) + 1;
const sheet = (st, n, w, h, kind) => M.lay(M.mkPage({ id: st.id + '-' + n, w, h, kind, auto: 1 }), st.made);
function make(title, o = {}) {
  const [w, h] = o.wh || SIZE[o.size || 'b5'], st = M.mkStack({ id: o.id || M.uid(), title, made: o.made || M.now(), m: M.now(), book: { cover: o.cover || HY.look && HY.look.L.cover || 'kraft', paper: o.paper || HY.paper.name('line', 7, HY.look ? HY.look.L.paper : 'white') } });
  st.pages = [sheet(st, 0, w, h, 'cover'), sheet(st, 1, w, h, st.book.paper)]; return M.arrange(st);
}
/* 다음 쪽의 종이. 날짜가 있는 종이는 하루(한 주, 한 달) 뒤로 넘어간다 */
function after(st, q) { if (q.kind !== 'cover' && !q.base) return HY.paper.step(q.kind); const t = HY.paper.parse(st.book.paper); if (!t.T.date) return st.book.paper; const l = st.pages.filter(p => HY.paper.parse(p.kind).t === t.t).pop(); return l ? HY.paper.step(l.kind) : st.book.paper; }
const inked = p => p.S.some(s => s.t1 === 0);
/* 맨 뒤 쪽에 쓰면 빈 쪽 하나를 더 붙인다. 되돌리기 목록에는 넣지 않는다(빈 종이가 붙은 것뿐이라) */
function grow(st) {
  if (!HY.book.is(st)) return null; const p = st.pages[st.pages.length - 1]; if (p.kind !== 'cover' && !inked(p)) return null;
  const q = p.kind === 'cover' ? st.pages[1] || p : p, n = sheet(st, nextN(st), q.w, q.h, after(st, q)); n.ord = p.ord + 1; n.om = M.now(); st.pages.push(n); M.arrange(st); M.touchStack(st); return n;
}
/* 노트를 펴면 마지막에 쓰던 쪽으로 */
function last(st) { let b = null, t = 0; for (const p of st.pages) for (const s of p.S) if (s.t1 === 0 && s.t0 > t && p.kind !== 'cover') { t = s.t0; b = p; } return b || st.pages[1] || st.pages[0]; }
const born = p => { if (p._day === null || p._day === undefined) { let t = 0; for (const s of p.S) if (s.t1 === 0 && (!t || s.t0 < t)) t = s.t0; p._day = t; } return p._day; };
const dayOf = t => { const d = new Date(t); return `${d.getMonth() + 1}.${d.getDate()} ${day[d.getDay()]}`; };
/* 차례: 쪽마다 맨 위에 쓴 줄이 제목이 된다 */
function toc(st) { const out = []; for (const p of st.pages) { if (p.kind === 'cover' || !inked(p)) continue; const L = M.lines(p).filter(l => l.b[3] - l.b[1] > 2 && l.b[2] - l.b[0] > 8).sort((a, b) => a.b[1] - b.b[1] || a.b[0] - b.b[0]); out.push({ p, l: L[0] || null, at: born(p) }); } return out; }
/* 낱장을 노트로 묶기 / 풀기 */
function bind(st) { const p = st.pages[0], id = st.id + '-c', old = M.every(st).find(q => q.id === id); st.book = { cover: 'kraft', paper: p.kind === 'plain' || p.kind === 'cover' ? 'line7' : p.kind }; if (old) { old.gone = 0; old.gm = max(M.now(), (old.gm || 0) + 1); } else { const c = M.lay(M.mkPage({ id, w: p.w, h: p.h, kind: 'cover', auto: 1 }), st.made); c.ord = p.ord - 1; c.om = M.now(); st.pages.unshift(c); } M.arrange(st); grow(st); M.touchStack(st); }
function unbind(st) { const c = st.pages.find(p => p.kind === 'cover'); st.book = { off: 1, cover: st.book.cover, paper: st.book.paper }; if (c && st.pages.length > 1) { c.gone = M.now(); c.gm = max(M.now(), (c.gm || 0) + 1); } M.arrange(st); M.touchStack(st); }

/* ── 그리기 ── */
const label = p => { const W = p.w, H = p.h, w = W * .56, h = W * .27, x = (W + W * .055 - w) / 2; return [x, H * .19, w, h]; };
function cover(g, p, px, o) {
  const st = p._st, B = COVER[st && st.book && st.book.cover] || COVER.kraft, W = p.w, H = p.h, [x, y, w, h] = label(p), dark = B === COVER.ink || B === COVER.navy || B === COVER.green, F = HY.view.FONT;
  if (!o.flat) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(1.2, 1.6, W, H); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(2.6, 3.4, W, H); }
  g.fillStyle = B[1]; g.fillRect(0, 0, W, H); g.fillStyle = dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)'; g.fillRect(0, 0, W * .055, H); g.fillStyle = dark ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.2)'; g.fillRect(W * .055, 0, max(.25, .7 / px), H);
  g.fillStyle = B[2]; g.fillRect(x, y, w, h); g.strokeStyle = dark ? '#17181A' : 'rgba(23,24,26,.75)'; g.lineWidth = max(.3, .8 / px); g.strokeRect(x, y, w, h); g.lineWidth = max(.13, .5 / px); g.strokeRect(x + 1.6, y + 1.6, w - 3.2, h - 3.2);
  g.beginPath(); g.moveTo(x + w * .1, y + h * .58); g.lineTo(x + w * .9, y + h * .58); g.moveTo(x + w * .1, y + h * .82); g.lineTo(x + w * .9, y + h * .82); g.strokeStyle = 'rgba(40,90,140,.35)'; g.stroke();
  if (st && !p.S.some(s => s.t1 === 0 && s.b[3] > y && s.b[1] < y + h)) { let z = w * .1; g.fillStyle = '#17181A'; g.textAlign = 'center'; g.font = `700 ${z}px ${F}`; const tw = g.measureText(st.title).width; if (tw > w * .84) { z *= w * .84 / tw; g.font = `700 ${z}px ${F}`; } g.fillText(st.title, x + w / 2, y + h * .52); g.textAlign = 'left'; }   // 이름표에 직접 쓰면 적힌 글씨만 남는다
}
function foot(g, p) {
  const F = HY.view.FONT, W = p.w, H = p.h, n = p._no, own = !p.base && HY.paper.parse(p.kind).T.date, t = own ? 0 : born(p); g.font = `500 3.1px ${F}`; g.fillStyle = HY.paper.dark(p) ? 'rgba(255,255,255,.55)' : 'rgba(23,24,26,.5)';   /* 날짜가 찍힌 종이에는 또 적지 않는다 */ const odd = n % 2;
  g.textAlign = odd ? 'right' : 'left'; g.fillText(String(n), odd ? W - 9 : 9, H - 4.6); if (t) { g.textAlign = 'right'; g.font = `500 3.5px ${F}`; g.fillText(dayOf(t), W - 9, 11.5); } g.textAlign = 'left';
}
HY.book = { COVER, SIZE, make, grow, last, toc, bind, unbind, cover, foot, inked, born, dayOf, sheet, nextN, is: st => !!(st && st.book && !st.book.off) };
})();
