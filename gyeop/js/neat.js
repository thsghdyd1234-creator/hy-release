/* neat.js — 글씨 다듬기
   글자를 읽어 다른 글꼴로 바꾸지 않는다. 쓴 사람의 획을 그대로 두고 조금만 옮긴다.
   획: 거의 곧은 것은 곧게, 거의 가로세로인 것은 가로세로로, 거의 닫힌 동그라미는 둥글게
   글자: 줄에서 뜨거나 내려간 것, 유난히 크거나 작은 것, 들쭉날쭉한 사이를 가운데로 당긴다
   그림이나 밑줄로 보이는 것은 건드리지 않는다 */
(function () {
'use strict';
const HY = window.HY, K = HY.ink, { hypot, abs, min, max, PI, atan2, cos, sin, round } = Math;
const med = a => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n ? (b[(n - 1) >> 1] + b[n >> 1]) / 2 : 0; };
const mixA = d => { while (d > PI / 2) d -= PI; while (d < -PI / 2) d += PI; return d; };
const box = P => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < P.length; i += 3) { a = min(a, P[i]); b = min(b, P[i + 1]); c = max(c, P[i]); d = max(d, P[i + 1]); } return [a, b, c, d]; };

/* 글씨로 볼 획인가 */
const isInk = s => s.k === 'p' && !s.g && !HY.ink.put(s) && s.P.length >= 3 && (b => b[3] - b[1] < 14 && b[2] - b[0] < 16)(box(s.P));

/* 줄로 나누기: 쓴 차례대로 보며, 같은 높이에서 이어지면 같은 줄 */
function rows(ss) {
  const R = [];
  for (const s of ss.slice().sort((a, b) => a.t0 - b.t0)) {
    const b = box(s.P), y = (b[1] + b[3]) / 2; let best = null, bd = 1e9;
    for (const r of R) { const H = max(r.h, 2.4), d = abs(y - r.y); if (d < H * .8 && b[0] < r.b[2] + H * 3.2 && b[2] > r.b[0] - H * 3.2 && d < bd) { bd = d; best = r; } }
    if (!best) { R.push({ L: [s], b, y, h: b[3] - b[1] }); continue; }
    best.L.push(s); best.b = K.uni(best.b, b);
    /* 줄의 높이와 가운데는 최근 여섯 획으로: 조금씩 기울어 가는 줄도 따라간다 */
    const t = best.L.slice(-6).map(q => box(q.P)), u = t.reduce(K.uni); best.h = min(u[3] - u[1], 14); best.y = (u[1] + u[3]) / 2;
  }
  return R;
}
/* 글자로 나누기: 가로로 겹치거나 바짝 붙은 획끼리 */
function letters(L, H) {
  const G = L.map(s => ({ ss: [s], b: box(s.P) })).sort((a, b) => a.b[0] - b.b[0]);
  for (;;) {
    let bi = -1, bv = 1e9;
    for (let i = 0; i + 1 < G.length; i++) { const a = G[i].b, b = G[i + 1].b, g = b[0] - a[2], w = max(a[2], b[2]) - a[0]; if (g < H * .16 && (w < H * 1.18 || g < -min(a[2] - a[0], b[2] - b[0]) * .6) && g < bv) { bv = g; bi = i; } }
    if (bi < 0) break; const a = G[bi], b = G.splice(bi + 1, 1)[0]; a.ss.push(...b.ss); a.b = K.uni(a.b, b.b);
  }
  return G;
}

