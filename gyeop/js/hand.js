/* hand.js — 손버릇: 다른 노트 앱에서 쓰던 그대로 되는 것들과, 거기에 축척을 더한 것
   문질러 지우기, 동그라미 치고 고르기, 레이저, 자, 복사해서 다른 노트에 붙이기, 자주 쓰는 것, 화면 넓게, 확대해서 이어 쓰기 */
(function () {
'use strict';
const HY = window.HY, K = HY.ink, M = HY.store, { min, max, abs, round, hypot, atan2, cos, sin, PI, floor } = Math, now = Date.now, $ = id => document.getElementById(id), A = () => HY.app, S = () => HY.app.s, el = (...a) => HY.app.el(...a);

/* ── 문질러 지우기 ── 이미 쓴 글씨를 덮으며 촘촘하게 오간 획. 옆으로, 위아래로, 비스듬히, 뱅글뱅글 어느 쪽이든 */
/* 어느 쪽으로 몇 번 되돌아왔나(n)와, 테두리에 견준 길이(k). 글자 한 획은 촘촘하지 않아서 k 가 작다 */
function scrub(P) {
  const m = P.length / 3; if (m < 8) return null; const len = K.lengthOf(P), b = K.bboxOf(P), w = b[2] - b[0], h = b[3] - b[1]; if (max(w, h) < 3 || len < 14) return null;
  let best = 0; for (let j = 0; j < 12; j++) { const c = cos(j * PI / 12), s = sin(j * PI / 12); let lo = 1e9, hi = -1e9; for (let i = 0; i < m; i++) { const u = P[i * 3] * c + P[i * 3 + 1] * s; if (u < lo) lo = u; if (u > hi) hi = u; }
    const g = max(1.6, min((hi - lo) * .3, 4.5)); if (hi - lo < 2.6) continue; let n = 0, d = 0, e = P[0] * c + P[1] * s; for (let i = 1; i < m; i++) { const u = P[i * 3] * c + P[i * 3 + 1] * s; if (!d) { if (abs(u - e) > g) { d = u > e ? 1 : -1; e = u; } } else if ((u - e) * d > 0) e = u; else if (abs(u - e) > g) { n++; d = -d; e = u; } } if (n > best) best = n; }
  return { n: best, k: len / (2 * (w + h)), b };
}
const LV = () => S().T.rl || 2;   // 세기: 1 꼼꼼히 문질러야, 2 보통, 3 살짝만 문질러도
const wild = q => q && (LV() < 2 ? q.n >= 5 && q.k >= 1.5 || q.n >= 7 && q.k >= 1.15 : q.n >= 3 && q.k >= 1.4 || q.n >= 4 && q.k >= 1.18 || q.n >= 6 && q.k >= .95 || q.n >= 9 && q.k >= .8 || LV() > 2 && q.n >= 3 && q.k >= 1);
const faint = q => q && LV() > 1 && (q.n >= 2 && q.k >= (LV() > 2 ? .85 : 1) || q.n >= 4 && q.k >= .68);   // 이만큼이면 글씨를 여럿 덮었을 때만
const zig = P => { const q = scrub(P); return !!(q && q.n >= 6 && q.k >= 1.1); };
/* 볼록한 테두리: 성글게 오가도 그 안은 문지른 것으로 친다 */
function hull(P) { const L = []; for (let i = 0; i < P.length; i += 3) L.push([P[i], P[i + 1]]); L.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const f = A => { const o = []; for (const p of A) { while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (p[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (p[0] - o[o.length - 2][0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return f(L).concat(f(L.reverse())); }
const inH = (H, x, y) => { for (let i = 0, n = H.length; i < n; i++) { const a = H[i], b = H[(i + 1) % n]; if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false; } return true; };
let half = null;   // 문지르다 펜이 잠깐 떴으면 앞의 반쪽과 이어서 본다
function rubbed(c, pg, sh) {
  if (!S().T.rub || c.k !== 'p' || c.f || c.snap) return null; let P = c.P, q = scrub(P), was = null; const prev = pg.S.reduce((m, s) => s.t1 === 0 && s.dev === M.dev && s !== c && s.t0 + (s.du || 0) > m ? s.t0 + (s.du || 0) : m, 0), rest = (c.t0 || c.t || now()) - prev > 300, soft = !wild(q) && rest && faint(q);   // 바로 이어 쓰는 획은 글씨다
  if (q && !rest && q.n < 7 && q.k < 2.2) return null;
  if (!wild(q) && !soft) { const o = half, t = now(); half = q && q.n >= 1 && q.k > .7 ? { s: c, t, sh: sh.id } : null; if (!o || !q || q.n < 1 || o.sh !== sh.id || t - o.t > 1300 + (c.du || 0) || o.s.t1 > 0 || !pg.S.includes(o.s)) return null; const b = o.s.b, ox = min(b[2], q.b[2]) - max(b[0], q.b[0]), oy = min(b[3], q.b[3]) - max(b[1], q.b[1]); if (ox < .4 * min(b[2] - b[0], q.b[2] - q.b[0]) || oy < .2 * min(b[3] - b[1], q.b[3] - q.b[1])) return null; P = Array.from(o.s.P).concat(Array.from(P)); q = scrub(P); if (!q || !(q.n >= 4 && q.k >= 1.5 || q.n >= 6 && q.k >= 1.2)) return null; was = o.s; }
  half = null; const B = K.bboxOf(P, 1.2), H = hull(P), r = 1.8;
  const on = (x, y) => { if (inH(H, x, y)) return true; for (let i = 3; i < P.length; i += 3) if (K.segDist(x, y, P[i - 3], P[i - 2], P[i], P[i + 1]) < r) return true; return false; };
  const touch = L => { let k = 0, m = 0; for (const s of L) for (let i = 0; i < s.P.length; i += 9) { m++; for (let j = 3; j < P.length; j += 3) if (K.segDist(s.P[i], s.P[i + 1], P[j - 3], P[j - 2], P[j], P[j + 1]) < r) { k++; break; } } return k / m >= .34; };   // 둘레만 두 번 돈 것은 강조 동그라미다
  const cover = s => { let k = 0, m = 0; if (s.g === 'L') { for (let i = 0; i < 11; i++, m++) if (on(s.P[0] + (s.P[3] - s.P[0]) * i / 10, s.P[1] + (s.P[4] - s.P[1]) * i / 10)) k++; } else { const n = s.P.length / 3; for (let i = 0, st = max(1, floor(n / 20)); i < n; i += st, m++) if (on(s.P[i * 3], s.P[i * 3 + 1])) k++; } return k / m; };
  const C = pg.S.filter(s => s !== was && s.t1 === 0 && s.sh === sh.id && (s.k === 'p' || s.k === 'h') && (!s.f || K.put(s)) && !(s.b[2] - s.b[0] > 12 && s.b[3] - s.b[1] > 12 && s.b[0] < q.b[0] + .6 && s.b[1] < q.b[1] + .6 && s.b[2] > q.b[2] - .6 && s.b[3] > q.b[3] - .6) && !(s.b[0] > B[2] || s.b[2] < B[0] || s.b[1] > B[3] || s.b[3] < B[1])).map(s => [s, cover(s)]), fresh = s => zig(s.P) && now() - s.t0 > 25000;   // 예전에 칠해 둔 빗금은 글씨와 같이 지우지 않는다
  let L = C.filter(([s, v]) => v >= .5 && !fresh(s)).map(([s]) => s); if (!L.some(s => !zig(s.P)) || soft && L.length < (LV() > 2 ? 1 : 2)) return null; if (!touch(L)) return null;
  const G = L.reduce((a, s) => K.uni(a, s.b), L[0].b); C.forEach(([s, v]) => { if (v >= .12 && v < .5 && !fresh(s)) { const b = s.b, x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, z = 3; if (x > G[0] - z && x < G[2] + z && y > G[1] - 1 && y < G[3] + 1 && b[2] - b[0] < (G[2] - G[0]) * .7 + 3) L.push(s); } });   // 글자의 끝 획이 조금 삐져나왔어도 같이
  if (was) L.push(was); return L;
}
/* ── 동그라미 치고 고르기 ── */
const loop = P => { const n = P.length; return n > 24 && hypot(P[0] - P[n - 3], P[1] - P[n - 2]) < K.lengthOf(P) * .2; };
function inside(pg, sh, P, not) { const v = []; for (let i = 0; i < P.length; i += 3) v.push(P[i], P[i + 1]); const b = K.bboxOf(P), g = pg.S.filter(q => q.t1 === 0 && q.sh === sh.id && q.k !== 'l' && q !== not && K.inLasso(q, v, b)); return HY.link ? HY.link.join(pg, g) : g; }

/* ── 레이저 ── 종이에 남지 않는다 */
let Z = [], za = 0; const LZ = { get on() { return Z.length; },
  down(x, y, i) { Z.push({ P: [x, y], i, up: 0 }); A().live(); }, move(x, y) { const z = Z[Z.length - 1]; if (z) z.P.push(x, y); A().live(); }, up() { const z = Z[Z.length - 1]; if (z) z.up = performance.now(); const f = () => { za = 0; Z = Z.filter(z => !z.up || performance.now() - z.up < 1400); A().live(); if (Z.length) za = requestAnimationFrame(f); }; if (!za) f(); },
  draw(g, mm) { const { V } = S(), t = performance.now(); for (const z of Z) { mm(g, z.i); const P = z.P, a = z.up ? max(0, 1 - max(0, t - z.up - 500) / 900) : 1, n = P.length; g.save(); g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(P[0], P[1]); for (let i = 2; i < n; i += 2) g.lineTo(P[i], P[i + 1]); if (n === 2) g.lineTo(P[0] + .01, P[1]); for (const [w, c, o] of [[13, '#FF3B2F', .22], [6, '#FF3B2F', .85], [2, '#fff', .95]]) { g.globalAlpha = a * o; g.strokeStyle = c; g.lineWidth = w / V.s; g.stroke(); } g.restore(); } } };

/* ── 자 ── 화면에 얹혀 있고, 눈금은 종이의 축척대로. 모서리에 대고 그으면 곧은 선이 된다 */
const RU = { on: false, x: 0, y: 0, a: 0, p: new Map() }, RH = 39; let rl = 520, r0 = null;
const toR = (x, y) => { const dx = x - RU.x, dy = y - RU.y, c = cos(RU.a), s = sin(RU.a); return [dx * c + dy * s, dy * c - dx * s]; }, toS = (u, v) => [RU.x + u * cos(RU.a) - v * sin(RU.a), RU.y + u * sin(RU.a) + v * cos(RU.a)];
const snapA = a => { const d = a * 180 / PI, q = round(d / 15) * 15; return (abs(d - q) < 1.8 ? q : d) * PI / 180; }, deg = () => { let d = -RU.a * 180 / PI; d = ((d % 180) + 180) % 180; return d > 179.95 ? 0 : d; };
function ruler(on) { const { cw, ch, T } = S(); RU.on = on === undefined ? !RU.on : on; RU.p.clear(); if (RU.on) { rl = min(cw * .74, 640); RU.x = cw / 2 + (T.left ? -30 : 30); RU.y = ch * .45; RU.a = 0; if (!['pen', 'hi'].includes(T.tool)) A().pick('pen'); if (!A().LS.get('told-ru', 0)) { A().LS.set('told-ru', 1); A().toast('손가락으로 옮기고 두 손가락으로 돌려요. 모서리에 대고 그으면 곧은 선이에요'); } } A().live(); A().tools(); }
/* 자를 잡았으면 참. 모서리 근처의 펜은 놓아준다 */
function rDown(e) {
  if (!RU.on) return false; const [u, v] = toR(e.offsetX, e.offsetY), t = e.pointerType === 'touch', big = max(e.width || 0, e.height || 0) > 70; if (abs(u) > rl / 2 + 6 || abs(v) > RH + (t ? 6 : 0)) { return t && RU.p.size === 1 ? grab(e) : false; } if (t && big) return true; if (!t && edge(e.offsetX, e.offsetY)) return false; return grab(e);
}
function grab(e) { RU.p.set(e.pointerId, { x: e.offsetX, y: e.offsetY, x0: e.offsetX, y0: e.offsetY, u: toR(e.offsetX, e.offsetY)[0], t: now() }); hold(); return true; }
const hold = () => { const q = [...RU.p.values()]; r0 = { x: RU.x, y: RU.y, a: RU.a, q: q.map(p => [p.x, p.y]) }; };
function rMove(e) {
  const p = RU.p.get(e.pointerId); if (!p) return false; p.x = e.offsetX; p.y = e.offsetY; const q = [...RU.p.values()], b = r0.q;
  if (q.length > 1) { const a0 = atan2(b[1][1] - b[0][1], b[1][0] - b[0][0]), a1 = atan2(q[1].y - q[0].y, q[1].x - q[0].x), na = snapA(r0.a + a1 - a0), d = na - r0.a, cx = (b[0][0] + b[1][0]) / 2, cy = (b[0][1] + b[1][1]) / 2, nx = (q[0].x + q[1].x) / 2, ny = (q[0].y + q[1].y) / 2, dx = r0.x - cx, dy = r0.y - cy; RU.a = na; RU.x = nx + dx * cos(d) - dy * sin(d); RU.y = ny + dx * sin(d) + dy * cos(d); }
  else if (p.u > rl / 2 - 52) { const [ox, oy] = [r0.x - cos(r0.a) * rl / 2, r0.y - sin(r0.a) * rl / 2], na = snapA(r0.a + atan2(p.y - oy, p.x - ox) - atan2(p.y0 - oy, p.x0 - ox)); RU.a = na; RU.x = ox + cos(na) * rl / 2; RU.y = oy + sin(na) * rl / 2; }
  else { const { cw, ch } = S(); RU.x = max(0, min(cw, r0.x + p.x - b[0][0])); RU.y = max(0, min(ch, r0.y + p.y - b[0][1])); }
  A().live(); return true;
}
function rUp(e) { const p = RU.p.get(e.pointerId); if (!p) return false; RU.p.delete(e.pointerId); hold(); if (now() - p.t < 300 && hypot(p.x - p.x0, p.y - p.y0) < 8 && !RU.p.size) { if (p.u < -rl / 2 + 44) ruler(false); else if (abs(p.u) < 46) { RU.a = (floor(RU.a * 180 / PI / 45 + .001) - 1) * 45 * PI / 180; A().live(); } } return true; }
/* 화면의 한 점이 자 모서리에 닿나 */
function edge(x, y) { if (!RU.on) return 0; const [u, v] = toR(x, y); return abs(u) < rl / 2 + 10 && abs(abs(v) - RH) < 15 ? v < 0 ? -1 : 1 : 0; }
const along = (x, y, k) => toS(max(-rl / 2, min(rl / 2, toR(x, y)[0])), RH * k);
function rDraw(g, dpr) {
  if (!RU.on) return; const { V, pg } = S(), dk = matchMedia('(prefers-color-scheme:dark)').matches; g.save(); g.setTransform(dpr, 0, 0, dpr, RU.x * dpr, RU.y * dpr); g.rotate(RU.a); const L = rl / 2, k = pg.scale || 0;
  g.fillStyle = dk ? 'rgba(58,62,67,.9)' : 'rgba(250,250,247,.9)'; g.strokeStyle = dk ? '#A9AEB3' : '#17181A'; g.lineWidth = 1.2; g.beginPath(); g.rect(-L, -RH, rl, RH * 2); g.fill(); g.stroke(); const ink = dk ? '#EDEEEC' : '#17181A'; g.fillStyle = ink; g.strokeStyle = ink;
  const unit = k ? k : 1, per = V.s / unit;                             // 실제 1mm 가 화면 몇 px 인가
  let big = 10; for (const b of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000]) if ((big = b) * per >= 54) break; const n = [5, 10].find(n => big / n * per < 11) || 10, st = big / n, x0 = -L + 48; g.font = `600 12px ${HY.view.FONT}`; g.textAlign = 'center'; g.lineWidth = 1;
  g.beginPath(); for (let i = 0; x0 + i * st * per < L - 8 && i < 400; i++) { const x = x0 + i * st * per, h = i % n ? i % (n / 2) ? 6 : 9 : 14; g.moveTo(x, -RH); g.lineTo(x, -RH + h); g.moveTo(x, RH); g.lineTo(x, RH - h); if (i % n === 0) { const v = i * st, t = k ? v >= 1000 || big >= 1000 ? +(v / 1000).toFixed(2) + '' : +(v / 1000).toFixed(3) + '' : +(v / 10).toFixed(2) + ''; if (x < L - 62) { g.fillText(t, x, -RH + 26); } } } g.stroke();
  g.font = `700 15px ${HY.view.FONT}`; g.fillText(`${round(deg() * 10) / 10}°`, 0, 14); g.font = `500 12px ${HY.view.FONT}`; g.textAlign = 'left'; g.globalAlpha = .75; g.fillText(k ? `m, 1:${k}` : 'cm', 32, 13); g.globalAlpha = 1;
  g.lineWidth = 1.7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-L + 15, -6); g.lineTo(-L + 27, 6); g.moveTo(-L + 27, -6); g.lineTo(-L + 15, 6); g.stroke(); g.beginPath(); g.arc(L - 26, 0, 8, -2.4, 1.5); g.stroke(); g.beginPath(); g.moveTo(L - 33.500, -9); g.lineTo(L - 32, -4.500); g.lineTo(L - 27.500, -6); g.stroke(); g.restore();
}

/* ── 복사해 두었다가 아무 노트에나 붙이기 ── */
let CL = null; const strip = L => L.filter(s => s.k !== 'l' && !s._hide);
const fileOf = L => { const F = {}; for (const s of L) if (s.k === 'i') for (const st of M.D.stacks) if (st.files && st.files[s.g]) { F[s.g] = { ...st.files[s.g] }; break; } return F; }, uni = L => L.reduce((b, s) => b ? K.uni(b, s.b) : s.b.slice(), null);
function copy(L, cut) { L = strip(L); if (!L.length) return; CL = { S: L.map(M.packS), F: fileOf(L), n: L.length, sc: S().pg.scale }; chip(); if (HY.two) HY.two.clip(CL); if (!A().LS.get('told-cp', 0)) { A().LS.set('told-cp', 1); A().toast(cut ? '잘라 뒀어요. 다른 쪽이나 다른 노트에서 붙이기를 누르세요' : '복사했어요. 다른 쪽이나 다른 노트에서 붙이기를 누르세요'); } }
function chip() { let X = $('clip'); const on = CL && $('desk').hidden && !S().cut && !S().st.lk; if (!on) { X && X.remove(); return; } if (!X) { X = el('div', { id: 'clip', role: 'toolbar', 'aria-label': '복사한 것' }); $('app').append(X); } X.replaceChildren(el('button', { on: { click: () => paste() } }, '붙이기'), el('button', { cls: 'xx', 'aria-label': '복사한 것 치우기', html: '<svg viewBox="0 0 16 16"><path d="m4 4 8 8M12 4l-8 8"/></svg>', on: { click: () => { CL = null; chip(); if (HY.two) HY.two.clip(null); } } })); }
/* 획 묶음을 지금 쪽에 놓는다. z 는 크기, at 은 가운데 자리 */
function put(L, F, z = 1, at) {
  const a = A(), { st, pg } = S(); if (S().cut) a.setCut(null); const sh = a.act() || (a.newSheet('white', true), a.act()), b = uni(L), w = (b[2] - b[0]) * z, h = (b[3] - b[1]) * z, v = HY.stick.seen(), c = at || [(v[0] + v[2]) / 2, (v[1] + v[3]) / 2], x = w > pg.w ? 0 : max(1, min(pg.w - w - 1, c[0] - w / 2)), y = h > pg.h ? 0 : max(1, min(pg.h - h - 1, c[1] - h / 2)), t = now();
  const N = L.map((s, i) => M.mkStroke({ sh: sh.id, k: s.k, c: s.c, w: s.k === 't' ? s.w * z : s.w, g: s.g, f: s.f, du: s.du, t0: t + i, P: s.P.map((v, j) => j % 3 === 0 ? (v - b[0]) * z + x : j % 3 === 1 ? (v - b[1]) * z + y : v) }));
  if (F) for (const k in F) if (!(st.files = st.files || {})[k]) st.files[k] = { ...F[k] }; a.push(M.edit(pg, N, [])); M.touchStack(st); if (F && Object.keys(F).length) a.later([pg]); a.refresh(); a.hold(N); return N;
}
function paste(at) { if (!CL || !$('desk').hidden || S().st.lk) return false; put(CL.S.map(M.openS), CL.F, 1, at); return true; }

/* ── 그림으로 ── 종이에 보이는 그대로 오려 낸다 */
async function crop(b) { const { pg } = S(), p = 1.5, B = [max(0, b[0] - p), max(0, b[1] - p), min(pg.w, b[2] + p), min(pg.h, b[3] + p)], w = B[2] - B[0], h = B[3] - B[1], z = min(12, 2400 / max(w, h), 7000 / max(pg.w, pg.h)), c = await HY.view.pageShot(pg, max(pg.w, pg.h) * z), k = c.width / pg.w, o = document.createElement('canvas'); o.width = round(w * k); o.height = round(h * k); o.getContext('2d').drawImage(c, B[0] * k, B[1] * k, w * k, h * k, 0, 0, o.width, o.height); c.width = c.height = 0; const blob = await new Promise(r => o.toBlob(r, 'image/png')); o.width = o.height = 0; return { blob, B }; }
async function asPic(b) { const go = crop(b).then(r => r.blob); try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': go })]); A().toast('그림으로 복사했어요. 카톡이나 다른 앱에 붙여 넣으세요', '파일로 받기', async () => A().out.save('오린 그림.png', await go)); } catch (e) { A().out.save('오린 그림.png', await go); } }
async function clipPic(b) { const { blob, B } = await crop(b), k = M.uid(); await M.kv.put('im:' + k, blob); HY.view.img.delete(k); HY.stick.load(k); const s = M.mkStroke({ sh: 'x', k: 'i', c: '#8A8C87', w: 0, g: k, P: HY.stick.quad(B[0], B[1], B[2], B[3]) }); CL = { S: [M.packS(s)], F: { [k]: { name: '오린 그림', size: blob.size, im: 1 } }, n: 1 }; chip(); if (HY.two) HY.two.clip(CL); A().toast('오려 뒀어요. 붙이고 싶은 종이에서 붙이기를 누르세요'); }
/* 아무것도 안 잡힌 올가미: 인쇄된 글과 그림은 오려 낼 수 있다 */
function empty(b) { if (b[2] - b[0] < 8 || b[3] - b[1] < 5) return; const { V, pi } = S(), [x, y] = A().P2S(b[0], b[3]), li = (t, sm, f) => el('button', { cls: 'li', on: { click: () => { A().hidePop(); f(); } } }, t, el('small', {}, sm)); void V; void pi; A().pop({ closest: () => null, getBoundingClientRect: () => { const r = $('c1').getBoundingClientRect(); return { left: r.left + x, right: r.left + x + 200, top: r.top + y - 20, bottom: r.top + y }; } }, [el('h2', {}, '이 자리 오리기'), li('오려서 다른 종이에 붙이기', '그림으로', () => clipPic(b)), li('그림으로 복사', '카톡, 다른 앱', () => asPic(b))]); }

/* ── 자주 쓰는 것 ── 노트 한 권이다. 한 쪽에 하나씩 들어 있어서 다른 기기에도 있고, 친구에게 통째로 보낼 수도 있다 */
const PID = 'parts', book = () => { const s = M.D.stacks.find(s => s.id === PID); return s && !s.gone ? s : null; };
function keepIt(L) {
  L = strip(L).filter(s => s.k !== 'm'); if (!L.length) return; const { pg } = S(), b = uni(L), m = 4, F = fileOf(L), t = now(); let st = M.D.stacks.find(s => s.id === PID); const fresh = !st || st.gone;
  const p = M.mkPage({ kind: 'plain', w: max(20, round(b[2] - b[0] + 2 * m)), h: max(20, round(b[3] - b[1] + 2 * m)), scale: pg.scale || 0, sheets: [M.mkSheet({ name: '첫 장', type: 'direct', a: 0, z: 1 })] }); p.S = L.map((s, i) => M.mkStroke({ sh: p.sheets[0].id, k: s.k, c: s.c, w: s.w, g: s.g, f: s.f, du: s.du, t0: t + i, P: s.P.map((v, j) => j % 3 === 0 ? v - b[0] + m : j % 3 === 1 ? v - b[1] + m : v) }));
  if (!st) { st = M.mkStack({ id: PID, title: '자주 쓰는 것', pages: [p], m: t }); M.D.stacks.push(st); } else { if (st.gone) { st.gone = 0; for (const q of st.pages) { q.gone = t; q.gm = max(t, (q.gm || 0) + 1); } } p.ord = -t; st.pages.push(p); } p.om = t; Object.assign(st.files = st.files || {}, F); M.arrange(st); M.touchPage(p); M.touchStack(st); A().later([p]);
  A().toast(fresh ? '자주 쓰는 것에 넣었어요. 더 꺼내기에서 꺼내 붙여요' : '자주 쓰는 것에 넣었어요', '무르기', () => { p.gone = now(); p.gm = max(now(), (p.gm || 0) + 1); if (st.pages.filter(q => !q.gone).length < 1) st.gone = now(); M.arrange(st); M.touchStack(st); });
}
/* 실제 크기 가구와 기호. 숫자는 mm: l 선, r 네모, c 원(x y 반지름), a 호(x y 반지름 시작 끝, 도), p 꺾은선 */
const FUR = [
  ['문 900', 'l0,0,0,900 l0,900,40,900 l40,900,40,0 a0,0,900,0,90'], ['쌍여닫이 1800', 'p0,0,0,900,40,900,40,0 p1800,0,1800,900,1760,900,1760,0 a0,0,900,0,90 a1800,0,900,90,180'], ['미닫이 1800', 'r0,0,940,45 r860,55,940,45'],
  ['침대 1100', 'r0,0,1100,2000 r150,80,800,380 l0,600,1100,600 l0,760,1100,600'], ['침대 1500', 'r0,0,1500,2000 r90,80,620,380 r790,80,620,380 l0,600,1500,600 l0,780,1500,600'], ['책상 1200', 'r0,0,1200,600 r390,700,420,420 l390,1050,810,1050'], ['식탁 4인', 'r0,450,1200,800 r130,0,400,400 r670,0,400,400 r130,1300,400,400 r670,1300,400,400'],
  ['소파 2100', 'r0,0,2100,850 r180,220,870,630 r1050,220,870,630'], ['변기', 'r0,0,380,180 e190,430,180,250 e190,440,125,180'], ['세면대', 'r0,0,550,450 e275,245,200,140 c275,70,22'], ['싱크 1800', 'r0,0,1800,600 r120,90,700,420 c470,300,30 c1230,180,100 c1550,180,100 c1230,420,100 c1550,420,100'],
  ['승용차', 'p130,350,300,60,900,0,900,0,1500,60,1670,350,1720,1400,1720,3700,1640,4500,1350,4680,450,4680,160,4500,80,3700,80,1400,130,350 p250,1500,420,1250,1380,1250,1550,1500,1400,1900,400,1900,250,1500 p340,3500,460,3850,1340,3850,1460,3500 l400,1900,340,3500 l1400,1900,1460,3500'], ['사람', 'e300,150,300,140 c300,150,95'], ['나무 4000', 'c2000,2000,2000 c2000,2000,90 l2000,2000,3700,2900 l2000,2000,2300,150 l2000,2000,400,2900 l2000,2000,350,1200 l2000,2000,2700,3750 l2000,2000,3600,950'],
  ['계단 1200', 'r0,0,1200,2800 l0,280,1200,280 l0,560,1200,560 l0,840,1200,840 l0,1120,1200,1120 l0,1400,1200,1400 l0,1680,1200,1680 l0,1960,1200,1960 l0,2240,1200,2240 l0,2520,1200,2520 l600,2700,600,200 p500,420,600,200,700,420'], ['휠체어 1500', 'c750,750,750']];
const sym = [['방위', 'c9,11,8 p9,1,13,18,9,14.5,5,18,9,1'], ['화살표', 'l0,4,26,4 p21,0.8,26,4,21,7.2'], ['중심선 표', 'c6,6,6 l12,6,26,6'], ['단면 표', 'c7,7,7 l0,7,14,7 p14,7,20,7 p17,4.4,20,7,17,9.6']];
function strokes(d, z) {
  const O = [], w = .25, add = (P, g) => O.push(M.mkStroke({ sh: 'x', w, g, P: P.flatMap(([x, y]) => [x * z, y * z, .5]) })), arc = (x, y, a, b, s, e) => { const n = max(8, round((e - s) / 9)), P = []; for (let i = 0; i <= n; i++) { const t = (s + (e - s) * i / n) * PI / 180; P.push([x + a * cos(t), y + b * sin(t)]); } return P; };
  for (const q of d.split(' ')) { const k = q[0], v = q.slice(1).split(',').map(Number); if (k === 'l') add([[v[0], v[1]], [v[2], v[3]]], 'L'); if (k === 'r') add([[v[0], v[1]], [v[0] + v[2], v[1]], [v[0] + v[2], v[1] + v[3]], [v[0], v[1] + v[3]]], 'R'); if (k === 'c') add(arc(v[0], v[1], v[2], v[2], 0, 351), 'E'); if (k === 'e') add(arc(v[0], v[1], v[2], v[3], 0, 351), 'E'); if (k === 'a') add(arc(v[0], v[1], v[2], v[2], v[3], v[4]), 'A'); if (k === 'p') for (let i = 0; i + 3 < v.length; i += 2) if (v[i] !== v[i + 2] || v[i + 1] !== v[i + 3]) add([[v[i], v[i + 1]], [v[i + 2], v[i + 3]]], 'L'); }
  return O;
}
let tab = 0;
function shelf(a) {
  const { pg } = S(), st = book(), my = st ? st.pages.filter(p => p.S.some(s => s.t1 === 0)) : [], sc = pg.scale, G = el('div', { cls: 'shelf' }); if (!my.length && !shelf.t) tab = 1;
  const cell = (n, draw, f) => { const c = el('canvas', { width: 136, height: 104 }), g = c.getContext('2d'); draw(g); G.append(el('button', { 'aria-label': n, on: { click: () => { A().hidePop(); f(); } } }, c, n && el('small', {}, n))); }, fit = (g, L) => { const b = uni(L), k = min(120 / (b[2] - b[0] || 1), 88 / (b[3] - b[1] || 1)); g.translate(68 - (b[0] + b[2]) / 2 * k, 52 - (b[1] + b[3]) / 2 * k); g.scale(k, k); for (const s of L) K.drawStroke(g, { ...s, w: s.k === 'p' && s.g ? 1.7 / k : s.w, path: null }); };
  if (!tab) my.slice(0, 60).forEach(p => { const L = p.S.filter(s => s.t1 === 0), z = p.scale && sc ? p.scale / sc : 1; cell('', g => fit(g, L), () => put(L, st.files, z)); });
  else { const N = sc || 100; for (const [n, d] of FUR) cell(n, g => fit(g, strokes(d, .01)), () => { put(strokes(d, 1 / N)); if (!sc) A().toast('축척이 없는 종이라 1:100으로 놓았어요', '축척 정하기', () => $('cScale').click()); }); for (const [n, d] of sym) cell(n, g => fit(g, strokes(d, 1)), () => put(strokes(d, 1))); }
  A().pop(a, [el('h2', {}, '자주 쓰는 것'), el('div', { cls: 'seg' }, ['내가 넣은 것', '실제 크기 가구'].map((n, i) => el('button', { cls: tab === i ? 'on' : '', on: { click: () => { tab = i; shelf.t = 1; shelf(a); } } }, n))), tab || my.length ? G : el('p', {}, '올가미로 두르고 더 보기에서 자주 쓰는 것에 넣기를 누르세요. 다른 노트에서도 꺼내 써요.'), tab ? el('p', {}, sc ? `1:${sc}에 맞는 크기로 놓여요` : '축척을 정한 종이에서는 그 크기로 놓여요') : my.length ? el('button', { cls: 'li', on: { click: () => { A().hidePop(); A().openStack(st); } } }, '노트로 펴서 정리', el('small', {}, `${my.length}개`)) : null]);
}

/* ── 화면 넓게 ── 도구를 모두 숨긴다. 발표하거나 읽을 때 */
function wide(on) { document.body.classList.toggle('wide', on); let b = $('unwide'); if (on && !b) $('app').append(el('button', { id: 'unwide', on: { click: () => wide(false) } }, '도구 보이기')); if (!on) { b && b.remove(); if (S().T.tool === 'lz') A().pick('pen'); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); } else if (document.documentElement.requestFullscreen && matchMedia('(pointer:fine)').matches) document.documentElement.requestFullscreen().catch(() => { }); requestAnimationFrame(() => { A().glide(A().fitView()); A().paint(); }); }

/* ── 확대해서 이어 쓰기 ── 크게 보고 쓰다가 오른쪽 끝에 닿으면 종이가 따라온다. 줄 끝이면 다음 줄 처음으로 */
let ft = 0, fx = null;
function follow(s) {
  const { T, V, pg, cw } = S(); clearTimeout(ft); if (!T.fol || s.k !== 'p' || s.g || V.s < A().fitView().s * 1.5) { fx = null; return; } const h = s.b[3] - s.b[1], a = A().area(), l = a.l, r = cw - a.r; if (h > 16 || s.b[2] - s.b[0] > 40) return; if (!fx || fx.pg !== pg || abs(fx.y - s.b[1]) > 14 || s.b[0] < fx.x - 2) fx = { pg, x: s.b[0], y: s.b[1], b: s.b[3] }; else { fx.y = min(fx.y, s.b[1]); fx.b = max(fx.b, s.b[3]); }
  const [sx] = A().P2S(s.b[2], 0); if (sx < l + (r - l) * .78) return;
  ft = setTimeout(() => { const q = S(); if (q.mode || q.pg !== pg || q.sel) return; const end = s.b[2] > pg.w - 16, R = HY.paper.row(pg, (fx.y + fx.b) / 2, HY.book.is(pg._st)), pitch = R ? R[1] - R[0] : max(8, (fx.b - fx.y) * 1.6); if (!end) return A().glide({ ...q.V, x: l + (r - l) * .2 - (s.b[2] + A().left(q.pi)) * q.V.s }, 300); const x = fx.x; fx = null; A().glide({ s: q.V.s, x: l + (r - l) * .06 - (x + A().left(q.pi)) * q.V.s, y: q.V.y - pitch * q.V.s }, 380); }, 520);
}

HY.hand = { zig, rubbed, loop, inside, LZ, RU, ruler, rDown, rMove, rUp, edge, along, rDraw, copy, paste, chip, put, asPic, clipPic, empty, keepIt, shelf, wide, follow, PID, FUR, strokes, get clip() { return CL; }, set clip(v) { CL = v; chip(); }, take(v) { CL = v; chip(); } };
})();
