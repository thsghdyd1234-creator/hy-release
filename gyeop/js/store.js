/* store.js — 종이와 획을 담아 두는 곳
   원칙: 획은 한 번 쓰면 고치지 않는다. 지우면 '지운 시각'만 적고, 옮기면 옛 획을 지우고 새 획을 쓴다.
   그래서 언제로든 되감을 수 있고, 두 기기에서 같이 써도 어느 쪽도 사라지지 않는다. */
(function () {
'use strict';
const HY = window.HY = window.HY || {}, { bboxOf, enc, dec } = HY.ink;
/* 번호: 시각 + 차례 + 뒤섞기. 차례가 있어야 올가미로 수천 획을 한순간에 옮겨도 같은 번호가 나오지 않는다 */
let uidN = Math.random() * 46656 | 0; const uid = () => Date.now().toString(36) + (uidN = (uidN + 1) % 46656).toString(36).padStart(3, '0') + (Math.random() * 1296 | 0).toString(36).padStart(2, '0');
const now = () => Date.now();

/* ── 기기 안 저장 (IndexedDB, 막혀 있으면 메모리) ── 아이디로 들어온 판에서는 아이디마다 따로 둔다 */
const span = pre => IDBKeyRange.bound(pre, pre + '\uffff');
const box = name => {
  const mem = new Map(); let dbp = null, idb = true;
  const open = () => dbp = dbp || new Promise((ok, no) => {
    try { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no('blocked'); } catch (e) { no(e); }
  }).catch(() => { idb = false; return null; });
  const tx = async (mode, fn) => { const d = await open(); if (!d) return undefined; return new Promise((ok, no) => { const t = d.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };
  return {
    name, get ok() { return idb; },
    async get(k) { try { const v = await tx('readonly', s => s.get(k)); if (v !== undefined) return v; } catch (e) { } return mem.get(k); },
    /* 메모리에 붙잡아 두는 것은 기기 저장이 막혔을 때만. PDF까지 들고 있으면 아이패드가 버겁다 */
    async put(k, v) { try { await tx('readwrite', s => s.put(v, k)); if (idb) { mem.delete(k); return true; } } catch (e) { } mem.set(k, v); return false; },
    async del(k) { mem.delete(k); try { await tx('readwrite', s => s.delete(k)); } catch (e) { } },
    async all(pre) {
      const r = {}; try { const d = await open(); if (d) await new Promise((ok, no) => { const t = d.transaction('kv'), s = t.objectStore('kv'), a = s.getAllKeys(span(pre)), b = s.getAll(span(pre)); t.oncomplete = () => { a.result.forEach((k, i) => r[k] = b.result[i]); ok(); }; t.onerror = t.onabort = () => no(t.error); }); } catch (e) { }
      for (const [k, v] of mem) if (k.startsWith(pre)) r[k] = v; return r;
    },
    async keys(pre) { const o = [...mem.keys()].filter(k => k.startsWith(pre)); try { o.push(...await tx('readonly', s => s.getAllKeys(span(pre))) || []); } catch (e) { } return o; },
    async wipe() { mem.clear(); try { await tx('readwrite', s => s.clear()); } catch (e) { } }
  };
};
const base = box('hy-gyeop'); let kv = base;
const use = id => { kv = id ? box('hy-gyeop-' + id) : base; };
/* 기기 번호. 획과 같은 곳(IndexedDB)에 두어야 한다: 획만 지워지고 번호가 남으면, 계정에 적힌 내 획을 빈 것으로 덮어쓸 수 있다 */
let dev = uid();
/* ── 같은 브라우저의 다른 창 ── 창마다 다른 기기처럼 이름을 따로 쓰고(n), 이 브라우저의 기록 하나를 함께 쓴다.
   적을 때는 이미 있는 것과 합쳐서 적고, 적었다고 다른 창에 알린다. 어느 창이 늦게 적어도 사라지는 획이 없다 */
const WIN = { n: -1, ch: null, mate: false }, hasL = typeof navigator !== 'undefined' && !!navigator.locks;
const grab = (n, keep) => !hasL ? Promise.resolve(true) : new Promise(ok => { navigator.locks.request(`hy-win:${kv.name}:${n}`, { ifAvailable: true }, l => { ok(!!l); return l && keep ? new Promise(() => { }) : undefined; }).catch(() => ok(true)); });
const slot = async () => { if (WIN.n < 0) { let n = 0; while (n < 40 && !await grab(n, true)) n++; WIN.n = n; WIN.mate = n > 0; } return WIN.n; };
const own_ = k => WIN.n > 0 ? k + ':' + WIN.n : k, solo = fn => hasL ? navigator.locks.request('hy-put:' + kv.name, fn) : fn();
const putPg = pg => WIN.mate ? solo(async () => { const r = await kv.get('pg:' + pg.id); if (r && mergePage(pg, r)) WIN.new = true; return kv.put('pg:' + pg.id, packPage(pg)); }) : kv.put('pg:' + pg.id, packPage(pg));
const putSt = st => WIN.mate ? solo(async () => { const r = await kv.get('st:' + st.id); if (r) mergeStack(r); return kv.put('st:' + st.id, packStack(st)); }) : kv.put('st:' + st.id, packStack(st));
const told = (pg, st, fo) => { if (WIN.ch && (pg.length || st.length || fo)) WIN.ch.postMessage({ pg, st, fo }); if (WIN.new) { WIN.new = false; S.onchange && S.onchange(); } };
async function hear(m) {
  let any = !!m.fo && mergeFolds(await kv.get('fold')); for (const id of m.st) { const r = await kv.get('st:' + id); if (r) { mergeStack(r); any = true; } }
  const P = allPages(); for (const id of m.pg) { const pg = P.get(id), r = pg && await kv.get('pg:' + id); if (r && mergePage(pg, r)) any = true; } if (any && S.onchange) S.onchange();
}
function chat() { if (WIN.ch || typeof BroadcastChannel !== 'function') return; WIN.ch = new BroadcastChannel('hy:' + kv.name); WIN.ch.onmessage = e => { const m = e.data; WIN.mate = true; if (m.bye) return m.bye === 1 ? flushLocal().finally(() => location.reload()) : location.reload(); if (m.hi) WIN.ch.postMessage({ yo: 1 }); if (m.pg) hear(m).catch(() => { }); }; WIN.ch.postMessage({ hi: 1 }); }
/* 다른 창도 다시 열게 한다. 1 = 들어갈 때(쓴 것을 적고), 2 = 나갈 때 */
const bye = (name, how) => { if (typeof BroadcastChannel !== 'function') return; const c = new BroadcastChannel('hy:' + name); c.postMessage({ bye: how }); setTimeout(() => c.close(), 400); };
/* 닫힌 창이 못 올리고 간 것은 남은 창이 맡는다 */
async function adopt() {
  for (const k of await kv.keys('up:')) { const n = +k.slice(3); if (n === WIN.n || !await grab(n)) continue; const u = await kv.get(k), d = await kv.get('dev:' + n); await kv.del(k); if (!u || !u.ids || !u.ids.length) continue; const P = allPages(); for (const id of u.ids) { mark(id); const pg = id[0] === 'p' && P.get(id.slice(1)); if (pg) { pg.S.forEach(s => { if (s.dev === d) s.dev = dev; }); pg.rev = Math.max(now(), (pg.rev || 0) + 1); Q.pg.add(pg); } } arm(); }
}

/* ── 모형 ── */
const D = { stacks: [], folds: {}, seed: new Map() };   // seed: 보기용 종이. 손댄 적이 있는 것만 책상에 나온다
function mkStroke(o) { const s = Object.assign({ id: uid(), k: 'p', c: '#17181A', w: .45, t0: now(), du: 0, t1: 0, dev }, o); s.b = bboxOf(s.P, s.w / 2); s.path = null; return s; }
function mkSheet(o) { return Object.assign({ id: uid(), name: '', t: now(), type: 'white', a: .4, z: 0, off: false, gone: 0, m: 0 }, o); }
function mkPage(o) { return Object.assign({ id: uid(), w: 210, h: 297, kind: 'grid', scale: 0, base: null, sheets: [], S: [], N: [], dd: {}, tx: {}, rev: 0 }, o); }
/* PDF 쪽과 노트 속지는 첫 장이 쪽 번호에서 저절로 정해진다(auto 1 = 종이에 바로, 2 = 원본 위에 얹은 한 장).
   그래서 손대기 전에는 쪽 기록을 따로 만들지 않아도 어느 기기에서나 같은 종이가 된다. 천 쪽짜리 PDF도 묶음 기록 하나면 된다 */
const lay = (pg, t) => { if (pg.auto && !pg.sheets.length) pg.sheets.push(mkSheet({ id: pg.id + 'a', name: '첫 장', type: pg.auto === 2 ? 'white' : 'direct', a: 0, z: 1, t: t || 0 })); return pg; };
function mkStack(o) { return Object.assign({ id: uid(), title: '새 종이', pages: [], files: {}, book: null, made: now(), seen: now(), gone: 0, m: 0, fo: '', fm: 0 }, o); }
/* 폴더. 묶음은 자기가 든 폴더의 번호(fo)와 옮긴 시각(fm)만 안다. 폴더를 없애도 안의 것은 건드리지 않고, 한 칸 위에 있는 것으로 친다 */
const upOf = f => { const seen = [f.id]; for (let k = f.up; k;) { const q = D.folds[k]; if (!q) return ''; if (k === f.id) return f.id === seen.slice().sort()[0] ? '' : homeOf(f.up); if (seen.includes(k)) break; seen.push(k); k = q.up; } return homeOf(f.up); };   // 두 기기에서 서로를 서로에게 넣었으면 하나를 밖으로 꺼낸다
const homeOf = id => { for (let n = 0; id && n < 60; n++) { const f = D.folds[id]; if (!f) return ''; if (!f.gone) return id; id = f.up; } return ''; };
function mergeFolds(r) { let ch = false; for (const id in r || {}) { const v = r[id], c = D.folds[id]; if (!c || (v.m || 0) > (c.m || 0)) { D.folds[id] = { ...v, id }; ch = true; } } return ch; }
function touchFold(f) { f.m = Math.max(now(), (f.m || 0) + 1); foN++; Q.fo = true; mark('f'); arm(); } let foN = 0;
function mkFold(n, up) { const f = { id: uid(), n, up: up || '', made: now(), gone: 0, m: 0 }; D.folds[f.id] = f; touchFold(f); return f; }
/* 쪽의 순서(ord)와 치운 쪽(gone). 치워도 지우지 않고 hid 에 둔다. 두 기기에서 따로 고치면 나중에 고친 쪽이 이긴다 */
const every = st => st.hid && st.hid.length ? st.pages.concat(st.hid) : st.pages;
function arrange(st) { const a = every(st); let n = a.reduce((m, p) => p.ord === undefined ? m : Math.max(m, p.ord), -1); a.forEach(p => { p._st = st; if (p.ord === undefined) p.ord = ++n; }); st.pages = a.filter(p => !p.gone).sort((x, y) => x.ord - y.ord || (x.id < y.id ? -1 : 1)); st.hid = a.filter(p => p.gone); if (!st.pages.length && st.hid.length) { const p = st.hid.shift(); p.gone = 0; st.pages.push(p); } st.pages.forEach((p, i) => p._no = i); st.av = (st.av || 0) + 1; return st; }
const byZ = (a, b) => a.z - b.z || a.t - b.t;
const sheetsOf = pg => pg.sheets.filter(s => !s.gone).sort(byZ);
function dirtyCache(pg) { pg._ev = pg._marks = pg._thumb = pg._ln = pg._day = null; pg.ver = (pg.ver || 0) + 1; }

/* 한 장 안에서 일어난 일(쓰기·지우기)을 시간순으로 */
function events(pg, sh) {
  const C = pg._ev = pg._ev || {}; if (C[sh.id]) return C[sh.id];
  const E = [];
  for (const L of [pg.S, pg.N]) for (const s of L) if (s.sh === sh.id && s.t1 !== -1) { s._b = 1e9; s._d = 1e9; E.push({ t: s.t0, s, d: 0 }); if (s.t1 > 0) E.push({ t: s.t1, s, d: 1 }); }
  E.sort((a, b) => a.t - b.t || a.d - b.d);
  E.forEach((e, i) => { if (e.d) e.s._d = i; else e.s._b = i; });
  return C[sh.id] = E;
}
const alive = (pg, shId) => pg.S.filter(s => s.t1 === 0 && (!shId || s.sh === shId));
function marks(pg) {
  if (pg._marks) return pg._marks;
  const vis = new Set(sheetsOf(pg).filter(s => !s.off && !s.by).map(s => s.id)), all = pg.S.filter(s => s.t1 === 0 && vis.has(s.sh)), out = [];
  for (const sh of sheetsOf(pg)) if (!sh.off && sh.type !== 'ai') {
    const L = all.filter(s => s.sh === sh.id).sort((a, b) => a.t0 - b.t0);
    for (const m of HY.ink.findMarks(L, all)) { if (m.k === 'todo' && S.noTodo && !m.put || (pg.dd['x' + m.ink[0].id] || [])[0]) continue; m.sh = sh; m.pg = pg; m.at = m.ink[0].o || m.t; m.id = m.k + m.ink[0].id; out.push(m); }
  }
  return pg._marks = out.sort((a, b) => a.t - b.t);
}

/* 이어 쓴 글씨를 줄로 묶기 — 찾기에 쓴다. tx 에 읽어 둔 글이 있으면 붙여 준다 */
function lines(pg) {
  if (pg._ln) return pg._ln; const out = [], took = new Set(), shs = sheetsOf(pg).filter(s => !s.off && s.type !== 'ai');
  for (const q of pg.T0 || []) { const ss = q.ss.filter(s => s.t1 === 0 && shs.some(h => h.id === s.sh)); q.ss.forEach(s => took.add(s)); if (ss.length > q.ss.length / 2) out.push({ ss, t: q.t }); }
  for (const sh of shs) {
    let c = null; for (const s of pg.S.filter(q => q.sh === sh.id && q.t1 === 0 && q.k === 'p' && !took.has(q) && !HY.ink.put(q)).sort((a, b) => a.t0 - b.t0)) {
      const b = s.b; if (b[3] - b[1] > 17 || b[2] - b[0] > 60 || s.g) { c = null; continue; }
      if (c) { const H = Math.max(c.b[3] - c.b[1], 3.5), y = (b[1] + b[3]) / 2, u = HY.ink.uni(c.b, b); if (y > c.b[1] - .45 * H && y < c.b[3] + .45 * H && b[0] < c.b[2] + 3 * H && b[2] > c.b[0] - 3 * H && s.t0 - c.e < 9e4 && u[3] - u[1] < 18) { c.ss.push(s); c.b = u; c.e = s.t0 + s.du; continue; } }
      c = { ss: [s], b, e: s.t0 + s.du }; out.push(c);
    }
  }
  return pg._ln = out.filter(l => l.ss.length > 2).map(l => { let b = null; l.ss.forEach(s => b = b ? HY.ink.uni(b, s.b) : s.b); const key = l.ss[0].id + ':' + l.ss.length; return { ss: l.ss, b, pg, key, t: l.t !== undefined ? l.t : l.ss[0].seed ? '' : pg.tx[key], at: l.ss[0].o || l.ss[0].t0 }; });
}

/* ── 담고 꺼내기 ── */
const packS = s => [s.id, s.sh, s.k, s.c, s.w, s.t0, s.du, s.g || 0, enc(s.P), s.o || 0, s.dev, ...(s.f ? [s.f] : [])];
const openS = a => mkStroke({ id: a[0], sh: a[1], k: a[2], c: a[3], w: a[4], t0: a[5], du: a[6], g: a[7] || undefined, P: dec(a[8]), o: a[9] || undefined, dev: a[10], f: a[11] || undefined });
/* 밑그림. 무거운 것(사진, 도면 선, PDF)은 key 로 따로 담고 여기엔 이름표만 */
const packBase = b => !b ? null : b.type === 'plan' ? { type: 'plan', ver: b.ver || 0 } : b.type === 'vec' ? { type: 'vec' } : Object.fromEntries(Object.entries(b).filter(([k]) => k[0] !== '_'));
const packHist = pg => (pg.hist || []).map(h => ({ until: h.until, base: packBase(h.base) }));
const packMeta = pg => ({ base: pg.bm ? packBase(pg.base) : undefined, hist: pg.bm ? packHist(pg) : undefined, cloud: pg.cloud || undefined, bm: pg.bm || 0, sheets: pg.sheets.map(s => ({ ...s })), notes: pg.N.map(n => { const o = {}; for (const k in n) if (k[0] !== '_') o[k] = n[k]; return o; }), scale: pg.scale, tx: pg.tx, ...(pg.sr ? { sr: pg.sr } : {}), m: pg.rev });
const packPage = pg => ({ ...packMeta(pg), dd: pg.dd, S: pg.S.filter(s => !s.seed && s.t1 !== -1).map(packS), rev: pg.rev });
/* 묶음 기록 안의 쪽 한 줄. 늘 같은 값은 적지 않고, PDF 쪽은 [파일, 몇 쪽] 으로 줄인다 */
const packPg = p => {
  const o = { id: p.id, ord: p.ord, w: p.w, h: p.h }, b = p.base; if (p.kind !== 'plain') o.kind = p.kind; for (const k of ['om', 'gone', 'gm', 'scale', 'rev', 'name', 'auto', 'src', 'bk', 'bt', 'gr']) if (p[k]) o[k] = p[k];
  if (b) { if (b.type === 'pdf' && b.tone === undefined) o.pdf = [b.key, b.n]; else o.base = b.type === 'q' ? { type: 'q', n: b.n, w: b.w, from: b.from, q: { id: b.q.id, exam: b.q.exam, subject: b.q.subject, stem: '문제를 불러오는 중이에요' } } : packBase(b); } if (p.tm) o.tm = p.tm; return o; // 문제 글은 쪽 기록에 — 묶음 기록 하나가 너무 커지지 않게
};
const openPg = (p, t) => lay(mkPage({ id: p.id, w: p.w, h: p.h, kind: p.kind || 'plain', scale: p.scale || 0, name: p.name || '', base: p.pdf ? { type: 'pdf', key: p.pdf[0], n: p.pdf[1], x: 0, y: 0, w: p.w, h: p.h } : p.base || null, auto: p.auto || 0, rev: 0, ord: p.ord, om: p.om || 0, gone: p.gone || 0, gm: p.gm || 0, bk: p.bk || 0, bt: p.bt || 0, ...(p.gr ? { gr: 1 } : {}), ...(p.src ? { src: p.src } : {}), ...(p.tm ? { tm: p.tm } : {}) }), t);
const packStack = st => ({ id: st.id, title: st.title, made: st.made, seen: st.seen, gone: st.gone, m: st.m, sample: st.sample || 0, rv: 1, files: st.files && Object.keys(st.files).length ? st.files : undefined, book: st.book || undefined, src: st.src || undefined, from: st.from || undefined, subs: st.subs || undefined, fo: st.fo || undefined, fm: st.fm || undefined, pin: st.pin || undefined, lk: st.lk || undefined, pm: st.pm || undefined, pages: every(arrange(st)).map(packPg) });

/* 다른 곳에서 온 기록을 합치기 — 획은 합집합, 지움은 나중 것, 장은 나중에 고친 것 */
function mergePage(pg, r) {
  const has = new Map(pg.S.map(s => [s.id, s])); let ch = false;
  for (const a of r.S || []) if (!has.has(a[0])) { const s = openS(a); pg.S.push(s); has.set(s.id, s); ch = true; }
  for (const id in r.dd || {}) { const v = r.dd[id], c = pg.dd[id]; if (!c || v[1] > c[1]) { pg.dd[id] = v; ch = true; } }
  for (const id in pg.dd) { const s = has.get(id); if (s && s.t1 !== pg.dd[id][0]) { s.t1 = pg.dd[id][0]; ch = true; } }
  for (const s of r.sheets || []) { const c = pg.sheets.find(x => x.id === s.id); if (!c) { pg.sheets.push({ ...s }); ch = true; } else if ((s.m || 0) > (c.m || 0)) { Object.assign(c, s); ch = true; } }
  for (const n of r.notes || []) { const c = pg.N.find(x => x.id === n.id); if (!c) { pg.N.push({ ...n }); ch = true; } else if (n.t1 !== c.t1 && (r.m || 0) > (pg.rev || 0)) { c.t1 = n.t1; ch = true; } }
  if ((r.m || 0) > (pg.rev || 0) && r.scale !== undefined && r.scale !== pg.scale) { pg.scale = r.scale; ch = true; }
  if ((r.bm || 0) > (pg.bm || 0) && r.base) { const keep = b => b.type === 'plan' || b.type === 'vec' ? (pg.base && pg.base.type === b.type ? pg.base : (pg.hist || []).map(h => h.base).find(x => x.type === b.type) || pg.base) : b; const h = (r.hist || []).map(x => ({ until: x.until, base: keep(x.base) })), nb = keep(r.base); pg.hist = h; pg.base = nb; pg.cloud = r.cloud || null; pg.bm = r.bm; ch = true; }
  if (r.tx) Object.assign(pg.tx, r.tx);
  for (const t in r.sr || {}) { const c = (pg.sr = pg.sr || {})[t]; if (c === undefined || c && !r.sr[t]) { pg.sr[t] = r.sr[t]; pg._sv = (pg._sv || 0) + 1; pg._sk = null; ch = true; } }   // 쓸 때 보던 곳. 푼 것이 이긴다
  pg.rev = Math.max(pg.rev || 0, r.rev || r.m || 0);
  if (ch) { pg.S.sort((a, b) => a.t0 - b.t0); dirtyCache(pg); }
  return ch;
}
function mergeStack(r) {
  let st = D.stacks.find(s => s.id === r.id); if (!st && D.seed.has(r.id)) D.stacks.push(st = D.seed.get(r.id)); const newer = st && (r.m || 0) > (st.m || 0);
  if (!st) { st = mkStack({ id: r.id, title: r.title, made: r.made, seen: r.seen, gone: r.gone, m: r.m, sample: r.sample || 0, book: r.book || null, pages: [] }); D.stacks.push(st); }
  else { if ((r.m || 0) > (st.m || 0)) { st.title = r.title; st.gone = r.gone; st.m = r.m; if (r.book) st.book = r.book; } st.seen = Math.max(st.seen, r.seen || 0); }
  if ((r.fm || 0) > (st.fm || 0)) { st.fo = r.fo || ''; st.fm = r.fm; }
  if ((r.pm || 0) > (st.pm || 0)) { st.pin = r.pin || 0; st.lk = r.lk || 0; st.pm = r.pm; }   // 맨 앞에 두기, 잠그기
  if (r.src && !st.src) st.src = r.src; if (r.from && !st.from) st.from = r.from; for (const k in r.subs || {}) { const c = (st.subs = st.subs || {})[k]; if (!c || r.subs[k].t > c.t) st.subs[k] = r.subs[k]; }   // 받은 종이
  for (const k in r.files || {}) { const c = st.files[k], n = r.files[k]; if (!c) st.files[k] = { ...n }; else { if ((n.gm || 0) > (c.gm || 0)) { c.gone = n.gone || 0; c.gm = n.gm; if (n.src) c.src = { ...n.src }; } for (const q in n) if (!c[q] && q !== 'gone') c[q] = n[q]; } }
  const has = new Map(every(st).map(p => [p.id, p]));
  for (const p of r.pages || []) { const pg = has.get(p.id); if (!pg) { const n = openPg(p, r.made); has.set(n.id, n); st.pages.push(n); continue; } if ((p.gm || 0) > (pg.gm || 0)) { pg.gone = p.gone || 0; pg.gm = p.gm; } if (p.gr && (p.w > pg.w || p.h > pg.h)) { pg.gr = 1; pg.w = Math.max(pg.w, p.w); pg.h = Math.max(pg.h, p.h); } if ((p.bt || 0) > (pg.bt || 0)) { pg.bk = p.bk || 0; pg.bt = p.bt; } if (p.ord !== undefined && (pg.ord === undefined || (p.om || 0) > (pg.om || 0))) { pg.ord = p.ord; pg.om = p.om || 0; } if (p.base && p.base.asset && pg.base && !pg.base.asset) pg.base.asset = p.base.asset; if (newer && !pg.base) pg.kind = p.kind || 'plain'; }
  return arrange(st);
}
/* 내 것이 계정에 적힌 묶음보다 앞서 있나 (앞서 있으면 올려야 다른 기기가 안다) */
function ahead(st, r) {
  if ((st.m || 0) > (r.m || 0) || (st.fm || 0) > (r.fm || 0) || (st.pm || 0) > (r.pm || 0)) return true; const o = new Map((r.pages || []).map(p => [p.id, p])), F = r.files || {};
  for (const k in st.files) if (!F[k] || st.files[k].asset && !F[k].asset || st.files[k].cover && !F[k].cover || (st.files[k].gm || 0) > (F[k].gm || 0)) return true;
  return every(st).some(p => { const q = o.get(p.id); return !q || (p.gm || 0) > (q.gm || 0) || (p.om || 0) > (q.om || 0) || (p.bt || 0) > (q.bt || 0); });
}

/* ── 저장 ──
   기기 안(IndexedDB)에 먼저 적고, Claude 안에서 열었으면 내 계정에도 적는다.
   up 은 '계정에 아직 못 올린 것'의 이름표다: p쪽, k묶음. 이것도 기기에 적어 두므로 인터넷이 끊긴 채 닫아도 다음에 이어서 올린다 */
const S = { state: 'local', link: 'off', cloud: null, at: 0, pull: 0, onchange: null, onstate: null, eye: null, get left() { let n = 0; for (const k of up) if (k[0] === 'p') n++; return n ? Math.max(1, n - part) : up.size ? 1 : 0; }, get safe() { return kv.ok; } };
const up = new Set(), Q = { st: new Set(), pg: new Set(), up: false }; let t1 = 0, t2 = 0, busy = false, wait = 0, asked = false, part = 0, since = 0;
function tell(link) {
  if (link) S.link = link; const s = S.link === 'off' || S.link === 'gone' ? kv.ok ? 'local' : 'none' : S.link === 'wait' ? 'wait' : S.link === 'lost' ? 'error' : S.link === 'full' ? 'full' : up.size || S.pull ? 'saving' : 'cloud';
  const k = [s, S.left, S.pull, S.at].join(); if (tell.k !== k) { tell.k = k; S.state = s; S.onstate && S.onstate(s); }
}
const owner = pg => pg._st && every(pg._st).includes(pg) ? pg._st : D.stacks.find(s => every(s).includes(pg));
const mark = k => { up.add(k); Q.up = true; };
function touchPage(pg) { dirtyCache(pg); if (pg._st && pg._st.tmp) return; pg.rev = Math.max(now(), (pg.rev || 0) + 1); const st = owner(pg); if (st) { st.seen = now(); st._n = (st._n || 0) + 1; Q.st.add(st); mark('k' + st.id); } Q.pg.add(pg); mark('p' + pg.id); arm(); }
function touchStack(st) { if (st.tmp) return; st.m = Math.max(now(), (st.m || 0) + 1); st._n = (st._n || 0) + 1; Q.st.add(st); mark('k' + st.id); arm(); }
function arm() {
  if (!asked) { asked = true; try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); } catch (e) { } }   // 브라우저가 자리가 모자란다고 저절로 지우지 않게
  tell(); clearTimeout(t1); t1 = setTimeout(flushLocal, 350); if (S.cloud) { since = since || now(); later2(Math.max(0, Math.min(1800, since + 12000 - now()))); }   // 쉬지 않고 써도 12초에 한 번은 올린다
}
const later2 = ms => { clearTimeout(t2); t2 = setTimeout(flushCloud, ms); };
async function flushLocal() {
  const a = [...Q.st], b = [...Q.pg], fo = Q.fo; Q.st.clear(); Q.pg.clear(); Q.fo = false; if (Q.up) { Q.up = false; await kv.put(own_('up'), { ids: [...up] }); }   // 이름표를 먼저 — 도중에 꺼져도 '못 올린 것'이 '올린 것'이 되지 않게
  if (fo) await putFo(); for (const pg of b) await putPg(pg); for (const st of a) await putSt(st); told(b.map(p => p.id), a.map(s => s.id), fo); tell();
}
const putFo = () => WIN.mate ? solo(async () => { mergeFolds(await kv.get('fold')); return kv.put('fold', D.folds); }) : kv.put('fold', D.folds);
const allPages = () => { const m = new Map(); for (const s of D.stacks) for (const p of every(s)) m.set(p.id, p); return m; };
async function flushCloud() {
  if (!S.cloud || busy) return; busy = true; since = 0; clearTimeout(t2); let bad = null; const P = allPages(), done = [];   // 쪽, 시각, 묶음이 모두 닿은 뒤에야 이름표를 뗀다. 도중에 끊기면 처음부터 다시 올린다
  try {
    for (const k of [...up]) if (k[0] === 'p') { const pg = P.get(k.slice(1)); if (!pg) { up.delete(k); continue; } const r = await S.cloud.pushPage(pg); done.push(() => pg.rev === r && up.delete(k)); part = done.length; tell(); }
    await S.cloud.pushRev(); if (up.has('f')) { const n = foN; await S.cloud.pushFolds(); done.push(() => foN === n && up.delete('f')); }
    for (const k of [...up]) if (k[0] === 'k') { const st = D.stacks.find(s => s.id === k.slice(1)); if (!st) { up.delete(k); continue; } const n = st._n; await S.cloud.pushStack(st); done.push(() => st._n === n && up.delete(k)); }
    if (S.cloud.commit) await S.cloud.commit(); done.forEach(f => f());
  } catch (e) { bad = e || {}; }
  busy = false; part = 0; Q.up = true; clearTimeout(t1); t1 = setTimeout(flushLocal, 200);
  if (!bad) { wait = 0; S.at = now(); tell('on'); if (up.size) later2(1500); return; }
  const c = bad.code; if (/revoked|not_granted|not_declared|capability/.test(c)) { S.cloud = null; return tell('gone'); }
  wait = Math.min(180000, (wait || 7500) * 2); tell(c === 'quota_exceeded' ? 'full' : 'lost'); later2(c === 'quota_exceeded' ? 120000 : wait);
}
addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(t1); flushLocal(); clearTimeout(t2); flushCloud(); } });
addEventListener('online', () => { if (S.cloud) { wait = 0; later2(300); } });
/* 자리를 비우고 돌아왔거나 창을 다시 열었을 때도 바로 해 본다 */
addEventListener('focus', () => { if (S.cloud && up.size && (S.link === 'full' || S.link === 'lost')) { wait = 0; later2(300); } });