/* 획 하나 다듬기 */
function line(P0, a) {
  const n = P0.length / 3; if (n < 2) return P0; const P = P0.slice(), b = box(P), D = hypot(b[2] - b[0], b[3] - b[1]); if (D < .5) return P;
  const X = i => P0[i * 3], Y = i => P0[i * 3 + 1], len = K.lengthOf(P0), gap = hypot(X(n - 1) - X(0), Y(n - 1) - Y(0));
  /* 꺾인 곳 찾기 */
  const keep = [0, n - 1], tol = D * .085, st = [[0, n - 1]];
  while (st.length) { const [i, j] = st.pop(); if (j <= i + 1) continue; const dx = X(j) - X(i), dy = Y(j) - Y(i), l = hypot(dx, dy); let bi = -1, bd = tol; for (let k = i + 1; k < j; k++) { const d = l > 1e-6 ? abs((X(k) - X(i)) * dy - (Y(k) - Y(i)) * dx) / l : hypot(X(k) - X(i), Y(k) - Y(i)); if (d > bd) { bd = d; bi = k; } } if (bi > 0) { keep.push(bi); st.push([i, bi], [bi, j]); } }
  keep.sort((p, q) => p - q); const m = keep.length - 1;
  /* 토막마다: 얼마나 곧은가, 얼마나 가로세로인가 */
  const E = []; let str = 0;
  for (let e = 0; e < m; e++) {
    const i = keep[e], j = keep[e + 1], dx = X(j) - X(i), dy = Y(j) - Y(i), l = hypot(dx, dy) || 1e-6; let sag = 0; for (let k = i + 1; k < j; k++) sag = max(sag, abs((X(k) - X(i)) * dy - (Y(k) - Y(i)) * dx) / l);
    const ok = l > D * .32 && sag < l * .1; if (ok) str += l; const h = mixA(atan2(dy, dx)), v = mixA(atan2(dy, dx) - PI / 2), d = abs(h) < abs(v) ? h : v, lim = abs(h) < abs(v) ? .3 : .26, f = ok && abs(d) < lim ? min(1, (lim - abs(d)) / (lim * .45)) : 0;
    E.push({ i, j, dx, dy, l, ok, turn: -d * f * a });
  }
  /* 동그라미: 곧은 토막이 거의 없고 처음과 끝이 가깝다 */
  if (str < len * .5 && len > D * 1.7 && gap < D * .42) {
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, rx = (b[2] - b[0]) / 2, ry = (b[3] - b[1]) / 2, r = (rx + ry) / 2; if (min(rx, ry) < max(rx, ry) * .4) return P;
    const ex = rx + (r - rx) * a * .5, ey = ry + (r - ry) * a * .5; let s = 0;
    for (let k = 0; k < n; k++) { if (k) s += hypot(X(k) - X(k - 1), Y(k) - Y(k - 1)); const t = s / len - .5, x = X(k) - (X(n - 1) - X(0)) * t * a, y = Y(k) - (Y(n - 1) - Y(0)) * t * a, q = atan2((y - cy) / ry, (x - cx) / rx); P[k * 3] = x + (cx + ex * cos(q) - x) * a * .6; P[k * 3 + 1] = y + (cy + ey * sin(q) - y) * a * .6; }
    return P;
  }
  /* 토막을 돌려 다시 잇고, 토막 안의 떨림은 줄인다 */
  let x = 0, y = 0; const V = [[0, 0]]; for (const e of E) { const c = cos(e.turn), s = sin(e.turn); x += e.dx * c - e.dy * s; y += e.dx * s + e.dy * c; V.push([x, y]); }
  if (gap < D * .2 && m > 2) V.forEach((v, k) => { const t = k / m; v[0] -= (x - (X(n - 1) - X(0))) * t; v[1] -= (y - (Y(n - 1) - Y(0))) * t; });   // ㅁ처럼 닫힌 것은 벌어지지 않게
  E.forEach((e, q) => { const [ax, ay] = V[q], [bx, by] = V[q + 1], ux = e.dx / e.l, uy = e.dy / e.l, wx = bx - ax, wy = by - ay, wl = hypot(wx, wy) || 1e-6, k_ = e.ok ? 1 - a * .75 : 1; for (let k = e.i; k <= e.j; k++) { const px = X(k) - X(e.i), py = Y(k) - Y(e.i), u = (px * ux + py * uy) / e.l, v = (py * ux - px * uy) * k_; P[k * 3] = ax + wx * u - wy / wl * v; P[k * 3 + 1] = ay + wy * u + wx / wl * v; } });
  const c = box(P), ox = (b[0] + b[2] - c[0] - c[2]) / 2, oy = (b[1] + b[3] - c[1] - c[3]) / 2; for (let k = 0; k < n; k++) { P[k * 3] += ox; P[k * 3 + 1] += oy; } return P;
}

