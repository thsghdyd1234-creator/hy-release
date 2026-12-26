/* keep.js — 보관
   계정에 올라간 것과 이 기기에만 있는 것을 늘 보이게 하고, 백업은 PDF · 사진 · 도면까지 한 덩어리(zip)로 받는다 */
(function () {
'use strict';
const HY = window.HY, M = HY.store, S = M.S, { min } = Math, E = new TextEncoder();

/* ── 무거운 파일(PDF · 사진 · 도면)이 사는 곳: 구글 드라이브(나눠 쓰는 판)이거나 Claude 계정(시안) ── */
const home = () => HY.cloud || window.claude;
HY.files = {
  async api() { const c = home(); return c && c.use ? c.use('assets').catch(() => null) : null; },
  async put(blob, name, kind) { const a = await this.api(); return a ? (await (HY.cloud ? a.upload(blob, name, kind) : a.upload(blob))).id : null; },
  async get(id, prog) { const a = HY.cloud && await this.api(); if (a) return a.get(id, prog); const r = await fetch('/_blob/' + id); return r.ok ? r.blob() : null; }
};

/* ── 이 기기의 자리 ── PDF는 최근에 본 것만 이 기기에 두고, 나머지는 펼 때 보관한 곳에서 받는다.
   지우는 것은 이미 올라간 PDF뿐이다. 필기, 사진, 아직 못 올린 것, '늘 두기'로 정한 묶음은 건드리지 않는다 */
const room = HY.room = {
  R: null, pin: null, max: 0, t: 0,
  async load() { if (!this.R) { this.pin = await M.kv.get('pin') || {}; this.R = await M.kv.get('room') || {}; } return this.R; },
  async seen(k, n) { const R = await this.load(); R[k] = [Date.now(), n]; clearTimeout(this.t); this.t = setTimeout(() => this.sweep().catch(() => { }), 6000); },
  async limit() { if (this.max) return this.max; try { return Math.max(2e8, min(2e9, (await navigator.storage.estimate()).quota * .4)); } catch (e) { return 1e9; } },
  async sweep() {
    const R = await this.load(), K = (await M.kv.keys('im:')).map(q => q.slice(3)), H = new Set(K); for (const k in R) if (!H.has(k)) delete R[k]; for (const k of K) if (!R[k]) { const v = await M.kv.get('im:' + k); if (v instanceof Blob) R[k] = [1, v.size]; }
    let n = 0, out = 0; for (const k in R) n += R[k][1]; const lim = await this.limit(); if (n > lim && S.cloud) {
      const own = new Map(); for (const s of M.D.stacks) for (const k in s.files || {}) { const o = own.get(k) || {}; own.set(k, { a: s.files[k].asset || o.a, pin: o.pin || this.pin[s.id] || s.files[k].im }); }
      for (const [k, [, z]] of Object.entries(R).sort((a, b) => a[1][0] - b[1][0])) { if (n <= lim * .8) break; const f = own.get(k); if (!f || !f.a || f.pin || HY.pdf.open(k) || HY.gd && !HY.gd.here(f.a)) continue; await M.kv.del('im:' + k); delete R[k]; n -= z; out++; }
    }
    await M.kv.put('room', R); return out;
  },
  size(st) { return Object.keys(st.files || {}).reduce((a, k) => a + (this.R && this.R[k] ? this.R[k][1] : st.files[k].size || 0), 0); },
  /* 이 묶음의 PDF를 이 기기에 늘 두기. 없는 것은 지금 받는다 */
  async keep(st, on, say) { await this.load(); if (on) this.pin[st.id] = 1; else delete this.pin[st.id]; await M.kv.put('pin', this.pin); if (!on) return this.sweep(); const L = []; for (const k in st.files || {}) if (!await M.kv.get('im:' + k)) L.push(k); let i = 0; for (const k of L) { say && say(++i, L.length); await HY.pdf.blobOf(k); } return L.length; }
};

/* ── zip ── */
const TB = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); return c >>> 0; });
const crc = d => { let c = -1; for (let i = 0; i < d.length; i++) c = c >>> 8 ^ TB[(c ^ d[i]) & 255]; return (c ^ -1) >>> 0; };
const le = (v, k) => { const o = []; for (let i = 0; i < k; i++) o.push(Math.floor(v / 2 ** (8 * i)) & 255); return o; };
async function zip(list, prog) {
  const out = [], dir = [], t = new Date(), tm = t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1, dt = t.getFullYear() - 1980 << 9 | t.getMonth() + 1 << 5 | t.getDate(); let at = 0, n = 0;
  for (const f of list) {
    let d = f.data; if (typeof d === 'function') d = await d(); if (!d) continue; const b = typeof d === 'string' ? E.encode(d) : d instanceof Uint8Array ? d : new Uint8Array(await d.arrayBuffer()), nm = E.encode(f.name), c = crc(b);
    const H = [...le(20, 2), ...le(2048, 2), 0, 0, ...le(tm, 2), ...le(dt, 2), ...le(c, 4), ...le(b.length, 4), ...le(b.length, 4), ...le(nm.length, 2), 0, 0], L = new Uint8Array([80, 75, 3, 4, ...H]);
    out.push(L, nm, d instanceof Blob ? d : b); dir.push(new Uint8Array([80, 75, 1, 2, 20, 0, ...H, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...le(at, 4)]), nm); at += L.length + nm.length + b.length; n++; prog && prog(n, list.length);
  }
  const z = dir.reduce((a, b) => a + b.length, 0); return new Blob([...out, ...dir, new Uint8Array([80, 75, 5, 6, 0, 0, 0, 0, ...le(n, 2), ...le(n, 2), ...le(z, 4), ...le(at, 4), 0, 0])], { type: 'application/zip' });
}
async function unzip(f) {
  const tail = new DataView(await f.slice(Math.max(0, f.size - 66000)).arrayBuffer()), base = Math.max(0, f.size - 66000); let e = tail.byteLength - 22; while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw { say: '압축 파일이 깨졌어요' };
  const n = tail.getUint16(e + 10, true), off = tail.getUint32(e + 16, true), D = new DataView(await f.slice(off, off + tail.getUint32(e + 12, true)).arrayBuffer()), out = new Map(); let p = 0; void base;
  for (let i = 0; i < n; i++) { const m = D.getUint16(p + 10, true), z = D.getUint32(p + 20, true), a = D.getUint16(p + 28, true), x = D.getUint16(p + 30, true), c = D.getUint16(p + 32, true), at = D.getUint32(p + 42, true), nm = new TextDecoder().decode(new Uint8Array(D.buffer, p + 46, a)); p += 46 + a + x + c;
    out.set(nm, async () => { const h = new DataView(await f.slice(at, at + 30).arrayBuffer()), s = at + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = f.slice(s, s + z); return m === 0 ? b : new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob(); }); }
  return out;
}