/* ── 계정 저장 (Claude 안에서 열었을 때): 아이패드와 PC 가 이어지고, 브라우저 기록을 지워도 돌아온다 ──
   기기마다 자기 문서에만 쓰므로 서로 덮어쓰지 않는다.
     data/users/나/st-<묶음>            묶음(이름, 쪽 차례, 파일, 표지)
     data/users/나/rv-<기기>            그 기기가 고친 쪽과 시각. 다른 기기는 이것을 보고 새로 가져올 쪽을 안다
     data/users/나/pages/<쪽>/…         s-<기기>-n 획, d-<기기> 지움, m-<기기> 장과 쪽지 (예전 판은 meta 하나) */
const RV = new Map(), got = {}; let mine = {};
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h + '.' + s.length; };
async function connect(c = HY.cloud || window.claude) {   // c 는 보관하는 곳: 시안은 Claude 계정, 나눠 쓰는 판은 아이디 서버 (모양이 같다)
  if (!c || !c.use) return tell('off'); S.where = c === window.claude ? 'claude' : c.where || 'id'; tell('wait');
  const [db, user] = await Promise.all([c.use('db'), c.use('user')]).catch(() => []); if (!db || !user) return tell('off');
  const id = await user.id().catch(() => null); if (!id) return tell('off'); S.who = id;
  const root = 'data/users/' + id, stC = db.collection(root), pgC = p => db.collection(root + '/pages/' + p), sent = new Map(), seen = new Map();
  const put = async (ref, key, data) => { const j = JSON.stringify(data), h = hash(j); if (sent.get(key) === h) return; await ref.set(data); sent.set(key, h); };
  const pull = async pg => {
    const at = {}; for (const [d, r] of RV) if (r[pg.id]) at[d] = r[pg.id];
    const sn = await pgC(pg.id).get(), R = { S: [], dd: {} }, M_ = [];
    for (const d of sn.docs) { const v = d.data(); if (/^s-/.test(d.id)) R.S.push(...v.S.map(x => JSON.parse(x))); else if (/^d-/.test(d.id)) { const dd = JSON.parse(v.dd); for (const k in dd) if (!R.dd[k] || dd[k][1] > R.dd[k][1]) R.dd[k] = dd[k]; } else if (/^m-|^meta$/.test(d.id)) M_.push(JSON.parse(v.j)); }
    const rev = pg.rev; mergePage(pg, R); M_.sort((a, b) => (a.m || 0) - (b.m || 0)).forEach(m => mergePage(pg, m)); if (up.has('p' + pg.id)) pg.rev = Math.max(pg.rev, rev);
    for (const d in at) (got[d] = got[d] || {})[pg.id] = at[d];
  };
  S.cloud = {
    commit: c.commit,
    pushFolds: () => put(stC.doc('fo-' + dev), 'fo', { j: JSON.stringify(D.folds) }),
    async pushStack(st) { const j = JSON.stringify(packStack(st)); seen.set('st-' + st.id, hash(j)); await put(stC.doc('st-' + st.id), 'st' + st.id, { j, m: st.m || 0, rev: every(st).reduce((m, p) => Math.max(m, p.rev || 0), 0) }); },
    async pushPage(pg) {
      const k = pg.id, my = RV.get(dev); if (my && my[k] > ((got[dev] || {})[k] || 0)) await pull(pg);        // 내 이름으로 이미 적힌 것이 있으면 먼저 합친다
      if (!first) for (const s of pg.S) if (!s.seed && s.dev !== dev && !(RV.get(s.dev) || {})[k]) s.dev = dev;   // 올린 적 없는 기기의 획(백업에서 온 것)은 내가 맡아 올린다
      if ((pg.rev || 0) <= (mine[k] || 0)) pg.rev = mine[k] + 1; const rev = pg.rev, C = pgC(k), own = pg.S.filter(s => !s.seed && s.dev === dev && s.t1 !== -1).sort((a, b) => a.t0 - b.t0).map(s => JSON.stringify(packS(s)));
      let n = 0, cur = [], len = 0; const cuts = [], dd = JSON.stringify(pg.dd), m = JSON.stringify(packMeta(pg));
      for (const j of own) { if (len + j.length > 150000) { cuts.push(cur); cur = []; len = 0; } cur.push(j); len += j.length; } if (cur.length) cuts.push(cur);
      for (const S_ of cuts) await put(C.doc('s-' + dev + '-' + n), k + 's' + n++, { S: S_ });
      if (dd !== '{}') await put(C.doc('d-' + dev), k + 'd', { dd }); await put(C.doc('m-' + dev), k + 'm', { j: m });
      mine[k] = rev; (got[dev] = got[dev] || {})[k] = rev; return rev;
    },
    async pushRev() { const K = Object.keys(mine).sort(), N = 4000; for (let i = 0; i * N < K.length; i++) await put(stC.doc('rv-' + dev + (i ? '.' + i : '')), 'rv' + i, { j: JSON.stringify(Object.fromEntries(K.slice(i * N, i * N + N).map(k => [k, mine[k]]))) }); }
  };
  /* 새로 가져올 쪽: 어느 기기가 적은 시각이 내가 합친 시각보다 뒤인 쪽 */
  const need = P => { const o = new Set(); for (const [d, r] of RV) { const g = got[d] || {}; for (const k in r) if (r[k] > (g[k] || 0) && P.has(k)) o.add(k); } return [...o]; };
  const pullAll = async () => {
    const P = allPages(), L = need(P); if (!L.length) return; S.pull = L.length; tell(); let last = now(), err = null;
    const one = async () => { while (L.length && !err) { const e = S.eye && S.eye(), i = Math.max(0, e ? L.findIndex(k => e.includes(k)) : 0), pg = P.get(L.splice(i, 1)[0]); try { await pull(pg); await putPg(pg); told([pg.id], []); S.pull = L.length; if (now() - last > 900 || e && e.includes(pg.id)) { last = now(); tell(); S.onchange && S.onchange(); } } catch (x) { err = x || {}; } } };
    await Promise.all([one(), one(), one(), one(), one()]); S.pull = 0; await kv.put('got', got); tell(); if (err) throw err;
  };
  let first = true, docs = [], again = 0, chain = Promise.resolve(), tries = 0;
  const take = async cached => {
    let any = false; const D_ = docs, old = {}, FO = {};
    for (const d of D_) if (d.id.startsWith('fo-')) { const v = d.data(), r = JSON.parse(v.j), h = hash(v.j); for (const k in r) FO[k] = Math.max(FO[k] || 0, r[k].m || 0); if (seen.get(d.id) !== h) { seen.set(d.id, h); if (mergeFolds(r)) { any = true; await putFo(); } } }
    if (!cached && Object.keys(D.folds).some(k => D.folds[k].m > (FO[k] || 0))) mark('f');
    for (const d of D_) if (d.id.startsWith('rv-')) { const n = d.id.slice(3).split('.')[0], j = JSON.parse(d.data().j); RV.set(n, Object.assign(RV.get(n) || {}, j)); }
    for (const [k, v] of Object.entries(RV.get(dev) || {})) if (!(mine[k] >= v)) mine[k] = v;
    for (const d of D_) if (d.id.startsWith('st-')) {
      const v = d.data(), h = hash(v.j), r = JSON.parse(v.j); if (!r.rv) for (const p of r.pages) if (p.rev) old[p.id] = p.rev; if (seen.get(d.id) === h) continue;
      const st = mergeStack(r); if (!st.sample || st.m || every(st).some(p => p.rev)) { if (ahead(st, r)) mark('k' + st.id); } await putSt(st); seen.set(d.id, h); any = true;
    }
    if (Object.keys(old).length) RV.set('_', Object.assign(RV.get('_') || {}, old));
    if (!cached && first) { // 처음 이어졌을 때 한 번: 계정에 아예 없는 것이 있으면 올린다
      first = false; const ids = new Set(D_.map(d => d.id)), known = k => { for (const r of RV.values()) if (r[k]) return true; return false; };
      for (const st of D.stacks) { const w = every(st).filter(p => p.rev); if (st.sample && !st.m && !w.length) continue; if (!ids.has('st-' + st.id)) mark('k' + st.id); w.forEach(p => { if (!known(p.id)) mark('p' + p.id); }); }
    }
    if (any && S.onchange) S.onchange(); await pullAll(); if (any && S.onchange) S.onchange();
  };
  const run = cached => { chain = chain.then(() => take(cached)).then(() => { again = 0; if (S.link !== 'full') tell('on'); if (!S.at && !up.size) S.at = now(); if (up.size) later2(1200); }).catch(() => { tell('lost'); clearTimeout(run.t); run.t = setTimeout(() => run(cached), Math.min(120000, 4000 * 2 ** again++)); }); };
  const sub = () => {
    let came = false, dead = false; const late = setTimeout(() => { if (!came) tell('lost'); }, 10000);
    stC.onSnapshot(sn => { came = true; clearTimeout(late); tries = 0; const m = sn.metadata || {}; if (m.hasPendingWrites) return; docs = sn.docs; run(!!m.fromCache); },
      e => { if (dead) return; dead = true; clearTimeout(late); if (/revoked|not_granted/.test(e && e.code)) { S.cloud = null; return tell('gone'); } tell('lost'); setTimeout(sub, Math.min(120000, 5000 * 2 ** tries++)); });
  };
  sub();
}
/* 맡긴 곳에서 기록이 없어졌을 때: 이 기기에 있는 것을 모두 '아직 못 올린 것'으로 (다시 켜면 올라간다) */
async function reseed() { if (Object.keys(D.folds).length) mark('f'); for (const s of D.stacks) { const w = every(s).filter(p => p.rev); if (s.sample && !s.m && !w.length) continue; mark('k' + s.id); w.forEach(p => mark('p' + p.id)); } await flushLocal(); await kv.del('got'); }
async function loadLocal() {
  await slot(); chat(); const st = await kv.all('st:'), pg = await kv.all('pg:'), u = await kv.get(own_('up')); let d = await kv.get(own_('dev'));
  if (!d && !WIN.n && Object.keys(pg).length) try { d = localStorage.getItem('hy-gyeop-dev'); } catch (e) { }
  if (d) dev = d; kv.put(own_('dev'), dev); Object.assign(got, await kv.get('got') || {}); mine = { ...(got[dev] || {}) };
  for (const k in st) { const s = mergeStack(st[k]); for (const p of every(s)) if (pg['pg:' + p.id]) { p.rev = 0; mergePage(p, pg['pg:' + p.id]); } }
  mergeFolds(await kv.get('fold'));
  if (u && u.ids) u.ids.forEach(k => up.add(k)); else if (!WIN.n) for (const k in st) { const s = D.stacks.find(x => 'st:' + x.id === k); mark('k' + s.id); every(s).forEach(p => p.rev && mark('p' + p.id)); }
  await adopt();
}
addEventListener('focus', () => { if (WIN.mate && WIN.n >= 0) adopt().catch(() => { }); });