/* 줄의 흐름: 튀는 글자에 끌려가지 않게 짝마다 잰 기울기의 가운뎃값 */
function flow(Q) { const S = []; for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) { const d = Q[j][0] - Q[i][0]; if (d > 2) S.push((Q[j][1] - Q[i][1]) / d); } const m = Q.length > 3 ? med(S) : 0; return { m, c: med(Q.map(q => q[1] - m * q[0])) }; }

/* ss = 다듬을 획, by = 같은 줄에 먼저 써 둔 획(맞출 기준일 뿐 안 움직임), a = 세기 0~1. 돌려주는 것: Map(획 → 새 점) */
function tidy(ss, by, a) {
  const T = new Set(ss.filter(isInk)), out = new Map();
  for (const r of rows([...T, ...(by || []).filter(s => isInk(s) && !T.has(s))])) {
    const mine = r.L.filter(s => T.has(s)); if (!mine.length) continue;
    let H = med(letters(r.L, max(2, med(r.L.map(s => (b => max(b[2] - b[0], b[3] - b[1]))(box(s.P)))) * 1.5)).map(g => g.b[3] - g.b[1]).filter(h => h > 1)); if (!H || H > 13) continue;
    const G = letters(r.L, H), big = G.filter(g => g.b[3] - g.b[1] > H * .55); if (r.L.length < 3 || G.length < 2) { if (r.L.length < 2) continue; }
    H = med(big.map(g => g.b[3] - g.b[1])) || H;
    const f = flow(big.map(g => [(g.b[0] + g.b[2]) / 2, (g.b[1] + g.b[3]) / 2])), keepM = by && by.some(s => r.L.includes(s)), m1 = abs(f.m) < .2 && !keepM ? f.m * (1 - a) : f.m, mx = (r.b[0] + r.b[2]) / 2;
    const gaps = G.slice(1).map((g, i) => g.b[0] - G[i].b[2]), near = gaps.filter(g => g < H * .5), mg = med(near); let nx = null, run = [];
    const place = g => {
      const h = g.b[3] - g.b[1], cx = (g.b[0] + g.b[2]) / 2, cy = (g.b[1] + g.b[3]) / 2, base = f.m * cx + f.c, want = m1 * (cx - mx) + f.m * mx + f.c;
      const same = G.length > 1 && h > H * .55 && h < H * 1.7, k = same ? 1 + max(-.16, min(.16, (H / h - 1) * a * .7)) : 1, off = cy - base, dy = want - base - (same && abs(off) < H * .7 ? off * a * .8 : 0); return { g, k, cx, cy, dy, w: (g.b[2] - g.b[0]) * k };
    };
    const Z = G.map(place);
    /* 사이: 붙은 글자끼리만 고르게. 띄어 쓴 자리와 줄의 처음은 그대로 */
    let x = Z[0].cx - Z[0].w / 2; Z.forEach((z, i) => { if (i) { const g = gaps[i - 1]; if (near.length > 1 && g < H * .5) x += max(H * .02, g + (mg - g) * a * .5); else x = max(x + H * .1, z.cx - z.w / 2); if (g >= H * .5) x = z.cx - z.w / 2; } z.nx = x + z.w / 2; x += z.w; });
    for (const z of Z) { const lim = H * .3, dx = keepM ? 0 : max(-lim, min(lim, z.nx - z.cx)); for (const s of z.g.ss) { if (!T.has(s)) continue; const P = line(s.P, a); for (let i = 0; i < P.length; i += 3) { P[i] = (P[i] - z.cx) * z.k + z.cx + dx; P[i + 1] = (P[i + 1] - z.cy) * z.k + z.cy + z.dy; } out.set(s, P); } }
  }
  return out;
}
HY.neat = { tidy, isInk, rows, letters, line };
})();
