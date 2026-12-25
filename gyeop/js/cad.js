/* cad.js — 캐드·스케치업에서 온 도면을 밑그림으로
   읽는 것 셋: DXF(글자) · hy Layer Export 의 geom.txt · '노트로 보내기' 파일
   모두 (레이어, 색, 꺾은선) 한 모양으로 바꾸고 종이 mm 로 담는다. 블록 풀기 규칙은 hy Layer Export 의 hle_geom.py 와 같다 */
(function () {
'use strict';
const HY = window.HY, { min, max, abs, PI, cos, sin, atan, atan2, hypot, ceil, round, floor } = Math, TAU = 2 * PI;
const BYL = 256, BYB = 0, OFL = 100000, LINE = 0, SOLID = 1, HATCH = 2, MAXP = 2500000, FONT = () => HY.view.FONT;

/* ── 캐드 색 번호 ── */
const ACI = (() => {
  const t = Array(256).fill([0, 0, 0]); [[255, 0, 0], [255, 255, 0], [0, 255, 0], [0, 255, 255], [0, 0, 255], [255, 0, 255], [255, 255, 255], [128, 128, 128], [192, 192, 192]].forEach((c, i) => t[i + 1] = c); const val = [1, .65, .5, .3, .15];
  for (let n = 10; n < 250; n++) { const hue = (floor(n / 10) - 1) * 15 / 60, k = n % 10, v = val[k >> 1], f = hue - floor(hue), rgb = [[1, f, 0], [1 - f, 1, 0], [0, 1, f], [0, 1 - f, 1], [f, 0, 1], [1, 0, 1 - f]][floor(hue) % 6]; t[n] = rgb.map(c => round(255 * v * (k % 2 ? .5 + c / 2 : c))); }
  [51, 91, 132, 173, 214, 255].forEach((g, i) => t[250 + i] = [g, g, g]); return t;
})();
const css = c => `rgb(${c.map(round).join()})`;
/* 흰 종이 위: 검정 = 회색은 회색대로 나머지는 먹색 / 캐드 색 = 밝은 색은 종이에서 보이게 눌러 준다 */
const tint = (n, mode) => { const c = ACI[n] || [0, 0, 0], l = (c[0] * .3 + c[1] * .59 + c[2] * .11), gray = max(...c) - min(...c) < 12; if (mode === 'cad') return n === 7 || l > 250 ? '#17181A' : css(c.map(v => v * (l > 110 ? 110 / l : 1))); return gray && n !== 7 && n !== 255 ? css(c.map(v => max(70, min(178, v)))) : '#17181A'; };

/* ── 모양 → 점 ── */
const seg = a => max(2, ceil(abs(a) / (TAU / 72)));
function arc(cx, cy, r, a0, a1) { if (a1 <= a0) a1 += TAU; const n = seg(a1 - a0), o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push(cx + r * cos(a), cy + r * sin(a)); } return o; }
function bulge(o, px, py, qx, qy, b) { if (abs(b) > 1e-9 && (px !== qx || py !== qy)) { const ang = 4 * atan(b), n = seg(ang), k = (1 / b - b) / 4, cx = (px + qx) / 2 - k * (qy - py), cy = (py + qy) / 2 + k * (qx - px), a0 = atan2(py - cy, px - cx), r = hypot(px - cx, py - cy); for (let i = 1; i < n; i++) o.push(cx + r * cos(a0 + ang * i / n), cy + r * sin(a0 + ang * i / n)); } o.push(qx, qy); }
function poly(v, closed) { const n = v.length / 3; if (n < 1) return null; const o = [v[0], v[1]]; for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n; bulge(o, v[i * 3], v[i * 3 + 1], v[j * 3], v[j * 3 + 1], v[i * 3 + 2]); } return o; }
function ell(cx, cy, mx, my, k, t0, t1, nz = 1) { if (t1 <= t0) t1 += TAU; const n = max(8, seg(t1 - t0)), nx = -my * k * nz, ny = mx * k * nz, o = []; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; o.push(cx + mx * cos(t) + nx * sin(t), cy + my * cos(t) + ny * sin(t)); } return o; }
function spline(deg, K, P, W) { // 드 부어
  const n = P.length / 2; if (n < 2) return null; if (n <= deg || K.length < n + deg + 1) return P.slice(); const a = K[deg], b = K[n], N = min(400, max(16, 8 * (n - deg))), o = [];
  for (let s = 0; s <= N; s++) { const u = s === N ? b - (b - a) * 1e-9 : a + (b - a) * s / N; let k = deg; while (k < n - 1 && u >= K[k + 1]) k++; const d = []; for (let j = 0; j <= deg; j++) { const i = j + k - deg, w = W && W[i] ? W[i] : 1; d.push([P[i * 2] * w, P[i * 2 + 1] * w, w]); } for (let r = 1; r <= deg; r++) for (let j = deg; j >= r; j--) { const i = j + k - deg, q = K[i + deg - r + 1] - K[i], al = q ? (u - K[i]) / q : 0; for (let m = 0; m < 3; m++) d[j][m] = (1 - al) * d[j - 1][m] + al * d[j][m]; } o.push(d[deg][0] / d[deg][2], d[deg][1] / d[deg][2]); } return o;
}
const through = F => { const n = F.length / 2, o = []; if (n < 3) return F; const g = (i, k) => F[max(0, min(n - 1, i)) * 2 + k]; for (let i = 0; i < n - 1; i++) for (let j = 0; j < 12; j++) { const u = j / 12; for (let k = 0; k < 2; k++) { const a = g(i - 1, k), b = g(i, k), c = g(i + 1, k), d = g(i + 2, k); o.push(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u)); } } o.push(F[n * 2 - 2], F[n * 2 - 1]); return o; };
/* 해치 테두리: [코드, 값…] 줄 → 고리들 */
function loops(items, deg) {
  const rad = a => deg || abs(a) > TAU + 1e-3 ? a * PI / 180 : a, out = []; let i = 0; const n = items.length;
  while (i < n) {
    if (items[i][0] !== 92) { i++; continue; } const flag = items[i][1]; let j = ++i; while (j < n && items[j][0] !== 92) j++; const part = items.slice(i, j); i = j;
    if (flag & 2) { const v = []; for (const [k, x, y] of part) { if (k === 10) v.push(x, y, 0); else if (k === 42 && v.length) v[v.length - 1] = x; } if (v.length > 3) out.push(poly(v, true)); continue; }
    const E = []; let e = null; for (const [k, x, y] of part) { if (k === 72) E.push(e = { t: x }); else if (e) (e[k] = e[k] || []).push(y === undefined ? x : [x, y]); } let p = [];
    for (const e of E) { let s; try { if (e.t === 1) s = [...e[10][0], ...e[11][0]]; else if (e.t === 2) { const a0 = rad(e[50][0]), a1 = rad(e[51][0]); if ((e[73] || [1])[0]) s = arc(...e[10][0], e[40][0], a0, a1); else { const q = arc(...e[10][0], e[40][0], -a1, -a0); s = []; for (let m = q.length - 2; m >= 0; m -= 2) s.push(q[m], q[m + 1]); } } else if (e.t === 3) s = ell(...e[10][0], ...e[11][0], e[40][0], rad(e[50][0]), rad(e[51][0])); else s = e[10].flat(); } catch (_) { continue; }
      const m = p.length, l = s.length; if (m && hypot(s[0] - p[m - 2], s[1] - p[m - 1]) > hypot(s[l - 2] - p[m - 2], s[l - 1] - p[m - 1])) { const r = []; for (let q = l - 2; q >= 0; q -= 2) r.push(s[q], s[q + 1]); s = r; } p = p.concat(s); }
    if (p.length > 5) out.push(p.concat([p[0], p[1]]));
  } return out;
}
const plain = s => s.replace(/%%d/gi, '°').replace(/%%p/gi, '±').replace(/%%c/gi, 'Ø').replace(/%%[uo]/gi, '').replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
const mtext = s => plain(s).replace(/\\\\/g, '\x01').replace(/\\[{}]/g, m => m[1] === '{' ? '\x02' : '\x03').replace(/\\~/g, ' ').replace(/\\[PNX]/g, '\n').replace(/\\S([^;]*?)[\^#\/]([^;]*);/g, '$1/$2').replace(/\\[ACcFfHQTWp][^;\\]*;/g, '').replace(/\\[LlOoKk]/g, '').replace(/[{}]/g, '').replace(/\x01/g, '\\').replace(/\x02/g, '{').replace(/\x03/g, '}');

/* ── 도면 하나 (블록 정의 + 맨 위 것) ── */
const mul = (a, b) => [a[0] * b[0] + a[1] * b[3], a[0] * b[1] + a[1] * b[4], a[0] * b[2] + a[1] * b[5] + a[2], a[3] * b[0] + a[4] * b[3], a[3] * b[1] + a[4] * b[4], a[3] * b[2] + a[4] * b[5] + a[5]];
const Def = (bx = 0, by = 0) => ({ bx, by, I: new Map(), T: [], X: [], flat: null });
class Geo {
  constructor() { this.L = []; this.ix = new Map(); this.defs = new Map(); this.top = [Def(), Def()]; this.n = 0; this.partial = false; this.skip = {}; this.frames = []; }
  lay(name, aci = 7, off = 0, lw = -3) { name = String(name).replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))); const u = String(name).toUpperCase(); if (this.ix.has(u)) return this.ix.get(u); this.ix.set(u, this.L.length); this.L.push({ n: String(name), aci, off, lw }); return this.L.length - 1; }
  add(d, l, c, f, p, nz = 1) { if (!p || p.length < 4) return; for (const v of p) if (!isFinite(v)) return; if (nz < 0) p = p.map((v, i) => i % 2 ? v : -v); const k = l + '|' + c + '|' + f; let a = d.I.get(k); if (!a) d.I.set(k, a = []); a.push(p); }
  text(d, l, c, nz, x, y, h, rot, s, ha, va, w) { if (!s.trim() || !(h > 0)) return; const C = cos(rot) * h, N = sin(rot) * h; let m = [C, -N, x, N, C, y]; if (nz < 0) m = mul([-1, 0, 0, 0, 1, 0], m); d.T.push({ l, c, m, s, ha, va, w: w || 1 }); }
  flat(d, dep = 0) {
    if (d.flat) return d.flat; d.flat = { I: new Map(), T: [] }; const I = new Map(); for (const [k, a] of d.I) I.set(k, a.slice()); const T = d.T.slice();
    if (dep < 12) for (const x of d.X) this.place(x, I, T, dep); return d.flat = { I, T };
  }
  place(x, I, T, dep) {
    const d = this.defs.get(x.b); if (!d) return; const F = this.flat(d, dep + 1), own = x.c === BYL ? OFL + x.l : x.c, C = cos(x.r), S = sin(x.r), z0 = l => this.L[l] && this.L[l].n === '0';
    let size = 0; for (const a of F.I.values()) for (const p of a) size += p.length / 2;
    const key = (l, c) => [z0(l) ? x.l : l, c === BYB ? own : c === BYL && z0(l) ? OFL + x.l : c === BYL ? OFL + l : c >= OFL && z0(c - OFL) ? OFL + x.l : c];
    for (let i = 0; i < max(1, x.nc); i++) for (let j = 0; j < max(1, x.nr); j++) {
      if ((this.n += size) > MAXP) { this.partial = true; return; } const ox = i * x.dc, oy = j * x.dr; let m = mul([C * x.sx, -S * x.sy, x.x + C * ox - S * oy, S * x.sx, C * x.sy, x.y + S * ox + C * oy], [1, 0, -d.bx, 0, 1, -d.by]); if (x.nz < 0) m = mul([-1, 0, 0, 0, 1, 0], m);
      for (const [k, a] of F.I) { const [l, c, f] = k.split('|').map(Number), [l2, c2] = key(l, c), k2 = l2 + '|' + c2 + '|' + f; let q = I.get(k2); if (!q) I.set(k2, q = []); for (const p of a) { const o = new Array(p.length); for (let t = 0; t < p.length; t += 2) { o[t] = m[0] * p[t] + m[1] * p[t + 1] + m[2]; o[t + 1] = m[3] * p[t] + m[4] * p[t + 1] + m[5]; } q.push(o); } }
      if (T.length < 20000) for (const t of F.T) { const [l2, c2] = key(t.l, t.c); T.push({ ...t, l: l2, c: c2, m: mul(m, t.m) }); }
    }
  }
  done() { const col = (l, c) => { if (c === BYL) c = OFL + l; if (c >= OFL) c = (this.L[c - OFL] || { aci: 7 }).aci; return c > 0 && c < 256 ? c : 7; }, out = { L: this.L, I: [], T: [], partial: this.partial, skip: this.skip }; this.top.forEach((d, fr) => { const F = this.flat(d); for (const [k, a] of F.I) { const [l, c, f] = k.split('|').map(Number); out.I.push({ l, c: col(l, c), f, fr, p: a }); } for (const t of F.T) out.T.push({ ...t, c: col(t.l, t.c), fr }); }); return out; }
}

