/* drive.js — 필기와 PDF를 각자의 구글 드라이브에 보관하기
   나눠 쓰는 판(<meta name="hy:drive"> 가 있는 판)에서만 켜진다. HY.cloud 를 Claude 의 저장 기능과 같은 모양(db · user · assets)으로 만들어 준다.
   앱이 볼 수 있는 것은 이 앱이 드라이브에 만든 파일뿐이다.
     hy note / 필기 기록 (지우지 마세요)   꾸러미: 기록 여러 개를 한 파일에. 기기마다 자기 꾸러미에만 쓰므로 서로 덮어쓰지 않는다
     hy note / PDF와 사진                 원본 파일. 드라이브에서 바로 열어 볼 수 있다
     hy note / 보낸 것                    링크로 보낸 노트
   로그인 열쇠는 한 시간짜리라 메모리에만 두고, 끝나 가면 로그인 서버의 /auth/token 이 새것을 준다 (server/worker.js) */
(function () {
'use strict';
const HY = window.HY, M = HY.store; const DOOR = (document.querySelector('meta[name="hy:drive"]') || {}).content; if (!DOOR) return;
const { min, max } = Math, now = () => Date.now(), nap = ms => new Promise(r => setTimeout(r, ms)), hash = M.hash;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), sha = async b => hex(await crypto.subtle.digest('SHA-256', b));
const SEAL = 4e5, BULK = 1.5e6, PART = 8 * 1048576, DIR = 'application/vnd.google-apps.folder';
const S = { conf: null, me: null, out: false, onout: null, lost: 0, quota: null };

/* ── 로그인 이어 주는 서버 ── */
/* 잠긴 표(ses): 로그인 서버만 풀 수 있다. 한쪽이 지워져도 남게 두 군데에 둔다 */
const LS = { get() { try { return localStorage.getItem('hy-gyeop-ses') || ''; } catch (e) { return ''; } }, set(v) { try { v ? localStorage.setItem('hy-gyeop-ses', v) : localStorage.removeItem('hy-gyeop-ses'); } catch (e) { } } };
const ses = { async get() { return LS.get() || await M.base.get('ses') || ''; }, async set(v) { LS.set(v); await (v ? M.base.put('ses', v) : M.base.del('ses')); } };
async function ask(path, method = 'POST', ms = 20000, more) {
  if (path === 'out') { T = null; await ses.set(''); return { ok: 1 }; }   // 이 기기만 나간다. 다른 기기의 로그인은 그대로
  let send; if (method === 'POST') { const s = more ? '' : await ses.get(); if (!more && !s) throw { code: 'not_granted' }; send = JSON.stringify(more || { s }); }
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms); let r, v;
  try { r = await fetch(DOOR + '/auth/' + path, { method, body: send, headers: send ? { 'x-hy': '1', 'content-type': 'application/json' } : {}, credentials: 'omit', cache: 'no-store', signal: c.signal }); v = await r.json(); } catch (e) { throw { code: 'unavailable' }; } finally { clearTimeout(t); }
  if (r.ok) { if (v.s) await ses.set(v.s); return v; } throw { code: v.e === 'out' ? 'not_granted' : v.e === 'setup' ? 'setup' : 'unavailable' };
}
let T = null, Tp = null;
/* 열쇠. 끝나기 1분 30초 전부터 미리 새로 받는다. 인터넷이 끊긴 것과 로그인이 정말 풀린 것을 가린다 */
function token(fresh) {
  if (!fresh && T && T.end - now() > 90000) return Promise.resolve(T.t);
  return Tp = Tp || (async () => { try { const r = await ask('token'); T = { t: r.token, end: now() + r.sec * 1000, me: r.me }; S.out = false; return T.t; } catch (e) { if (e.code === 'not_granted') { T = null; if (S.me && !S.out) { S.out = true; S.onout && S.onout(); } } throw e; } finally { Tp = null; } })();
}

