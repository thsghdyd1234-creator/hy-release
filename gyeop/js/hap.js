/* hap.js — 합격노트를 켜 놓고 옆에서 쓰기
   나란히: 창을 둘로 나눠 한쪽에 합격노트, 한쪽에 종이. 가운데 줄을 끌면 폭이 바뀐다. 세워 들면 위아래
   따라가기: 합격노트에서 문제나 단원을 넘기면 그 종이가 펴진다. 같은 문제는 언제나 같은 종이
   이음: 종이에서 보기 번호에 동그라미를 치면 합격노트에서 골라지고, 합격노트에서 채점하면 종이 번호에 ○ △ / 가 남는다
   합격노트의 기록 규칙은 바꾸지 않는다. 고르기 · 채점 · 다음은 합격노트의 단추를 대신 누르는 것뿐이다 */
(function () {
'use strict';
const HY = window.HY, { min, max, abs, round } = Math, A_ = HY.app, M = HY.store, D = M.D, Q = HY.quiz, el = A_.el, $ = id => document.getElementById(id);
const APP = $('app'), P = $('hap'), S = $('spine'), SP = 14, SRC = HY.pane ? '' : P.dataset.src || '', Q2 = $('two');
const C = Object.assign({ on: false, r: .5, swap: false, follow: true, tie: false }, A_.LS.get('split', {})), save = () => HY.pane || A_.LS.set('split', { on: C.on, r: C.r, swap: C.swap, follow: C.follow, tie: C.tie });
let F = null, now = null, seen = '', mine = false, took = 0, tick = 0, eye = null, bad = 0;

/* ── 나란히 놓기 ── */
const lefty = () => document.body.classList.contains('lefty'), BD = document.body, tall = () => BD.clientWidth < BD.clientHeight * .98;
const first = () => tall() ? !C.swap : lefty() === C.swap;       // 합격노트가 왼쪽(위)인가: 펜 쥔 손 쪽에 종이를 둔다
const P_ = P;
function place(quick) {
  const two = !!(HY.two && HY.two.on), any = C.on || two, P = two ? Q2 : P_; document.body.classList.toggle('split', any); document.body.classList.toggle('duo', two); P_.hidden = !C.on; Q2.hidden = !two; S.hidden = !any; if (!any) { APP.style.cssText = ''; return A_.relayout(quick); }
  const v = tall(), T = v ? BD.clientHeight : BD.clientWidth, lo = min(v ? 280 : 330, T * .4), hi = T - SP - min(v ? 330 : 380, T * .45), h = max(lo, min(hi, round(T * C.r - SP / 2))), f = first(), at = (n, a, z, low) => { n.style.cssText = v ? `left:0;right:0;top:${a}px;height:${z}px;bottom:auto${low ? '' : ';--sb:0px'}` : `top:0;bottom:0;left:${a}px;width:${z}px;right:auto`; };   // 위쪽에 놓인 것은 홈 막대와 상관이 없다
  at(P, f ? 0 : T - h, h, !f); at(S, f ? h : T - h - SP, SP); at(APP, f ? h + SP : 0, T - h - SP, f); P.classList.toggle('hi', v && f); S.className = v ? 'v' : ''; S.setAttribute('aria-orientation', v ? 'horizontal' : 'vertical'); S.setAttribute('aria-valuenow', round(h / T * 100)); A_.relayout(quick);
}
/* 설치해서 쓰는 합격노트(REAL)는 같은 주소의 hy note에만 문(HYDOOR)을 열어 준다. 그 문으로 시안의 사본과 똑같은 고리를 만든다. 기록과 승인은 그쪽 것을 그대로 쓴다 */
const REAL = P.hasAttribute('data-real'), RING = '({get UI(){return UI},get BANK(){return BANK},get EXAMS(){return EXAMS},get STUDY(){return STUDY},get COURSES(){return COURSES},get ACT(){return ACT},beat,EXIDS,record,persist,Local,restoreBackup,go,qKey,fixU,hasCourse,unitFor,render,start,setExam,getU:()=>U,setU:x=>{U=fixU(x);DEMO={}}})';
const hn = () => { try { const w = F && F.contentWindow, h = w && (w.__hn || typeof w.HYDOOR === 'function' && (w.__hn = w.HYDOOR(RING))); return h && !h.UI.gate && h.getU() && h.BANK.all.size ? h : null; } catch (e) { return null; } };
/* 아직 들어가지 않았으면 합격노트의 로그인이나 승인 화면이 옆에 그대로 보인다 */
const gate = () => { const d = REAL && doc(); if (!d) return false; const g = d.getElementById('g'), v = g && g.dataset.v; return v ? v !== 'wait0' : !!d.body && d.body.dataset.route === 'gate'; };
/* 합격노트가 홈 막대 자리를 스스로 비켜 그리면 우리가 또 비켜 주지 않는다 */
const edgy = () => { try { const d = doc(), n = d.createElement('i'); n.style.cssText = 'position:fixed;width:1px;height:env(safe-area-inset-bottom,0px)'; d.body.append(n); const h = n.offsetHeight; n.remove(); return h > 0; } catch (e) { return false; } };
const doc = () => { try { return F.contentDocument; } catch (e) { return null; } };
function open(hash) {
  if (!SRC) return; if (HY.two && HY.two.on) return HY.two.close().then(() => open(hash)); A_.hidePop(); if (!F) { P.textContent = ''; P.append(el('p', { cls: 'wait' }, '합격노트를 펴는 중이에요')); F = el('iframe', { title: '합격노트', allow: 'clipboard-write; clipboard-read' }); F.src = SRC + (hash ? '#' + hash : ''); F.onload = () => { bad = 0; paper(); if (HY.penTap) { const d = doc(); if (d && !d._pt) { d._pt = 1; try { HY.penTap(d); } catch (e) { } } } P.classList.toggle('own', edgy()); if (REAL) { P.classList.remove('up'); seen = ''; now = null; } }; P.append(F); }
  const was = C.on; C.on = true; save(); place(); A_.tools(); if (!was) { hello(); wake(); if (hn()) sendUp(); } if (!tick) tick = setInterval(look, 500); if (hash && hn()) F.contentWindow.location.hash = hash;
}
/* 처음 폈을 때 한 번: 무엇이 이어지는지 */
const GO = [['종이가 따라와요', '합격노트에서 문제를 넘기면 그 문제의 종이가 펴져요'], ['번호에 동그라미', '종이에서 치면 합격노트에서도 골라지고 채점돼요'], ['보면서 쓰고 잇기', '쓴 다음 가운데 손잡이를 누르고 방금 쓴 줄 잇기를 고르면 내 글씨가 그 개념에 붙어요']];
function tips() { A_.pop(S.querySelector('i'), [el('h2', {}, '합격노트와 이어져요'), el('ol', { cls: 'go3' }, GO.map(([b, t]) => el('li', {}, el('b', {}, b), t))), A_.hasGuide('guide-link') && el('button', { cls: 'li', on: { click: () => { A_.hidePop(); A_.guide('guide-link'); } } }, '그림으로 자세히 보기'), el('button', { cls: 'main', on: { click: () => { A_.LS.set('hap3', 1); A_.hidePop(); } } }, '알겠어요')]); }
function hello() { if (A_.LS.get('hap3', 0) || !$('desk').hidden) return; let n = 0; const t = setInterval(() => { if (!C.on || ++n > 1200) return clearInterval(t); if (P.classList.contains('up') && $('pop').hidden && $('desk').hidden && !A_.s.mode && !(HY.tour && HY.tour.on)) { clearInterval(t); if (!A_.LS.get('hap3', 0)) { A_.LS.set('hap3', 1); tips(); } } }, 500); }
function close() { C.on = false; save(); clearInterval(tick); tick = 0; bar(null); sweep(); place(); A_.tools(); wake(); }
/* 닫아 둔 동안에는 합격노트가 '화면이 꺼진 것'으로 안다 (공부 시간이 저 혼자 늘지 않게). 문은 door.js 에 있다 */
function shade(d) { const h = Object.getOwnPropertyDescriptor(F.contentWindow.Document.prototype, 'hidden'), off = () => !C.on || h.get.call(d); try { Object.defineProperty(d, 'hidden', { configurable: true, get: off }); Object.defineProperty(d, 'visibilityState', { configurable: true, get: () => off() ? 'hidden' : 'visible' }); } catch (e) { } }
/* 합격노트에서 시험지 PDF 를 받거나 열면, 종이로 펴서 바로 풀 수 있게 묻는다. 원래 하던 일은 그대로 둔다 */
function paper() {
  try {
    const w = F.contentWindow, U = w.URL, mk = U.createObjectURL; if (U._hy) return; U._hy = 1; let last = 0;
    const ask = (b, u) => setTimeout(() => { if (!C.on || Date.now() - last < 1500) return; last = Date.now(); const d = doc(), a = [...d.querySelectorAll('a[download]')].reverse().find(a => a.href === u), n = (name || a && a.download || b.name || '시험지').replace(/\.pdf$/i, ''); name = ''; A_.toast(`"${n.slice(0, 20)}"을(를) 종이로 펴서 풀까요?`, '종이로 펴기', () => A_.take([new File([b], n + '.pdf', { type: 'application/pdf' })])); }, 250); let name = '';
    U.createObjectURL = b => { const u = mk.call(U, b); try { if (b && b.type === 'application/pdf') ask(b, u); } catch (e) { } return u; };
    const ck = w.HTMLAnchorElement.prototype.click; w.HTMLAnchorElement.prototype.click = function () { if (this.download) name = this.download; return ck.call(this); };
    doc().addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (!a) return; if (a.download) name = a.download; if (/\.pdf([?#]|$)/i.test(a.href) && new URL(a.href).origin === location.origin) w.fetch(a.href).then(r => r.ok && r.blob()).then(b => b && ask(b, a.href)).catch(() => { }); }, true);
  } catch (e) { }
}
const wake = () => { const d = doc(); if (d) try { d.dispatchEvent(new (F.contentWindow.Event)('visibilitychange')); } catch (e) { } };
const toggle = () => C.on ? close() : open();
function swap() { C.swap = !C.swap; save(); place(); }

/* 가운데 줄: 끌면 폭, 누르면 차림표 */
const SNAP = [1 / 3, .4, .5, .6, 2 / 3];
S.addEventListener('pointerdown', e => {
  if (e.target.closest('button.link')) return; e.preventDefault(); const v = tall(), T = v ? BD.clientHeight : BD.clientWidth, o = BD.getBoundingClientRect(), pos = q => v ? q.clientY - o.top : q.clientX - o.left, p0 = pos(e), f = first(), r0 = C.r; let go = false, raf = 0, r = r0; try { S.setPointerCapture(e.pointerId); } catch (_) { }
  document.body.classList.add('dragging');
  const mv = q => { const p = pos(q); if (!go && abs(p - p0) < 5) return; go = true; r = f ? p / T : 1 - p / T; const s = SNAP.find(x => abs(x - r) < .018); C.r = s || max(.12, min(.88, r)); (C.on ? P : Q2).classList.toggle('shut', r < .17); if (!raf) raf = requestAnimationFrame(() => { raf = 0; place(true); }); };
  const up = () => { S.removeEventListener('pointermove', mv); S.removeEventListener('pointerup', up); S.removeEventListener('pointercancel', up); cancelAnimationFrame(raf); document.body.classList.remove('dragging'); P.classList.remove('shut'); Q2.classList.remove('shut'); const two = !C.on; if (!go) return two ? HY.two.menu(S.querySelector('i')) : menu(); if (r < .17) { C.r = r0; return two ? HY.two.close() : close(); } C.r = max(.25, min(.75, C.r)); save(); place(); };
  S.addEventListener('pointermove', mv); S.addEventListener('pointerup', up); S.addEventListener('pointercancel', up);
});
S.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (k) { e.preventDefault(); C.r = max(.25, min(.75, C.r + (first() ? k : -k) * .02)); save(); place(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); C.on ? menu() : HY.two.menu(S.querySelector('i')); } });
S.addEventListener('touchmove', e => e.cancelable && e.preventDefault(), { passive: false });
let rz = 0; addEventListener('resize', () => { if (!C.on && !(HY.two && HY.two.on)) return; clearTimeout(rz); rz = setTimeout(() => place(), 40); });
const LINK = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 8H8a4 4 0 0 0 0 8h2"/><path d="M14 8h2a4 4 0 0 1 0 8h-2"/>${on ? '<path d="M8.500 12h7"/>' : '<path d="m10.500 4 1 2.500M13.500 20l-1-2.500"/>'}</g></svg>`;
function link() { let b = S.querySelector('.link'); if (!b) S.append(b = el('button', { cls: 'link', on: { click: () => setFollow(!C.follow) } })); b.classList.toggle('on', C.follow); b.innerHTML = LINK(C.follow); b.setAttribute('aria-pressed', C.follow); b.setAttribute('aria-label', C.follow ? '문제를 따라가는 중. 누르면 이 종이에 머물러요' : '이 종이에 머무는 중. 누르면 문제를 따라가요'); b.title = C.follow ? '문제를 따라가는 중' : '이 종이에 머무는 중'; }
/* 문제를 풀면 그 문제의 종이가 펴진다. 개념은 넘겨도 내가 쓰던 종이가 그대로 있다. 실을 따라 넘어온 뒤에도 그렇다 */
let prev = null; const back_ = () => { const s = A_.s; if (!prev || prev.st.gone || !prev.st.pages.includes(prev.pg) || prev.st === s.st) return null; const b = s.pg && s.pg.base; return b && (b.type === 'q' || b.type === 'u') ? prev : null; };   // 풀러 가기 전에 쓰던 종이
let hold = null; const solving = k => k.t === 'q' || k.t === 'v' || !!k.voc, plain = p => !!p && $('desk').hidden && !(p.base && (p.base.type === 'q' || p.base.type === 'u'));
function stay(st, q) { hold = st ? { st, q } : null; }
function stays(k) { if (hold && (hold.st !== A_.s.st || solving(k) && hold.q !== k.id)) hold = null; return !!hold || !solving(k) && plain(A_.s.pg); }
function sheet() { if (now && now.t === 'u') { hold = null; follow(now); } }   // 이 단원을 외우는 종이
function setFollow(on, quiet) { C.follow = on; save(); link(); hold = null; if (on) { seen = ''; now = null; look(); } bar(now); if (!quiet) A_.toast(on ? '합격노트에서 문제를 넘기면 그 문제의 종이가 펴져요' : '합격노트를 넘겨도 이 종이에 머물러요'); }
/* 지금 보는 개념에 잇기. 쓸 때마다 띄우지 않고 여기서 고른다 */
function tieRows(li) { const s = A_.s; if (!HY.link || !now || now.t !== 'u' || now.voc || !$('desk').hidden || !s.pg || !plain(s.pg)) return []; const h = HY.link.here(), f = HY.link.fresh(), c = HY.link.card(); return h ? [f && li('방금 쓴 줄 잇기', () => { HY.link.tieHere(f); bar(now); }, h.n), c && li('이 개념을 메모지로 붙이기', () => { HY.link.stick(); bar(now); }, f ? '' : h.n)] : []; }
function menu() {
  const h = hn(), s = A_.s, w = h ? wrongs() : 0, li = (t, f, n) => el('button', { cls: 'li', on: { click: () => { A_.hidePop(); f(); } } }, t, n ? el('small', {}, n) : '');
  A_.pop(S.querySelector('i'), [el('h2', {}, '합격노트와 나란히'), el('div', { cls: 'seg' }, [[true, '문제 따라가기'], [false, '이 종이에 머물기']].map(([v, n]) => el('button', { cls: C.follow === v ? 'on' : '', on: { click: () => { setFollow(v, true); menu(); } } }, n))),
    now && now.t === 'q' && s.pg !== hit(now) && li('지금 문제를 이 종이에 붙이기', () => HY.stick && HY.stick.question(now.q)), now && now.t === 'u' && !now.voc && s.pg !== hit(now) && li('이 단원을 외우는 종이 펴기', sheet), ...tieRows(li),
    w ? li('틀린 문제를 종이로', () => pull(), `${w}문제`) : null, h && wrongV().length ? li('틀린 단어를 쓰기 종이로', pullV, `${wrongV().length}개`) : null,
    HY.link && li(HY.link.trail ? '쓸 때 본 곳 적지 않기' : '쓸 때 본 곳 적어 두기', () => { HY.link.trail = !HY.link.trail; A_.toast(HY.link.trail ? '옆에 펴 둔 개념을 보며 쓰면 종이 왼쪽에 실로 적어 둬요' : '이제 적지 않아요. 이미 적은 실은 그대로 있어요'); }),
    !REAL && li('쓰던 합격노트 기록 불러오기', () => how(), '백업 파일'),
    li('같이 쓰는 법', tips), li('쓸 때마다 잇기 단추 띄우기', () => { C.tie = !C.tie; save(); bar(now); }, C.tie ? '켜짐' : '꺼짐'), li(tall() ? '위아래 바꾸기' : '좌우 바꾸기', swap), abs(C.r - .5) > .01 && li('반반으로', () => { C.r = .5; save(); place(); }), li('합격노트 닫기', close)]);
}

/* ── 합격노트가 지금 보여 주는 것 ── */
/* 오답노트나 결과에서 방금 펼친 문제: 그때 쓴 풀이가 있으면 옆에 편다 */
let opened = new Set(), top_ = '';
function peek(UI) { const o = UI.route === 'notes' ? UI.notes.open : UI.route === 'result' ? UI.resOpen : null, c = new Set(o ? Object.keys(o).filter(k => o[k]) : []); for (const k of c) if (!opened.has(k)) top_ = k; if (!c.has(top_)) top_ = ''; opened = c; return top_; }
function read() {
  const h = hn(); if (!h) return null; const U = h.getU(), r = h.UI.route;
  if (r === 'quiz' && U.active) { const a = U.active, id = a.qids[a.i], q = h.BANK.all.get(id), s = a.ans[id] || {}; if (q && h.EXAMS[q.exam]) { const c = { q, s, a, study: a.mode === 'study', n: a.i + 1, N: a.qids.length, last: a.i >= a.qids.length - 1, sess: a.id || a.t0 || 0 }; return h.EXAMS[q.exam].vocab ? { t: 'u', voc: 1, ...c, id: `voc-${c.sess}-${a.i / 30 | 0}`, ex: q.exam, row: a.i % 30 } : { t: 'q', id, ...c }; } }
  const v = peek(h.UI), w = v && h.BANK.all.get(v); if (w && h.EXAMS[w.exam] && !h.EXAMS[w.exam].vocab) return { t: 'v', id: v, q: w, s: {} };
  if (r === 'study' && h.UI.arg && h.STUDY && h.STUDY.units.has(h.UI.arg)) { const u = h.STUDY.units.get(h.UI.arg); return { t: 'u', id: h.UI.arg, u, ex: h.STUDY.exam || h.getU().settings.exam }; }
  return { t: '-', r };
}
const sig = k => !k ? '' : k.t === 'q' || k.voc ? ['q', k.id, k.n, k.s.ch, k.s.g, k.s.rv, k.sess].join() : k.t + (k.id || k.r);
function look() {
  if (!C.on || A_.s.mode === 'draw') return; const k = read(), g_ = !k && gate(); if (REAL) P.classList.toggle('gate', g_); if (g_) { bad = 0; if (!look.g) { look.g = 1; bar(null); } return; } look.g = 0; if (!k) { if (F && ++bad === 60) { const w = P.querySelector('.wait'); if (w) w.textContent = '합격노트를 펴지 못했어요. 가운데 줄을 눌러 닫았다가 다시 열어 주세요'; } return; }
  if (!P.classList.contains('up')) { P.classList.add('up'); if (eye) eye.disconnect(); if (REAL) shade(doc()); eye = new (F.contentWindow.MutationObserver)(() => { if (HY.link && now && now.t === 'u' && !doc().getElementById('hy-mine')) HY.link.mirror(now); clearTimeout(look.t); look.t = setTimeout(look, 30); }); const v = doc().getElementById('view') || doc().body; const dd = doc(); dd.addEventListener('dragover', e => e.preventDefault()); dd.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files; if (f && f.length) { e.preventDefault(); e.stopPropagation(); A_.take_([...f]); } }, true); eye.observe(v, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-checked', 'aria-pressed'] }); const md = dd.getElementById('modal'); if (md) eye.observe(md, { childList: true }); sendUp(); }
  if (Date.now() - took > 9000) { took = Date.now(); const h = hn(); h.EXIDS && HY.time.take(h.getU(), h.EXIDS); }
  const g = sig(k), same = g === seen, was = now; if (same && k.t === 'u' && !k.voc && HY.link) { now = k; const h = HY.link.here(true), x = (h ? h.a : '') + !!HY.link.fresh(); if (x !== look.h) { look.h = x; bar(k); HY.link.place(); } } if (!same) { seen = g; now = k; } if (HY.link) HY.link.mirror(k); if (same) return;   // 개념을 펴면 거기에 이은 내 글씨를 얹는다
  graded();
  if (C.follow && (!was || was.id !== k.id || was.t !== k.t || was.sess !== k.sess) && !stays(k)) follow(k); else if (k.voc) word(k); bar(k);
}

/* ── 따라가기 ── */
const clean = t => String(t).replace(/[^\w-]/g, '_'), copy = o => o ? JSON.parse(JSON.stringify(o)) : null;
const inked = p => p.S.some(s => s.t1 !== -1) || p.N.length > 0;
function hit(k) { const s = A_.s, ok = p => p.base && (k.t !== 'u' ? p.base.type === 'q' && p.base.q.id === k.id : p.base.type === 'u' && p.base.id === k.id); if (s.pg && ok(s.pg)) return s.pg; for (const st of [s.st, ...D.stacks]) if (st && !st.gone) for (const p of st.pages) if (ok(p)) return p; return null; }
const home = p => D.stacks.find(s => s.pages.includes(p));
function stack(id, title) { let s = D.stacks.find(x => x.id === id); if (!s) { s = M.mkStack({ id, title, pages: [], from: 'hapnote' }); s._ghost = 1; D.stacks.push(s); } if (s.gone) { s.gone = 0; M.touchStack(s); } return s; }
function make(k) {
  const q = k.t === 'q', ex = q ? k.q.exam : k.ex, st = stack((q ? 'hq-' : k.voc ? 'hv-' : 'hu-') + clean(ex), (Q.EX[ex] || '합격노트') + (q ? ' 풀이' : k.voc ? ' 쓰기' : ' 단원 노트')), id = (q ? 'hq-' : 'hu-') + clean(k.id); let p = M.every(st).find(x => x.id === id); if (p) { if (p.gone) { p.gone = 0; M.arrange(st); M.touchStack(st); } return p; }
  const h = hn(), base = q ? { type: 'q', w: Q.SM, q: Q.slim(k.q), st: copy((h.getU().q[ex] || {})[k.id]), n: k.n, from: 'hapnote' } : k.voc ? words(k, h) : HY.quiz.unit(k.u, ex, h);
  p = M.mkPage({ id, kind: 'plain', w: Q.SM, h: q ? Q.height(base) : Q.unitH(base), base, bm: Date.now() }); if (!q) p.ord = base.o; p.sheets.push(M.mkSheet({ id: id + '-1', name: q ? '1회' : '첫 장', type: 'white', a: 0, z: 1, t: Date.now() })); p._ghost = 1; st.pages.push(p); M.arrange(st); return p;   // 쓰기 전에는 저장하지 않는다. 넘겨만 보면 쌓이지 않는다
}
function follow(k) {
  if (k.t === '-' || A_.s.mode) return; if (plain(A_.s.pg)) prev = { st: A_.s.st, pg: A_.s.pg }; const p = hit(k) || k.t !== 'v' && make(k), st = p && home(p); if (!st) return; if (k.voc) word(k, true); mine = true;
  try { if (A_.s.st !== st || !$('desk').hidden) A_.openStack(st, null, p, () => { sweep(p); aim(k, p); }); else { if (A_.s.pg !== p) A_.setPage(st.pages.indexOf(p)); sweep(p); aim(k, p); } } finally { mine = false; }
  if (k.t === 'q') { if (p.base.n !== k.n && p.base.w) { p.base.n = k.n; Q.fresh(p.base); st.bv = (st.bv || 0) + 1; if (!p._ghost) { p.bm = Date.now(); M.touchPage(p); } A_.refresh(); } again(k, p); }   // 종이 번호는 지금 푸는 묶음의 번호와 같게
}
/* 단어 묶음: 서른 개에 한 쪽. 단어를 넘기면 그 줄로 가고, 맞고 틀린 것과 뜻이 그 줄에 남는다 */
function words(k, h) { const a = k.a, i = (a.i / 30 | 0) * 30, L = a.qids.slice(i, i + 30).map(x => h.BANK.all.get(x)).filter(Boolean), t = new Date(a.t0 || Date.now()); return Q.words(L, { id: k.id, ex: k.ex, o: Math.floor((a.t0 || 0) / 1000) + i, sub: `${Q.EX[k.ex] || k.ex}, ${t.getMonth() + 1}월 ${t.getDate()}일`, title: a.qids.length > 30 ? `단어 ${i + 1}부터 ${i + L.length}까지` : `단어 ${L.length}개` }); }
function word(k, still) {
  const p = hit(k); if (!p) return; let n = 0; p.base.keys.forEach(w => { const s = k.a.ans[w.id], g = s && s.g ? s.ok ? s.un ? 2 : 1 : 3 : 0; if (g && w.g !== g) { w.g = g; n++; } }); const st = home(p), mv = p._now !== k.row; p._now = k.row; if (n && !p._ghost) { p.bm = Date.now(); M.touchPage(p); } if (st && (n || mv)) { st.bv = (st.bv || 0) + 1; A_.refresh(); } if (!still && mv && C.follow && A_.s.pg === p) aim(k, p);
}
/* 쓸 자리가 넉넉히 보이는 만큼만 내려서 보인다: 종이 머리 → 문제 글 → 보기 (문제는 옆에 크게 있다). 글줄이 막대에 반쯤 걸리지 않게 줄 머리에서 멈춘다 */
function aim(k, p) {
  const s = A_.s, a = A_.area(), z = (s.cw - a.l - a.r) / (p.w + 6), room = (s.ch - a.t - a.b) / z; let y = 0;
  if (k.t !== 'u' && p.base.w) { const L = Q.layout(p.base), S = [0, 13.5, ...(L.at > 20 ? [L.at - 4] : [])]; y = S.find(v => v + room - L.y >= min(40, room * .4)); if (y === undefined) y = S[S.length - 1]; }
  if (k.voc && p.base.voc) { const r = Q.rowOf(p.base, k.row); if (r) y = max(0, min(p.h - room + 8, r.y - room * .34)); }
  A_.glide({ s: z, x: a.l + 3 * z, y: a.t + 4 - (A_.top(s.st.pages.indexOf(p)) + y) * z }, 200);
}
/* 채점까지 한 문제를 다시 만나면: 지난 풀이는 걷어 두고 새 장을 얹는다. 쓰지 않고 넘어가면 없던 일로 */
function again(k, p) {
  if (k.s.g || p._again) return; const A = Q.attempts(p); if (!A.length) return; const L = p.sheets.filter(s => !s.gone && s.type !== 'ai').sort((a, b) => a.z - b.z), top = L[L.length - 1]; if (!A.some(a => a.sh === top.id)) return;
  const off = L.filter(s => !s.off), t = Date.now(), s = M.mkSheet({ name: L.length + 1 + '회', type: 'white', a: 0, z: max(...p.sheets.map(x => x.z)) + 1, t, m: t }); off.forEach(x => { x.off = true; x.m = t; }); p.sheets.push(s); p.act = s.id; p._again = { s, off }; M.dirtyCache(p); A_.refresh();
}
function undoAgain(p) { const g = p._again; if (!g) return; delete p._again; if (p.S.some(s => s.sh === g.s.id)) return; p.sheets.splice(p.sheets.indexOf(g.s), 1); g.off.forEach(x => { x.off = false; x.m = Date.now(); }); if (p.act === g.s.id) p.act = null; M.dirtyCache(p); }
/* 쓰지 않은 종이는 남기지 않는다 */
function sweep(keep) {
  const s = A_.s; keep = keep || s.pg; for (const st of D.stacks.slice()) { for (const p of st.pages.slice()) { if (p === keep) continue; if (p._again) undoAgain(p); if (!p._ghost) continue; if (inked(p)) { delete p._ghost; continue; } A_.drop(st, p); } if (st._ghost) { if (!st.pages.length && !(st.hid || []).length) D.stacks.splice(D.stacks.indexOf(st), 1); else if (st.pages.some(p => !p._ghost)) delete st._ghost; } }
}
/* 사람이 다른 종이를 폈으면 거기에 머문다 */
function moved(st) { if (mine || !C.on || !C.follow || !now || now.t === '-') return; const p = hit(now); if (p && st.pages.includes(p) || hold && hold.st === st) return; if (!solving(now)) return stay(st); C.follow = false; save(); link(); bar(now); A_.toast('이 종이에 머물러요. 합격노트를 넘겨도 바뀌지 않아요', '다시 따라가기', () => setFollow(true, true)); }

/* ── 주고받기 ── */
const act = (n, d = {}) => { const h = hn(); if (!h || !h.ACT[n]) return; const b = doc().createElement('button'); Object.assign(b.dataset, d); try { h.ACT[n](b); } catch (e) { console.error(e); } look(); };
/* 종이에 막 그은 획: 보기 번호에 친 동그라미면 합격노트에서 고른다 */
function wrote(p, s) {
  if (HY.link) HY.link.saw(p, s); delete p._ghost; const st = home(p); if (st) delete st._ghost; if (p._again && p._again.s.id === s.sh) delete p._again;
  if (C.on && p.base && p.base.type !== 'pdf') { const h = hn(); h && h.beat && h.beat(); }   // 종이에 쓰는 동안도 합격노트의 공부 시간에 들어간다
  if (alone(p)) { bar(now); if (C.on) { clearTimeout(wrote.t); wrote.t = setTimeout(() => { if (Q.attempts(p).some(a => a.s === s)) sendUp([p]); }, 350); } return; }
  if (!C.on || !now || now.t !== 'q' || !p.base || p.base.type !== 'q' || p.base.q.id !== now.id) return; const n = !now.s.g && Q.chosen(p.base, s);
  if (n) { if (n !== now.s.ch) act('choose', { n: String(n) }); } else if (now.q.kind && !now.s.rv && !now.s.g) bar(now); clearTimeout(wrote.t); wrote.t = setTimeout(() => { if (Q.attempts(p).some(a => a.s === s)) sendUp([p]); }, 350);
}
/* 합격노트에서 채점했다: 같은 때를 적은 표시를 종이 번호에 남긴다. 때가 같아서 두 번 세지 않는다.
   시험처럼 한꺼번에 채점돼도 된다: 풀이를 쓴 뒤 세 시간 안에 생긴 기록이면 그 풀이의 것으로 본다 */
function graded() {
  const h = hn(); if (!h) return 0; const Q_ = h.getU().q; let n = 0;
  for (const st of D.stacks) if (!st.gone) for (const p of st.pages) {
    const b = p.base; if (!b || b.type !== 'q' || p._ghost || !Q_[b.q.exam]) continue; const rec = Q_[b.q.exam][b.q.id], r = rec && rec.a && rec.a[rec.a.length - 1]; if (!r || b.st && b.st.a && b.st.a.some(x => x[0] === r[0])) continue;
    const A = Q.attempts(p), had = A.some(a => a.t === r[0]), last = max(0, ...A.map(a => a.t)), ink = p.S.filter(s => s.t1 === 0 && s.t0 > last && s.t0 < r[0] + 2e3 && s.t0 > r[0] - 108e5); b.st = copy(rec); p.bm = Date.now(); if (had || !ink.length) { M.touchPage(p); continue; }
    delete p._again; M.edit(p, [Q.stamp(!r[2] ? 'x' : r[3] ? 'd' : 'o', ink[ink.length - 1].sh, r[0], b)], []); n++;
  }
  if (n) A_.refresh(); return n;
}
/* 종이에서 채점한 것을 합격노트에. 지금 합격노트에 있는 기록에 보태므로 덮어쓰지 않는다 */
function sendUp(only) {
  const h = hn(); if (!h) return 0; const U = h.getU(), pages = only || D.stacks.filter(s => !s.gone).flatMap(s => s.pages).filter(p => p.base && p.base.type === 'q' && !p._ghost), keys = new Set(); let n = 0;
  for (const p of pages) {
    const b = p.base, ex = b.q.exam, id = b.q.id; if (!U.q[ex] || !h.BANK.all.has(id)) continue; const had = U.q[ex][id]; if (JSON.stringify(b.st || null) !== JSON.stringify(had || null)) b.st = copy(had); const r = Q.back([p], true); if (!r.n) continue;   // 보기용 종이의 기록은 넘기지 않는다
    const st = r.j.q[ex][id]; st.m = max(st.m || 0, st.a[st.a.length - 1][0]); U.q[ex][id] = st; b.st = copy(st); p.bm = Date.now(); M.touchPage(p); keys.add(h.qKey(ex, id)); n++;
    const a = U.active, s = a && a.ans[id]; if (only && now && now.t === 'q' && now.id === id && now.study && !(s && s.g)) { const x = st.a[st.a.length - 1], o = a.ans[id] || (a.ans[id] = { ms: 0 }); Object.assign(o, { g: 1, ok: x[2], un: x[3], ch: o.ch || (x[2] ? h.BANK.all.get(id).answer : 0) || 0 }); if (o.fr === undefined && now.q.kind) o.fr = x[2] ? 1 : 0; if (x[2] && now.q.kind === 'fill') o.vals = now.q.blanks.map(b => String(b.a)); keys.add('settings'); }
  }
  if (n) { h.setU(U); h.persist([...keys]); h.render(true); } return n;
}
const wrongV = () => { const h = hn(), L = []; if (h) { const q = h.getU().q; for (const ex in q) if (h.EXAMS[ex] && h.EXAMS[ex].vocab) for (const id in q[ex]) { const s = q[ex][id], w = h.BANK.all.get(id); if (w && s && s.box != null && !s.done) L.push([s.wr || 0, s.lw || 0, w]); } } return L.sort((a, b) => b[0] - a[0] || b[1] - a[1]).map(x => x[2]); };
/* 틀린 단어: 많이 틀린 것부터 서른 개씩 한 쪽 */
function pullV() { const L = wrongV(), P = []; for (let i = 0; i < L.length && i < 300; i += 30) { const C_ = L.slice(i, i + 30), b = Q.words(C_, { id: 'wr-' + M.uid(), ex: C_[0].exam, o: i, sub: `${Q.EX[C_[0].exam] || ''}, 많이 틀린 것부터`, title: L.length > 30 ? `틀린 단어 ${i + 1}부터 ${i + C_.length}까지` : `틀린 단어 ${L.length}개` }), p = M.mkPage({ kind: 'plain', w: Q.SM, h: Q.unitH(b), base: b, bm: Date.now() }); p.sheets.push(M.mkSheet({ name: '첫 장', type: 'white', a: 0, z: 1 })); P.push(p); } if (P.length) { mine = true; C.follow = false; save(); link(); A_.create('plain', null, '틀린 단어', 0, 0, P); mine = false; } }
const wrongs = () => { const h = hn(); let n = 0; if (h) { const q = h.getU().q; for (const ex in q) if (!h.EXAMS[ex] || !h.EXAMS[ex].vocab) for (const id in q[ex]) { const s = q[ex][id]; if (s && s.box != null && !s.done) n++; } } return n; };
function pull() { const h = hn(); if (h) { mine = true; C.follow = false; save(); link(); A_.takeQuiz({ v: 1, q: copy(h.getU().q), bankQ: h.getU().bankQ || {} }).finally(() => { mine = false; }); } }
/* 쓰던 합격노트의 기록 옮겨 오기 */
function how() { A_.pop(S.querySelector('i'), [el('h2', {}, '쓰던 기록 불러오기'), el('p', {}, '쓰던 합격노트의 설정에서 "기록 백업"을 받은 다음, 그 파일을 여기서 고르거나 화면에 끌어 놓으세요. 겹치는 기록은 한 번만 남아요.'), el('button', { cls: 'main', on: { click: () => { A_.hidePop(); $('fImg').click(); } } }, '백업 파일 고르기')]); }
async function restore(txt) { open(); for (let i = 0; i < 150 && !hn(); i++) await new Promise(r => setTimeout(r, 200)); const h = hn(); return h ? !!h.restoreBackup(txt) : false; }

/* ── 종이 아래 한 줄: 지금 할 것만 ── */
let B_ = null, bk = '', bv = 0; const inkOf = p => p && p.S.some(s => s.t1 === 0);
/* 합격노트가 닫혀 있거나 다른 데를 보고 있어도 문제 종이는 스스로 채점한다. 답은 문제와 같이 종이에 와 있다 */
const alone = p => p && p.base && p.base.type === 'q' && !p._ghost && (!C.on || !now || now.t !== 'q' || now.id !== p.base.q.id) && !(C.on && C.follow && now && now.t === 'q');
const front = p => { const L = p.sheets.filter(s => !s.gone && !s.off && s.type !== 'ai').sort((a, b) => b.z - a.z); return L[0] ? L[0].id : ''; };
const picked = Q.picked;
const nextQ = p => { const s = home(p), i = s ? s.pages.indexOf(p) : -1; for (let k = i + 1; s && k < s.pages.length; k++) if (s.pages[k].base && s.pages[k].base.type === 'q') return k; return -1; };
function solo(p, say, key) {
  const q = p.base.q, sh = front(p), A = Q.attempts(p).filter(a => a.sh === sh), g = A[A.length - 1], opt = q.choices && q.choices.length && q.answer, nx = nextQ(p), go = m => { self(p, m); };
  if (g) {
    say(g.ok ? g.un ? '맞았지만 헷갈렸어요' : '맞았어요' : opt ? `틀렸어요. 답은 ${Q.named(q, q.answer)}` : '틀렸어요', g.ok ? 'ok' : 'no'); const o = Q.attempts(p).length > 1 && old(p); if (o) key(o.on ? '지난 풀이 걷기' : '지난 풀이 비추기', o.f); if (SRC && HY.link && (!g.ok || g.un)) key('개념 보기', () => HY.link.idea(q));
    const t = Q.answer(q); if (t && !p.N.some(x => x.key === 'model')) key(q.model ? '모범 답안 붙이기' : '해설', () => q.model ? model({ q }, p) : A_.pop(B_, [el('h2', {}, '답과 해설'), el('p', { css: 'white-space:pre-wrap;color:var(--ink);-webkit-user-select:text;user-select:text' }, t)])); if (nx >= 0) key('다음 문제', () => { A_.setPage(nx); aim({ t: 'q' }, A_.s.pg); }, 'main'); else key('다시 풀기', A_.again);
  } else if (opt) {
    const n = picked(p, sh, 0, Infinity); if (n) { const t = Q.named(q, n); say(t + (/번$/.test(t) ? '을' : '를') + ' 골랐어요'); key('확실해요', () => go(n === q.answer ? 'o' : 'x'), 'main'); key('헷갈려요', () => go(n === q.answer ? 'd' : 'x')); } else if (inkOf(p) && !A_.LS.get('told-ring', 0)) say('고른 번호에 동그라미를 치세요', 'mut');
  } else if (p._ans) {
    if (q.blanks) say(q.blanks.map(b => (q.blanks.length > 1 ? b.label + ' ' : '') + (+b.a).toLocaleString('ko-KR', { maximumFractionDigits: 4 }) + (b.unit ? ' ' + b.unit : '')).join(', ')); [['맞았어요', 'o', 'main'], ['헷갈렸어요', 'd'], ['틀렸어요', 'x']].forEach(([t, m, c]) => key(t, () => go(m), c));
  } else if (inkOf(p) && (q.model || q.blanks)) key('답 보고 내가 채점', () => { p._ans = 1; if (q.model) model({ q }, p); else bar(now); }, 'main');
}
function bar(k) {
  if (!B_) APP.append(B_ = el('div', { id: 'qbar', role: 'status', hidden: true })); const s = A_.s, p = k && k.t !== '-' ? hit(k) : null, open0 = C.on && $('desk').hidden && s.mode !== 'draw'; B_.textContent = ''; bk = s.pg && s.pg.id; bv = s.pg && s.pg.ver; const open_ = C.on && p && $('desk').hidden, here = open_ && p === s.pg, me = $('desk').hidden && s.mode !== 'draw' && alone(s.pg), say = (t, c) => B_.append(el('span', { cls: (c || '') + (String(t).length > 24 ? ' ln' : '') }, t)), key = (t, f, c) => B_.append(el('button', { cls: c || '', on: { click: f } }, t));
  if (me) solo(s.pg, say, key);
  else if (here && k.t === 'q') {
    const g = k.s.g, n = k.s.ch, next = () => act('next'), ans = k.q.answer, opt = (k.q.choices || []).length, num = k.q.kind === 'fill';
    if (g) { say(k.s.ok ? k.s.un ? '맞았지만 헷갈렸어요' : '맞았어요' : opt && ans ? `틀렸어요. 답은 ${Q.named(k.q, ans)}` : '틀렸어요', k.s.ok ? 'ok' : 'no'); const o = Q.attempts(p).length > 1 && old(p); if (o) key(o.on ? '지난 풀이 걷기' : '지난 풀이 비추기', o.f); if (HY.link && (!k.s.ok || k.s.un)) key('개념 보기', () => HY.link.idea(k.q)); if (k.q.model && !p.N.some(x => x.key === 'model')) key('모범 답안 붙이기', () => model(k, p)); key(k.last ? '끝내기' : '다음 문제', next, 'main'); }
    else if (opt) { if (n) { { const t = Q.named(k.q, n); say(t + (/번$/.test(t) ? '을' : '를') + ' 골랐어요'); }; if (k.study) { key('확실해요', () => act('grade', { u: '0' }), 'main'); key('헷갈려요', () => act('grade', { u: '1' })); } else key(k.last ? '답안 내기' : '다음 문제', next, 'main'); } else if (!A_.LS.get('told-ring', 0) || inkOf(p)) say('고른 번호에 동그라미를 치세요', 'mut'); }
    else if (num && p._ans) { say(k.q.blanks.map(b => (k.q.blanks.length > 1 ? b.label + ' ' : '') + (+b.a).toLocaleString('ko-KR', { maximumFractionDigits: 4 }) + (b.unit ? ' ' + b.unit : '')).join(', ')); [['맞았어요', 'o', 'main'], ['헷갈렸어요', 'd'], ['틀렸어요', 'x']].forEach(([t, m, c]) => key(t, () => self(p, m), c)); }
    else if (k.s.rv) { say('왼쪽에서 맞게 쓴 것을 고르세요', 'mut'); key('확실했어요', () => act('grade', { u: '0' }), 'main'); key('헷갈렸어요', () => act('grade', { u: '1' })); }
    else if (inkOf(p)) num ? key('답 보고 내가 채점', () => { p._ans = 1; bar(now); }, 'main') : key('모범 답안 보기', () => act('oreveal'), 'main');
  } else if (here && k.t === 'v') key('다시 풀기', () => { const w = F.contentWindow; w.eval('start').call(null, 'one', '다시 풀기', [k.id]); }, 'main');
  else if (here && k.t === 'u' && k.voc) { const b = p.base;
      if (k.s.g) { say(k.s.ok ? k.s.un ? '맞았지만 헷갈렸어요' : '맞았어요' : '틀렸어요', k.s.ok ? 'ok' : 'no'); key(k.last ? '끝내기' : '다음 단어', () => act('next'), 'main'); } else if (k.s.ch && k.study) { key('확실해요', () => act('grade', { u: '0' }), 'main'); key('헷갈려요', () => act('grade', { u: '1' })); } else if (!inkOf(p)) say('굵은 줄의 단어를 따라 써 보세요', 'mut');
      mean(p, key);
  } else if ($('desk').hidden && s.mode !== 'draw' && s.pg && s.pg.base && s.pg.base.type === 'u') { const u = s.pg; mean(u, key); if (!here && !u.base.voc && SRC) key('합격노트에서 보기', () => show(u)); }
  else if (C.on && open0 && back_() && !(k && (solving(k) || k.t === 'u'))) { const b = back_(); key('쓰던 종이로 돌아가기', () => { prev = null; A_.openStack(b.st, null, b.pg); }, 'main'); }
  else if (open0 && C.tie && k && k.t === 'u' && !k.voc && HY.link && plain(s.pg)) { const h = HY.link.here(), f = HY.link.fresh(), c = HY.link.card(); if (h && (f || c)) { say(h.n); if (f) key('방금 쓴 줄 잇기', () => { HY.link.tieHere(f); bar(now); }, 'main'); if (c) key('메모지로 붙이기', () => { HY.link.stick(); bar(now); }); } }
  else if (open_ && C.follow && k.t === 'q' && s.pg.base && s.pg.base.type === 'q') { say(`합격노트는 ${p.base.n}번`, 'mut'); if (inRun(s.pg) >= 0) key('이 문제로 맞추기', () => show(s.pg)); key(`${p.base.n}번으로 가기`, () => follow(now)); }
  if (!B_.childNodes.length && look.g && C.on && $('desk').hidden) { say('쓰던 합격노트가 있으면 "쓰던 기록 되찾기"를 누르세요. 승인을 다시 받지 않아도 돼요', 'mut'); if (A_.hasGuide('guide-hap')) key('처음이면 사용법 보기', () => A_.guide('guide-hap')); }
  B_.hidden = !B_.childNodes.length; if (k && k.s && k.s.ch || me && picked(s.pg, front(s.pg), 0, Infinity)) A_.LS.set('told-ring', 1);
}
/* 단원 종이와 단어 종이: 뜻을 비췄다 가렸다 한다. 합격노트를 닫아 두어도 된다 */
function mean(p, key) {
  const K = p.base.keys, all = K.every(w => p._show === undefined ? w.g : p._show), any = p._show !== undefined || !p.base.voc || K.some(w => w.g); if (!K.length || !any) return;
  key(all ? '뜻 가리기' : '뜻 비추기', () => { p._show = !all; const st = home(p); st.bv = (st.bv || 0) + 1; A_.req(); bar(now); }, all || p.base.voc ? '' : 'main');
}
/* 종이에서 합격노트로: 이 종이의 단원이나 문제를 옆에 편다. 합격노트의 단추를 대신 누른다 */
const press = d => { const b = doc().createElement('button'); b.hidden = true; Object.assign(b.dataset, d); doc().body.append(b); b.click(); b.remove(); look(); };
const inRun = p => { const a = p && p.base && p.base.type === 'q' && hn() && hn().getU().active; return a ? a.qids.indexOf(p.base.q.id) : -1; };
function show(p) {
  const b = p.base, f = () => b.type === 'u' ? press({ act: 'cgo', ex: b.ex, id: b.id }) : inRun(p) >= 0 && act('jump', { i: inRun(p) }); if (C.on && hn()) return f();
  open(); let n = 0; const t = setInterval(() => { const up = hn() && P.classList.contains('up'); if (up || ++n > 120) { clearInterval(t); if (up) f(); } }, 150);
}
const self = (p, m) => { const L = p.sheets.filter(s => !s.gone && !s.off && s.type !== 'ai').sort((a, b) => a.z - b.z), sh = L[L.length - 1], s = Q.stamp(m, sh.id, Date.now(), p.base); A_.push(M.edit(p, [s], [])); A_.refresh(); delete p._ans; wrote(p, s); };
function old(p) { const A = Q.attempts(p), cur = A[A.length - 1].sh, prev = p.sheets.filter(s => !s.gone && s.type !== 'ai' && s.id !== cur && A.some(a => a.sh === s.id)), me = p.sheets.find(s => s.id === cur); if (!prev.length || !me) return null; const on = prev.some(s => !s.off); return { on, f: () => { A_.push(M.sheetEdit(p, () => { prev.forEach(s => s.off = on); me.a = on ? 0 : .5; })); A_.refresh(); bar(now); } }; }
/* 필답형: 모범 답안을 내 답 바로 아래에 활자로 얹는다. 걷어 둘 수 있는 따로 한 장 */
function model(k, p) {
  const z = max(...p.sheets.map(s => s.z)) + 1, t = Date.now(), s = M.mkSheet({ name: '모범 답안', type: 'ai', a: 0, z, t }), ck = k.q.checks || [], q = (ck.length ? '모범 답안\n' + ck.map(c => '· ' + c).join('\n') : k.q.model).slice(0, 600);
  const y = max(Q.layout(p.base).y + 6, ...p.S.filter(s => s.t1 === 0 && s.sh !== s.id).map(s => s.b[3] + 6)), w = p.w - (p.base.w ? 38 : 50), n = q.split('\n').reduce((a, l) => a + Math.ceil((l.length + 1) * 3.3 / (w - 6)), 0) * 5.6 + 8; if (y + n > p.h - 12) { p.h = Math.ceil((y + n + 40) / 10) * 10; st_(p); }
  A_.push(M.sheetEdit(p, () => { p.sheets.push(s); p.N.push({ id: M.uid(), sh: s.id, key: 'model', q, x: p.base.w ? 28 : 34, y, w, z: 3.9, t0: t, t1: 0 }); })); A_.refresh(); bar(now);
}
const st_ = p => { const s = home(p); if (s) { s.bv = (s.bv || 0) + 1; M.touchStack(s); } };

/* 합격노트가 쓰는 기능: 기록 보관은 이 앱의 보관함 안 따로 된 자리에 */
const deep = p => String(p).replace(/^data\/users\/([^/]+)(?=\/|$)/, 'data/users/$1/hap/n');
/* 합격노트가 건네는 물건은 다른 창에서 만든 것이라 보관함이 받아 주지 않는다. 이쪽 창의 것으로 옮겨 적어 건넨다 */
const mineOf = o => o === undefined ? o : JSON.parse(JSON.stringify(o));
async function cap(n) {
  const c = HY.cloud ? null : window.claude; let x = null; if (!c || !c.use) return null; try { x = await c.use(n); } catch (e) { return null; } if (!x) return null;
  if (n === 'db') return { collection: q => x.collection(deep(q)), doc: q => { const r = x.doc(deep(q)); return { get: () => r.get(), set: d => r.set(mineOf(d)), delete: () => r.delete() }; } };
  if (n === 'sample') return (p, o) => x(typeof p === 'string' ? p : mineOf(p), { ...o });
  if (n === 'downloads') return { save: o => x.save({ ...o }) };
  return x;
}
HY.hap = { show, inRun, real: REAL, get have() { return !!SRC; }, get on() { return C.on; }, get off() { return !C.on; }, get now() { return now; }, get cfg() { return C; }, hn, doc, act, press, stay, sheet, cap, open, close, toggle, swap, half() { C.r = .5; save(); place(); }, place, menu, look, follow, setFollow, moved, wrote, sweep, sendUp, restore, wrongs, hit, bar: () => bar(now), flip() { const p = A_.s.pg; if ((p && p.id) !== bk || p && p.ver !== bv && alone(p)) bar(now); },
  start() { $('bHap').hidden = !SRC; $('bHap').onclick = toggle; S.append(el('i')); link(); if (C.on && SRC) { C.on = false; open(); } },
  guard() { if (!C.on) return; P.classList.add('hold'); clearTimeout(this.g); this.g = setTimeout(() => P.classList.remove('hold'), 700); } };   // 쓰는 동안 손바닥이 합격노트를 누르지 않게
})();