/* ── hy Layer Export geom.txt ── */
function readGeom(txt) {
  const g = new Geo(), Y = []; let cur = g.top[0]; const L = n => Y[n] === undefined ? g.lay('0') : Y[n];
  for (const ln of txt.split(/\r?\n/)) {
    const k = ln[0]; if (!k) continue;
    try {
      if (k === 'Y') { const m = ln.match(/^Y (\d+) (-?\d+) (\d+) (.*)$/); Y[+m[1]] = g.lay(m[4], abs(+m[2]), +m[3]); continue; } if (k === 'K') { cur = g.top[ln.trim().split(/\s+/)[1] === '1' ? 1 : 0]; continue; }
      if (k === 'B') { const v = ln.split(' '); g.defs.set(v[1], cur = Def(+v[2], +v[3])); continue; } if (ln.trim() === 'E') { cur = g.top[0]; continue; } if (k === 'X') { g.partial = true; continue; } if (k === 'U') { const t = ln.slice(2).trim(); g.skip[t] = (g.skip[t] || 0) + 1; continue; }
      if (!'LPCOSTMFHI'.includes(k) || ln[1] !== ' ') continue; const bar = 'TM'.includes(k) ? ln.indexOf(' |') : -1, t = (bar < 0 ? ln : ln.slice(0, bar)).trim().split(/\s+/), str = bar < 0 ? '' : ln.slice(bar + 2), l = L(+t[1]), c = +t[2] < 0 || +t[2] > 256 ? BYL : +t[2], nz = +t[3], v = t.slice(4).map(Number);
      if (k === 'L') g.add(cur, l, c, LINE, v.slice(0, 4)); else if (k === 'P') g.add(cur, l, c, LINE, poly(v.slice(1), v[0] === 1), nz); else if (k === 'C') g.add(cur, l, c, LINE, arc(...v.slice(0, 5)), nz); else if (k === 'O') g.add(cur, l, c, LINE, ell(...v.slice(0, 7), nz)); else if (k === 'S') g.add(cur, l, c, LINE, v); else if (k === 'F') g.add(cur, l, c, SOLID, v.concat(v.slice(0, 2)), nz);
      else if (k === 'H') { const it = []; for (let i = 1; i < v.length;) { if (v[i] === 10 || v[i] === 11) { it.push([v[i], v[i + 1], v[i + 2]]); i += 3; } else { it.push([v[i], v[i + 1]]); i += 2; } } for (const p of loops(it)) g.add(cur, l, c, v[0] === 1 ? SOLID : HATCH, p, nz); }
      else if (k === 'I') cur.X.push({ l, c, nz, b: t[4], x: v[1], y: v[2], sx: v[3] || 1, sy: v[4] || 1, r: v[5], nc: v[6], nr: v[7], dc: v[8], dr: v[9] });
      else if (k === 'T') { let [x, y, h, rot, wf, ha, va, x2, y2] = v; if (ha || va) { if (ha === 3 || ha === 5) ha = 0; else { x = x2; y = y2; } } g.text(cur, l, c, nz, x, y, h, rot, plain(str), { 1: 1, 4: 1, 2: 2 }[ha] || 0, ha === 4 ? 2 : va, wf); }
      else if (k === 'M') { const [x, y, h, rot, at0] = v, at = at0 >= 1 && at0 <= 9 ? at0 - 1 : 0; g.text(cur, l, c, nz, x, y, h, rot, mtext(str), at % 3, 3 - floor(at / 3), 1); }
    } catch (e) { g.skip['?'] = (g.skip['?'] || 0) + 1; }
  } return g;
}

