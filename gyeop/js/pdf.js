/* pdf.js — PDF를 종이로 펴는 곳
   원본 파일은 한 번만 담고(im:<파일>), 쪽은 [파일, 몇 쪽] 이라는 이름표만 갖는다. 그래서 몇백 쪽이어도 가볍다.
   화면에는 먼저 흐린 그림을 깔고, 손이 멈추면 보이는 자리만 화면 해상도로 다시 그린다 → 아무리 키워도 또렷하다 */
(function () {
'use strict';
const HY = window.HY, M = HY.store, { max, min, round, ceil, abs } = Math, MM = 25.4 / 72, now = () => performance.now();
const LIB = 'lib/', load = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.append(s); });
const bytes = b => { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
const json = {}, get = f => json[f] = json[f] || fetch(LIB + f).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { delete json[f]; throw e; });
/* 글꼴을 안 담은 한글 PDF: 글자 번호표(CMap)가 있어야 읽힌다. 말마다 한 묶음, 필요할 때만 가져온다 */
const tongue = n => /^(KSC|UniKS|Adobe-Korea1)/.test(n) ? 'ko' : /^(GB|UniGB|Adobe-GB1)/.test(n) ? 'gb' : /^(B5|CNS|ET|HK|UniCNS|Adobe-CNS1)/.test(n) ? 'cns' : 'ja';
class CMaps { async fetch({ name }) { const b = (await get(`cmap-${tongue(name)}.json`))[name]; if (!b) throw new Error('no cmap ' + name); return { cMapData: bytes(b), compressionType: 1 }; } }
class Fonts { async fetch({ filename }) { const b = (await get('pdf-fonts.json'))[filename]; if (!b) throw new Error('no font ' + filename); return bytes(b); } }
let libp = null;
const lib = () => libp = libp || (async () => { if (!window.pdfjsLib) await load(LIB + 'pdf.min.js'); const L = window.pdfjsLib; L.GlobalWorkerOptions.workerSrc = new URL(LIB + 'pdf.worker.min.js', document.baseURI).href; L.setVerbosity && L.setVerbosity(0); return L; })().catch(e => { libp = null; throw e; });
/* isEvalSupported 를 반드시 끈다: 켜 두면 못된 PDF가 이 페이지에서 코드를 돌릴 수 있다(CVE-2024-4367) */
/* 큰 파일은 통째로 들지 않고 펴는 쪽에 드는 만큼만 읽는다. 200MB짜리도 금방 열리고 아이패드가 버겁지 않다. src.blob 은 나중에 바꿔 끼울 수 있다 */
const BITE = 262144;
async function read(src, password) {
  const L = await lib(), B = src.blob, n = B.size; let o; if (n < 4e6) o = { data: new Uint8Array(await B.arrayBuffer()) }; else {
    const T = new L.PDFDataRangeTransport(n, new Uint8Array(await B.slice(0, BITE).arrayBuffer())); let end = false; T.abort = () => { end = true; };
    T.requestDataRange = (a, z) => { src.blob.slice(a, z).arrayBuffer().then(b => end || T.onDataRange(a, new Uint8Array(b))).catch(() => { end = true; src.fail = 1; task.destroy(); }); };
    o = { range: T, length: n, rangeChunkSize: BITE, disableAutoFetch: true, disableStream: true };
  }
  const task = L.getDocument({ ...o, password, isEvalSupported: false, useWorkerFetch: false, isOffscreenCanvasSupported: false, useSystemFonts: true, enableXfa: false, stopAtErrors: false, CMapReaderFactory: CMaps, cMapUrl: 'x/', cMapPacked: true, StandardFontDataFactory: Fonts }); return task.promise;
}