/* ── 드라이브 부르기 ── 잠깐 막힌 것(너무 잦음, 구글 쪽 오류)은 쉬었다 다시 */
const base = () => S.conf && S.conf.api || 'https://www.googleapis.com';
const url = (p, q) => `${p.startsWith('http') ? p : base() + (p.startsWith('/') ? p : '/drive/v3/' + p)}${q ? (p.includes('?') ? '&' : '?') + new URLSearchParams(q) : ''}`;
async function g(method, path, { q, json, body, type, raw, ms = 40000, head = {}, tries = 5, ok308 } = {}) {
  if (!S.conf) await conf().catch(() => { }); const u = url(path, q); let again = false;
  for (let k = 0; ; k++) {
    const t = await token(), c = new AbortController(), tm = setTimeout(() => c.abort(), ms); let r, e;
    try {
      r = await fetch(u, { method, body: json ? JSON.stringify(json) : body, signal: c.signal, credentials: 'omit', cache: 'no-store', headers: { authorization: 'Bearer ' + t, ...(json ? { 'content-type': 'application/json; charset=UTF-8' } : type ? { 'content-type': type } : {}), ...head } });
      if (r.ok || ok308 && r.status === 308) return raw === 'head' ? r : raw ? await r.arrayBuffer() : r.status === 204 ? null : await r.json();
      e = (await r.json().catch(() => ({}))).error || {};
    } catch (x) { if (k < 1 && navigator.onLine !== false) { await nap(700); continue; } throw { code: 'unavailable' }; } finally { clearTimeout(tm); }
    const why = ((e.errors || [])[0] || {}).reason || e.status || '', s = r.status;
    if (s === 401) { if (again) throw { code: 'unavailable' }; again = true; await token(true); continue; }
    if (s === 429 || s >= 500 || s === 403 && /ratelimit/i.test(why)) { if (k >= tries) throw { code: 'unavailable', why }; await nap(min(32000, 800 * 2 ** k) * (.7 + Math.random() * .6)); continue; }
    throw { code: s === 404 ? 'not_found' : s === 403 && /quota/i.test(why) ? 'quota_exceeded' : 'bad', status: s, why };
  }
}
const multi = (meta, blob, type) => { const b = 'hy' + Math.random().toString(36).slice(2); return { body: new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, blob, `\r\n--${b}--`]), type: 'multipart/related; boundary=' + b }; };
const list = async (q, fields) => { const L = []; let t = ''; do { const r = await g('GET', 'files', { q: { q, pageSize: 1000, spaces: 'drive', fields: `nextPageToken,files(${fields})`, ...(t ? { pageToken: t } : {}) } }); L.push(...r.files); t = r.nextPageToken; } while (t); return L; };
const has = (k, v) => `appProperties has { key='${k}' and value='${v}' }`;

/* ── 이 기기가 아는 것 ── kv: gd 작은 것들 · gf:<파일> 꾸러미마다 무엇이 들었나 */
const X = { slot: 0, w: '', head: null, cur: '', dir: {}, a: {} }, F = new Map(), byPage = new Map(), Own = new Map(), St = new Map(), packs = new Map();
let H = null, stN = 0, clock = 0, chain = Promise.resolve();
const one = fn => { const r = chain.then(fn, fn); chain = r.catch(() => { }); return r; };
const tick = () => clock = max(now(), clock + 1);
const save = async () => { await M.kv.put('gd', { cur: X.cur, dir: X.dir, a: X.a }); await M.kv.put('gw:' + X.slot, { w: X.w, head: X.head }); };
const pageOf = k => k[0] === 'p' ? k.slice(2, k.indexOf('|')) : '';
function note(id, rec) { F.set(id, rec); for (const k in rec.k) { const p = pageOf(k); if (p) { if (!byPage.has(p)) byPage.set(p, new Set()); byPage.get(p).add(id); } if (rec.w === X.w && !rec.gone) { const o = Own.get(k); if (!o || rec.k[k][0] > o[0]) Own.set(k, rec.k[k]); } } }
async function wakeUp() {
  F.clear(); byPage.clear(); Own.clear(); const v = await M.kv.get('gd') || {}; Object.assign(X, { cur: v.cur || '', dir: v.dir || {}, a: v.a || {}, slot: await M.slot() });   // 창마다 다른 이름으로 쓴다: 한 꾸러미에 쓰는 이는 늘 하나
  const o = await M.kv.get('gw:' + X.slot) || {}; X.w = o.w || M.uid(); X.head = o.head || null; const L = await M.kv.all('gf:'); for (const k in L) note(k.slice(3), L[k]); S.lost = [...F.values()].filter(r => r.gone).length; await save();
}