/* ── DXF ── */
function dxfTextOf(buf) { // 옛 판(2004 까지)은 한글이 cp949 로 들어 있다
  const u8 = new Uint8Array(buf), head = new TextDecoder('latin1').decode(u8.slice(0, 6000)); if (/^AutoCAD Binary DXF/.test(head)) throw { say: '이진 DXF 예요. 캐드에서 저장할 때 ASCII DXF 로 골라 주세요' }; if (!/SECTION/.test(head)) return null;
  const v = (head.match(/\$ACADVER\s+1\s+AC(\d+)/) || [])[1] || '1009', cp = (head.match(/\$DWGCODEPAGE\s+3\s+(\S+)/) || [])[1] || 'ANSI_949'; return new TextDecoder(+v >= 1021 ? 'utf-8' : /949|KSC|johab/i.test(cp) ? 'euc-kr' : /1252/.test(cp) ? 'windows-1252' : 'utf-8').decode(u8);
}
const TB = /^HY_TB_A([1-4])(_P)?(_S.*)?$/i, PAPER = { 1: [841, 594], 2: [594, 420], 3: [420, 297], 4: [297, 210] };
function readDxf(txt) {
  const A = txt.split(/\r\n|\r|\n/), g = new Geo(); let i = 0, ins = 0; const next = () => { const o = [parseInt(A[i], 10), A[i + 1]]; i += 2; return o; }, more = () => i + 1 < A.length;
  const ent = () => { const o = []; while (more()) { const c = parseInt(A[i], 10); if (c === 0) break; o.push([c, c >= 10 && c < 60 || c >= 140 && c < 149 || c >= 210 && c < 240 ? parseFloat(A[i + 1]) : c >= 60 && c < 100 || c >= 170 && c < 180 || c >= 370 && c < 390 ? parseInt(A[i + 1], 10) : A[i + 1]]); i += 2; } return o; };
  const v = (E, c, d) => { for (const e of E) if (e[0] === c) return e[1]; return d; }, all = (E, c) => E.filter(e => e[0] === c).map(e => e[1]), pts = (E, c) => { const o = []; for (let k = 0; k < E.length; k++) if (E[k][0] === c) o.push(E[k][1], E[k + 1] && E[k + 1][0] === c + 10 ? E[k + 1][1] : 0); return o; }, D = PI / 180;
  const one = (type, E, d, isTop) => {
    if (v(E, 67, 0) === 1 || v(E, 60, 0) === 1) return; const l = g.lay(v(E, 8, '0')); let c = v(E, 62, BYL); if (c < 0 || c > 256) c = BYL; const nz = v(E, 230, 1) < 0 ? -1 : 1, L = g.L[l]; if (L.off === 2) return; if (L.off === 1 && !/INSERT|DIMENSION/.test(type)) { /* 꺼진 레이어: 담아 두되 꺼 둔다 */ }
    switch (type) {
      case 'LINE': g.add(d, l, c, LINE, [v(E, 10), v(E, 20), v(E, 11), v(E, 21)]); break;
      case 'LWPOLYLINE': { const q = []; for (const [k, x] of E) { if (k === 10) q.push(x, 0, 0); else if (k === 20 && q.length) q[q.length - 2] = x; else if (k === 42 && q.length) q[q.length - 1] = x; } g.add(d, l, c, LINE, poly(q, !!(v(E, 70, 0) & 1)), nz); break; }
      case 'ARC': g.add(d, l, c, LINE, arc(v(E, 10), v(E, 20), v(E, 40), v(E, 50) * D, v(E, 51) * D), nz); break; case 'CIRCLE': g.add(d, l, c, LINE, arc(v(E, 10), v(E, 20), v(E, 40), 0, TAU), nz); break;
      case 'ELLIPSE': g.add(d, l, c, LINE, ell(v(E, 10), v(E, 20), v(E, 11), v(E, 21), v(E, 40), v(E, 41, 0), v(E, 42, TAU), nz)); break;
      case 'SPLINE': { const P = pts(E, 10), F = pts(E, 11); g.add(d, l, c, LINE, P.length > 3 ? spline(v(E, 71, 3), all(E, 40), P, all(E, 41)) : through(F)); break; }
      case 'SOLID': case 'TRACE': { const p = [v(E, 10), v(E, 20), v(E, 11), v(E, 21), v(E, 13, v(E, 12)), v(E, 23, v(E, 22)), v(E, 12), v(E, 22)]; g.add(d, l, c, SOLID, p.concat(p.slice(0, 2)), nz); break; }
      case 'LEADER': g.add(d, l, c, LINE, pts(E, 10)); break; case 'MLINE': g.add(d, l, c, LINE, pts(E, 11)); break;
      case 'TEXT': case 'ATTRIB': { if (type === 'ATTRIB' && v(E, 70, 0) & 1) break; let ha = v(E, 72, 0), va = v(E, type === 'ATTRIB' ? 74 : 73, 0), x = v(E, 10), y = v(E, 20); if (ha || va) { if (ha === 3 || ha === 5) ha = 0; else { x = v(E, 11, x); y = v(E, 21, y); } } g.text(d, l, c, nz, x, y, v(E, 40, 1), v(E, 50, 0) * D, plain(v(E, 1, '')), { 1: 1, 4: 1, 2: 2 }[ha] || 0, ha === 4 ? 2 : va, v(E, 41, 1)); break; }
      case 'MTEXT': { const at = min(8, max(0, v(E, 71, 1) - 1)), dx = v(E, 11), rot = dx !== undefined ? atan2(v(E, 21, 0), dx) : v(E, 50, 0) * D; g.text(d, l, c, nz, v(E, 10), v(E, 20), v(E, 40, 1), rot, mtext(all(E, 3).join('') + v(E, 1, '')), at % 3, 3 - floor(at / 3), 1); break; }
      case 'HATCH': { const it = []; let on = false; for (let k = 0; k < E.length; k++) { const [q, x] = E[k]; if (q === 91) on = true; if (q === 75) on = false; if (!on) continue; if (q === 10 || q === 11) it.push([q, x, E[k + 1][1]]); else if ([92, 93, 72, 73, 40, 42, 50, 51].includes(q)) it.push([q, x]); } for (const p of loops(it, true)) g.add(d, l, c, v(E, 70, 0) === 1 ? SOLID : HATCH, p, nz); break; }
      case 'INSERT': case 'DIMENSION': case 'ACAD_TABLE': { const b = v(E, 2); if (b === undefined) break; const dim = type === 'DIMENSION', x = { l, c, nz, b: b.toUpperCase(), x: dim ? 0 : v(E, 10, 0), y: dim ? 0 : v(E, 20, 0), sx: dim ? 1 : v(E, 41, 1) || 1, sy: dim ? 1 : v(E, 42, 1) || 1, r: dim ? 0 : v(E, 50, 0) * D, nc: dim ? 1 : v(E, 70, 1), nr: dim ? 1 : v(E, 71, 1), dc: v(E, 44, 0), dr: v(E, 45, 0) }; const m = isTop && type === 'INSERT' && b.match(TB); if (m && x.sx > 0 && abs(sin(x.r)) < 1e-6) { const p = PAPER[m[1]].slice(); if (m[2]) p.reverse(); g.frames.push(x.fr = { h: v(E, 5, ''), x: x.x, y: x.y, w: p[0], ht: p[1], s: x.sx, at: {} }); g.top[1].X.push(x); } else d.X.push(x); return x; }
      case 'POINT': case 'WIPEOUT': case 'ATTDEF': case 'VIEWPORT': case 'SEQEND': case 'VERTEX': break; default: g.skip[type] = (g.skip[type] || 0) + 1;
    }
  };
  const list = (d, stop, isTop) => { while (more()) { const [c, t0] = next(); if (c !== 0) continue; const t = t0.trim(); if (t === stop || t === 'ENDSEC') { return t; } const E = ent();
    if (t === 'POLYLINE') { const q = []; while (more() && A[i + 1].trim() !== 'SEQEND') { const [, tt] = next(), V = ent(); if (tt.trim() === 'VERTEX' && !(v(V, 70, 0) & 16)) q.push(v(V, 10, 0), v(V, 20, 0), v(V, 42, 0)); } if (more()) { next(); ent(); } if (!(v(E, 70, 0) & 80) && v(E, 67, 0) !== 1) g.add(d, g.lay(v(E, 8, '0')), (c => c < 0 || c > 256 ? BYL : c)(v(E, 62, BYL)), LINE, poly(q, !!(v(E, 70, 0) & 1)), v(E, 230, 1) < 0 ? -1 : 1); continue; }
    const x = one(t, E, d, isTop); if (t === 'INSERT' && v(E, 66, 0) === 1) while (more() && parseInt(A[i], 10) === 0 && /^(ATTRIB|SEQEND)$/.test(A[i + 1].trim())) { const [, tt] = next(), V = ent(); if (tt.trim() === 'SEQEND') break; if (x && x.fr) x.fr.at[String(v(V, 2, '')).toUpperCase()] = plain(v(V, 1, '')); one('ATTRIB', V, x && x.fr ? g.top[1] : d, false); } } };
  while (more()) {
    const [c, t] = next(); if (c === 0 && t.trim() === 'EOF') break; if (c !== 0 || t.trim() !== 'SECTION') continue; const S = next()[1].trim();
    if (S === 'HEADER') { while (more()) { const [k, x] = next(); if (k === 0) break; if (k === 9 && x.trim() === '$INSUNITS') ins = parseInt(next()[1], 10); } }
    else if (S === 'TABLES') { while (more()) { const [k, x] = next(); if (k !== 0) continue; if (x.trim() === 'ENDSEC') break; if (x.trim() === 'LAYER') { const E = ent(), col = v(E, 62, 7); g.lay(v(E, 2, '0'), abs(col), v(E, 70, 0) & 1 ? 2 : col < 0 ? 1 : 0, v(E, 370, -3)); } } }
    else if (S === 'BLOCKS') { while (more()) { const [k, x] = next(); if (k !== 0) continue; if (x.trim() === 'ENDSEC') break; if (x.trim() === 'BLOCK') { const E = ent(), d = Def(v(E, 10, 0), v(E, 20, 0)); g.defs.set(String(v(E, 2, '')).toUpperCase(), d); list(d, 'ENDBLK'); } } }
    else if (S === 'ENTITIES') list(g.top[0], 'ENDSEC', true);
  }
  g.unit = { 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000, 14: 100 }[ins] || 1; return g;
}

