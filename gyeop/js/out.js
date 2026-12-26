/* out.js — PDF로 내보내기
   밑에 깔린 PDF는 원본 쪽을 그대로 쓴다(글자, 링크, 차례가 살아 있다). 필기는 그림이 아니라 선으로 얹어서 아무리 키워도 또렷하다.
   사진 · 캐드 · 문제가 깔린 쪽만 밑그림을 그림으로 넣는다.
   보내는 PDF에는 획 자료를 함께 담는다(카탈로그의 HyGyeop). 남이 보면 그냥 PDF이고, 이 앱에서 열면 얹은 필기를 걷어 내고 살아 있는 획으로 되돌린다 */
(function () {
'use strict';
const HY = window.HY, M = HY.store, W = HY.view, K = HY.ink, { max, min, round, ceil, PI, abs, tan, cos, sin } = Math, PT = 72 / 25.4;
const f = v => String(round(v * 1000) / 1000), rgb = c => { const n = parseInt(c.slice(1).length === 3 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => f(v / 255)).join(' '); };
/* 캔버스에 그리던 길을 그대로 PDF 글로 받아 적는 공책 */
class Path {
  constructor() { this.s = ''; this.x = this.y = 0; this.o = false; }
  moveTo(x, y) { this.s += `${f(x)} ${f(y)} m\n`; this.x = x; this.y = y; this.o = true; }
  lineTo(x, y) { if (!this.o) return this.moveTo(x, y); this.s += `${f(x)} ${f(y)} l\n`; this.x = x; this.y = y; }
  quadraticCurveTo(a, b, x, y) { const X = this.x, Y = this.y; this.s += `${f(X + (a - X) * 2 / 3)} ${f(Y + (b - Y) * 2 / 3)} ${f(x + (a - x) * 2 / 3)} ${f(y + (b - y) * 2 / 3)} ${f(x)} ${f(y)} c\n`; this.x = x; this.y = y; }
  bezierCurveTo(a, b, c, d, x, y) { this.s += `${[a, b, c, d, x, y].map(f).join(' ')} c\n`; this.x = x; this.y = y; }
  arc(cx, cy, r, a0, a1) { const n = max(1, ceil(abs(a1 - a0) / (PI / 2) - 1e-6)), d = (a1 - a0) / n, k = 4 / 3 * tan(d / 4) * r; this.lineTo(cx + r * cos(a0), cy + r * sin(a0)); for (let i = 0; i < n; i++) { const p = a0 + d * i, q = p + d; this.bezierCurveTo(cx + r * cos(p) - k * sin(p), cy + r * sin(p) + k * cos(p), cx + r * cos(q) + k * sin(q), cy + r * sin(q) - k * cos(q), cx + r * cos(q), cy + r * sin(q)); } }
  closePath() { this.s += 'h\n'; this.o = false; }
}
/* 밖으로 나가는 장: 보이는 것만. 가려 둔 장 밑에 있는 글씨는 보이지 않으니 파일에도 남기지 않는다 */
function shown(pg) { const L = M.sheetsOf(pg).filter(s => !s.off); let i = L.length; while (i-- > 0) if (L[i].type === 'cover' && W.veil(pg, L[i]) > .985) return L.slice(i); return L; }
function inkOf(pg, gs, notes, ST) {
  const dk = HY.paper.dark(pg), pen = c => rgb(dk ? HY.paper.lift(c) : c); let s = ''; for (const sh of shown(pg)) {
    const T = dk && HY.paper.VEIL[sh.type] ? HY.paper.VEIL[sh.type].split(',').map(Number) : W.TINT[sh.type]; if (T && sh.type !== 'ai') { const a = W.veil(pg, sh); if (a > .004) s += `q /${gs(a, 0)} gs ${T.map(v => f(v / 255)).join(' ')} rg 0 0 ${f(pg.w)} ${f(pg.h)} re f Q\n`; }
    const L = M.events(pg, sh).filter(e => !e.d && e.s.t1 === 0).map(e => e.s), I = L.filter(q => q.P);
    for (const q of I) if (q.k === 'i') s += ST.get(q) || '';
    for (const q of I) if (q.k === 'h') { const p = !q.g && q.P.length > 3 ? K.hiPath(q.P, q.w, new Path()) : K.centerPath(q.P, q.g !== 'L' && q.g !== 'R', q.g === 'R' || q.g === 'E', new Path()); s += `q /${dk ? gs(.3, 0) : gs(.42, 1)} gs ${pen(q.c)} RG ${f(q.w)} w ${q.g ? 0 : 1} J 1 j\n${p.s}S Q\n`; }
    for (const q of I) if (q.k === 't') s += ST.get(q) || ''; else if (q.k === 'm') s += strip(q, gs); else if (q.k !== 'h' && q.k !== 'i' && q.k !== 'l') { if (q.g) { const p = K.centerPath(q.P, q.g !== 'L' && q.g !== 'R', q.g === 'R' || q.g === 'E', new Path()); s += `${pen(q.c)} RG ${f(q.w)} w 1 J 1 j\n${p.s}S\n`; } else s += q.f === 'n' ? `q /${gs(.72, 0)} gs ${pen(q.c)} rg\n${K.outlinePath(q.P, q.w, new Path()).s}f Q\n` : `${pen(q.c)} rg\n${K.outlinePath(q.P, q.w, new Path()).s}f\n`; }
    if (HY.link) for (const q of I) if (q.k === 'l') s += HY.link.pdf(pg, q, Path, rgb);
    for (const q of L) if (q.q) notes.push(q);
  } return s;
}
/* 가림 테이프는 보이는 그대로. 닫힌 것은 덮고, 연 것은 테두리만 */
const strip = (q, gs) => { const F = HY.stick.frame(q), p = new Path(); HY.stick.edge(p, 0, 0, F.w, F.h); return `q ${f(cos(F.a))} ${f(sin(F.a))} ${f(-sin(F.a))} ${f(cos(F.a))} ${f(F.x)} ${f(F.y)} cm\n` + tape(q, gs, p) + 'Q\n'; }, tape = (q, gs, p) => { return q._open ? `q /${gs(.2, 0)} gs ${rgb(q.c)} rg\n${p.s}f Q\nq ${rgb(HY.stick.shade(q.c))} RG .28 w [1.3 1.1] 0 d\n${p.s}S Q\n` : `${rgb(q.c)} rg\n${p.s}f\n`; };
const crop = async (b, draw, png = true) => { const S = 11.811, c = document.createElement('canvas'); c.width = ceil((b[2] - b[0]) * S); c.height = ceil((b[3] - b[1]) * S); const g = c.getContext('2d'); g.setTransform(S, 0, 0, S, -b[0] * S, -b[1] * S); draw(g, S); const B = await new Promise(r => c.toBlob(r, png ? 'image/png' : 'image/jpeg', .92)); c.width = c.height = 0; return new Uint8Array(await B.arrayBuffer()); };
const jpg = async c => { const B = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)); c.width = c.height = 0; return new Uint8Array(await B.arrayBuffer()); };

