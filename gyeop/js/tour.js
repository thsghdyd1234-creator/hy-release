/* tour.js — 처음 켰을 때 따라 해 보기
   설명을 읽게 하지 않고, 진짜 종이 위에 움직이는 펜을 보여 주고 그대로 따라 하게 한다. 해낸 것을 알아보고 저절로 다음으로 간다.
   연습한 종이는 끝나면 저절로 지운다 */
(function () {
'use strict';
const HY = window.HY, $ = id => document.getElementById(id), C = {}, A = () => HY.app, S = () => A().s, now = () => performance.now();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = () => matchMedia('(hover:hover) and (pointer:fine)').matches;
let on = false, kind = '', lab = null, was = null, i = -1, L = [], t0 = 0, last = 0, base = null, won = 0, raf = 0, tick = 0, note = null, card = null, cv = null, ring = null, vw = null, home0 = false;
const mine = () => S().pg.S.filter(s => !s.t1 && s.k !== 'l'), box = ss => ss.reduce((b, s) => [Math.min(b[0], s.b[0]), Math.min(b[1], s.b[1]), Math.max(b[2], s.b[2]), Math.max(b[3], s.b[3])], [1e9, 1e9, -1e9, -1e9]);
/* 손글씨 한 줄을 점 줄로 (mm) */
function word(str, x, y, h) { const G = HY.glyph || {}, k = h / 54, out = []; let cx = x; for (const ch of str) { const g = G[ch]; if (!g) { cx += h * .6; continue; } for (const q of g[1]) { const P = []; for (let n = 0; n < q.length; n += 3) P.push([cx + q[n] * k, y + (q[n + 1] - 66) * k]); out.push(P); } cx += g[0] * k; } return out; }
const zig = b => { const P = [], n = 8; for (let j = 0; j <= n; j++) P.push([j % 2 ? b[2] + 2 : b[0] - 2, b[1] + (b[3] - b[1]) * j / n]); return [P]; };
/* 쓰는 자리가 크게 보이게 */
function near() { const a = A().area(), s = S(), f = A().fitView(), w = s.cw - a.l - a.r, z = Math.max(f.s, Math.min(w / 118, 5.2)); if (w / z > s.pg.w) A().glide(f); else A().glide({ s: z, x: a.l - 12 * z, y: a.t - 24 * z - A().top(s.pi) * z }); }
const kin = f => S().pg.S.some(s => s.f === f && !s.t1), tool_ = () => document.querySelector('#pop:not([hidden]) .li') ? null : [...document.querySelectorAll('#tools [aria-label="할 일"],#tools .more_t')].find(b => b.offsetWidth), spot = P => { const p = A().P2S(P[0], P[1]), o = $('stage').getBoundingClientRect(); return [p[0] + o.left, p[1] + o.top]; };
/* 할 일을 도구에서 꺼내 놓고, 옆에 쓴다 */
const TODO = y => [
  { t: () => '할 일을 꺼내세요', d: () => tool_() && tool_().classList.contains('more_t') ? '더 꺼내기 안에 있어요' : '펜 옆에 있어요', go: near, at: () => tool_(), ok: () => S().T.tool === 'mk' || kin('td') },
  { t: () => '쓸 자리를 톡 누르세요', d: () => '네모가 그 자리에 놓여요', pt: () => spot([27, y + 4]), back: () => S().T.tool !== 'mk' && !kin('td'), ok: () => kin('td') },
  { t: () => '옆에 할 일을 쓰세요', d: () => '', back: () => !kin('td'), draw: () => { const s = S().pg.S.filter(s => s.f === 'td' && !s.t1).pop(); return s ? word('과제 내기', s.b[2] + 4, s.b[3] + 1, 10) : []; }, keep: 1, ok: () => HY.store.marks(S().pg).some(m => m.k === 'todo' && m.text.length > 1) && idle(1100), done: '할 일이 됐어요' }
];
const STEPS = [
  { t: () => '펜으로 따라 써 보세요', d: () => fine() ? '마우스로 써도 돼요' : '', go: near, draw: () => word('안녕', 24, 52, 17), keep: 1, ok: () => mine().length >= 3 && idle(900), finger: 1 },
  { t: () => '글씨 위를 문질러 지우세요', d: () => '지우개로 바꾸지 않아도 돼요', if: () => S().T.rub && mine().length, draw: () => mine().length ? zig(box(mine())) : [], ok: () => mine().length < base.n },
  { t: () => fine() ? 'Ctrl+Z 를 눌러 되돌리세요' : '두 손가락으로 톡 치면 되돌아와요', d: () => fine() ? '아이패드에서는 두 손가락으로 톡' : '세 손가락으로 치면 다시', if: () => C.did[1], tap: 2, ok: () => mine().length > base.n },
  { t: () => fine() ? '휠을 굴려 종이를 키워 보세요' : '두 손가락을 벌려 종이를 키워 보세요', d: () => fine() ? '스페이스를 누른 채 끌면 옮겨져요' : '한 손가락으로 밀면 옮겨져요', tap: 3, ok: () => Math.abs(S().V.s / base.s - 1) > .1 && idle(300) },
  ...TODO(77),
  { t: () => '합격노트를 옆에 펴 보세요', d: () => '문제를 펴면 풀이 종이가 여기에 따라와요', if: () => HY.hap && HY.hap.have && !HY.hap.on, at: 'bHap', ok: () => HY.hap.on, win: () => { C.hap = 1; } },
  { t: () => '한 번 더 누르면 닫혀요', d: () => '합격노트 로그인은 나중에 해도 돼요', sub: 1, if: () => HY.hap && HY.hap.on && C.hap, at: 'bHap', wait: 2500, ok: () => !HY.hap.on },
  { t: () => '책상으로 가 보세요', d: () => '노트와 할 일이 모여 있는 곳이에요', at: 'bDesk', ok: () => !$('desk').hidden },
  { t: () => '다 했어요', d: () => HY.store.marks(note ? note.pages[0] : S().pg).length ? '방금 쓴 할 일이 "남은 것"에 모였어요. 끝나면 네모를 누르고, ×로 지워요' : '"첫걸음"에서 이어서 해 볼 수 있어요', end: 1 }
];
/* ── 생소한 것 하나씩 ── 연습 종이에서 해 보고, 끝나면 종이째 없어진다 */
const B_ = q => () => typeof q === 'string' ? $(q) || document.querySelector(q) : q(), sel = () => S().sel, LINK = () => S().pg.S.filter(s => s.k === 'l' && !s.t1), past = () => !!S().cut;
const at_ = (P, dy = 0) => { const p = A().P2S(P[0], P[1]), o = $('stage').getBoundingClientRect(); return [p[0] + o.left, p[1] + o.top + dy]; };
const TIE = [
  { t: () => '올가미를 누르세요', d: () => '글씨를 고르는 도구예요', at: B_('#tools [aria-label="올가미"]'), ok: () => S().T.tool === 'la' },
  { t: () => '"양생 5일"을 둘러싸 보세요', d: () => '', draw: () => { const b = box(mine()), P = [], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, rx = (b[2] - b[0]) / 2 + 6, ry = (b[3] - b[1]) / 2 + 5; for (let n = 0; n <= 40; n++) { const a = -2 + n / 40 * 6.4; P.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return [P]; }, ok: () => sel() && sel().ss.length > 2 },
  { t: () => '바늘을 "양생"으로 끌어다 놓으세요', d: () => '실이 따라와요', back: () => !sel() && !LINK().length && !document.body.classList.contains('sewing'), drag: () => { const k = $('knot'), r = lab && lab.row(); if (!k || k.hidden || !r) return null; const a = k.getBoundingClientRect(), b = r.getBoundingClientRect(); return [[a.left + 16, a.top + a.height / 2], [b.left + b.width * .45, b.top + b.height * .5]]; }, ok: () => LINK().length > 0, done: '이어졌어요' },
  { t: () => '글씨 끝의 매듭을 눌러 보세요', d: () => '이어 둔 개념이 바로 펴져요', pt: () => { const s = LINK()[0], r = s && HY.link.rows(S().pg, s); if (!r || !r.length) return null; const q = r[r.length - 1]; return at_([q[1] + 2, q[3] + 1.2]); }, ok: () => lab && lab.seen, done: '개념에도 내 글씨가 붙었어요' },
  { t: () => '다 했어요', d: () => '진짜 합격노트에서도 똑같아요. 연습한 종이는 지웠어요', end: 1, more: () => HY.hap && HY.hap.have ? ['합격노트 펴서 해 보기', () => { const s = HY.store.D.stacks.filter(s => !s.gone && !s.sample).sort((a, b) => b.seen - a.seen)[0]; s ? A().openStack(s) : A().create('line:8', null, '새 노트'); HY.hap.open(); }] : null }
];
const PAST = [
  { t: () => '되감기를 누르세요', d: () => '"3일"을 지우고 "7일"로 고쳐 쓴 종이예요', at: 'bEdge', ok: () => $('grip').offsetWidth > 0 },
  { t: () => '손잡이를 아래로 천천히 끌어 보세요', d: () => '쓴 순서대로 거꾸로 돌아가요', drag: () => { const r = $('grip').getBoundingClientRect(), e = $('edge').getBoundingClientRect(); return r.width ? [[r.left + r.width / 2, r.top + r.height / 2], [r.left + r.width / 2, Math.min(e.bottom - 8, r.top + (e.bottom - r.top) * .5)]] : null; }, ok: () => past() && !S().mode && A().lost() * 2 >= C.lost && idle(500), win: () => { const s = S(), sh = HY.store.sheetsOf(s.pg)[0], E = HY.store.events(s.pg, sh); A().setCut({ i: s.cut.i, k: E.findIndex(e => e.d) }); }, done: '지운 "3일"이 다시 보여요' },
  { t: () => '지운 글씨를 가져와 보세요', d: () => '되감은 자리에서 지금 종이로 옮겨 와요', at: 'cLost', back: () => !past() && mine().length <= C.n0, ok: () => !past() && mine().length > C.n0, done: '지웠던 글씨가 돌아왔어요' },
  { t: () => '다 했어요', d: () => '잘못 지웠거나 예전 풀이가 궁금할 때 쓰세요. 연습한 종이는 지웠어요', end: 1 }
];
const MINI = [
  { t: () => fine() ? '휠을 굴려 크게 키우세요' : '두 손가락을 벌려 크게 키우세요', d: () => '왼쪽 작은 그림에 네모가 생겨요', tap: 3, ok: () => !$('mini').querySelector('i').hidden && S().V.s > base.s * 1.35 && idle(400) },
  { t: () => '미리보기에서 네모를 끌어 보세요', d: () => '보고 싶은 자리로 바로 가요', back: () => $('mini').querySelector('i').hidden, drag: () => { const a = $('mini').querySelector('i').getBoundingClientRect(), b = $('mini').getBoundingClientRect(); return [[a.left + a.width / 2, a.top + a.height / 2], [b.left + b.width / 2, b.bottom - a.height / 2 - 4]]; }, ok: () => Math.abs(S().V.y - base.y) > 60 && idle(500) },
  { t: () => '다 했어요', d: () => '톡 눌러도 그 자리로 가요. 연습한 종이는 지웠어요', end: 1 }
];
const got = k => HY.store.marks(S().pg).some(m => m.k === k), star = (x, y, r) => { const P = []; for (let n = 0; n <= 5; n++) { const a = -Math.PI / 2 + n * Math.PI * .8; P.push([x + r * Math.cos(a), y + r * Math.sin(a)]); } return [P]; };
const MARK = [
  ...TODO(59),
  { t: () => '끝난 일은 네모 안에 ✓를 그으세요', d: () => fine() ? '' : '손가락으로 톡 눌러도 돼요', draw: () => { const m = HY.store.marks(S().pg).find(m => m.k === 'todo'); if (!m) return []; const [a, b, c, e] = m.b; return [[[a + .15 * (c - a), b + .5 * (e - b)], [a + .42 * (c - a), b + .88 * (e - b)], [c + 1, b - 1]]]; }, ok: () => HY.store.marks(S().pg).some(m => m.k === 'todo' && m.done), done: '끝난 것이 됐어요' },
  { t: () => '모르는 줄 끝에 물음표를 쓰세요', d: () => '모르는 것만 따로 모여요', draw: () => { const b = box(mine().filter(s => s.b[1] > 70 && s.b[3] < 102)), x = b[2] + 7, y = b[1]; const P = []; for (let n = 0; n <= 12; n++) { const a = Math.PI + n / 12 * Math.PI * 1.35; P.push([x + 3 * Math.cos(a), y + 3 + 3 * Math.sin(a)]); } P.push([x + .4, y + 7.6], [x, y + 9.4]); return [P, [[x, y + 12.2], [x + .2, y + 12.4]]]; }, keep: 1, ok: () => got('ask') && idle(500), done: '물음이 됐어요' },
  { t: () => '중요한 줄 앞에 별을 그리세요', d: () => '한 번에 그으면 알아봐요', draw: () => star(22, 117, 5), keep: 1, ok: () => got('star') && idle(500), done: '중요한 것이 됐어요' },
  { t: () => '다 했어요', d: () => '□ 할 일, ? 모르는 것, ★ 중요한 것이 책상의 "남은 것"에 모여요. 물음표와 별도 도구에서 꺼낼 수 있어요', end: 1 }
];
const LESSON = { mark: MARK, tie: TIE, past: PAST, mini: MINI };
/* 연습 종이: 저장도, 올리기도 하지 않는다 */
function sheet_(k) {
  const M = HY.store, p = M.mkPage({ kind: 'line:8', w: 210, h: 297 }), sh = M.mkSheet({ name: '첫 장', type: 'direct', a: 0, z: 1 }); p.sheets.push(sh); let t = Date.now() - 9e5; const put = (s, x, y, h, o = {}) => word(s, x, y, h).map(P => { const q = M.mkStroke({ sh: sh.id, w: .7, P: P.flatMap(a => [a[0], a[1], .5]), t0: t += 700, du: 300, ...o }); p.S.push(q); return q; });
  if (k === 'tie') put('양생 5일', 26, 92, 14); if (k === 'mini') { put('양생 5일', 26, 60, 14); put('거푸집', 26, 150, 14); put('설계 강도', 26, 250, 14); }
  if (k === 'mark') { put('양생 5일', 26, 93, 13); put('설계 강도', 32, 123, 13); } if (k === 'past') { put('양생', 26, 92, 14); const a = put('3일', 70, 92, 14); t += 3000; a.forEach(q => q.t1 = t += 40); C.lost = a.length; put('7일', 70, 92, 14); }
  const s = M.arrange(M.mkStack({ title: '연습', pages: [p] })); s.tmp = 1; s.sample = 1; M.D.stacks.push(s); return s;
}
/* 옆에 펴 둔 합격노트를 흉내 낸 작은 판 */
function mkLab() {
  const el = A().el, R = [['물시멘트비', '물 무게를 시멘트 무게로 나눈 값'], ['양생', '굳을 때까지 촉촉하고 따뜻하게 지키기'], ['슬럼프', '반죽이 얼마나 무른지 재는 값']], box_ = el('div', { id: 'lab' }, el('small', {}, '합격노트 (연습)'), R.map(([n, d]) => el('div', { cls: 'r' }, el('b', {}, n), el('span', {}, d)))); document.body.append(box_);
  const rows = [...box_.querySelectorAll('.r')]; let hot = null; const o = { seen: false, row: () => rows[1], el: box_,
    at(x, y) { const j = rows.findIndex(r => { const b = r.getBoundingClientRect(); return x > b.left && x < b.right && y > b.top && y < b.bottom; }), r = rows[j]; if (hot !== r) { if (hot) hot.classList.remove('hot'); if (r) r.classList.add('hot'); hot = r; } if (!r) return null; const n = R[j][0]; return { a: 'hn:u/arch/practice#k:' + n, n }; },
    tied() { if (hot) hot.classList.remove('hot'); const s = LINK()[0], n = s && HY.link.of(s).n, r = rows[R.findIndex(q => q[0] === n)] || rows[1]; o.row = () => r; if (r.querySelector('canvas')) return; const c = el('canvas'), I = mine(), b = box(I), k = 26 / (b[3] - b[1]), d = Math.min(2, devicePixelRatio || 1); c.width = (b[2] - b[0] + 3) * k * d; c.height = 30 * d; c.style.cssText = `width:${(b[2] - b[0] + 3) * k}px;height:30px`; const g = c.getContext('2d'); g.setTransform(k * d, 0, 0, k * d, (1.5 - b[0]) * k * d, (1 - b[1]) * k * d); I.forEach(q => HY.ink.drawStroke(g, q, 0, false)); r.append(c); },
    go() { o.seen = true; const r = o.row(); r.classList.remove('lit'); void r.offsetWidth; r.classList.add('lit'); }, bye() { box_.remove(); } }; return o;
}
const idle = ms => !S().mode && now() - last > ms;
function start(k) {
  if (on || !HY.ready) return; on = true; kind = LESSON[k] ? k : ''; C.did = {}; if (S().cut) A().setCut(null); A().LS.set('tour', 1); A().LS.set('how', 1); A().LS.set('coach', 1); A().hidePop(); if (HY.hap && HY.hap.on) HY.hap.close();
  A().shutEdge(); if (kind) { was = { st: S().st, tool: S().T.tool, i: S().T.i, fw: S().T.fw }; S().T.fw = false; note = sheet_(kind); A().openStack(note); A().pick('pen', S().T.i); C.n0 = mine().length; if (kind === 'tie') HY.link.lab = lab = mkLab(); }
  else { A().create('line:8', null, '첫 노트', 210, 297); note = S().st; A().pick('pen', 0); }
  const el = A().el; cv = el('canvas', { id: 'tourc', 'aria-hidden': 'true' }); ring = el('i', { id: 'tourr', hidden: true }); card = el('div', { id: 'tour', role: 'status' }); document.body.append(cv, ring, card); document.body.classList.add('tour');
  L = LESSON[kind] || STEPS; i = -1; last = 0; setTimeout(() => { if (!on) return; if (kind === 'tie') seat(); next(); }, 650); tick = setInterval(look, 150); raf = requestAnimationFrame(paint);
}
/* 글씨가 연습 판과 겹치지 않게 앉힌다 */
function seat() { const s = S(), a = A().area(), r = lab.el.getBoundingClientRect(), o = $('stage').getBoundingClientRect(), side = r.left - o.left > a.l + 300, w = (side ? r.left - o.left : s.cw - a.r) - a.l, b = box(mine()), z = Math.max(2, Math.min((w - 130) / (b[2] - b[0]), 4.6)), top = side ? s.ch * .4 : r.bottom - o.top + 70; A().glide({ s: z, x: a.l + 34 - b[0] * z, y: top - b[1] * z }); }
function next() { do i++; while (i < L.length && L[i].if && !L[i].if()); if (i >= L.length) return stop(); const s = L[i]; won = 0; t0 = now(); if (s.go) s.go(); base = { n: mine().length, s: S().V.s, y: S().V.y }; setTimeout(() => { if (on && L[i] === s) { base.s = S().V.s; base.y = S().V.y; } }, 420); show(); }
function show(msg) {
  const s = L[i], el = A().el, n = L.filter((q, j) => !q.sub && !(q.at === 'bHap' && !(HY.hap && HY.hap.have)) && !q.end), at = n.indexOf(L.slice(0, i + 1).filter(q => !q.sub).pop()), T = S().T; card.textContent = ''; card.classList.toggle('ok', !!msg);
  if (!s.end) card.append(el('span', { cls: 'bar', 'aria-label': `${n.length}가지 가운데 ${at + 1}번째` }, n.map((q, j) => el('i', { cls: j < at || msg && j === at ? 'on' : j === at ? 'at' : '' }))));
  card.append(el('b', {}, msg || s.t()), msg || !s.d() ? '' : el('small', {}, s.d()));
  if (!msg) card.append(el('div', { cls: 'go' }, s.end ? kind ? [s.more && s.more() ? el('button', { on: { click: () => { const f = s.more()[1]; stop(); f(); } } }, s.more()[0]) : null, el('button', { cls: 'main', on: { click: () => stop() } }, '닫기')] : el('button', { cls: 'main', on: { click: () => stop() } }, '시작하기') : [el('button', { on: { click: () => stop() } }, '그만하기'), s.finger && !fine() && !T.finger && !T.sawPen ? el('button', { on: { click: () => { A().finger(); show(); } } }, '펜슬이 없어요') : null, el('button', { on: { click: next } }, '넘기기')]));
}
function look() {
  if (!on || i < 0 || won) return; const s = L[i], busy = !!document.querySelector('dialog[open]') || !$('pop').hidden; card.hidden = busy; if (S().mode) last = now();
  if (kind && !s.end && (S().st !== note || !$('desk').hidden || HY.hap && HY.hap.on)) return stop(true); if (!s.end && !s.at && S().st !== note) return stop(true); if (!s.at && !s.end && !$('desk').hidden) return stop(true);
  if (lab && LINK().length) lab.tied(); if (s.end || busy || now() - t0 < 500) return; if (s.back && now() - t0 > 900 && !S().mode && s.back()) { i -= 2; return next(); } let ok = false; try { ok = s.ok(); } catch (e) { } if (ok) { won = now(); C.did[i] = 1; if (s.win) s.win(); show(s.done || '좋아요'); setTimeout(() => { if (!on) return; next(); if (kind && L[i] && L[i].end) { A().stepDone(kind); sweep(); } }, s.done ? 1700 : s.at ? 500 : 1000); }
}
/* 연습 종이를 치우고 책상으로 */
function sweep() {
  if (!note || !note.tmp) return; const D = HY.store.D, n = note; note = null; if (lab) { lab.bye(); lab = HY.link.lab = null; } A().shutEdge(); A().clearSel(); const T = S().T, w = was || {}; T.fw = w.fw; was = null; D.stacks.splice(D.stacks.indexOf(n), 1);
  if (S().st === n) { const b = w.st && w.st !== n && !w.st.gone && D.stacks.includes(w.st) ? w.st : D.stacks.filter(s => !s.gone).sort((a, b) => b.seen - a.seen)[0]; if (b) { $('desk').hidden = true; A().openStack(b); } } A().pick(['pen', 'hi'].includes(w.tool) ? w.tool : 'pen', w.i); A().toDesk();
}
function stop(quiet) {
  if (!on) return; on = false; clearInterval(tick); cancelAnimationFrame(raf); [cv, ring, card].forEach(e => e.remove()); document.body.classList.remove('tour'); if (kind) { const end = i >= L.length - 1; sweep(); if (!$('desk').hidden) A().gather(); kind = ''; if (!end && !quiet) A().toast('연습한 종이는 지웠어요'); return; }
  if (note) { const n = note, M = HY.store, empty = !n.pages.some(p => p.S.some(q => !q.t1)), set = v => { n.gone = v; M.touchStack(n); if (S().st === n && $('desk').hidden) A().toDesk(); else if (!$('desk').hidden) A().desk(); }; note = null; if (HY.store.marks(n.pages[0]).length) A().stepDone('mark'); set(Date.now()); if (!empty) return setTimeout(() => A().toast('연습한 종이는 지웠어요', '남겨 두기', () => set(0)), 300); }
  else if (!$('desk').hidden) A().desk(); note = null; if (!quiet && i < L.length - 1) A().toast('책상의 "따라 하기"에서 다시 해 볼 수 있어요');
}
/* 움직이는 펜과 손가락 */
function paint() {
  if (!on) return; raf = requestAnimationFrame(paint); const r = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
  const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); const s = L[i]; if (!s || card.hidden) { ring.hidden = true; return; } if (s.end) { ring.hidden = true; card.style.cssText = ''; return; } g.setTransform(r, 0, 0, r, 0, 0);
  const tb = $('tools').getBoundingClientRect(), sg = $('stage').getBoundingClientRect(), low = $('desk').hidden && tb.top > innerHeight * .6 && tb.width > tb.height, w_ = card.offsetWidth; card.style.cssText = s.end || !$('desk').hidden ? '' : (kind && low && innerWidth < 700 ? `right:8px;margin:0;left:${$('rail').getBoundingClientRect().right + 6}px;width:auto` : `right:auto;margin:0;left:${Math.max(8, Math.min(innerWidth - w_ - 8, sg.left + (sg.width - w_) / 2))}px`) + (low ? `;bottom:${innerHeight - tb.top + 10}px` : '');
  const b = s.at && !won ? typeof s.at === 'function' ? s.at() : $(s.at) : null; ring.hidden = !b; if (b) { const q = b.getBoundingClientRect(); ring.style.cssText = `left:${q.left - 4}px;top:${q.top - 2}px;width:${q.width + 4}px;height:${q.height + 4}px`; const u = calm ? .5 : (now() % 1500) / 1500; finger(g, q.left + Math.min(26, q.width / 2), q.top + q.height / 2, u); return; }
  if (won || s.at) return; if (s.pt) { const p = s.pt(); if (p) finger(g, p[0], p[1], calm ? .5 : (now() % 1500) / 1500); return; }
  if (s.drag) { const D_ = s.drag(); if (!D_ || S().mode || document.body.classList.contains('sewing') || last && now() - last < 1200) return; const [a, b] = D_, u = calm ? .6 : (now() % 2600) / 2600, e = Math.min(1, Math.max(0, (u - .18) / .5)), k = e * e * (3 - 2 * e), x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, al = u < .85 ? Math.min(1, u * 8) : (1 - u) / .15; g.globalAlpha = al * .5; g.setLineDash([6, 6]); g.lineWidth = 2; g.strokeStyle = 'rgba(40,86,150,.9)'; g.beginPath(); g.moveTo(...a); g.lineTo(x, y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; dot(g, x, y, al, 1); return; }
  const ox = $('stage').getBoundingClientRect(), P = (x, y) => { const p = A().P2S(x, y); return [p[0] + ox.left, p[1] + ox.top]; }, t = (now() - Math.max(t0 + 500, last ? last + 1800 : 0)) / 1000;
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