/* ── 종이 mm 로 담기 ── */
const p7 = a => { let u = 0, s = ''; const o = new Uint8Array(a.length * 5); let px = 0, py = 0; for (let i = 0; i < a.length; i++) { const v = a[i], d = i % 2 ? v - py : v - px; if (i % 2) py = v; else px = v; let z = d < 0 ? -d * 2 - 1 : d * 2; do { let b = z % 128; z = floor(z / 128); if (z) b |= 128; o[u++] = b; } while (z); } for (let i = 0; i < u; i += 8192) s += String.fromCharCode.apply(null, o.subarray(i, min(u, i + 8192))); return btoa(s); };
const u7 = s => { const b = atob(s), o = []; let v = 0, m = 1, px = 0, py = 0; for (let i = 0; i < b.length; i++) { const c = b.charCodeAt(i); v += (c & 127) * m; if (c & 128) { m *= 128; continue; } const d = v % 2 ? -(v + 1) / 2 : v / 2; if (o.length % 2) o.push(py += d); else o.push(px += d); v = 0; m = 1; } return o; };
/* win = 도면에서 종이가 덮는 네모(왼쪽 아래, 오른쪽 위), k = 도면 1 이 종이 몇 mm 인가 */
function pack(R, win, k) {
  const W = (win[2] - win[0]) * k, H = (win[3] - win[1]) * k, cnt = new Map(), I = [], T = [];
  for (const it of R.I) { const xy = [], n = []; for (const p of it.p) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const q = []; for (let i = 0; i < p.length; i += 2) { const x = round((p[i] - win[0]) * k * 100), y = round((win[3] - p[i + 1]) * k * 100); if (q.length > 3 && q[q.length - 2] === x && q[q.length - 1] === y) continue; q.push(x, y); x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); } if (x1 < -200 || y1 < -200 || x0 > W * 100 + 200 || y0 > H * 100 + 200) continue; n.push(q.length / 2); for (const v of q) xy.push(v); } if (!n.length) continue; cnt.set(it.l, (cnt.get(it.l) || 0) + n.length); I.push([it.l, it.c, it.f, it.fr, n, p7(xy)]); }
  for (const t of R.T) { const m = t.m, x = (m[2] - win[0]) * k, y = (win[3] - m[5]) * k, h = hypot(m[0], m[3]) * k; if (x < -20 || y < -20 || x > W + 20 || y > H + 20 || h < .35) continue; cnt.set(t.l, (cnt.get(t.l) || 0) + 1); T.push([t.l, t.c, t.fr, +x.toFixed(2), +y.toFixed(2), +h.toFixed(3), +(-atan2(m[3], m[0])).toFixed(4), +(t.w || 1).toFixed(3), t.ha, t.va, t.s]); }
  const map = new Map(), L = []; [...cnt.keys()].sort((a, b) => a - b).forEach(l => { map.set(l, L.length); const s = R.L[l]; L.push({ n: s.n, c: s.aci, off: s.off ? 1 : 0, lw: s.lw, k: cnt.get(l) }); }); I.forEach(a => a[0] = map.get(a[0])); T.forEach(a => a[0] = map.get(a[0])); return { v: 1, w: W, h: H, L, I, T, partial: R.partial ? 1 : 0 };
}