/* ── 꾸러미 ── */
const canZ = typeof CompressionStream === 'function';
const zip = async s => canZ ? new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()) : new TextEncoder().encode(s);
const unzip = async b => { const u = new Uint8Array(b); return u[0] === 31 && u[1] === 139 ? new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(u); };
const kept = (id, p) => { packs.delete(id); packs.set(id, p); let n = 0; for (const [k, v] of [...packs].reverse()) if ((n += v.n) > 2.4e7 && k !== id) packs.delete(k); return p; };
/* want: 드라이브가 알려 준 새 지문. 없으면 이 기기가 아는 것 */
async function load(id, want) {
  const r = F.get(id), c = packs.get(id); if (c && c.m === (want || r && r.m)) return kept(id, c); const b = await g('GET', 'files/' + id, { q: { alt: 'media' }, raw: true, ms: 120000 }), t = await unzip(b), o = JSON.parse(t);
  return kept(id, { m: await sha(b), n: t.length, w: o.w, docs: new Map(o.docs.map(([k, at, j]) => [k, [at, j]])) });
}
const recOf = p => { const r = { w: p.w, m: p.m, k: {}, r: {} }; for (const [k, [t, j]] of p.docs) { r.k[k] = [t, hash(j)]; if (k[0] === 'r') r.r[k] = j; } return r; };
async function learn(id, m) { const r = recOf(await load(id, m)); note(id, r); await M.kv.put('gf:' + id, r); }
/* 폴더. 두 기기가 함께 처음 켜서 둘이 되면 먼저 만든 쪽을 쓴다 */
const DIRS = { root: 'hy note', note: '필기 기록 (지우지 마세요)', file: 'PDF와 사진', sent: '보낸 것' };
async function dir(k) {
  if (X.dir[k]) return X.dir[k]; const up = k === 'root' ? null : await dir('root'), L = await list(`mimeType='${DIR}' and ${has('hy', 'd-' + k)} and trashed=false`, 'id,createdTime');
  const f = L.sort((a, b) => a.createdTime < b.createdTime ? -1 : 1)[0] || await g('POST', 'files', { q: { fields: 'id' }, json: { name: DIRS[k], mimeType: DIR, appProperties: { hy: 'd-' + k }, ...(up ? { parents: [up] } : {}) } }); X.dir[k] = f.id; await save(); return f.id;
}
/* 폴더를 드라이브에서 지웠으면 잊고 다시 만든다 */
const inDir = async (k, fn) => { try { return await fn(await dir(k)); } catch (e) { if (e.code !== 'not_found') throw e; X.dir = {}; await save(); return fn(await dir(k)); } };
const FL = 'id,sha256Checksum,trashed', dev = /iPad|Macintosh.*Mobile/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform) ? '아이패드' : /iPhone/.test(navigator.userAgent) ? '아이폰' : /Android/.test(navigator.userAgent) ? '안드로이드' : 'PC';
async function put(docs, id) {
  const t = JSON.stringify({ v: 1, w: X.w, dev: M.dev, docs: [...docs].map(([k, [at, j]]) => [k, at, j]) }), z = await zip(t), m = await sha(z); let r = null;
  if (id) { try { r = await g('PATCH', '/upload/drive/v3/files/' + id, { q: { uploadType: 'media', fields: FL }, body: z, type: 'application/gzip', ms: 90000 }); if (r.trashed) r = null; } catch (e) { if (e.code !== 'not_found') throw e; } }
  if (!r) { const d = new Date(), nm = `필기 ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')} ${dev}.hyg`; r = await inDir('note', p => g('POST', '/upload/drive/v3/files', { q: { uploadType: 'multipart', fields: FL }, ...multi({ name: nm, mimeType: 'application/gzip', parents: [p], appProperties: { hy: 'n', w: X.w } }, z, 'application/gzip'), ms: 90000 })); }
  if (r.sha256Checksum && r.sha256Checksum !== m) throw { code: 'unavailable', why: '깨져서 올라감' }; const p = kept(r.id, { m, n: t.length, w: X.w, docs }), rec = recOf(p); note(r.id, rec); await M.kv.put('gf:' + r.id, rec); return r.id;
}
async function commit() {
  if (!St.size) return; return one(async () => {
    while (St.size) {
      /* 한꺼번에 많이 올릴 때(처음, 백업에서)는 큰 꾸러미로 바로 봉한다. 평소에는 머리 꾸러미 하나를 고쳐 쓴다 */
      const big = stN > SEAL * 1.5; if (!big && !H) { let d = new Map(); if (X.head) { const r = F.get(X.head); if (r && !r.gone) try { d = new Map((await load(X.head)).docs); } catch (e) { if (e.code !== 'not_found') throw e; X.head = null; } else X.head = null; } H = { id: X.head, docs: d }; }
      const docs = big ? new Map() : new Map(H.docs), took = []; let n = 0; if (!big) for (const v of docs.values()) n += v[1].length;
      for (const [k, v] of St) { const o = docs.get(k), z = v[1].length - (o ? o[1].length : 0); if (took.length && n + z > (big ? BULK : SEAL * 2)) break; docs.set(k, v); n += z; took.push([k, v]); }
      const id = await put(docs, big ? null : H.id); if (!big) { H = { id, docs }; X.head = id; if (n > SEAL) { H = null; X.head = null; } await save(); }
      for (const [k, v] of took) if (St.get(k) === v) { St.delete(k); stN -= v[1].length; }
    }
  });
}
async function set(key, data) {
  const j = JSON.stringify(data), h = hash(j), s = St.get(key), o = Own.get(key); if (s ? s[2] === h : o && o[1] === h) return; if (s) stN -= s[1].length; St.set(key, [tick(), j, h]); stN += j.length; if (stN > BULK * 1.2) await commit();
}