/* ── 열린 파일: 최근 셋까지만 펴 둔다 ── */
const docs = new Map(), PW = new Map(), held = new Map();
const using = async (key, fn) => { held.set(key, (held.get(key) || 0) + 1); try { return await fn(); } finally { const n = held.get(key) - 1; n ? held.set(key, n) : held.delete(key); } };   // 쓰는 동안은 덮지 않는다
/* 이 기기에 없으면 보관한 곳에서 받는다. 같은 파일을 두 번 받지 않고, 얼마나 받았는지 종이 위에 보여 준다 */
const coming = new Map(), pend = new Map(); let tick = 0;
const show = key => { const n = Date.now(); if (n - tick < 160) return; tick = n; for (const q of todo) if (q.b.key === key) { api.ondraw && api.ondraw(q.b); break; } };
const blobOf = key => { if (!pend.has(key)) pend.set(key, (async () => {
  let b = await M.kv.get('im:' + key); const f = fileOf(key), R = HY.room; if (!b && f && f.asset && HY.files) { coming.set(key, 0); show(key); try { b = await HY.files.get(f.asset, (k, z) => { coming.set(key, k || (f.size ? min(1, z / f.size) : 0)); show(key); }); } finally { coming.delete(key); } if (b) await M.kv.put('im:' + key, b); else throw { code: 'lost' }; }
  if (!b && f && f.site) { coming.set(key, 0); show(key); try { const r = await fetch(f.site); if (!r.ok) throw 0; b = await r.blob(); } catch (e) { throw { code: 'unavailable' }; } finally { coming.delete(key); } await M.kv.put('im:' + key, b); }   // 앱에 딸려 온 설명서
  if (b && R) R.seen(key, b.size); return b || null;
})().finally(() => pend.delete(key))); return pend.get(key); };
const fileOf = key => { for (const s of M.D.stacks) if (s.files && s.files[key]) return s.files[key]; return null; };
function doc(key) {
  let e = docs.get(key); if (e) { e.t = now(); return e.p; }
  e = { t: now(), p: null }; docs.set(key, e);
  e.p = (async () => { const b = await blobOf(key); if (!b) throw { code: 'missing' }; e.n = b.size; const d = await read({ blob: b }, PW.get(key)); e.d = d; e.pg = new Map(); return d; })();
  e.p.catch(x => { if (x && x.name === 'PasswordException' && api.onlock) api.onlock(key); setTimeout(() => { if (docs.get(key) === e) docs.delete(key); }, 4000); });
  const old = [...docs].filter(([k, q]) => q.d && k !== key && !held.has(k) && !(run && run.key === k)).sort((a, b) => a[1].t - b[1].t); const sum = () => [...docs.values()].reduce((a, q) => a + (q.n || 0), 0); while ((docs.size > 3 || sum() > 4e8) && old.length) { const [k, q] = old.shift(); docs.delete(k); q.d.destroy(); } return e.p;
}
async function page(key, n) { const d = await doc(key), e = docs.get(key); if (e && e.pg && e.pg.has(n)) return e.pg.get(n); const p = await d.getPage(n); if (e && e.pg) { e.pg.set(n, p); if (e.pg.size > 14) { const k = e.pg.keys().next().value; const q = e.pg.get(k); e.pg.delete(k); if (!(run && run.key === key && run.n === k)) try { q.cleanup(); } catch (x) { } } } return p; }

/* ── 새 파일 담기 ── */
/* 파일 지문: 앞뒤 64KB와 크기. 친구와 같은 강의 자료를 펴 두었는지 알아본다 */
async function print(b) { const n = 65536, L = [new Uint8Array(await b.slice(0, n).arrayBuffer()), new Uint8Array(await b.slice(Math.max(n, b.size - n)).arrayBuffer())]; let p = 5381, q = 52711; for (const u of L) for (let i = 0; i < u.length; i++) { p = (p * 33 ^ u[i]) >>> 0; q = (q * 31 + u[i]) >>> 0; } return p.toString(36) + q.toString(36) + b.size.toString(36); }
async function add(f, ask, prog) {
  const src = { blob: f.slice(0, f.size, 'application/pdf') }, key = M.uid(); let d, pw;
  for (;;) { try { d = await read(src, pw); break; } catch (e) { if (e && e.name === 'PasswordException' && ask) { pw = await ask(!!pw); if (!pw) throw { say: '비밀번호가 걸린 PDF 라서 열지 않았어요' }; continue; } throw { say: e && e.name === 'InvalidPDFException' ? '깨졌거나 PDF가 아닌 파일이에요' : '이 PDF를 열지 못했어요' }; } }
  const pages = [], N = d.numPages; for (let i = 1; i <= N; i += 24) { const L = await Promise.all(Array.from({ length: min(24, N - i + 1) }, (_, k) => d.getPage(i + k))); for (const p of L) { const v = p.getViewport({ scale: 1 }); pages.push({ w: round(v.width * MM * 10) / 10, h: round(v.height * MM * 10) / 10 }); } prog && prog(min(N, i + 23), N); }
  if (pw) PW.set(key, pw); docs.set(key, { t: now(), p: Promise.resolve(d), d, pg: new Map(), n: f.size });
  const kept = await M.kv.put('im:' + key, src.blob); src.blob = await M.kv.get('im:' + key) || src.blob; if (HY.room) HY.room.seen(key, f.size);   // 고른 파일은 곧 없어질 수 있으니 담아 둔 것으로 바꿔 읽는다
  return { key, name: f.name || 'PDF', size: f.size, n: N, pages, kept, lock: pw ? 1 : 0, h: await print(src.blob).catch(() => '') };
}