const lib = async () => { if (!window.PDFLib) await HY.pdf.load('lib/pdf-lib.min.js'); return window.PDFLib; }, TAG = 'HyGyeop', TAIL = '%hy-gyeop 1\n';
async function pdf(P, say, data) {
  const L = await lib(), N = P.length, isP = p => p.base && p.base.type === 'pdf' && (p.base.tone === undefined || p.base.tone === 1), src = new Map(), keys = [...new Set(P.filter(isP).map(p => p.base.key))];
  for (const k of keys) { try { const b = await HY.pdf.blobOf(k); src.set(k, await L.PDFDocument.load(await b.arrayBuffer(), { updateMetadata: false, throwOnInvalidObject: false })); } catch (e) { src.set(k, null); } }   // 암호가 걸린 것은 그림으로
  const F = P.filter(p => isP(p) && src.get(p.base.key)), one = keys.length === 1 && src.get(keys[0]), whole = one && F.length === one.getPageCount() && F.every((p, i) => p.base.n === i + 1), out = whole ? one : await L.PDFDocument.create(), took = new Map();
  if (!whole) for (const k of keys) if (src.get(k)) { const I = F.filter(p => p.base.key === k), C = await out.copyPages(src.get(k), I.map(p => p.base.n - 1)); I.forEach((p, i) => took.set(p, C[i])); }
  const ctx = out.context, PIC = new Map(), WORD = new Map(), GS = new Map(), gsRef = (a, m) => { const k = a.toFixed(3) + m; if (!GS.has(k)) GS.set(k, ctx.register(ctx.obj({ Type: 'ExtGState', ca: +a.toFixed(3), CA: +a.toFixed(3), BM: m ? 'Multiply' : 'Normal' }))); return GS.get(k); };
  const LK = [], leaf = new Map();   // 실: PDF 에서도 눌러서 넘어간다. 함께 나간 쪽은 문서 안에서, 개념과 웹은 주소로
  for (let i = 0; i < N; i++) {
    const p = P[i]; if (N > 1 && i % 4 === 0) { say && say(i + 1, N); await new Promise(r => setTimeout(r, 0)); }
    let page, m, bg = ''; const X = [], uses = new Map(), notes = [], gs = (a, k) => { const r = gsRef(a, k), n = 'Gy' + r.objectNumber; uses.set(n, r); return n; }, put = async (bytes, kind, b, own, Q) => { const im = kind === 'im' ? bytes : kind === 'png' ? await out.embedPng(bytes) : await out.embedJpg(bytes), n = (own ? 'Hn' : 'Hb') + X.length + '_' + i; X.push([n, im.ref]); return Q ? `q ${f(Q[6] - Q[9])} ${f(Q[7] - Q[10])} ${f(Q[0] - Q[9])} ${f(Q[1] - Q[10])} ${f(Q[9])} ${f(Q[10])} cm /${n} Do Q\n` : `q ${f(b[2] - b[0])} 0 0 ${f(b[1] - b[3])} ${f(b[0])} ${f(b[3])} cm /${n} Do Q\n`; };
    if (isP(p) && src.get(p.base.key)) {
      page = whole ? out.getPage(i) : out.addPage(took.get(p)); const v = (await HY.pdf.page(p.base.key, p.base.n)).getViewport({ scale: 1 }), [a, b, c, d, e, g] = v.transform, D = a * d - b * c, q = [d / D, -b / D, -c / D, a / D, (c * g - d * e) / D, (b * e - a * g) / D], sx = v.width / p.w, sy = v.height / p.h; m = [q[0] * sx, q[1] * sx, q[2] * sy, q[3] * sy, q[4], q[5]];
    } else {
      page = whole ? out.insertPage(i, [p.w * PT, p.h * PT]) : out.addPage([p.w * PT, p.h * PT]); m = [PT, 0, 0, -PT, 0, p.h * PT];
      if (p.base || p.kind === 'cover') bg = await put(await jpg(await W.pageShot(p, min(3900, max(p.w, p.h) * 11.8), { only: [] })), 'jpg', [0, 0, p.w, p.h]);
      else { bg = await HY.paper.pdf(p, HY.book.is(p._st), async (draw, b, key) => { let im = WORD.get(key); if (!im) { const bb = [0, 0, b[2] - b[0], b[3] - b[1]]; im = await out.embedPng(await crop(bb, g => draw(g, 0, 0))); WORD.set(key, im); } return put(im, 'im', b); }); if (HY.book.is(p._st) && p._no > 0) { for (const b of [[p.w - 40, 6, p.w - 6, 14], p._no % 2 ? [p.w - 24, p.h - 9, p.w - 6, p.h - 3] : [6, p.h - 9, 24, p.h - 3]]) bg += await put(await crop(b, g => HY.book.foot(g, p)), 'png', b, 1); } }
    }
    const ST = new Map(), vis = new Set(shown(p).map(s => s.id)), dk = HY.paper.dark(p); for (const q of p.S) if (q.t1 === 0 && vis.has(q.sh)) {
      if (q.k === 'i') { let im = PIC.get(q.g); if (im === undefined) { const v = await HY.stick.blobOf(q.g).catch(() => null); im = v ? await (/png/.test(v.type) ? out.embedPng(new Uint8Array(await v.arrayBuffer())) : out.embedJpg(new Uint8Array(await v.arrayBuffer()))) : null; PIC.set(q.g, im); } if (im) ST.set(q, await put(im, 'im', HY.stick.boxOf(q), 1, q.P)); }
      else if (q.k === 't') { const b = HY.stick.boxOf(q), r = [b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1]; ST.set(q, await put(await crop(r, g => HY.stick.draw(g, q, dk)), 'png', r, 1)); }
    }
    let s = inkOf(p, gs, notes, ST); if (notes.length) { let b = null; const cv = document.createElement('canvas').getContext('2d'); for (const n of notes) { W.drawNote(cv, n, 11.8); const r = [min(n.x, n.ax === undefined ? n.x : n.ax) - 4, min(n.y, n.ay === undefined ? n.y : n.ay) - 4, max(n.x + n.w, n.ax || 0) + 4, max(n.y + (n._h || 20), n.ay || 0) + 4]; b = b ? K.uni(b, r) : r; } s += await put(await crop(b, g => notes.forEach(n => W.drawNote(g, n, 11.8))), 'png', b, 1); }
    leaf.set(p.src || p.id, page); if (HY.link) for (const a of HY.link.areas(p)) LK.push([page, m, a]); if (!s && !bg) continue; page.node.normalize(); for (const [n, r] of uses) page.node.setExtGState(L.PDFName.of(n), r); for (const [n, r] of X) page.node.setXObject(L.PDFName.of(n), r);
    const lay = (t, own) => t && page.node.addContentStream(ctx.register(ctx.flateStream(`q ${m.map(v => +v.toFixed(6)).join(' ')} cm\n${t}Q\n`, own ? { [TAG]: 1 } : {}))); lay(bg, !p.base); lay(s, 1);
  }
  for (const [page, m, a] of LK) {
    const to = a.to.t === 'p' && leaf.get(a.to.pg), u = to ? '' : HY.link.href(a.to); if (!to && !u) continue; const [x0, y0, x1, y1] = a.b, X = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]), xs = X.map(q => q[0]), ys = X.map(q => q[1]);
    const o = { Type: 'Annot', Subtype: 'Link', Rect: [min(...xs), min(...ys), max(...xs), max(...ys)].map(v => +v.toFixed(2)), Border: [0, 0, 0], [TAG]: 1 }; if (to) o.Dest = [to.ref, 'Fit']; else o.A = { Type: 'Action', S: 'URI', URI: L.PDFString.of(u) }; page.node.normalize(); page.node.addAnnot(ctx.register(ctx.obj(o)));
  }
  const TG = L.PDFName.of(TAG), old = out.catalog.get(TG); if (old) { out.catalog.delete(TG); if (old instanceof L.PDFRef) ctx.delete(old); } if (data) out.catalog.set(TG, ctx.register(ctx.flateStream(new TextEncoder().encode(JSON.stringify(data)))));
  const u = await out.save({ addDefaultPage: false, updateFieldAppearances: false }); return new Blob(data ? [u, '\n' + TAIL] : [u], { type: 'application/pdf' });
}
/* 이 앱에서 보낸 PDF인가: 맨 끝 한 줄만 본다 */
const ours = async f => f.size > 99 && (await f.slice(-40).text()).includes(TAIL.trim());
/* 획 자료를 꺼낸다. clean([몇 번째 쪽…]) 은 우리가 얹은 필기를 걷어 낸 원본 쪽만 담은 PDF */
async function unpack(f) {
  const L = await lib(), doc = await L.PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false, throwOnInvalidObject: false }), C = doc.context, K = L.PDFName.of(TAG), ref = doc.catalog.get(K), raw = ref && C.lookup(ref); if (!raw || !raw.contents) return null;
  const data = JSON.parse(new TextDecoder().decode(L.decodePDFRawStream(raw).decode()));
  return { data, async clean(ix) {
    doc.catalog.delete(K); if (ref instanceof L.PDFRef) C.delete(ref); const kill = r => r instanceof L.PDFRef && C.delete(r);
    for (const pg of doc.getPages()) {
      const N_ = pg.node.Annots(); if (N_) for (let j = N_.size(); j-- > 0;) { const r = N_.get(j), s = C.lookup(r); if (s instanceof L.PDFDict && s.has(K)) { N_.remove(j); kill(r); } }
      const a = pg.node.Contents(), R = pg.node.Resources(); if (a instanceof L.PDFArray) for (let j = a.size(); j-- > 0;) { const r = a.get(j), s = C.lookup(r); if (s && s.dict && s.dict.has(K)) { a.remove(j); kill(r); } }
      for (const [d, re] of [['XObject', /^\/Hn\d+_\d+$/], ['ExtGState', /^\/Gy\d+$/]]) { const D = R && R.lookupMaybe(L.PDFName.of(d), L.PDFDict); if (D) for (const k of D.keys()) if (re.test(k.asString ? k.asString() : String(k))) { if (d === 'XObject') kill(D.get(k)); D.delete(k); } }
    }
    let out = doc; if (ix.length < doc.getPageCount()) { out = await L.PDFDocument.create(); (await out.copyPages(doc, ix)).forEach(p => out.addPage(p)); }
    return new Blob([await out.save({ addDefaultPage: false, updateFieldAppearances: false })], { type: 'application/pdf' });
  } };
}
HY.out = { pdf, Path, shown, ours, unpack };
})();
