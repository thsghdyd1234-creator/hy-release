/* share.js — 보내기와 받기
   보내는 것은 늘 하나다: 보이는 그대로인 PDF, 그 안에 살아 있는 획. 받은 사람이 카톡에서 열면 그냥 PDF이고, 이 앱에서 열면 이어 쓰는 노트다.
   사람마다 제 장에 쓴다. 받은 장은 이름이 붙은 채 겹쳐지고, 내 장은 손대지 않는다. 친구가 써서 돌려주면 내 종이 위에 친구 장만 한 겹 더 놓인다.
   · 묶음은 처음 보낸 사람의 번호(src)를 들고 다닌다 → 돌려받았을 때, 고쳐서 다시 받았을 때 제자리를 찾는다
   · 같은 PDF를 저마다 펴 둔 사이라면 파일 지문(h)과 쪽 번호로 자리를 맞춘다 */
(function () {
'use strict';
const HY = window.HY, M = HY.store, W = HY.view, { max, round } = Math, now = M.now, UA = navigator.userAgent, $ = id => document.getElementById(id);
const app = () => HY.app, el = (...a) => HY.app.el(...a), toast = (...a) => HY.app.toast(...a);
const touch = /iPad|iPhone|Android/i.test(UA) || navigator.maxTouchPoints > 1 && /Mac/.test(UA), PDF = 'application/pdf';
const mb = n => n < 1e6 ? `${max(1, round(n / 1e3))}KB` : `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}MB`, wait = ms => new Promise(r => setTimeout(r, ms));
const when = t => { const d = new Date(t), n = new Date(), h = d.getHours(), c = `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; return d.toDateString() === n.toDateString() ? `오늘 ${c}` : `${d.getMonth() + 1}월 ${d.getDate()}일 ${c}`; };

/* ── 나는 누구 ── 같은 계정이면 어느 기기에서나 같은 번호. 번호로는 누구인지 알 수 없다 */
async function me() {
  const G = HY.gd && HY.gd.S.me, id = G ? G.id : M.S.who || ''; let w = id ? M.hash('hy' + id) : await M.base.get('me'); if (!w) { w = M.uid(); await M.base.put('me', w); }
  const nick = await M.kv.get('nick'); return { w, n: typeof nick === 'string' ? nick : G ? (G.name || '').slice(0, 20) : '' };
}

/* ── 담기 ── 보이는 장의 살아 있는 획만. 지운 획은 글씨 없이 번호만 넣는다(전에 받은 사람의 종이에서도 지워지게) */
async function bundle(st, P) {
  const I = await me(), F = st.files || {}, p = {}, all = P.length >= app().out.pages().length;
  const pages = P.map((q, i) => {
    const id = q.src || q.id, b = q.base, o = { id, at: i, ord: q.ord, w: q.w, h: q.h, kind: q.kind }; if (q.scale) o.scale = q.scale; if (q.name) o.name = q.name; const tm = HY.time.pack(q); if (tm) o.tm = tm;   // 하루 종이에 칠해진 내 공부 시간은 받은 사람 것으로 바뀌지 않게 함께 보낸다
    if (b) { o.pdf = 1; const f = b.type === 'pdf' && F[b.key]; if (f && f.h) o.of = [f.h, b.n]; }
    const sh = HY.out.shown(q), nm = new Map(sh.map(s => [s.id, s.id === q.id + 'a' ? id + 'a@' + I.w : s.id])), my = new Set(sh.filter(s => !s.by).map(s => s.id));   // 첫 장은 누구에게나 있는 번호라 내 것임을 덧붙인다
    const S = q.S.filter(s => s.t1 === 0 && nm.has(s.sh)).map(s => { const a = M.packS(s); a[1] = nm.get(s.sh); return a; }), x = q.S.filter(s => s.t1 > 0 && my.has(s.sh)).map(s => s.id);
    const N = q.N.filter(n => !n.t1 && nm.has(n.sh)).map(n => { const c = {}; for (const k in n) if (k[0] !== '_') c[k] = n[k]; c.sh = nm.get(n.sh); return c; });
    if (S.length || N.length || x.length || sh.some(s => s.type !== 'direct' && s.a > .004)) p[id] = { S, N, x, sheets: sh.map(s => ({ id: nm.get(s.id), name: s.name, t: s.t, type: s.type, a: s.a, z: s.z, by: s.by || I })) };
    return o;
  });
  const im = {}; for (const id in p) for (const a of p[id].S) if (a[2] === 'i' && a[7] && !im[a[7]]) { const v = await HY.stick.blobOf(a[7]).catch(() => null); if (v) im[a[7]] = [v.type, await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.slice(f.result.indexOf(',') + 1)); f.readAsDataURL(v); })]; }   // 붙인 사진은 받은 쪽에서도 옮기고 키울 수 있게 함께 보낸다
  return { im, app: 'hy-gyeop', v: 2, share: { v: 1, who: I.w, by: I.n, at: now() }, s: { id: st.src || st.id, title: st.title, made: st.made, book: all && st.book && !st.book.off ? st.book : undefined, pages }, p };
}

/* ── 받기 ── */
/* 남이 만든 파일이다. 꼴이 다르면 아무것도 바꾸기 전에 그만두고, 그냥 PDF로 편다 */
function sane(d) {
  const ok = v => typeof v === 'string' && /^[\w@+.:-]{1,160}$/.test(v) && v !== '__proto__', num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, txt = v => v === undefined || v === '' || typeof v === 'string' && v.length < 300, by = v => !v || ok(v.w) && txt(v.n);
  if (!d || !d.share || !ok(d.share.who) || !txt(d.share.by) || !d.s || !ok(d.s.id) || !txt(d.s.title) || !Array.isArray(d.s.pages) || !d.s.pages.length || d.s.pages.length > 5000 || typeof d.p !== 'object') return false; const seen = new Set();
  for (const q of d.s.pages) { if (!ok(q.id) || seen.has(q.id) || !num(q.at, 0, 5000) || !num(q.w, 5, 20000) || !num(q.h, 5, 20000) || !txt(q.kind) || !txt(q.name) || q.tm && !HY.time.good(q.tm)) return false; seen.add(q.id); }
  if (d.im) { const K_ = Object.keys(d.im); if (K_.length > 500) return false; for (const k of K_) { const v = d.im[k]; if (!HY.stick.KEY.test(k) || !Array.isArray(v) || !/^image\/(png|jpeg)$/.test(v[0]) || typeof v[1] !== 'string' || v[1].length > 3e7 || !/^[\w+/]*=*$/.test(v[1])) return false; } }
  const g_ = a => a[2] === 'l' ? !!HY.link && HY.link.good(a[7]) : !a[7] || typeof a[7] === 'string' && (a[2] === 't' ? a[7].length <= 4000 : a[2] === 'i' ? HY.stick.KEY.test(a[7]) : a[7].length < 5);
  for (const k of Object.keys(d.p)) { const e = d.p[k]; if (!seen.has(k) || !Array.isArray(e.sheets) || !Array.isArray(e.S)) return false; for (const s of e.sheets) if (!ok(s.id) || !txt(s.name) || !txt(s.type) || !num(s.a, 0, 1) || !num(s.z, -1e6, 1e6) || !by(s.by)) return false; for (const a of e.S) { if (!ok(a[0]) || !ok(a[1]) || !txt(a[2]) || !/^[#\w(),.% -]{1,40}$/.test(a[3]) || !num(a[4], 0, 200) || !num(a[5], 0, 1e14) || !g_(a) || a[11] && !/^(n|#[0-9A-Fa-f]{6})$/.test(a[11])) return false; if (!M.openS(a).P.length) return false; } for (const n of e.N || []) if (!ok(n.id) || !ok(n.sh)) return false; }
  return true;
}
const mark = (s, p) => { const f = p.base && p.base.type === 'pdf' && s.files[p.base.key]; return f && f.h ? f.h + ':' + p.base.n : ''; };
/* 예전에 편 PDF에는 지문이 없다. 이 기기에 있는 것만 지금 찍어 둔다 */
async function prints() { for (const s of M.D.stacks) if (!s.gone) for (const k in s.files || {}) { const f = s.files[k]; if (f.n && !f.h) { const b = await M.kv.get('im:' + k).catch(() => null); if (b instanceof Blob) f.h = await HY.pdf.print(b); } } }
/* o.apart: 겹치지 않고 따로 편다. o.link: 이 링크에서 받았다 */
async function open(f, o = {}) {
  toast('받은 종이를 펴는 중이에요'); let u = null; try { u = await HY.out.unpack(f); } catch (e) { console.warn(e); } if (!u || !sane(u.data)) return false;
  const d = u.data, I = await me(), same = d.share.who === I.w, from = { w: String(d.share.who), n: String(d.share.by || '').slice(0, 20) }, T0 = now(), Q = d.s.pages, bySeen = (a, b) => (a.gone ? 1 : 0) - (b.gone ? 1 : 0) || b.seen - a.seen, L = () => M.D.stacks.slice().sort(bySeen);
  let st = null, how = 'new';
  if (!o.apart) {
    const ids = new Set(Q.map(q => q.id)); st = L().find(s => (s.src || s.id) === d.s.id) || L().find(s => !s.gone && s.pages.some(p => ids.has(p.src || p.id))) || null; if (st) how = 'back';
    else if (Q.some(q => q.of)) { await prints(); const of = new Set(Q.filter(q => q.of).map(q => q.of.join(':'))); st = L().find(s => !s.gone && s.pages.some(p => of.has(mark(s, p)))) || null; if (st) how = 'pdf'; }
  }
  const fresh = !st, was = st ? st.gone : 0; if (!st) st = M.mkStack({ id: same && !o.apart ? d.s.id : M.uid(), title: d.s.title || '받은 종이', book: d.s.book || null, made: d.s.made || T0, m: T0, pages: [], files: {} });
  if (fresh && !(same && !o.apart)) { st.src = d.s.id; st.from = { ...from, at: d.share.at || T0 }; }
  const at = new Map(), of = new Map(); for (const p of M.every(st)) at.set(p.src || p.id, p); for (const p of st.pages) { const k = mark(st, p); if (k && !of.has(k)) of.set(k, p); }
  const find = q => at.get(q.id) || q.of && of.get(q.of.join(':')) || null, miss = Q.filter(q => !find(q)), need = miss.filter(q => q.pdf), taken = new Set(M.D.stacks.flatMap(s => M.every(s).map(p => p.id)));
  if (need.length) { const b = await u.clean(need.map(q => q.at)), r = await HY.pdf.add(new File([b], (d.s.title || '받은 종이') + '.pdf', { type: PDF }), null, null); st.files[r.key] = { name: r.name, size: r.size, n: r.n }; need.forEach((q, i) => q.to = [r.key, i + 1]); }
  const pics = d.im || {}; for (const id in d.p) for (const a of d.p[id].S) if (a[2] === 'i' && pics[a[7]] && !st.files[a[7]]) { const v = pics[a[7]], b = new Blob([Uint8Array.from(atob(v[1]), c => c.charCodeAt(0))], { type: v[0] }); st.files[a[7]] = { name: '붙인 사진', size: b.size, im: 1 }; if (!await M.kv.get('im:' + a[7])) await M.kv.put('im:' + a[7], b); }
  const made = miss.map(q => { const id = !o.apart && !taken.has(q.id) ? q.id : M.uid(), p = M.openPg({ id, w: q.w, h: q.h, kind: q.kind || 'plain', scale: q.scale, name: q.name, auto: q.pdf ? 2 : 1, pdf: q.to, ord: q.ord, tm: q.tm }, T0); if (id !== q.id) p.src = q.id; at.set(q.id, p); return p; });
  const wake = [...new Set(Q.map(find))].filter(p => p && p.gone).map(p => [p, p.gone]), gone = (p, t) => { p.gone = t; p.gm = max(now(), (p.gm || 0) + 1); }; wake.forEach(([p]) => gone(p, 0));   // 치웠던 쪽도 함께 돌아온다
  st.pages.push(...made); if (fresh) M.D.stacks.push(st); if (was) st.gone = 0; if (!fresh && d.s.book && !st.book && how === 'back') st.book = d.s.book; M.arrange(st);
  const U = [], neu = new Set(made); let n = 0, first = null;
  for (const q of Q) {
    const e = d.p[q.id], pg = find(q); if (pg && q.tm && !same && st.from) pg.tm = q.tm; if (!e || !pg) continue; const isNew = neu.has(pg), has = new Map([...pg.S, ...pg.N].map(s => [s.id, s])), add = [], notes = [], sheets = [], back = [], rn = [], up = []; let top = pg.sheets.reduce((m, s) => max(m, s.z), 0);
    for (const s of e.sheets) {
      const mine = s.by && s.by.w === I.w, S = e.S.filter(a => a[1] === s.id && !has.has(a[0])), N = (e.N || []).filter(k => k.sh === s.id && !has.has(k.id));
      let id = !mine ? s.id : !same ? s.id + '+' + from.w : s.id === q.id + 'a@' + I.w ? pg.id + 'a' : s.id; if (!mine && pg.sheets.some(k => k.id === id && !k.by)) id += '@' + from.w; let t = pg.sheets.find(k => k.id === id && (mine && same || k.by));   // 내 장에 친구가 쓴 것은 친구 장으로 옮겨 받는다
      if (!t && (S.length || N.length || isNew && s.type !== 'direct' && s.a > .004)) {
        const by = mine && same ? undefined : mine ? from : s.by || from, own = !s.by || s.by.w === from.w, first_ = /a@/.test(s.id); t = M.mkSheet({ id, t: s.t, type: s.type, a: isNew ? s.a : 0, z: isNew ? s.z - 1000 : ++top, m: T0, name: !by || !own && !mine ? s.name : first_ || !s.name ? by.n || '받은 장' : `${by.n || '받은'} ${s.name}` }); if (by) t.by = { w: by.w, n: by.n }; sheets.push(t);
      }
      if (!t) continue; if (!mine) { back.push(...e.S.filter(a => a[1] === s.id).map(a => has.get(a[0])).filter(k => k && k.t1 === -1)); rn.push(...(e.N || []).filter(k => k.sh === s.id).map(k => has.get(k.id)).filter(k => k && k.t1 === -1)); } if (t.gone || t.off && (S.length || N.length)) up.push(t); for (const a of S) { a[1] = t.id; a[10] = M.dev; add.push(M.openS(a)); } for (const k of N) notes.push({ ...k, sh: t.id });
    }
    const X = new Set(e.x || []), kill = X.size ? pg.S.filter(s => { if (s.t1 !== 0 || !X.has(s.id)) return false; const h = pg.sheets.find(k => k.id === s.sh); return h && (same ? !h.by : h.by && h.by.w === from.w); }) : [];
    if (!sheets.length && !add.length && !notes.length && !kill.length && !back.length && !rn.length) continue; n += add.length + notes.length + kill.length + back.length + rn.length; first = first || pg;
    U.push({ undo: () => [...notes, ...rn].forEach(k => k.t1 = -1) }, M.sheetEdit(pg, () => { up.forEach(t => { t.gone = 0; t.off = false; }); pg.sheets.push(...sheets); rn.forEach(k => k.t1 = 0); pg.N.push(...notes); }), M.edit(pg, add, kill, back));
  }
  if (o.link) (st.subs = st.subs || {})[o.link] = { n: from.n, t: o.at || T0 }; M.touchStack(st); st.bv = (st.bv || 0) + 1;
  const undo = () => { U.reverse().forEach(k => k.undo()); const t = now(); made.forEach(p => gone(p, t)); wake.forEach(([p, t]) => gone(p, t)); if (fresh) st.gone = t; else if (was) st.gone = was; M.arrange(st); M.touchStack(st); st.bv++; if (fresh || was) app().toDesk(); else app().openStack(st, null, first); };
  const who = from.n ? from.n + ' 님이' : ''; if (!$('desk').hidden) app().desk(); app().openStack(st, null, first || st.pages[0]);
  if (fresh || was) toast(who ? `${who} 보낸 ${Q.length}쪽을 받았어요` : `받은 종이 ${Q.length}쪽을 폈어요`, '무르기', undo);
  else if (!n && !made.length && !wake.length) toast(same ? '이미 책상에 있는 종이예요' : '새로 쓴 것이 없어요. 이미 받은 종이예요', '따로 펴기', () => open(f, { ...o, apart: 1 }));
  else if (how === 'pdf') toast('같은 PDF라서 내 종이에 겹쳤어요', '무르기', undo, '따로 펴기', () => { undo(); open(f, { ...o, apart: 1 }); });
  else toast(same ? '다른 기기에서 쓴 것을 합쳤어요' : `${who || '받은 사람이'} 쓴 것을 겹쳤어요`, '무르기', undo);
  app().later(st.pages); return { st, how, n, pages: Q.length, made: made.length };
}

/* ── 보내기 ── */
const jpeg = (c, q) => new Promise(r => c.toBlob(r, 'image/jpeg', q)), png = c => new Promise(r => c.toBlob(r, 'image/png'));
async function picOf(p, name, only) { const c = await W.pageShot(p, 3000); let b = await png(c); if (b.size > 3.5e6 && !only) b = await jpeg(c, .92); c.width = c.height = 0; return new File([b], name + (b.type === 'image/png' ? '.png' : '.jpg'), { type: b.type }); }
const allowed = () => { try { const p = document.permissionsPolicy || document.featurePolicy; return !p || p.allowsFeature('web-share'); } catch (e) { return true; } }; let blocked = false, all = false, job = 0;
const can = d => { try { return touch && !blocked && allowed() && !!navigator.share && (!d.files || !!navigator.canShare && navigator.canShare({ files: d.files })); } catch (e) { return false; } };

function menu(a, only) {
  if (only) { all = true; menu.sel = 1; } else if (menu.sel) { all = false; menu.sel = 0; } const { st } = app().s, pg = only ? only[0] : app().s.pg, O = app().out, P = only || O.pages(), many = P.length > 1, my = ++job, no = p => HY.book.is(p._st) ? p._no : p._no + 1; if (!many) all = false;
  const L = () => all ? P : [pg], nm = x => O.name((all || !many ? '' : `_${no(pg)}쪽`) + x), title = () => st.title + (all || !many ? '' : ` ${no(pg)}쪽`), show = K => { if (my !== job) return; app().pop(a, K); top = $('pop').firstChild; }, open_ = () => my === job && !$('pop').hidden && !!top && top.isConnected;
  const li = (t, s, f, c = '') => el('button', { cls: 'li ' + c, on: { click: f } }, t, el('small', {}, s)), head = (t, back) => back ? el('button', { cls: 'bk', on: { click: back } }, t) : el('h2', {}, t), do_ = (t, f) => el('button', { cls: 'do', on: { click: f } }, t);
  let pre = null, top = null, I = null;
  const main = () => {
    const K = L(), off = K.reduce((m, p) => m + M.sheetsOf(p).filter(s => s.off && s.type !== 'ai' && p.S.some(q => q.sh === s.id && q.t1 === 0)).length, 0), q = HY.quiz && st.pages.some(p => p.base && p.base.type === 'q');
    if (!all) pre = { p: picOf(pg, nm(''), !touch) }; else pre = null; if (pre) pre.p.catch(() => { });
    show([head('보내기'), many && only ? el('p', { cls: 'cap' }, `고른 ${P.length}쪽만`) : many && el('div', { cls: 'seg' }, [['이 쪽', false], [`모두 ${P.length}쪽`, true]].map(([t, v]) => el('button', { cls: all === v ? 'on' : '', on: { click: () => { if (all !== v) { all = v; main(); } } } }, t))), off ? el('p', { cls: 'cap' }, `걷어 둔 장 ${off}개는 빼고 보내요`) : null,
      el('p', { cls: 'cap' }, touch ? '누르면 카톡, 메시지, 메일을 고르는 창이 떠요' : '카톡 대화창에 붙여 넣거나 끌어다 놓아요'),
      li('그림', K.length > 30 ? '30쪽까지 돼요' : K.length > 1 ? `${K.length}장` : touch ? '바로 보여요' : '복사해 붙이기', () => K.length > 30 ? toast('쪽이 많으면 PDF로 보내는 게 나아요') : sendPic(), 'to'), li('PDF', '받은 사람이 이어 써요', sendPdf, 'to'), HY.gd || window.claude ? li('링크', '용량이 커도 돼요', sendLink, 'to') : null, HY.link && HY.link.own() ? li('이 쪽 주소 복사', '캐드, 일정, 메모에서 바로 펴기', addr) : null,
      el('p', { cls: 'cap' }, '다른 프로그램으로'), li('일러스트레이터', 'SVG, 장마다 따로', go(O.svg)), li('오토캐드', pg.base && pg.base.type === 'cad' ? 'DXF, 원래 좌표' : pg.scale ? 'DXF, 실제 치수' : 'DXF, 종이 크기', go(O.dxf)), q ? li('합격노트로 돌려보내기', `채점한 ${HY.quiz.back(st.pages).n}문제`, go(O.hap)) : null, li('이 종이 백업', '필기와 파일까지', go(() => O.backup(st))), li('보내는 이름', I && I.n || '정하지 않았어요', name)]);
  };
  const name = () => { const i = el('input', { type: 'text', maxlength: 20, value: I && I.n || '', 'aria-label': '보내는 이름' }), ok = async () => { await M.kv.put('nick', i.value.trim()); I = await me(); main(); }; i.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); }); show([head('보내는 이름', main), el('p', {}, '받은 사람의 종이에 내가 쓴 장이 이 이름으로 놓여요.'), i, do_('정하기', ok)]); i.focus(); };
  /* 내 종이의 주소. 내용은 담기지 않아서 같은 아이디로 들어온 나만 펴진다 */
  const addr = async () => { const u = HY.link.url(st, pg); app().hidePop(); try { await navigator.clipboard.writeText(u); toast('주소를 복사했어요. 어디에 붙여도 누르면 이 쪽이 펴져요'); } catch (e) { toast('여기서는 복사가 막혀 있어요', '주소 보기', () => app().pop($('cOut'), [el('h2', {}, '이 쪽 주소'), el('p', { cls: 'sel' }, u)])); } };
  const go = f => () => { app().hidePop(); f(); };
  /* 오래 걸리는 것만 얼마나 됐는지 보여 준다. 창을 닫으면 그만둔 것 */
  const work = async (t, f) => { const bar = el('i'), num = el('p', {}, t); let up = false; const tm = setTimeout(() => { up = true; show([head('만드는 중이에요'), num, el('div', { cls: 'pg' }, bar), li('그만두기', '', () => app().hidePop())]); }, 260); try { return await f((k, x) => { bar.style.width = round(k * 100) + '%'; num.textContent = x || t; }); } finally { clearTimeout(tm); up = false; } };
  const fail = (e, t) => { console.warn(e); app().hidePop(); toast(t); };
  /* 아이패드 · 휴대폰: 카톡 · 메시지 · 메일 · 에어드롭이 함께 뜨는 창. 만드는 동안 누른 지 오래되면 브라우저가 막으므로 한 번 더 누르게 한다 */
  async function hand(d, alt, again) {
    if (!open_()) return; if (can(d)) {
      const act = navigator.userActivation; if (!again && act && !act.isActive) return ready(d, alt);
      try { await navigator.share(d); if (my === job) app().hidePop(); return; } catch (e) { if (e && e.name === 'AbortError') return main(); if (!again && !(act && act.isActive)) return ready(d, alt); blocked = true; }
    } app().hidePop(); return alt();
  }
  const ready = (d, alt) => show([head('다 됐어요'), el('p', {}, d.files ? `${d.files[0].name}${d.files.length > 1 ? ` 말고 ${d.files.length - 1}장 더` : ''}, ${mb(d.files.reduce((m, f) => m + f.size, 0))}` : d.title), do_('보내기', () => hand(d, alt, true))]);
  const down = (f, t) => app().out.save(f.name, f, t);

  async function sendPic() {
    const K = L(); if (K.length === 1) {
      const p = pre && pre.p || picOf(pg, nm(''), !touch);
      if (!touch && navigator.clipboard && window.ClipboardItem) { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': p })]); app().hidePop(); return toast('그림을 복사했어요. 카톡 대화창에 붙여 넣으면 돼요', '파일로 받기', async () => down(await p)); } catch (e) { } }
      try { const f = await p; return hand({ files: [f] }, () => down(f)); } catch (e) { return fail(e, '그림을 만들지 못했어요'); }
    }
    try {
      const F = await work('그림을 만들고 있어요', async say => { const o = []; for (const p of K) { if (!open_()) throw 0; say(o.length / K.length, `${o.length + 1}/${K.length}장`); o.push(await picOf(p, `${O.name('')}_${String(no(p)).padStart(2, '0')}`)); await wait(0); } return o; });
      await hand({ files: F }, async () => app().out.save(O.name('_그림.zip'), await HY.keep.zip(F.map(f => ({ name: f.name, data: f })))));
    } catch (e) { if (e) fail(e, '그림을 만들지 못했어요'); }
  }
  /* 쓸 수 있는 PDF 하나. 못 만드는 파일이면 쪽마다 그림 한 장으로 */
  const file = async say => { const K = L(), N = K.length; let b; try { b = await HY.out.pdf(K, (i, n) => { if (!open_()) throw 0; say(i / n, N > 1 ? `${i}/${n}쪽` : ''); }, await bundle(st, K)); } catch (e) { if (!e) throw e; console.warn(e); b = await O.img(K, i => { if (!open_()) throw 0; say(i / N, `${i}/${N}쪽`); }); } return new File([b], nm('.pdf'), { type: PDF }); };
  async function sendPdf() { try { const f = await work('PDF를 만들고 있어요', file); await hand({ files: [f] }, () => down(f, touch ? '' : 'PDF를 내려받았어요. 카톡 대화창에 끌어다 놓으면 돼요')); } catch (e) { if (e) fail(e, 'PDF를 만들지 못했어요'); } }

  /* 링크: 내 구글 드라이브의 '보낸 것'에 한 벌 둔다 */
  async function sendLink() {
    const G = HY.gd; if (!G) return toast('구글 드라이브에 이은 앱에서 쓸 수 있어요. 여기서는 그림이나 PDF로 보내 주세요'); if (!G.S.me || G.S.out) { app().hidePop(); return HY.acct.login(); }
    const K = L(), key = all || !many ? st.id : (st.id + '/' + pg.id).slice(0, 100); let f = null; const why = e => e && e.code === 'closed' ? '이 구글 계정은 밖으로 보내는 링크를 막아 두었어요. PDF로 보내 주세요' : e && /quota|full/.test(e.code || '') ? '구글 드라이브가 꽉 차서 링크를 만들지 못했어요' : '링크를 만들지 못했어요. 인터넷이 이어지면 다시 해 주세요';
    const pane = () => {
      const last = max(0, ...K.map(p => p.rev || 0)), at = f && Date.parse(f.modifiedTime), old = f && last > at + 2000, url = f && G.link.url(f.id), give = () => hand({ title: title(), url }, async () => { try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요. 카톡 대화창에 붙여 넣으면 돼요'); } catch (e) { show([head('링크'), el('p', { cls: 'url' }, url)]); $('pop').hidden = false; } });
      show(f ? [head('링크', main), el('p', {}, old ? `${when(at)} 모습이에요. 그 뒤에 쓴 것은 안 보여요.` : '지금 모습 그대로예요.'), do_(touch ? '링크 보내기' : '링크 복사', give), old ? li('지금 모습으로 바꾸기', '링크는 그대로', make) : null, li('링크 끄기', '받은 사람이 더는 못 열어요', async () => { try { await work('링크를 끄고 있어요', () => G.link.off(f)); app().hidePop(); toast('링크를 껐어요'); } catch (e) { fail(e, '링크를 끄지 못했어요. 인터넷이 이어지면 다시 해 주세요'); } }, 'due')]
        : [head('링크', main), el('p', {}, '받은 사람은 로그인하지 않아도 볼 수 있고, 이 앱에서 이어 쓸 수 있어요.'), el('p', {}, '링크를 아는 사람은 누구나 볼 수 있어요. 언제든 끌 수 있어요.'), do_('링크 만들기', make)]);
    };
    const make = async () => {
      try {
        const I = await me(), id = await work('링크를 만들고 있어요', async say => {
          const b = await file((k, t) => say(k * .4, t)), c = await W.pageShot(K[0], 1000), o = document.createElement('canvas'), w = 800, h = 420, z = w / c.width; o.width = w; o.height = h; const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(c, 0, 0, c.width * z, c.height * z); const pic = await jpeg(o, .85);
          say(.4, '구글 드라이브에 올리고 있어요'); return G.link.make({ blob: b, name: title(), pic, n: K.length, by: I.n, st: key, id: f && f.id }, k => say(.4 + k * .6, `구글 드라이브에 올리고 있어요 ${round(k * 100)}%`));
        }); const was = f; f = { id, modifiedTime: new Date(now() + 1500).toISOString(), properties: {} }; if (!open_()) return; const got = await G.link.mine(key).catch(() => null); if (got) f = got; if (was) { pane(); toast('링크를 지금 모습으로 바꿨어요'); } else pane();
      } catch (e) { if (e) fail(e, why(e)); }
    };
    try { f = await work('링크를 찾고 있어요', () => G.link.mine(key)); if (open_()) pane(); } catch (e) { fail(e, why(e)); }
  }
  main(); me().then(v => { I = v; const s = top && top.isConnected && [...$('pop').querySelectorAll('.li')].pop(); if (s && I.n) s.lastChild.textContent = I.n; });
}

/* ── 링크로 받은 화면 ── 로그인하지 않아도 보인다. 가지려면 '내 노트로 받기' */
let shut = null;
async function view(id) {
  if (!/^[\w-]{20,100}$/.test(id) || !HY.gd) return; if (shut) shut(); const G = HY.gd, inn = HY.acct && HY.acct.inapp, X = el('section', { id: 'recv', role: 'dialog', 'aria-label': '받은 노트' }), T = el('h1', {}, '받는 중이에요'), S = el('p', {}, ''), bar = el('i'), B = el('div', { cls: 'pp' }, el('div', { cls: 'pg' }, bar)), H = el('div', { cls: 'go' }); let live = true, doc = null, got = null;
  const end = () => { live = false; X.remove(); if (doc) doc.destroy(); if (/^#r=/.test(location.hash)) history.replaceState(null, '', location.pathname); shut = null; }; shut = end;
  X.append(el('header', {}, el('div', {}, T, S), H), B); document.body.append(X); const x = el('button', { on: { click: end } }, '닫기');
  const load = async () => {
    H.replaceChildren(x); try {
      got = await G.link.read(id, (k, z) => { bar.style.width = round(k * 100) + '%'; S.textContent = k ? round(k * 100) + '%' : mb(z || 0); });
    } catch (e) { if (!live) return; T.textContent = e.code === 'not_found' ? '열 수 없는 링크예요' : '지금은 열 수 없어요'; S.textContent = e.code === 'not_found' ? '보낸 사람이 링크를 껐거나 지웠어요. 다시 보내 달라고 해 주세요.' : '인터넷이 이어졌는지 보고 다시 열어 주세요.'; B.textContent = ''; if (e.code !== 'not_found') H.append(el('button', { cls: 'on', on: { click: () => { T.textContent = '받는 중이에요'; B.replaceChildren(el('div', { cls: 'pg' }, bar)); load(); } } }, '다시 열기')); return; }
    if (!live) return; T.textContent = got.name; const f = new File([got.blob], got.name.replace(/[\\/:*?"<>|]/g, ' ') + '.pdf', { type: PDF });
    S.textContent = inn ? `${inn} 안에서는 받은 것이 남지 않아요. 밖에서 열어 주세요.` : [got.by && got.by + ' 님이 보냄', got.n && got.n + '쪽', mb(got.blob.size)].filter(Boolean).join(', ');
    H.append(inn ? el('button', { cls: 'on', on: { click: () => HY.acct.outside(HY.gd.link.url(id)) } }, /Android/i.test(UA) ? '브라우저에서 열기' : '사파리에서 열기') : el('button', { on: { click: () => app().out.save(f.name, f) } }, 'PDF 받기'));
    if (!inn) H.append(el('button', { cls: 'on', on: { click: async e => { const b = e.currentTarget; b.disabled = true; b.textContent = '받고 있어요'; while (!HY.ready) await wait(80); end(); const r = await open(f, { link: id, at: got.at }).catch(e => { console.warn(e); return false; }); if (!r) await app().take([f]); if (HY.acct && !G.S.me) setTimeout(() => HY.acct.hello(), 1800); } } }, '내 노트로 받기'));
    try { await pages(got.blob); } catch (e) { console.warn(e); B.replaceChildren(el('p', {}, '여기서는 보여 드릴 수 없는 PDF예요. 받아서 열어 주세요.')); }
  };
  const pages = async blob => {
    doc = await HY.pdf.read({ blob }); B.textContent = ''; const w0 = () => Math.min(900, B.clientWidth - 24), N = doc.numPages, io = new IntersectionObserver(E => E.forEach(e => { e.target._on = e.isIntersecting; if (e.isIntersecting) draw(e.target); else if (e.target._cv) { e.target._cv.width = 0; e.target._cv.remove(); e.target._cv = null; } }), { root: B, rootMargin: '900px 0px' });
    const draw = async d => { if (d._cv || d._go) return; d._go = 1; try { const p = await doc.getPage(d._n), v1 = p.getViewport({ scale: 1 }), k = Math.min(2600, w0() * Math.min(3, devicePixelRatio || 1)) / v1.width, v = p.getViewport({ scale: k }), c = el('canvas'); c.width = round(v.width); c.height = round(v.height); await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; if (d._on && live) { d._cv = c; d.append(c); } } catch (e) { if (live) console.warn(e); } finally { d._go = 0; } };
    const v0 = (await doc.getPage(1)).getViewport({ scale: 1 }); for (let i = 1; i <= N; i++) { const d = el('div', { cls: 'one' }); d._n = i; d.style.aspectRatio = `${v0.width}/${v0.height}`; B.append(d); io.observe(d); if (i > 1) doc.getPage(i).then(p => { const v = p.getViewport({ scale: 1 }); d.style.aspectRatio = `${v.width}/${v.height}`; }).catch(() => { }); }
  }; await load();
}
/* 링크로 받은 종이를 다시 폈을 때, 보낸 사람이 그새 고쳤으면 알려 준다 */
const asked = new Map();
async function news(st) {
  if (!st || !st.subs || !HY.gd || navigator.onLine === false || now() - (asked.get(st.id) || 0) < 3e5) return; asked.set(st.id, now());
  for (const r of Object.keys(st.subs).slice(-6)) {
    const c = st.subs[r]; let t = 0; try { t = await HY.gd.link.when(r); } catch (e) { continue; } if (t <= c.t || app().s.st !== st || !$('desk').hidden) continue;
    return toast(`${c.n ? c.n + ' 님이' : '보낸 사람이'} 새로 고쳤어요`, '받기', async () => { try { const g = await HY.gd.link.read(r); await open(new File([g.blob], g.name + '.pdf', { type: PDF }), { link: r, at: g.at }); } catch (e) { toast('받지 못했어요. 인터넷이 이어지면 다시 해 주세요'); } });
  }
}
/* 홈 화면에 넣은 앱에서는 링크를 눌러도 사파리가 열린다. 복사해 온 링크를 여기서 연다 */
const linkIn = t => { const m = /\/r\/([\w-]{20,100})/.exec(t || ''); return m && HY.gd ? m[1] : ''; };
async function paste(a) {
  let id = ''; try { id = linkIn(await navigator.clipboard.readText()); } catch (e) { } if (id) return view(id);
  const i = el('input', { type: 'text', inputmode: 'url', placeholder: '받은 링크', 'aria-label': '받은 링크' }), go = () => { const id = linkIn(i.value); if (!id) return toast('이 앱에서 보낸 링크가 아니에요'); app().hidePop(); view(id); }; i.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  app().pop(a, [el('h2', {}, '받은 링크 열기'), el('p', {}, '카톡에서 링크를 길게 눌러 복사한 뒤 붙여 넣어 주세요.'), i, el('button', { cls: 'do', on: { click: go } }, '열기')]); i.focus();
}
const boot = () => { const m = /^#r=([\w-]+)/.exec(location.hash); if (m) view(m[1]); }; addEventListener('hashchange', boot);
HY.share = { menu, open, paste, linkIn, bundle, me, view, news, boot, get shown() { return !!shut; } };
})();