/* ── 고치기 (모두 되돌릴 수 있는 한 묶음으로) ── */
/* 남은 것 목록에서만 뺀다. 종이에 쓴 것은 그대로다. 지운 기록과 같은 길로 다른 기기에도 간다 */
function unlist(pg, L, on) { const t = now(); L.forEach(m => pg.dd['x' + m.ink[0].id] = [on ? 1 : 0, t]); touchPage(pg); }
const setDead = (pg, s, t) => { s.t1 = t; pg.dd[s.id] = [t, now()]; };
function edit(pg, add, kill, back = []) {   // back: 물렀던 획을 다시 살린다
  const t = now(); kill.forEach(s => setDead(pg, s, t)); add.forEach(s => pg.S.push(s)); back.forEach(s => setDead(pg, s, 0)); add = [...add, ...back]; touchPage(pg);
  return { undo() { add.forEach(s => setDead(pg, s, -1)); kill.forEach(s => setDead(pg, s, 0)); touchPage(pg); }, redo() { add.forEach(s => setDead(pg, s, 0)); kill.forEach(s => setDead(pg, s, t)); touchPage(pg); }, pg };
}
function sheetEdit(pg, fn) {
  const old = pg.sheets.map(s => ({ ...s })); fn(); const t = now();
  const stamp = () => pg.sheets.forEach(s => { const o = old.find(x => x.id === s.id); if (!o || JSON.stringify(o) !== JSON.stringify(s)) s.m = now(); });
  stamp(); const neu = pg.sheets.map(s => ({ ...s })); touchPage(pg);
  const put = L => { const keep = new Map(pg.sheets.map(s => [s.id, s])); for (const s of L) { const c = keep.get(s.id); if (c) Object.assign(c, s, { m: now() }); } for (const [id, c] of keep) if (!L.find(s => s.id === id)) { c.gone = now(); c.m = now(); } touchPage(pg); };
  return { undo: () => put(old), redo: () => put(neu.map(s => ({ ...s, gone: s.gone }))), pg, t };
}

HY.store = { D, S, get kv() { return kv; }, base, use, now, get dev() { return dev; }, uid, every, arrange, lay, mkStroke, mkSheet, mkPage, mkStack, sheetsOf, events, alive, marks, unlist, lines, dirtyCache, touchPage, touchStack, homeOf, upOf, mkFold, touchFold, mergeFolds, edit, sheetEdit, packPage, packStack, mergePage, mergeStack, slot, bye, loadLocal, connect, reseed, adopt, flushLocal, flushCloud, openS, packS, openPg, hash };
})();