/* ── 백업과 되살리기 ── */
const EXT = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'audio/mp4': 'm4a', 'audio/webm': 'webm' };
function heavy(L) { const K = new Map(); for (const s of L) { for (const k in s.files || {}) if (!s.files[k].site) K.set(k, s.files[k].asset || null); for (const p of M.every(s)) for (const b of [p.base, ...(p.hist || []).map(h => h.base)]) if (b && b.key && !b.seed && b.type !== 'pdf') K.set(b.key, b.asset || K.get(b.key) || null); } return K; }
const heavyOf = async (k, asset) => { let v = await M.kv.get('im:' + k); if (!v && asset) { v = await HY.files.get(asset).catch(() => null); if (v && /json/.test(v.type)) v = JSON.parse(await v.text()); } return v; };
async function pack(L, prog) {
  const list = [], miss = [], o = { app: 'hy-gyeop', v: 2, at: new Date().toISOString(), folds: (() => { const o = {}; for (const s of L) for (let k = s.fo, f; k && !o[k] && (f = M.D.folds[k]); k = f.up) o[k] = f; return o; })(), stacks: L.map(s => ({ s: M.packStack(s), p: Object.fromEntries(M.every(s).filter(p => p.rev || !p.auto).map(p => [p.id, M.packPage(p)])) })) };
  list.push({ name: '읽어 보세요.txt', data: '\uFEFF이 압축 파일은 풀지 말고 그대로 두세요.\r\n앱의 책상에서 "백업 되살리기"로 고르면 필기와 노트, PDF, 사진이 모두 돌아옵니다.\r\n압축을 풀면 files 폴더에서 원본 PDF와 사진만 따로 꺼내 볼 수도 있습니다.\r\n' }, { name: 'gyeop.json', data: JSON.stringify(o) });
  for (const [k, a] of heavy(L)) { const v = await heavyOf(k, a); if (!v) { miss.push(k); continue; } const blob = v instanceof Blob; list.push({ name: `files/${k}.${blob ? EXT[v.type] || 'bin' : 'json'}`, data: blob ? v : JSON.stringify(v) }); }
  const z = await zip(list, prog); z.miss = miss.length; return z;
}
/* f: zip 이거나 예전 판의 json. merge(글로 된 기록) 는 app 이 준다 */
async function open(f, merge) {
  const h = new Uint8Array(await f.slice(0, 4).arrayBuffer()); let o = null, n = 0; const has = new Set();
  if (h[0] === 80 && h[1] === 75) { const Z = await unzip(f), j = [...Z.keys()].find(k => /(^|\/)gyeop\.json$/.test(k)); if (!j) throw { say: '이 앱에서 받은 백업이 아니에요' }; o = JSON.parse(await (await Z.get(j)()).text());
    for (const [k, get] of Z) { const m = /(?:^|\/)files\/([^/.]+)\.(\w+)$/.exec(k); if (!m) continue; has.add(m[1]); if (await M.kv.get('im:' + m[1])) continue; const b = await get(); await M.kv.put('im:' + m[1], m[2] === 'json' ? JSON.parse(await b.text()) : new Blob([await b.arrayBuffer()], { type: Object.keys(EXT).find(t => EXT[t] === m[2]) || '' })); n++; } }
  else o = JSON.parse(await f.text());
  if (!o || o.app !== 'hy-gyeop') throw { say: '이 앱에서 받은 백업이 아니에요' };
  /* 다른 계정에서 받은 백업일 수 있다. 파일이 압축 안에 들어 있으면 옛 계정의 파일 번호는 버리고 지금 계정에 새로 올린다 */
  const mine = new Set(); JSON.stringify(M.D.stacks.map(s => [s.files, M.every(s).map(p => [p.base, p.hist])]), (k, v) => (k === 'asset' && v && mine.add(v), k[0] === '_' ? undefined : v));
  const walk = (v, key) => { if (!v || typeof v !== 'object') return; const k = v.key || key; if (v.asset && !mine.has(v.asset) && has.has(k)) delete v.asset; for (const q in v) walk(v[q], q); }; walk(o.stacks);
  merge(o); return { stacks: o.stacks.length, files: n };
}