/* ── 그리기 ──
   low : 쪽 전체의 가벼운 그림(긴 변 1100px)     hot : 지금 배율로 그린 또렷한 조각     tiny : 책상과 쪽 훑기의 작은 그림 */
const low = new Map(), hot = new Map(), tiny = new Map(), LOW = 1100, TINY = 300, BUDGET = 34e6;
const id = b => b.key + ':' + b.n, area = c => c.cv.width * c.cv.height, drop = c => { c.cv.width = c.cv.height = 0; };
function trim(keep) { let n = 0; for (const m of [low, hot]) for (const c of m.values()) n += area(c); for (const m of [hot, low]) { if (n <= BUDGET) break; for (const [k, c] of [...m].sort((a, b) => a[1].t - b[1].t)) { if (n <= BUDGET) break; if (keep && keep.has(k)) continue; n -= area(c); drop(c); m.delete(k); } } }
let run = null, todo = [], tm = 0, seq = 0;
async function shot(b, w, h, s, r, sig) {                 // r: 쪽 안의 네모(mm). s: mm 당 픽셀
  const p = await page(b.key, b.n), R = r || [0, 0, w, h], cv = document.createElement('canvas'), v0 = p.getViewport({ scale: 1 }), k = w / v0.width; if (sig && sig.off) return null;
  cv.width = max(1, round((R[2] - R[0]) * s)); cv.height = max(1, round((R[3] - R[1]) * s)); const g = cv.getContext('2d', { alpha: false }); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
  const t = p.render({ canvasContext: g, viewport: p.getViewport({ scale: s * k, offsetX: -R[0] * s, offsetY: -R[1] * s }), background: '#ffffff' }); if (sig) sig.task = t;
  try { await t.promise; } catch (e) { cv.width = cv.height = 0; if (e && e.name === 'RenderingCancelledException') return null; throw e; } return cv;
}
function draw(g, b, px, w, h, o = {}) {
  const k = id(b), W = b.w || w, H = b.h || h; if (o.bmp && o.bmp.k === k) { g.drawImage(o.bmp.cv, 0, 0, W, H); return true; }
  const L = low.get(k), S = tiny.get(k), T = hot.get(k), sm = px * max(W, H) <= TINY * 1.25, F = T && T.all && (!L || T.s > L.s) ? T : L, base = sm && S ? S.im : F ? F.cv : S && S.im;
  for (const c of [L, S, T]) if (c) c.t = now(); if (base) g.drawImage(base, 0, 0, W, H); if (T && !T.all && !sm && (!F || T.s > F.s && F.s < px * .95)) g.drawImage(T.cv, T.r[0], T.r[1], T.r[2] - T.r[0], T.r[3] - T.r[1]);
  if (sm && !S) small(b, W, H); if (!base && !T && !sm) { const z = min(W, H) * .032; g.fillStyle = bad.has(k) ? '#9A3D2F' : 'rgba(0,0,0,.42)'; g.font = `500 ${z}px ${HY.view.FONT}`; g.textAlign = 'center'; g.fillText(bad.get(k) || (coming.has(b.key) ? `PDF 받는 중${coming.get(b.key) ? ` ${round(coming.get(b.key) * 100)}%` : ''}` : '펴는 중'), W / 2, H / 2); g.textAlign = 'left'; }
  return !!(base || T);
}
const bad = new Map();
/* 화면이 멈추면: 보이는 쪽의 흐린 그림 → 보이는 자리의 또렷한 그림 → 앞뒤 쪽 미리 */
function want(L, px, near, calm = 140) {
  todo = L.map(q => ({ ...q, px })); todo.near = near || []; todo.px = px; clearTimeout(tm); tm = setTimeout(step, calm); const live = new Set(L.map(q => id(q.b)).concat(todo.near.map(q => id(q.b))));
  if (run && (!live.has(run.id) || run.kind === 'hot' && abs(run.s / px - 1) > .3)) { run.off = true; run.task && run.task.cancel(); }
}
function next() {
  const need = q => { const t = hot.get(id(q.b)), l = low.get(id(q.b)), s = q.px; if (l && l.s >= s * .92) return null; if (t && t.s >= s * .97 && t.s <= s * 2.6 && (t.all || q.r[0] >= t.r[0] - .3 && q.r[1] >= t.r[1] - .3 && q.r[2] <= t.r[2] + .3 && q.r[3] <= t.r[3] + .3)) return null;
    if (q.w * q.h * s * s <= 9e6 && max(q.w, q.h) * s <= 8000) return { s, r: null }; const mx = (q.r[2] - q.r[0]) * .12, my = (q.r[3] - q.r[1]) * .12; return { s, r: [max(0, q.r[0] - mx), max(0, q.r[1] - my), min(q.w, q.r[2] + mx), min(q.h, q.r[3] + my)] }; };
  const ok = q => !bad.has(id(q.b));
  for (const q of todo) if (ok(q) && !low.has(id(q.b)) && !hot.has(id(q.b))) return { kind: 'low', q, s: LOW / max(q.w, q.h), r: null };
  for (const q of todo) if (ok(q)) { const n = need(q); if (n) return { kind: 'hot', q, ...n }; }
  for (const q of todo.near || []) if (ok(q) && !low.has(id(q.b))) return { kind: 'low', q, s: LOW / max(q.w, q.h), r: null };
  return null;
}
async function step() {
  if (run) return; const j = next(); if (!j) return; const b = j.q.b, k = id(b); run = { id: k, key: b.key, n: b.n, kind: j.kind, s: j.s };
  const me = run; try {
    const cv = await shot(b, j.q.w, j.q.h, j.s, j.r, me); if (cv) { const m = j.kind === 'low' ? low : hot, was = m.get(k); if (was) drop(was); m.set(k, { cv, s: j.s, r: j.r || [0, 0, j.q.w, j.q.h], all: !j.r, t: now() }); trim(new Set(todo.concat(todo.near).map(q => id(q.b)))); api.ondraw && api.ondraw(b); }
  } catch (e) { bad.set(k, e && e.code === 'missing' ? '다른 기기에서 아직 올리지 못한 PDF예요' : e && e.code === 'lost' ? '보관한 곳에서 지워진 PDF예요' : e && e.code ? '인터넷이 이어지면 이 PDF를 받아요' : e && e.name === 'PasswordException' ? '비밀번호가 걸린 PDF예요' : '이 쪽은 그리지 못했어요'); setTimeout(() => { bad.delete(k); api.ondraw && api.ondraw(b); }, 15000); api.ondraw && api.ondraw(b); }
  run = null; step();
}
/* 작은 그림: 한 번 만들면 기기에 적어 둔다 */
const sq = []; let sb = 0; const asked = new Set();
function small(b, w, h) { const k = id(b); if (asked.has(k)) return; asked.add(k); sq.push({ b: { key: b.key, n: b.n }, w, h, k }); pump(); }
async function pump() {
  if (sb > 1) return; const j = sq.pop(); if (!j) return; sb++;
  try { await using(j.b.key, async () => {
    let v = await M.kv.get(`th:${j.k}`); const f = fileOf(j.b.key);
    if (!v && j.b.n === 1 && f && f.face) v = await fetch(f.face).then(r => r.ok ? r.blob() : null).catch(() => null);
    if (!v && j.b.n === 1 && f && f.cover && HY.files && !await M.kv.get('im:' + j.b.key)) { v = await HY.files.get(f.cover); if (v) await M.kv.put(`th:${j.k}`, v); }
    if (!v) { while (run && run.kind === 'hot') await new Promise(r => setTimeout(r, 60)); const cv = await shot(j.b, j.w, j.h, TINY / max(j.w, j.h)); if (cv) { v = await new Promise(r => cv.toBlob(r, 'image/jpeg', .8)); cv.width = cv.height = 0; if (v) await M.kv.put(`th:${j.k}`, v); } }
    if (v) { const im = new Image(), u = URL.createObjectURL(v); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = u; }); URL.revokeObjectURL(u); tiny.set(j.k, { im, t: now() }); if (tiny.size > 180) { const [o] = [...tiny].sort((a, b) => a[1].t - b[1].t)[0]; tiny.delete(o); asked.delete(o); } api.onsmall && api.onsmall(j.b); }
  }); } catch (e) { setTimeout(() => asked.delete(j.k), 15000); }
  sb--; pump();
}
/* 내보내기 · 되묻기: 원하는 크기로 그려질 때까지 기다린다 */
async function sharp(b, w, h, s) { if (!b || b.type !== 'pdf') return null; const L = low.get(id(b)); if (L && L.s >= s * .95) return { k: id(b), cv: L.cv, keep: true }; const cv = await shot(b, w, h, min(s, Math.sqrt(16e6 / (w * h)))); return cv ? { k: id(b), cv } : null; }