/* ── 다른 기기가 바꾼 것 알기 ── */
const PF = 'id,sha256Checksum,appProperties,trashed,size';
async function eat(L, prog) {
  const N = []; for (const f of L) { const a = f.appProperties || {}; if (a.hy === 'f' && a.h) X.a[a.h] = f.id; else if (a.hy === 'n') { const r = F.get(f.id); if (r && r.gone && r.m === f.sha256Checksum) { delete r.gone; note(f.id, r); await M.kv.put('gf:' + f.id, r); } else if (!r || r.m !== f.sha256Checksum) N.push([f.id, f.sha256Checksum]); } }
  const n = N.length; let k = 0; const w = async () => { while (N.length) { const [id, m] = N.shift(); try { await learn(id, m); } catch (e) { if (e.code !== 'not_found') throw e; } k++; prog && n > 6 && prog(k, n); } }; await Promise.all([w(), w(), w(), w()]); return n;
}
async function lose(id) { for (const k in X.dir) if (X.dir[k] === id) { X.dir = {}; break; } const r = F.get(id); if (r && !r.gone) { r.gone = 1; await M.kv.put('gf:' + id, r); if (X.head === id) { X.head = null; H = null; } for (const [k, v] of Own) if (r.k[k] && r.k[k][0] === v[0]) Own.delete(k); return true; } for (const h in X.a) if (X.a[h] === id) { delete X.a[h]; S.missing = true; } return false; }
let fast = 0;
async function sync(prog) {
  let ch = 0; if (!X.cur) {
    const cur = (await g('GET', 'changes/startPageToken', { q: { fields: 'startPageToken' } })).startPageToken, N = await list(`${has('hy', 'n')} and trashed=false`, PF), A = await list(`${has('hy', 'f')} and trashed=false`, PF), ids = new Set(N.map(f => f.id));
    for (const id of [...F.keys()]) if (!ids.has(id)) await lose(id); X.a = {}; await eat([...N, ...A], prog); X.cur = cur; ch = 1;
  } else for (let more = true; more;) {
    let r; try { r = await g('GET', 'changes', { q: { pageToken: X.cur, pageSize: 500, spaces: 'drive', includeRemoved: 'true', fields: `nextPageToken,newStartPageToken,changes(fileId,removed,file(${PF}))` } }); } catch (e) { if (e.code !== 'bad' && e.code !== 'not_found') throw e; X.cur = ''; return sync(prog); }
    const L = []; for (const c of r.changes) { if (c.removed || c.file.trashed) { if (await lose(c.fileId)) ch++; } else L.push(c.file); } ch += await eat(L, prog); X.cur = r.newStartPageToken || r.nextPageToken; more = !!r.nextPageToken;
  }
  S.lost = [...F.values()].filter(r => r.gone).length; S.synced = true; await save(); if (S.missing && !S.lost) { S.missing = false; S.onmissing && S.onmissing(); } return ch;
}
/* 묶음(st-)은 기기마다 자기 것을 적는다. 가장 새것을 앞세우고 나머지도 함께 준다. 어느 쪽을 고쳤나(rv-)는 하나로 합친다 */
function roots() {
  const B = new Map(); for (const r of F.values()) if (!r.gone) for (const k in r.r) { const q = r.w + k, o = B.get(q); if (!o || r.k[k][0] > o.t) B.set(q, { t: r.k[k][0], j: r.r[k], id: k.slice(2), w: r.w }); }
  const st = new Map(), rv = new Map(), out = []; for (const d of B.values()) if (d.id.startsWith('rv-')) { const v = JSON.parse(JSON.parse(d.j).j), n = d.id.slice(3).split('.')[0], m = rv.get(n) || {}; for (const p in v) if (!(m[p] >= v[p]) && live(p, n)) m[p] = v[p]; rv.set(n, m); } else { if (!st.has(d.id)) st.set(d.id, []); st.get(d.id).push(d); }
  for (const [id, L] of st) L.sort((a, b) => b.t - a.t).forEach((d, i) => out.push({ id: i ? id + '~' + d.w : id, data: () => JSON.parse(d.j) })); for (const [n, m] of rv) out.push({ id: 'rv-' + n, data: () => ({ j: JSON.stringify(m) }) }); return out;
}
/* 그 기기가 적은 그 쪽의 기록이 드라이브에 정말 있나 (지워졌으면 '있다'고 하지 않는다) */
const live = (p, d) => { for (const id of byPage.get(p) || []) { const r = F.get(id); if (r.gone) continue; const a = `p/${p}|`; if (r.k[a + 'm-' + d] || r.k[a + 's-' + d + '-0'] || r.k[a + 'd-' + d]) return true; } return false; };
async function pageDocs(p) {
  const B = new Map(); for (const id of byPage.get(p) || []) { const r = F.get(id); if (r.gone) continue; for (const k in r.k) if (pageOf(k) === p) { const q = r.w + k, o = B.get(q); if (!o || r.k[k][0] > o.t) B.set(q, { t: r.k[k][0], id, k }); } }
  const out = []; for (const d of B.values()) { const v = (await load(d.id)).docs.get(d.k); if (v) out.push({ id: d.k.slice(d.k.indexOf('|') + 1), data: () => JSON.parse(v[1]) }); } return out;
}
let wake = null;
const db = {
  collection(path) {
    const col = path.split('/').slice(3).join('/'), pre = col ? 'p/' + col.split('/')[1] + '|' : 'r|';
    return {
      doc: id => ({ set: d => set(pre + id, d) }), get: async () => ({ docs: await pageDocs(col.split('/')[1]) }),
      onSnapshot(ok, err) {
        let dead = false, busy = false, more = false, first = true, t = 0;
        const step = async () => {
          if (dead) return; if (busy) { more = true; return; } busy = true; clearTimeout(t);
          try { do { more = false; const n = await one(() => sync((k, n) => S.onprog && S.onprog(k, n))); S.onprog && S.onprog(0, 0); if (first || n) { if (!first) fast = now(); first = false; ok({ docs: roots(), metadata: {} }); } } while (more); } catch (e) { dead = true; wake = null; err(e); return; } finally { busy = false; }
          t = setTimeout(step, document.hidden ? 300000 : now() - fast < 180000 ? 4000 : 12000);   // 다른 기기에서도 쓰고 있으면 자주
        };
        wake = step; step(); return () => { dead = true; clearTimeout(t); };
      }
    };
  }
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake && wake(); }); addEventListener('online', () => wake && wake()); addEventListener('focus', () => wake && wake());

