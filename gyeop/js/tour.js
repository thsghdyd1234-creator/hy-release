/* tour.js — 처음 켰을 때 따라 해 보기
   설명을 읽게 하지 않고, 진짜 종이 위에 움직이는 펜을 보여 주고 그대로 따라 하게 한다. 해낸 것을 알아보고 저절로 다음으로 간다.
   쓴 종이는 첫 노트로 남는다 */
(function () {
'use strict';
const HY = window.HY, $ = id => document.getElementById(id), C = {}, A = () => HY.app, S = () => A().s, now = () => performance.now();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = () => matchMedia('(hover:hover) and (pointer:fine)').matches;
let on = false, i = -1, L = [], t0 = 0, last = 0, base = null, won = 0, raf = 0, tick = 0, note = null, card = null, cv = null, ring = null, vw = null, home0 = false;
const mine = () => S().pg.S.filter(s => !s.t1 && s.k !== 'l'), box = ss => ss.reduce((b, s) => [Math.min(b[0], s.b[0]), Math.min(b[1], s.b[1]), Math.max(b[2], s.b[2]), Math.max(b[3], s.b[3])], [1e9, 1e9, -1e9, -1e9]);
/* 손글씨 한 줄을 점 줄로 (mm) */
function word(str, x, y, h) { const G = HY.glyph || {}, k = h / 54, out = []; let cx = x; for (const ch of str) { const g = G[ch]; if (!g) { cx += h * .6; continue; } for (const q of g[1]) { const P = []; for (let n = 0; n < q.length; n += 3) P.push([cx + q[n] * k, y + (q[n + 1] - 66) * k]); out.push(P); } cx += g[0] * k; } return out; }
const zig = b => { const P = [], n = 8; for (let j = 0; j <= n; j++) P.push([j % 2 ? b[2] + 2 : b[0] - 2, b[1] + (b[3] - b[1]) * j / n]); return [P]; };
/* 쓰는 자리가 크게 보이게 */
function near() { const a = A().area(), s = S(), f = A().fitView(), w = s.cw - a.l - a.r, z = Math.max(f.s, Math.min(w / 118, 5.2)); if (w / z > s.pg.w) A().glide(f); else A().glide({ s: z, x: a.l - 12 * z, y: a.t - 24 * z - A().top(s.pi) * z }); }
const STEPS = [
  { t: () => '펜으로 따라 써 보세요', d: () => fine() ? '마우스로 써도 돼요' : '', go: near, draw: () => word('안녕', 24, 52, 17), keep: 1, ok: () => mine().length >= 3 && idle(900), finger: 1 },
  { t: () => '글씨 위를 문질러 지우세요', d: () => '지우개로 바꾸지 않아도 돼요', if: () => S().T.rub && mine().length, draw: () => mine().length ? zig(box(mine())) : [], ok: () => mine().length < base.n },
  { t: () => fine() ? 'Ctrl+Z 를 눌러 되돌리세요' : '두 손가락으로 톡 치면 되돌아와요', d: () => fine() ? '아이패드에서는 두 손가락으로 톡' : '세 손가락으로 치면 다시', if: () => C.did[1], tap: 2, ok: () => mine().length > base.n },
  { t: () => fine() ? '휠을 굴려 종이를 키워 보세요' : '두 손가락을 벌려 종이를 키워 보세요', d: () => fine() ? '스페이스를 누른 채 끌면 옮겨져요' : '한 손가락으로 밀면 옮겨져요', tap: 3, ok: () => Math.abs(S().V.s / base.s - 1) > .1 && idle(300) },
  { t: () => '네모를 그리고 할 일을 쓰세요', d: () => '네모가 있으면 할 일로 알아봐요', go: near, draw: () => [[[22, 77], [31, 76.6], [31.4, 85.6], [22.4, 86], [22, 77]], ...word('과제 내기', 37, 87, 11)], keep: 1, ok: () => HY.store.marks(S().pg).some(m => m.k === 'todo') && idle(1100), done: '할 일이 됐어요' },
  { t: () => '합격노트를 옆에 펴 보세요', d: () => '문제를 펴면 풀이 종이가 여기에 따라와요', if: () => HY.hap && HY.hap.have && !HY.hap.on, at: 'bHap', ok: () => HY.hap.on },
  { t: () => '한 번 더 누르면 닫혀요', d: () => '합격노트 로그인은 나중에 해도 돼요', if: () => HY.hap && HY.hap.on && C.did[5], at: 'bHap', wait: 2500, ok: () => !HY.hap.on },
  { t: () => '책상으로 가 보세요', d: () => '노트와 할 일이 모여 있는 곳이에요', at: 'bDesk', ok: () => !$('desk').hidden },
  { t: () => '다 했어요', d: () => HY.store.marks(note ? note.pages[0] : S().pg).length ? '방금 쓴 할 일이 "남은 것"에 모였어요. 누르면 쓴 자리로 가요' : '"첫걸음"에서 이어서 해 볼 수 있어요', end: 1 }
];
const idle = ms => !S().mode && now() - last > ms;
function start() {
  if (on || !HY.ready) return; on = true; C.did = {}; A().LS.set('tour', 1); A().LS.set('how', 1); A().LS.set('coach', 1); A().hidePop(); if (HY.hap && HY.hap.on) HY.hap.close();
  A().create('line:8', null, '첫 노트', 210, 297); note = S().st; A().pick('pen', 0);
  const el = A().el; cv = el('canvas', { id: 'tourc', 'aria-hidden': 'true' }); ring = el('i', { id: 'tourr', hidden: true }); card = el('div', { id: 'tour', role: 'status' }); document.body.append(cv, ring, card); document.body.classList.add('tour');
  L = STEPS; i = -1; last = 0; setTimeout(() => on && next(), 650); tick = setInterval(look, 150); raf = requestAnimationFrame(paint);
}
function next() { do i++; while (i < L.length && L[i].if && !L[i].if()); if (i >= L.length) return stop(); const s = L[i]; won = 0; t0 = now(); if (s.go) s.go(); base = { n: mine().length, s: S().V.s }; setTimeout(() => { if (on && L[i] === s) base.s = S().V.s; }, 420); show(); }
function show(msg) {
  const s = L[i], el = A().el, n = L.filter((q, j) => j !== 6 && !(j === 5 && !(HY.hap && HY.hap.have)) && !q.end), at = n.indexOf(i === 6 ? L[5] : s), T = S().T; card.textContent = ''; card.classList.toggle('ok', !!msg);
  if (!s.end) card.append(el('span', { cls: 'bar', 'aria-label': `${n.length}가지 가운데 ${at + 1}번째` }, n.map((q, j) => el('i', { cls: j < at || msg && j === at ? 'on' : j === at ? 'at' : '' }))));
  card.append(el('b', {}, msg || s.t()), msg || !s.d() ? '' : el('small', {}, s.d()));
  if (!msg) card.append(el('div', { cls: 'go' }, s.end ? el('button', { cls: 'main', on: { click: () => stop() } }, '시작하기') : [el('button', { on: { click: () => stop() } }, '그만하기'), s.finger && !fine() && !T.finger && !T.sawPen ? el('button', { on: { click: () => { A().finger(); show(); } } }, '펜슬이 없어요') : null, el('button', { on: { click: next } }, '넘기기')]));
}
function look() {
  if (!on || i < 0 || won) return; const s = L[i], busy = !!document.querySelector('dialog[open]') || !$('pop').hidden; card.hidden = busy; if (S().mode) last = now();
  if (!s.end && !s.at && S().st !== note) return stop(true); if (!s.at && !s.end && !$('desk').hidden) return stop(true);
  if (s.end || busy || now() - t0 < 500) return; let ok = false; try { ok = s.ok(); } catch (e) { } if (ok) { won = now(); C.did[i] = 1; show(s.done || '좋아요'); setTimeout(() => on && next(), s.at ? 500 : 1000); }
}
function stop(quiet) {
  if (!on) return; on = false; clearInterval(tick); cancelAnimationFrame(raf); [cv, ring, card].forEach(e => e.remove()); document.body.classList.remove('tour');
  if (note && !note.pages.some(p => p.S.some(q => !q.t1))) { note.gone = Date.now(); HY.store.touchStack(note); if (S().st === note && $('desk').hidden) A().toDesk(); else if (!$('desk').hidden) A().desk(); }
  else if (!$('desk').hidden) A().desk(); note = null; if (!quiet && i < L.length - 1) A().toast('이름을 누르고 "쓰는 법"에서 다시 해 볼 수 있어요');
}
/* 움직이는 펜과 손가락 */
function paint() {
  if (!on) return; raf = requestAnimationFrame(paint); const r = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
  const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); const s = L[i]; if (!s || card.hidden) { ring.hidden = true; return; } if (s.end) { ring.hidden = true; card.style.cssText = ''; return; } g.setTransform(r, 0, 0, r, 0, 0);
  const tb = $('tools').getBoundingClientRect(), sg = $('stage').getBoundingClientRect(), low = $('desk').hidden && tb.top > innerHeight * .6 && tb.width > tb.height, w_ = card.offsetWidth; card.style.cssText = s.end || !$('desk').hidden ? '' : `right:auto;margin:0;left:${Math.max(8, Math.min(innerWidth - w_ - 8, sg.left + (sg.width - w_) / 2))}px` + (low ? `;bottom:${innerHeight - tb.top + 10}px` : '');
  const b = s.at && !won ? $(s.at) : null; ring.hidden = !b; if (b) { const q = b.getBoundingClientRect(); ring.style.cssText = `left:${q.left - 4}px;top:${q.top - 2}px;width:${q.width + 4}px;height:${q.height + 4}px`; const u = calm ? .5 : (now() % 1500) / 1500; finger(g, q.left + Math.min(26, q.width / 2), q.top + q.height / 2, u); return; }
  if (won) return; const ox = $('stage').getBoundingClientRect(), P = (x, y) => { const p = A().P2S(x, y); return [p[0] + ox.left, p[1] + ox.top]; }, t = (now() - Math.max(t0 + 500, last ? last + 1800 : 0)) / 1000;
  if (s.tap) { if (t < 0) return; const [cx, cy] = [ox.left + ox.width * .5, ox.top + ox.height * .42]; if (fine()) return; const u = calm ? .5 : (t % 1.9) / 1.9; if (s.tap === 2) { finger(g, cx - 34, cy, u); finger(g, cx + 34, cy - 14, u); } else { const e = Math.min(1, Math.max(0, (u - .15) / .55)), d = 24 + 80 * (1 - Math.pow(1 - e, 2)), a = u < .85 ? 1 : (1 - u) / .15; dot(g, cx - d, cy + d * .5, a, 1); dot(g, cx + d, cy - d * .5, a, 1); } return; }
  const Q = s.draw(); if (!Q.length) return; let all = 0; const len = Q.map(p => { let l = 0; for (let n = 1; n < p.length; n++) l += Math.hypot(p[n][0] - p[n - 1][0], p[n][1] - p[n - 1][1]); all += l + 5; return l; });
  const z = S().V.s; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = s.keep ? 'rgba(40,86,150,.34)' : 'rgba(40,86,150,.5)'; g.lineWidth = Math.max(2, .9 * z);
  const line = (p, l) => { g.beginPath(); let a = P(...p[0]); g.moveTo(...a); for (let n = 1; n < p.length && l > 0; n++) { const d = Math.hypot(p[n][0] - p[n - 1][0], p[n][1] - p[n - 1][1]) || 1e-6, k = Math.min(1, l / d); a = P(p[n - 1][0] + (p[n][0] - p[n - 1][0]) * k, p[n - 1][1] + (p[n][1] - p[n - 1][1]) * k); g.lineTo(...a); l -= d; } g.stroke(); return a; };
  if (calm || t < 0) { if (s.keep || calm) Q.forEach(p => line(p, 1e9)); return; }          // 따라 쓰는 동안에는 옅은 본만 남긴다
  const T = all / (s.keep ? 75 : 95), u = t % (T + 1.6); let go = Math.min(1, u / T) * all, tip = null; if (s.keep) { g.save(); g.globalAlpha = .45; Q.forEach(p => line(p, 1e9)); g.restore(); }
  for (let n = 0; n < Q.length; n++) { if (go <= 0) break; tip = line(Q[n], Math.min(go, len[n])); if (go < len[n] + 5 && n + 1 < Q.length && go > len[n]) { const k = (go - len[n]) / 5, q = P(...Q[n + 1][0]); tip = [tip[0] + (q[0] - tip[0]) * k, tip[1] + (q[1] - tip[1]) * k - 8 * Math.sin(k * Math.PI)]; } go -= len[n] + 5; }
  if (tip) pencil(g, ...tip);
}
function pencil(g, x, y) { g.save(); g.translate(x, y); g.rotate(.62); g.lineWidth = 1.6; g.strokeStyle = '#17181A'; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-7, -20); g.lineTo(-7, -118); g.quadraticCurveTo(-7, -124, 0, -124); g.quadraticCurveTo(7, -124, 7, -118); g.lineTo(7, -20); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-7, -20); g.lineTo(7, -20); g.stroke(); g.fillStyle = '#17181A'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-2.400, -7); g.lineTo(2.400, -7); g.fill(); g.restore(); }
function dot(g, x, y, a, k) { g.globalAlpha = a; g.beginPath(); g.arc(x, y, 19 * k, 0, 7); g.fillStyle = 'rgba(40,86,150,.3)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(40,86,150,.9)'; g.stroke(); g.globalAlpha = 1; }
function finger(g, x, y, u) { const e = u < .3 ? u / .3 : 1, a = u < .75 ? 1 : (1 - u) / .25; dot(g, x, y, a * Math.min(1, u * 6), 1.5 - .5 * e); if (u > .3) { const k = (u - .3) / .7; g.globalAlpha = (1 - k) * .8; g.beginPath(); g.arc(x, y, 19 + 24 * k, 0, 7); g.lineWidth = 2; g.strokeStyle = 'rgba(40,86,150,.9)'; g.stroke(); g.globalAlpha = 1; } }
/* 처음 쓰는 사람에게만 저절로. 다른 기기에서 쓰던 것이 내려오는 중이면 기다렸다가, 내 종이가 하나라도 있으면 하지 않는다 */
function auto(own) {
  const LS = A().LS; if (LS.get('tour', 0) || HY.home && HY.home.tab || /^#./.test(location.hash) || HY.share && HY.share.shown) return; let n = 0;
  const t = setInterval(() => { if (on || LS.get('tour', 0) || ++n > 1200) return clearInterval(t); if (own().length) { LS.set('tour', 1); return clearInterval(t); } if (n < 3 || $('desk').hidden || !$('pop').hidden || document.querySelector('dialog[open]') || HY.acct && HY.acct.me && !(HY.gd && HY.gd.S.synced)) return; clearInterval(t); start(); }, 500);
}
HY.tour = { start, stop, auto, get on() { return on; }, get at() { return i; } };
})();