/* ── 글자: PDF에 든 글을 자리까지 모아 둔다 (tx:<파일>). 쪽마다 [글, x, y, 너비, 높이] mm ── */
const words = new Map(), busy = new Map();
const flat = t => t.toLowerCase().normalize('NFC').replace(/[\s.,!?'"~:;()·\u00ad\u200b]/g, '');
/* 한 쪽의 글 조각 */
async function words1(key, n) { const p = await (await doc(key)).getPage(n), v = p.getViewport({ scale: 1 }), c = await p.getTextContent({ disableCombineTextItems: false }), L = []; for (const q of c.items) { if (!q.str || !q.str.trim()) continue; const m = window.pdfjsLib.Util.transform(v.transform, q.transform), z = Math.hypot(m[2], m[3]) || q.height, up = abs(m[1]) > abs(m[0]), r1 = v => round(v * 10) / 10; L.push(up ? [q.str, r1((m[4] - (m[1] < 0 ? z : 0)) * MM), r1((m[5] - (m[1] < 0 ? q.width : 0)) * MM), r1(z * MM), r1(q.width * MM)] : [q.str, r1(m[4] * MM), r1((m[5] - z * .86) * MM), r1(q.width * MM), r1(z * 1.12 * MM)]); } return L; }
async function text(key, prog) {
  if (words.has(key)) return words.get(key); if (busy.has(key)) return busy.get(key);
  const go = using(key, async () => {
    let t = await M.kv.get('tx:' + key);
    if (!t) { const d = await doc(key); t = []; for (let i = 1; i <= d.numPages; i++) { const L = await words1(key, i); t.push(L); if (i % 6 === 0) { prog && prog(i, d.numPages); await new Promise(r => setTimeout(r, 0)); } } await M.kv.put('tx:' + key, t); }
    const o = t.map(L => { let f = '', at = []; L.forEach((q, i) => { const s = flat(q[0]); for (let k = 0; k < s.length; k++) at.push(i); f += s; }); return { L, f, at }; }); o.empty = !o.some(q => q.f.length > 3); words.set(key, o); return o;
  }); busy.set(key, go); try { return await go; } finally { busy.delete(key); }
}
/* 글자 폭 어림: 한글 1, 띄어쓰기와 점은 가늘게 */
const wide_ = c => /[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(c) ? 1 : /[\s.,:;'!|il()·]/.test(c) ? .29 : /[A-Z%@m]/.test(c) ? .7 : .57;
/* ── 글줄에 붙는 형광펜 ── 그은 자리의 글줄을 찾아 [왼쪽, 오른쪽, 가운데 높이, 굵기] 로 돌려준다. 글 위가 아니거나 여러 줄에 걸치면 null */
const one = new Map();
function ready(b) { if (!b || b.type !== 'pdf') return; const k = id(b), w = words.get(b.key); if (one.has(k)) return; if (w) { one.set(k, w[b.n - 1] ? w[b.n - 1].L : []); return; } one.set(k, null); words1(b.key, b.n).then(L => one.set(k, L)).catch(() => one.delete(k)); if (one.size > 60) one.delete(one.keys().next().value); }
/* 한 줄의 글자를 왼쪽부터 [왼쪽, 오른쪽, 낱말의 처음인가, 낱말의 끝인가]. 글자마다 따로 든 PDF 도 있어서 조각이 아니라 글자로 본다 */
function glyphs(R, h) { const G = []; for (const q of R) { const C = [...q[0]], T = C.reduce((a, c) => a + wide_(c), 0) || 1; let u = 0; for (const c of C) { const a = q[1] + q[3] * u / T; u += wide_(c); if (/\S/.test(c)) G.push([a, q[1] + q[3] * u / T, 0, 0]); } } G.sort((a, b) => a[0] - b[0]); G.forEach((g, k) => { g[2] = !k || g[0] - G[k - 1][1] > h * .13; g[3] = k === G.length - 1 || G[k + 1][0] - g[1] > h * .13; }); return G; }
function snap(b, P) {
  const L = b && b.type === 'pdf' && one.get(id(b)); if (!L || !L.length || P.length < 6) return null; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, sy = 0; for (let i = 0; i < P.length; i += 3) { x0 = min(x0, P[i]); x1 = max(x1, P[i]); y0 = min(y0, P[i + 1]); y1 = max(y1, P[i + 1]); sy += P[i + 1]; } const y = sy / (P.length / 3), hit = L.filter(q => q[3] >= q[4] * .4 && y > q[2] - q[4] * .22 && y < q[2] + q[4] * 1.22 && q[1] < x1 && q[1] + q[3] > x0); if (!hit.length || x1 - x0 < 1.5) return null;
  const c = q => abs(q[2] + q[4] / 2 - y), m = hit.reduce((a, q) => c(q) < c(a) ? q : a), row = hit.filter(q => abs(q[2] + q[4] / 2 - m[2] - m[4] / 2) < m[4] * .45).sort((a, q) => a[1] - q[1]), h = max(...row.map(q => q[4])); if (y1 - y0 > h * 1.5) return null;
  const all = L.filter(q => abs(q[2] + q[4] / 2 - m[2] - m[4] / 2) < m[4] * .45), G = glyphs(all, h), F = G.filter(g => (g[0] + g[1]) / 2 > x0 && (g[0] + g[1]) / 2 < x1); if (!F.length) return null;
  const pin = (x, side, flag, g0) => { const W = G.filter(g => g[flag] && abs(g[side] - x) < h * .85), g = W.length ? W.reduce((a, g) => abs(g[side] - x) < abs(a[side] - x) ? g : a) : g0; return g[side]; }, l = pin(x0, 0, 2, F[0]), r = pin(x1, 1, 3, F[F.length - 1]), t = min(...row.map(q => q[2])), e = max(...row.map(q => q[2] + q[4])); return r - l < h * .3 ? null : [l - h * .04, r + h * .04, (t + e) / 2, (e - t) * 1.02];
}
/* 한 쪽에서 찾기 → 걸린 글 조각의 네모와 앞뒤 글 */
function hits(o, n, q, cap = 4) {
  const P = o[n - 1], out = []; if (!P) return out; for (let i = P.f.indexOf(q); i >= 0 && out.length < cap; i = P.f.indexOf(q, i + q.length)) {
    const a = P.at[i], z = P.at[i + q.length - 1]; let b = null; for (let k = a; k <= z; k++) { const w = P.L[k], r = [w[1], w[2], w[1] + w[3], w[2] + w[4]]; b = b ? HY.ink.uni(b, r) : r; }
    const A = P.L[a], Z = P.L[z]; if (a === z) { const k0 = P.at.indexOf(a); let all = 0, u = 0, v = 0, n_ = 0; for (const c of A[0]) { const m = wide_(c); all += m; if (flat(c)) { if (n_ < i - k0) u = all; if (n_ < i - k0 + q.length) v = all; n_++; } else if (n_ <= i - k0) u = all; } u /= all || 1; v /= all || 1; const wide = A[3] >= A[4]; b = wide ? [A[1] + A[3] * u, A[2], A[1] + A[3] * v, A[2] + A[4]] : b; }
    const side = (k, d) => { let s = ''; for (let j = k + d; j >= 0 && j < P.L.length && s.length < 46; j += d) { if (abs(P.L[j][2] - P.L[k][2]) > P.L[k][4] * 2.4) break; s = d < 0 ? P.L[j][0] + ' ' + s : s + ' ' + P.L[j][0]; } return s; };
    out.push({ n, b, t: (side(a, -1) + ' ' + P.L.slice(a, z + 1).map(w => w[0]).join(' ') + ' ' + side(z, 1)).replace(/\s+/g, ' ').trim() });
  } return out;
}
/* 도면에 적힌 축척: 1:200, S=1/100. 날짜(1/15)와 헷갈리지 않게 흔한 축척만, 작은 수는 앞에 S 나 축척이라고 적혔을 때만 */
const SC = new Set([10, 20, 25, 30, 40, 50, 60, 75, 100, 120, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 2500, 3000, 5000, 6000, 10000, 25000, 50000]);
function scales(o, n) { const P = o && o[n - 1], S = new Map(); if (!P) return []; for (const m of P.L.map(q => q[0]).join(' ').matchAll(/(s\s*[=:.]?\s*|scale\s*[=:.]?\s*|축척\s*[=:.]?\s*)?(?<![0-9])1\s*[:/]\s*([0-9]{1,2},[0-9]{3}|[0-9]{2,5})(?![0-9])/gi)) { const v = +m[2].replace(',', ''); if (SC.has(v) && (v >= 50 || m[1])) S.set(v, (S.get(v) || 0) + (m[1] ? 3 : 1)); } return [...S].sort((a, b) => b[1] - a[1]).slice(0, 3).map(q => q[0]); }
/* 책에 든 차례(책갈피) */
const toc = new Map();
async function outline(key) {
  if (toc.has(key)) return toc.get(key); const d = await doc(key), O = await d.getOutline().catch(() => null), out = []; toc.set(key, out);
  const walk = async (L, lv) => { for (const q of L || []) { if (out.length > 400) return; let n = 0; try { const t = typeof q.dest === 'string' ? await d.getDestination(q.dest) : q.dest; if (t && t[0]) n = typeof t[0] === 'number' ? t[0] + 1 : await d.getPageIndex(t[0]) + 1; } catch (e) { } if (n) out.push({ t: (q.title || '').trim().slice(0, 80), n, lv }); if (lv < 2) await walk(q.items, lv + 1); } }; await walk(O, 0); return out;
}
const unlock = async (key, pw) => { try { const b = await blobOf(key); const d = await read({ blob: b }, pw); d.destroy(); } catch (e) { return false; } PW.set(key, pw); docs.delete(key); forget(key); [...asked].forEach(k => k.startsWith(key + ':') && asked.delete(k)); return true; };
function forget(key) { for (const m of [low, hot]) for (const [k, c] of [...m]) if (!key || k.startsWith(key + ':')) { drop(c); m.delete(k); } bad.clear(); }
const api = HY.pdf = { shot, ready, snap, one, add, read, print, draw, want, sharp, small, text, words, flat, hits, scales, outline, blobOf, fileOf, coming, open: k => docs.has(k) || held.has(k) || pend.has(k), forget, page, doc, lib, load, MM, tiny, low, hot, bad, unlock, ondraw: null, onsmall: null, onlock: null, get idle() { return !run && !next(); } };
addEventListener('online', () => { const L = [...bad.keys()]; bad.clear(); for (const [k, q] of [...docs]) if (!q.d) docs.delete(k); if (L.length && api.ondraw) for (const q of todo) api.ondraw(q.b); });
})();