/* ── 그리기 ── */
const data = new Map(), WALL = /WALL|CON|COL|STR|벽|기둥|옹벽|콘크/i, FURN = /FUN|FUR|ETC|HAT|가구|해치/i;
function compile(D) { D.P = D.I.map(([l, c, f, fr, n, s]) => { const v = typeof s === 'string' ? u7(s) : s, p = new Path2D(); let i = 0; for (const m of n) { for (let j = 0; j < m; j++, i += 2) j ? p.lineTo(v[i] / 100, v[i + 1] / 100) : p.moveTo(v[i] / 100, v[i + 1] / 100); if (f) p.closePath(); } return { l, c, f, p, v, n }; }); return D; }
const widthOf = L => L.lw > 0 ? L.lw / 100 : WALL.test(L.n) ? .35 : FURN.test(L.n) ? .1 : .16;
function draw(g, b, px) {
  const D = data.get(b.key); if (!D) { g.fillStyle = '#6B6C69'; g.font = `500 6px ${FONT()}`; g.fillText('도면을 불러오는 중이에요', 12, 18); return; } if (!D.P) compile(D); const off = new Set(b.off || []), tone = b.tone === undefined ? 1 : b.tone;
  g.save(); g.lineCap = g.lineJoin = 'round';
  for (const pass of [1, 0]) for (const q of D.P) { const L = D.L[q.l]; if (!!q.f !== !!pass || off.has(L.n)) continue; const col = tint(q.c, b.col); if (q.f) { g.globalAlpha = tone * (q.f === HATCH ? .08 : WALL.test(L.n) ? .85 : .2); g.fillStyle = col; g.fill(q.p, 'evenodd'); } else { g.globalAlpha = tone; g.strokeStyle = col; g.lineWidth = max(widthOf(L), .5 / px); g.stroke(q.p); } }
  g.globalAlpha = tone; for (const [l, c, , x, y, h, r, w, ha, va, s] of D.T) { if (off.has(D.L[l].n) || h * px < 3.2) continue; g.save(); g.translate(x, y); g.rotate(r); if (w !== 1) g.scale(w, 1); g.font = `500 ${h * 1.28}px ${FONT()}`; g.fillStyle = tint(c, b.col); g.textAlign = ['left', 'center', 'right'][ha] || 'left'; const ls = s.split('\n'), lh = h * 1.66; let y0 = va === 3 ? h : va === 2 ? h / 2 - lh * (ls.length - 1) / 2 : va === 1 ? -lh * (ls.length - 1) : 0; for (const t of ls) { g.fillText(t, 0, y0); y0 += lh; } g.restore(); } g.restore();
}