/* ── PDF · 사진 · 도면 ── 이름표는 내용의 지문이라 같은 파일은 한 번만 올라간다 */
const EXT = { 'application/pdf': '.pdf', 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'application/json': '.json', 'audio/mp4': '.m4a', 'audio/webm': '.webm' };
async function big(meta, blob, key, prog) {
  let at = 0, u = await M.kv.get('gu:' + key) || ''; const n = blob.size, type = blob.type || 'application/octet-stream';
  const begin = async () => { const r = await g('POST', '/upload/drive/v3/files', { q: { uploadType: 'resumable', fields: FL }, json: meta, head: { 'x-upload-content-type': type, 'x-upload-content-length': String(n) }, raw: 'head' }); u = r.headers.get('location'); at = 0; await M.kv.put('gu:' + key, u); };
  if (u) try { const r = await g('PUT', u, { head: { 'content-range': `bytes */${n}` }, raw: 'head', ok308: true }); if (r.status !== 308) { await M.kv.del('gu:' + key); return r.json(); } const m = /-(\d+)$/.exec(r.headers.get('range') || ''); at = m ? +m[1] + 1 : 0; } catch (e) { if (e.code === 'unavailable') throw e; u = ''; }   // 끊겼던 것은 이어서
  if (!u) await begin();
  while (true) { const z = min(n, at + PART); let r; try { r = await g('PUT', u, { body: blob.slice(at, z), type, head: { 'content-range': `bytes ${at}-${z - 1}/${n}` }, raw: 'head', ok308: true, ms: 600000, tries: 2 }); } catch (e) { if (e.code === 'not_found' || e.code === 'bad') await M.kv.del('gu:' + key); throw e; } if (r.status !== 308) { await M.kv.del('gu:' + key); return r.json(); } const m = /-(\d+)$/.exec(r.headers.get('range') || ''); at = m ? +m[1] + 1 : z; prog && prog(at / n); }
}
const send = async (meta, blob, key, prog) => blob.size > 5e6 ? big(meta, blob, key, prog) : g('POST', '/upload/drive/v3/files', { q: { uploadType: 'multipart', fields: FL }, ...multi(meta, blob, blob.type || 'application/octet-stream'), ms: 180000 });
/* deep: 펴 보려는 파일이 휴지통에 있으면 꺼내 온다 */
async function find(h, deep) { if (X.a[h]) return X.a[h]; const q = t => list(`${has('hy', 'f')} and ${has('h', h)} and trashed=${t}`, 'id'); let L = await q(false); if (!L[0] && deep) { L = await q(true); if (L[0]) await lift(L[0].id); } if (L[0]) { X.a[h] = L[0].id; await save(); } return X.a[h] || ''; }
const assets = {
  async upload(blob, name, kind) {
    const h = await sha(await blob.arrayBuffer()); if (await find(h, true)) return { id: h }; let nm = (name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim().slice(0, 120); const x = EXT[blob.type] || ''; if (!nm) { const d = new Date(); nm = `${/image/.test(blob.type) ? '사진' : '파일'} ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; } if (x && !nm.toLowerCase().endsWith(x)) nm += x;
    const r = await inDir(kind === 'c' ? 'note' : 'file', p => send({ name: nm, mimeType: blob.type || 'application/octet-stream', parents: [p], appProperties: { hy: 'f', h } }, blob, h, p => S.onsend && S.onsend(p))); S.onsend && S.onsend(0); if (r.sha256Checksum && r.sha256Checksum !== h) { await g('DELETE', 'files/' + r.id).catch(() => { }); throw { code: 'unavailable', why: '깨져서 올라감' }; } X.a[h] = r.id; await save(); return { id: h };
  },
  async get(h, prog) {
    const id = await find(h, true); if (!id) return null; let r; try { r = await g('GET', 'files/' + id, { q: { alt: 'media' }, raw: 'head', ms: 60000 }); } catch (e) { if (e.code === 'not_found') { delete X.a[h]; await save(); return null; } throw e; }
    try { return await body(r, prog); } catch (e) { throw { code: 'unavailable' }; }
  }
};
/* 받으면서 얼마나 왔는지 알리기 */
async function body(r, prog) { const type = (r.headers.get('content-type') || '').split(';')[0], n = +r.headers.get('content-length') || 0; if (!prog || !r.body || !r.body.getReader) return new Blob([await r.arrayBuffer()], { type }); const rd = r.body.getReader(), P = []; let k = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; P.push(value); k += value.length; prog(n ? Math.min(1, k / n) : 0, k); } if (n && k < n) throw 0; return new Blob(P, { type }); }

/* ── 링크로 보내기 ── 드라이브의 '보낸 것'에 PDF 한 벌을 두고 누구나 읽기로 연다 */
const open_ = id => g('POST', `files/${id}/permissions`, { q: { fields: 'id' }, json: { role: 'reader', type: 'anyone' } });
const link = {
  get ready() { return !!(S.conf && S.conf.key && S.me && !S.out); }, url: id => `${DOOR}/r/${id}`,
  async make({ blob, name, pic, n, by, st, id }, prog) {
    const props = { hy: 'link', n: String(n), by: (by || '').slice(0, 30) }, nm = (name || '노트').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 120) + '.pdf'; let old = null; if (id) try { old = await g('GET', 'files/' + id, { q: { fields: 'id,trashed,properties' } }); if (old.trashed) old = null; } catch (e) { if (e.code !== 'not_found') throw e; }
    if (pic) { const p = await inDir('sent', d => g('POST', '/upload/drive/v3/files', { q: { uploadType: 'multipart', fields: 'id' }, ...multi({ name: nm.replace(/\.pdf$/, ' 미리보기.jpg'), mimeType: 'image/jpeg', parents: [d], properties: { hy: 'pic' }, appProperties: { hy: 'p', st } }, pic, 'image/jpeg') })); await open_(p.id); props.th = p.id; }
    const r = old ? (await g('PATCH', 'files/' + id, { q: { fields: 'id' }, json: { name: nm, properties: props } }), await g('PATCH', '/upload/drive/v3/files/' + id, { q: { uploadType: 'media', fields: FL }, body: blob, type: 'application/pdf', ms: 600000 })) : await inDir('sent', d => send({ name: nm, mimeType: 'application/pdf', parents: [d], properties: props, appProperties: { hy: 'l', st } }, blob, 'l' + st + blob.size, prog));
    try { await open_(r.id); } catch (e) { await g('DELETE', 'files/' + r.id).catch(() => { }); throw { code: 'closed', why: e.why }; } if (old && old.properties && old.properties.th) g('DELETE', 'files/' + old.properties.th).catch(() => { }); return r.id;
  },
  async mine(st) { const L = await list(`${has('hy', 'l')} and ${has('st', st)} and trashed=false`, 'id,name,modifiedTime,properties'); return L.sort((a, b) => a.modifiedTime < b.modifiedTime ? 1 : -1)[0] || null; },
  async off(f) { await g('DELETE', 'files/' + f.id); if (f.properties && f.properties.th) await g('DELETE', 'files/' + f.properties.th).catch(() => { }); },
  /* 받는 쪽: 로그인이 없어도 된다 */
  async read(id, prog) {
    const c = S.conf || await conf(), at = q => fetch(url('files/' + id, { ...q, key: c.key }), { credentials: 'omit', referrerPolicy: 'origin' }).catch(() => { throw { code: 'unavailable' }; }); const a = await at({ fields: 'name,size,modifiedTime,properties' }); if (!a.ok) throw { code: a.status === 404 ? 'not_found' : 'unavailable' };
    const v = await a.json(), r = await at({ alt: 'media' }); if (!r.ok) throw { code: r.status === 404 ? 'not_found' : 'unavailable' }; return { blob: await body(r, prog), name: v.name.replace(/\.pdf$/i, ''), by: (v.properties || {}).by || '', n: +(v.properties || {}).n || 0, at: Date.parse(v.modifiedTime) || 0 };
  },
  /* 언제 고쳤나 */
  async when(id) { const c = S.conf || await conf(), r = await fetch(url('files/' + id, { fields: 'modifiedTime', key: c.key }), { credentials: 'omit', referrerPolicy: 'origin' }); if (!r.ok) throw { code: 'unavailable' }; return Date.parse((await r.json()).modifiedTime) || 0; }
};

/* 휴지통에서 꺼내기. 담고 있던 우리 폴더부터 꺼낸다: 폴더가 휴지통에 남으면 30일 뒤 안에 든 것까지 지워진다 */
async function lift(id, seen = new Set()) {
  if (seen.has(id)) return; seen.add(id); const f = await g('GET', 'files/' + id, { q: { fields: 'id,trashed,parents,appProperties' } }); if (!(f.appProperties || {}).hy) return;
  for (const p of f.parents || []) try { await lift(p, seen); } catch (e) { if (e.code !== 'not_found') throw e; }
  if (f.trashed) await g('PATCH', 'files/' + id, { q: { fields: 'id' }, json: { trashed: false } });
}
/* ── 드라이브에서 지워진 것 되살리기 ── 휴지통에 있으면 꺼내고, 아주 없어졌으면 이 기기에 있는 것을 다시 올린다 */
async function revive() {
  let miss = 0; const seen = new Set(); await one(async () => { for (const [id, r] of [...F]) if (r.gone) { try { await lift(id, seen); delete r.gone; note(id, r); await M.kv.put('gf:' + id, r); } catch (e) { if (e.code !== 'not_found') throw e; miss++; F.delete(id); await M.kv.del('gf:' + id); } } X.dir = {}; X.cur = ''; S.lost = 0; await save(); }); if (miss) { await M.reseed(); return 'reload'; } wake && wake(); return 'ok';
}
async function conf() { try { const c = await ask('conf', 'GET', 8000); await M.base.put('conf', c); S.conf = c; } catch (e) { S.conf = S.conf || await M.base.get('conf') || null; if (!S.conf) throw e; } return S.conf; }

/* ── 오피스 문서 ── 내 드라이브에 구글 문서로 바꿔 두고 PDF로 받는다. 고치는 것은 구글 문서나 시트에서 하고, 여기는 새 PDF만 받는다 */
const GA = 'application/vnd.google-apps.', OF = 'application/vnd.openxmlformats-officedocument.', KIND = {
  doc: { t: 'document', w: '구글 문서', x: 'docx', m: OF + 'wordprocessingml.document', u: 'document' }, sheet: { t: 'spreadsheet', w: '구글 시트', x: 'xlsx', m: OF + 'spreadsheetml.sheet', u: 'spreadsheets' }, slide: { t: 'presentation', w: '구글 슬라이드', x: 'pptx', m: OF + 'presentationml.presentation', u: 'presentation' } };
const FROM = { docx: ['doc', KIND.doc.m], doc: ['doc', 'application/msword'], odt: ['doc', 'application/vnd.oasis.opendocument.text'], rtf: ['doc', 'application/rtf'], xlsx: ['sheet', KIND.sheet.m], xls: ['sheet', 'application/vnd.ms-excel'], xlsm: ['sheet', 'application/vnd.ms-excel.sheet.macroenabled.12'], ods: ['sheet', 'application/vnd.oasis.opendocument.spreadsheet'], csv: ['sheet', 'text/csv'], pptx: ['slide', KIND.slide.m], ppt: ['slide', 'application/vnd.ms-powerpoint'], ppsx: ['slide', OF + 'presentationml.slideshow'], odp: ['slide', 'application/vnd.oasis.opendocument.presentation'], hwp: ['doc', 'application/x-hwp'], hwpx: ['doc', 'application/haansofthwpx'] };
let imp = null;
const office = {
  KIND, FROM, url: d => `https://docs.google.com/${KIND[d.k].u}/d/${d.id}/edit`,
  async pdf(d) { try { const b = await g('GET', `files/${d.id}/export`, { q: { mimeType: 'application/pdf' }, raw: true, ms: 180000 }); return new Blob([b], { type: 'application/pdf' }); } catch (e) { if (/exportSize/i.test(e.why || '')) throw { say: 'PDF로 바꾸면 10MB가 넘어서 구글이 내주지 않아요. 원래 앱에서 PDF로 저장해서 열어 주세요' }; if (e.code === 'not_found') throw { say: '드라이브에서 원본을 찾지 못했어요. 지웠거나 옮긴 것 같아요' }; throw e; } },
  meta: d => g('GET', 'files/' + d.id, { q: { fields: 'modifiedTime,name,trashed' } }).catch(e => { if (e.code === 'not_found') return { trashed: true }; throw e; }),
  async add(f, x) {
    let [k, m] = FROM[x]; if (/^hwpx?$/.test(x)) { imp = imp || (await g('GET', 'about', { q: { fields: 'importFormats' } })).importFormats || {}; m = Object.keys(imp).find(t => /hwp/i.test(t) && /x$/i.test(t) === (x === 'hwpx')) || ''; if (!m) throw { say: '한글 파일은 구글이 바꿔 주지 않아요. 한글에서 PDF로 저장해서 열어 주세요' }; }
    const r = await inDir('file', p => { const b = new Blob([f], { type: m }), meta = { name: f.name.replace(/\.[^.]+$/, ''), mimeType: GA + KIND[k].t, parents: [p], appProperties: { hy: 'o' } }; return f.size > 5e6 ? big(meta, b, 'o' + f.name + f.size + f.lastModified, p => S.onsend && S.onsend(p)) : g('POST', '/upload/drive/v3/files', { q: { uploadType: 'multipart', fields: 'id' }, ...multi(meta, b, m), ms: 180000 }); }); S.onsend && S.onsend(0);
    const d = { id: r.id, k }; try { const b = await office.pdf(d), i = await office.meta(d); return { d: { ...d, at: i.modifiedTime }, b }; } catch (e) { await g('DELETE', 'files/' + r.id).catch(() => { }); throw e; }
  },
  /* 손글씨 읽기: 그림을 잠깐 구글 문서로 바꿔 글자를 얻고 바로 지운다. [번호] 를 달아 보낸 줄은 번호별로 나눠 준다 */
  async hand(blob, whole) {
    const r = await inDir('file', p => g('POST', '/upload/drive/v3/files', { q: { uploadType: 'multipart', fields: 'id', ocrLanguage: 'ko' }, ...multi({ name: '글씨 읽는 중', mimeType: GA + 'document', parents: [p], appProperties: { hy: 'o' } }, blob, 'image/png'), ms: 120000 }));
    let t; try { t = new TextDecoder().decode(await g('GET', `files/${r.id}/export`, { q: { mimeType: 'text/plain' }, raw: true, ms: 60000 })); } finally { await g('DELETE', 'files/' + r.id).catch(() => { }); }
    t = t.replace(/^\uFEFF|\r/g, '').replace(/^_{5,}$/gm, ''); if (whole) return t.trim(); const o = {}, q = t.split(/[\[［(【]\s*(\d{1,2})\s*[\]］)】]/); for (let i = 1; i < q.length; i += 2) if (!o[q[i]]) o[q[i]] = q[i + 1].replace(/\s+/g, ' ').trim(); if (!Object.keys(o).length) throw { say: '이번에는 읽지 못했어요' }; return o;
  },
  async back(d) { return new Blob([await g('GET', `files/${d.id}/export`, { q: { mimeType: KIND[d.k].m }, raw: true, ms: 180000 })], { type: KIND[d.k].m }); }
};
HY.gd = {
  office,
  DOOR, ses, S, X, F, token, ask, conf, g, link, revive, wakeUp, commit, get tokenMe() { return T && T.me; }, about: () => g('GET', 'about', { q: { fields: 'storageQuota(limit,usage),user(emailAddress)' } }), folder: () => dir('root'), here: h => X.a[h],
  cloud: { where: 'drive', commit, async use(k) { if (k === 'db') return db; if (k === 'user') return { id: async () => S.me.id }; if (k === 'assets') return assets; throw { code: 'capability' }; } }
};
})();