/* ── 지금 어떤가 ── */
const files = { left: 0, pct: 0 }, got = { k: 0, n: 0 };
const gd = () => HY.gd && HY.gd.S, where = () => S.where === 'drive' ? '내 구글 드라이브' : '내 Claude 계정';
function now() {
  const n = S.left, f = files.left, s = S.state;
  if (s === 'none') return { k: 'bad', t: '저장이 막혀 있어요', d: '이 브라우저가 저장을 막고 있어요. 창을 닫기 전에 백업을 받아 두세요.' };
  if (gd() && gd().out) return { k: 'here', t: '구글과 연결이 풀렸어요', d: '그 뒤로 쓴 것은 이 기기에만 있어요. 다시 이으면 저절로 올라가요.' };
  if (s === 'local') return { k: 'here', t: '이 기기에만 있어요', d: (HY.home ? HY.home.risk : '브라우저 기록을 지우면 함께 사라져요.') + ' ' + (HY.gd ? '구글 드라이브에 이으면 그럴 걱정이 없어요.' : (window.claude ? '로그인하거나 ' : '') + '백업을 받아 두세요.') };
  if (s === 'wait') return { k: 'go', t: '이어지는 중', d: HY.gd ? '구글 드라이브와 이어지는 중이에요.' : '계정과 이어지는 중이에요.' };
  if (gd() && gd().lost) return { k: 'bad', t: '드라이브에서 지워졌어요', d: '구글 드라이브에 있던 필기 기록이 지워졌어요. 이 기기에 있는 것으로 되살릴 수 있어요.' };
  if (s === 'full') return { k: 'bad', t: HY.gd ? '구글 드라이브가 꽉 찼어요' : '보관할 자리가 찼어요', d: `${n}쪽은 이 기기에만 있어요. ${HY.gd ? '드라이브를 비우면 저절로 올라가요.' : '백업을 받아 두세요.'}` };
  if (s === 'error') return { k: n || f ? 'here' : 'off', t: n ? `${n}쪽은 이 기기에만` : f ? '파일은 이 기기에만' : '인터넷이 끊겼어요', d: n || f ? `${HY.gd ? '드라이브' : '계정'}에 닿지 못했어요. 인터넷이 이어지면 저절로 올라가요. 그 전에는 브라우저 기록을 지우지 마세요.` : '쓴 것은 이미 보관했어요. 새로 쓰면 이어졌을 때 올라가요.' };
  if (f && files.stuck && !n) return { k: 'here', t: `파일 ${f}개는 이 기기에만`, d: /quota/.test(files.stuck) ? `${HY.gd ? '구글 드라이브가 꽉 찼어요' : '보관할 자리가 찼어요'}. 필기는 보관했고 이 파일만 이 기기에 있어요. ${HY.gd ? '드라이브를 비우면 저절로 올라가요.' : '백업을 받아 두세요.'}` : '필기는 보관했고 파일은 아직이에요. 이어지면 저절로 올라가요.' };
  if (got.n) return { k: 'go', t: `가져오는 중 ${got.k}/${got.n}`, d: '구글 드라이브에 있던 필기를 이 기기로 가져오고 있어요.' };
  if (S.pull) return { k: 'go', t: `가져오는 중 ${S.pull}쪽`, d: '다른 기기에서 쓴 것을 가져오고 있어요.' };
  if (n || f) return { k: 'go', t: n ? `올리는 중 ${n}쪽` : `파일 올리는 중 ${f}개${files.pct ? ` ${Math.round(files.pct * 100)}%` : ''}`, d: '쓰는 데는 지장이 없어요. 다 올라가면 "보관했어요"로 바뀌어요.' };
  return { k: 'ok', t: '보관했어요', d: `${where()}에 모두 있어요. 브라우저 기록을 지워도 다시 열면 돌아와요.` };
}
const ICO = { ok: '<path d="M4 10.500l4 4 8-9"/>', go: '<path d="M10 16V5M5.500 9.500L10 5l4.500 4.500"/>', here: '<path d="M10 4.500v7M10 15v.5"/>', bad: '<path d="M10 4.500v7M10 15v.5"/>', off: '<path d="M4 16L16 4M5 10a7 7 0 0 1 4-3M12 7a7 7 0 0 1 4 3"/>' };
const icon = k => `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${ICO[k]}</svg>`;
HY.keep = { got, zip, unzip, pack, open, now, icon, files, where, crc };
})();