/* ── 앞 판과 달라진 곳 (종이 mm 네모들) ── */
function diff(A, B) {
  const key = D => { const m = new Map(); if (!D.P) compile(D); for (const q of D.P) { if (q.f) continue; let i = 0; for (const n of q.n) { for (let j = 1; j < n; j++) { const a = i + j * 2 - 2, x0 = round(q.v[a] / 10), y0 = round(q.v[a + 1] / 10), x1 = round(q.v[a + 2] / 10), y1 = round(q.v[a + 3] / 10); if (x0 === x1 && y0 === y1) continue; const k = x0 < x1 || x0 === x1 && y0 < y1 ? `${x0},${y0},${x1},${y1}` : `${x1},${y1},${x0},${y0}`; m.set(k, 1); } i += n * 2; } } for (const t of D.T) m.set(`t${t[10]}|${round(t[3])},${round(t[4])}`, t); return m; };
  const a = key(A), b = key(B), ch = []; for (const [k, v] of a) if (!b.has(k)) ch.push([k, v]); for (const [k, v] of b) if (!a.has(k)) ch.push([k, v]); if (!ch.length) return { n: 0, r: [] };
  const C = 5, cells = new Map(), W = ceil(B.w / C) + 1; const mark = (x, y) => { if (x < -2 || y < -2 || x > B.w + 2 || y > B.h + 2) return; const k = floor(y / C) * W + floor(x / C); const c = cells.get(k); if (c) { c[0] = min(c[0], x); c[1] = min(c[1], y); c[2] = max(c[2], x); c[3] = max(c[3], y); } else cells.set(k, [x, y, x, y]); };
  for (const [k, v] of ch) { if (k[0] === 't') { mark(v[3], v[4] - v[5] / 2); mark(v[3] + v[10].length * v[5] * .6, v[4]); continue; } const [x0, y0, x1, y1] = k.split(',').map(n => n / 10), n = max(1, ceil(hypot(x1 - x0, y1 - y0) / (C * .7))); for (let i = 0; i <= n; i++) mark(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); }
  const seen = new Set(), R = []; for (const k of cells.keys()) { if (seen.has(k)) continue; const q = [k]; seen.add(k); let r = null; while (q.length) { const c = q.pop(), z = cells.get(c); r = r ? [min(r[0], z[0]), min(r[1], z[1]), max(r[2], z[2]), max(r[3], z[3])] : z.slice(); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const m = c + dy * W + dx; if (cells.has(m) && !seen.has(m)) { seen.add(m); q.push(m); } } } R.push(r); }
  let O = R.map(r => [max(1, r[0] - 3), max(1, r[1] - 3), min(B.w - 1, r[2] + 3), min(B.h - 1, r[3] + 3)]); for (let again = true; again;) { again = false; for (let i = 0; i < O.length && !again; i++) for (let j = i + 1; j < O.length; j++) { const p = O[i], q = O[j]; if (p[0] < q[2] + 6 && q[0] < p[2] + 6 && p[1] < q[3] + 6 && q[1] < p[3] + 6) { O[i] = [min(p[0], q[0]), min(p[1], q[1]), max(p[2], q[2]), max(p[3], q[3])]; O.splice(j, 1); again = true; break; } } }
  return { n: ch.length, all: ch.length > (a.size + b.size) * .7, r: O.sort((p, q) => (q[2] - q[0]) * (q[3] - q[1]) - (p[2] - p[0]) * (p[3] - p[1])).slice(0, 30).map(r => r.map(v => +v.toFixed(1))) };
}
/* 변경 구름: 도면에서 고친 곳을 두르는 그 구름 */
function cloud(g, rs, px) { g.save(); g.strokeStyle = '#1C4E8F'; g.lineWidth = max(.45, 1.4 / px); g.fillStyle = 'rgba(28,78,143,.05)'; for (const [x0, y0, x1, y1] of rs) { const P = []; const side = (ax, ay, bx, by) => { const l = hypot(bx - ax, by - ay), n = max(1, round(l / 6)); for (let i = 0; i < n; i++) P.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n, ax + (bx - ax) * (i + 1) / n, ay + (by - ay) * (i + 1) / n]); }; side(x0, y0, x1, y0); side(x1, y0, x1, y1); side(x1, y1, x0, y1); side(x0, y1, x0, y0); g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (const [ax, ay, bx, by] of P) { const r = hypot(bx - ax, by - ay) / 2, a = atan2(ay - by, ax - bx); g.arc((ax + bx) / 2, (ay + by) / 2, r, a, a + PI); } g.closePath(); g.fill(); g.stroke(); } g.restore(); }

/* ── 파일 → 종이들 ── */
const SC = [1, 2, 5, 10, 20, 30, 50, 60, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 2500, 3000, 5000, 6000, 10000, 25000, 50000];
const fitScale = (wmm, hmm) => { const [a, b] = wmm >= hmm ? [400, 277] : [277, 400]; return SC.find(s => wmm / s <= a && hmm / s <= b) || SC[SC.length - 1]; };
function box(R) { let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; for (const it of R.I) if (!R.L[it.l].off) for (const p of it.p) for (let i = 0; i < p.length; i += 2) { x0 = min(x0, p[i]); x1 = max(x1, p[i]); y0 = min(y0, p[i + 1]); y1 = max(y1, p[i + 1]); } for (const t of R.T) { x0 = min(x0, t.m[2]); x1 = max(x1, t.m[2]); y0 = min(y0, t.m[5]); y1 = max(y1, t.m[5]); } return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null; }
function sheet(R, o) { // o: {name, id, file, from, at, win, scale, unit, w, h, lws}
  const k = o.unit / o.scale, W = round((o.win[2] - o.win[0]) * k * 10) / 10, H = round((o.win[3] - o.win[1]) * k * 10) / 10, D = pack(R, o.win, k); if (o.lws) for (const L of D.L) { const q = o.lws.find(x => String(x.name).toUpperCase() === L.n.toUpperCase()); if (q && q.lw > 0) L.lw = q.lw; }
  return { w: W, h: H, scale: o.scale, name: o.name, D, base: { type: 'cad', id: o.id, name: o.name, file: o.file, from: o.from || 'autocad', at: o.at || Date.now(), win: o.win, unit: o.unit, off: D.L.filter(l => l.off).map(l => l.n), tone: 1, col: 'ink' } };
}
function fromDxf(txt, file) {
  const g = readDxf(txt), R = g.done(), nm = file.replace(/\.[^.]+$/, ''); if (!R.I.length && !R.T.length) throw { say: '이 DXF 안에서 그릴 것을 찾지 못했어요' };
  if (g.frames.length) return g.frames.sort((a, b) => b.y - a.y || a.x - b.x).slice(0, 60).map((f, i) => sheet(R, { name: [f.at.NO, f.at.TITLE].filter(Boolean).join(' ') || `${nm} ${i + 1}`, id: `${file}#${f.h || i}`, file, win: [f.x, f.y, f.x + f.w * f.s, f.y + f.ht * f.s], scale: f.s * g.unit, unit: g.unit }));
  const b = box(R); if (!b) throw { say: '이 DXF 안에서 그릴 것을 찾지 못했어요' }; const s = fitScale((b[2] - b[0]) * g.unit, (b[3] - b[1]) * g.unit), m = 10 * s / g.unit; return [sheet(R, { name: nm, id: file + '#all', file, win: [b[0] - m, b[1] - m, b[2] + m, b[3] + m], scale: s, unit: g.unit, guess: true })];
}
/* '노트로 보내기' 한 장 (geom 이 든 것) 또는 hy Layer Export 의 job.json + geom.txt */
function fromJob(j, geom) {
  const g = readGeom(geom), R = g.done(), unit = j.unit || { 1: 25.4, 4: 1, 5: 10, 6: 1000 }[j.insunits] || 1, file = String(j.file || j.dwg || '').split(/[\\/]/).pop(); let win = j.window || box(R); if (!win) throw { say: '보낸 도면이 비어 있어요' }; win = win.map(Number);
  const scale = +j.scale || fitScale((win[2] - win[0]) * unit, (win[3] - win[1]) * unit); return sheet(R, { name: j.name || file.replace(/\.[^.]+$/, '') || '캐드 도면', id: j.id || `${file}#${win.map(v => round(v)).join()}`, file, from: j.from || 'autocad', at: j.at ? Date.parse(j.at) || Date.now() : Date.now(), win, scale, unit, lws: j.layers });
}
HY.cad = { data, readGeom, readDxf, dxfTextOf, fromDxf, fromJob, pack, compile, draw, diff, cloud, fitScale, tint, ACI, widthOf, SC };
})();
