/* ink.js — 획(손으로 그은 선 하나)을 다루는 곳
   모양 만들기 · 줄여 담기 · 곧게 펴기 · 표식(□ ? ★) 알아보기
   길이 단위는 모두 종이 위 mm, 필압 p 는 0~1 */
(function () {
'use strict';
const HY = window.HY = window.HY || {};
const { hypot, abs, min, max, PI, atan2, round, floor, ceil } = Math;

/* ── 모양 ─────────────────────────────────────────── */
const rad = (w, p) => w / 2 * (0.5 + 1.1 * p);

function bboxOf(P, pad = 0) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1];
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
}

/* 가운데 줄 — 형광펜, 곧은 선, 내보내기용 */
function centerPath(P, smooth, closed, q = new Path2D()) {      // q 를 주면 거기에 적는다 (PDF로 내보낼 때)
  const n = P.length / 3;
  q.moveTo(P[0], P[1]);
  if (n === 1) { q.lineTo(P[0] + 0.01, P[1]); return q; }
  if (!smooth) { for (let i = 1; i < n; i++) q.lineTo(P[i * 3], P[i * 3 + 1]); }
  else {
    for (let i = 1; i < n - 1; i++) {
      const x = P[i * 3], y = P[i * 3 + 1];
      q.quadraticCurveTo(x, y, (x + P[i * 3 + 3]) / 2, (y + P[i * 3 + 4]) / 2);
    }
    q.lineTo(P[n * 3 - 3], P[n * 3 - 2]);
  }
  if (closed) q.closePath();
  return q;
}

/* 필압에 따라 굵기가 변하는 겉선.
   홱 꺾이거나 굵기보다 좁게 도는 데서는 겉선이 뒤집혀 속이 빈다. 그래서 거기서 토막을 내고, 토막마다 양 끝을 둥글게 막아 겹쳐 칠한다 */
function outlinePath(P, w, q = new Path2D()) {
  const n = P.length / 3;
  if (n === 1 || (n === 2 && hypot(P[3] - P[0], P[4] - P[1]) < 0.05)) {
    q.arc(P[0], P[1], rad(w, max(P[2], 0.35)), 0, PI * 2); return q;
  }
  let a = 0;
  for (let i = 1; i < n; i++) {
    let cut = i === n - 1;
    if (!cut) {
      const ax = P[i * 3] - P[i * 3 - 3], ay = P[i * 3 + 1] - P[i * 3 - 2], bx = P[i * 3 + 3] - P[i * 3], by = P[i * 3 + 4] - P[i * 3 + 1], A = hypot(ax, ay), B = hypot(bx, by);
      if (A && B) { const c = (ax * bx + ay * by) / (A * B); cut = c < 0.45 || Math.sqrt(max(0, (1 - c) / (1 + c))) * rad(w, P[i * 3 + 2]) > min(A, B) * .5; }
    }
    if (cut) { piece(P, w, a, i, q); a = i; }
  }
  return q;
}
function piece(P, w, i0, i1, q) {
  const X = [], n0 = i0 * 3; for (let i = n0; i <= i1 * 3; i += 3) { const m = X.length; if (!m || hypot(P[i] - X[m - 3], P[i + 1] - X[m - 2]) > 1e-4) X.push(P[i], P[i + 1], P[i + 2]); }
  const n = X.length / 3; if (n === 1) { const r = rad(w, X[2]); q.moveTo(X[0] + r, X[1]); q.arc(X[0], X[1], r, 0, PI * 2); return; }
  const L = new Float32Array(n * 2), R = new Float32Array(n * 2); let a0 = 0, a1 = 0;
  for (let i = 0; i < n; i++) {
    const x = X[i * 3], y = X[i * 3 + 1]; let tx = 0, ty = 0;
    if (i) { const ix = x - X[i * 3 - 3], iy = y - X[i * 3 - 2], l = hypot(ix, iy); tx += ix / l; ty += iy / l; }
    if (i < n - 1) { const ox = X[i * 3 + 3] - x, oy = X[i * 3 + 4] - y, l = hypot(ox, oy); tx += ox / l; ty += oy / l; }
    const l = hypot(tx, ty) || 1, r = rad(w, X[i * 3 + 2]); tx /= l; ty /= l;
    L[i * 2] = x + ty * r; L[i * 2 + 1] = y - tx * r; R[i * 2] = x - ty * r; R[i * 2 + 1] = y + tx * r;
    if (i === 0) a0 = atan2(-tx, ty); if (i === n - 1) a1 = atan2(-tx, ty);
  }
  const side = (A, i0, i1, st) => {
    for (let i = i0; i !== i1; i += st) { const j = i + st; q.quadraticCurveTo(A[i * 2], A[i * 2 + 1], (A[i * 2] + A[j * 2]) / 2, (A[i * 2 + 1] + A[j * 2 + 1]) / 2); }
    q.lineTo(A[i1 * 2], A[i1 * 2 + 1]);
  };
  q.moveTo(L[0], L[1]); side(L, 0, n - 1, 1);
  q.arc(X[n * 3 - 3], X[n * 3 - 2], rad(w, X[n * 3 - 1]), a1, a1 + PI);
  side(R, n - 1, 0, -1);
  q.arc(X[0], X[1], rad(w, X[2]), a0 + PI, a0 + PI * 2); q.closePath();
}

/* 형광펜이 지나갈 가운데 줄. 끝은 둥글게 칠하므로, 칠한 길이가 그은 길이와 같게 양 끝을 반 굵기씩 줄인다 */
function hiPath(P, w, q) {
  const len = lengthOf(P), c = min(w / 2, len * .49); let A = P.slice();
  for (let t = 0; t < 2; t++) {
    let left = c; while (A.length > 6) { const d = hypot(A[3] - A[0], A[4] - A[1]); if (d > left) break; left -= d; A.splice(0, 3); }
    const d = hypot(A[3] - A[0], A[4] - A[1]) || 1, u = min(.98, left / d); A[0] += (A[3] - A[0]) * u; A[1] += (A[4] - A[1]) * u;
    const B = []; for (let i = A.length - 3; i >= 0; i -= 3) B.push(A[i], A[i + 1], A[i + 2]); A = B;
  }
  return centerPath(A, true, false, q);
}

/* 획을 캔버스에 (좌표계는 이미 mm) */
/* 연필 가루: 종이 결에 걸린 듯 군데군데 비어 있다 */
const GR = new Map(); function grain(g, c) { let v = GR.get(c); if (!v) { const n = 128, k = document.createElement('canvas'); k.width = k.height = n; const q = k.getContext('2d'); q.fillStyle = c; q.fillRect(0, 0, n, n); const d = q.getImageData(0, 0, n, n); let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, b = Array.from({ length: n * n }, rnd); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const at = (i, j) => b[((y + j + n) % n) * n + (x + i + n) % n], m = (at(0, 0) * 2 + at(1, 0) + at(-1, 0) + at(0, 1) + at(0, -1)) / 6; d.data[(y * n + x) * 4 + 3] = m > .6 ? 70 : m > .5 ? 165 : 245; } q.putImageData(d, 0, 0); v = k; GR.set(c, k); } const p = g.createPattern(v, 'repeat'); p.setTransform(new DOMMatrix([.13, 0, 0, .13, 0, 0])); return p; }
function drawStroke(g, s, color, dark) {
  if (s.k === 'l') return; if (s.k === 'm' || s.k === 'i' || s.k === 't') return HY.stick.draw(g, s, dark);
  if (!s.path) s.path = s.k === 'h' && !s.g && s.P.length > 3 ? hiPath(s.P, s.w) : s.k === 'h' || s.g ? centerPath(s.P, s.g !== 'L' && s.g !== 'R', s.g === 'R' || s.g === 'E') : outlinePath(s.P, s.w);
  const c = color || (dark ? HY.paper.lift(s.c) : s.c);
  if (s.k === 'h') {
    g.save(); if (!dark) g.globalCompositeOperation = 'multiply'; g.globalAlpha *= dark ? .3 : .42;
    g.strokeStyle = c; g.lineWidth = s.w; g.lineCap = s.g ? 'butt' : 'round'; g.lineJoin = 'round'; g.stroke(s.path); g.restore();
  } else if (s.g) { g.strokeStyle = c; g.lineWidth = s.w; g.lineCap = g.lineJoin = 'round'; g.stroke(s.path); }
  else if (s.f === 'n') { g.save(); g.globalAlpha *= .82; g.fillStyle = grain(g, c); g.fill(s.path); g.restore(); }
  else { g.fillStyle = c; g.fill(s.path); }
}

/* 연필이 알려 주는 누름(0~1)을 굵기로. 보통 글씨는 .15~.35 로 들어와서 그대로 쓰면 가늘고 흐리다: 살살 써도 또렷하고, 눌러도 뭉개지지 않게 편다 */
const feel = p => 0.26 + 0.5 * Math.pow(max(0, min(1, p)), 0.62);

/* 떨림만 살짝 줄이기. 마지막 점은 건드리지 않아서 펜 끝이 늦지 않다.
   h: 화면 1.6px 이 종이에서 몇 mm 인가. 점이 촘촘한 데(천천히 쓴 곳)만 두 번 고르고, 성긴 데(빨리 그은 곳)는 모서리가 뭉개지지 않게 덜 고른다 */
function soften(P, h = 0.6) {
  const n = P.length / 3; if (n < 4) return P;
  let A = P;
  for (let t = 0; t < 3; t++) {
    const Q = A.slice();
    for (let i = 1; i < n - 1; i++) {
      const j = i * 3; Q[j + 2] = (A[j - 1] + A[j + 2] * 2 + A[j + 5]) / 4; if (t > 1) continue;
      const d = max(hypot(A[j] - A[j - 3], A[j + 1] - A[j - 2]), hypot(A[j + 3] - A[j], A[j + 4] - A[j + 1])), a = .25 * min(1, h * 1.5 / (d || 1));
      Q[j] = A[j] + (A[j - 3] + A[j + 3] - 2 * A[j]) * a; Q[j + 1] = A[j + 1] + (A[j - 2] + A[j + 4] - 2 * A[j + 1]) * a;
    }
    A = Q;
  }
  return A;
}
/* 쓰는 동안 보이는 모양과 떼고 나서 남는 모양은 이것 하나로 만든다. 둘이 다르면 떼는 순간 글씨가 바뀌어 보인다 */
/* 펜이 닿을 때와 떨어질 때는 제자리에서 잠깐 떨린다. 그 떨림이 점이나 갈고리로 남지 않게, 양 끝에서 e(mm) 안에 뭉친 점은 하나로 본다 */
function ends(P, e) {
  const n = P.length / 3; if (n < 3) return P;
  const D = (i, j) => hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1]);
  let far = 0, top = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < n; i++) { far = max(far, D(0, i)); top = max(top, P[i * 3 + 2]); x0 = min(x0, P[i * 3]); x1 = max(x1, P[i * 3]); y0 = min(y0, P[i * 3 + 1]); y1 = max(y1, P[i * 3 + 1]); }
  if (far <= e) return [P[0], P[1], top];   // 톡 찍은 점
  e = min(e, hypot(x1 - x0, y1 - y0) * .13);   // 작은 글자는 조금만 본다
  /* 한쪽 끝: 뭉친 점이 많으면(머물렀으면) 더 넓게 보고, 뻗어 나간 방향에 맞춰 끝점을 다시 놓는다 */
  const one = (o, st) => {
    let k = 1; while (k < n && D(o, o + st * k) <= e) k++;
    /* 떨고 있는 동안은 거의 매 점마다 방향이 홱홱 바뀐다. 작은 ㅇ이나 ㄱ은 바뀌어도 한두 번이다. 그 떨림이 끝나는 데까지만 본다 */
    let c = 0, w = 0, go = 0; for (let i = 1; i < n - 1 && go < e * 1.8 && D(o, o + st * i) <= e * 2.4; i++) {
      const p = (o + st * i) * 3, a = p - st * 3, b = p + st * 3, ax = P[p] - P[a], ay = P[p + 1] - P[a + 1], bx = P[b] - P[p], by = P[b + 1] - P[p + 1];
      if (ax * bx + ay * by < .35 * hypot(ax, ay) * hypot(bx, by)) { c++; go = 0; if (c > 2 && c > i * .4) w = i + 1; } else go += hypot(ax, ay);
    }
    k = max(k, w); const r = w ? e * 1.2 : e;
    if (k >= n) return null;
    const a = o + st * k, h = [P[o * 3], P[o * 3 + 1], min(P[o * 3 + 2], P[a * 3 + 2] * 1.05)]; if (!w) return [k, h];
    let m = k; while (m < n - 1 && D(a, o + st * m) < r * 1.6) m++; const b = o + st * m, dx = P[a * 3] - P[b * 3], dy = P[a * 3 + 1] - P[b * 3 + 1], l = hypot(dx, dy); if (l < r * .5) return [k, h];
    const hx = h[0] - P[a * 3], hy = h[1] - P[a * 3 + 1], u = (hx * dx + hy * dy) / l; if (u > 0) { h[0] = P[a * 3] + dx / l * u; h[1] = P[a * 3 + 1] + dy / l * u; } else { h[0] = P[a * 3]; h[1] = P[a * 3 + 1]; } return [k, h];
  };
  const A = one(0, 1), B = one(n - 1, -1);
  const a = A ? A[0] : 1, b = n - 1 - (B ? B[0] : 1), h = A ? A[1] : P.slice(0, 3), t = B ? B[1] : P.slice(-3); return a <= b ? h.concat(P.slice(a * 3, (b + 1) * 3), t) : h.concat(t);
}
const settle = (P, h, w) => simplify(soften(ends(P, min(.75, h * (w ? 1.8 : 1.25))), h), 0.018, 0.035);   // h: 화면 1.6점이 몇 mm인지, w: 형광펜인지

/* 지우개가 지나간 토막 (a→b, 반지름 r) 에 닿은 데만 덜어 낸다. 안 닿았으면 null, 닿았으면 남은 조각들 */
function rubOut(P, ax, ay, bx, by, r) {
  const n = P.length / 3, x0 = min(ax, bx) - r, x1 = max(ax, bx) + r, y0 = min(ay, by) - r, y1 = max(ay, by) + r, D = (x, y) => segDist(x, y, ax, ay, bx, by) - r;
  if (n === 1) return D(P[0], P[1]) <= 0 ? [] : null;
  const out = []; let c = [P[0], P[1], P[2]], hit = false; if (D(P[0], P[1]) <= 0) c = null;
  for (let i = 3; i < P.length; i += 3) {
    const px = P[i - 3], py = P[i - 2], pp = P[i - 1], dx = P[i] - px, dy = P[i + 1] - py, dp = P[i + 2] - pp, at = u => [px + dx * u, py + dy * u, pp + dp * u];
    if (max(px, P[i]) < x0 || min(px, P[i]) > x1 || max(py, P[i + 1]) < y0 || min(py, P[i + 1]) > y1) { if (!c) c = at(0); c.push(P[i], P[i + 1], P[i + 2]); continue; }
    const f = u => D(px + dx * u, py + dy * u); let lo = 0, hi = 1;          // 거리는 볼록해서 닿는 구간은 하나뿐이다
    for (let k = 0; k < 26; k++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (f(a) < f(b)) hi = b; else lo = a; }
    let m = (lo + hi) / 2; if (f(0) < f(m)) m = 0; if (f(1) < f(m)) m = 1;
    if (f(m) > 0) { if (!c) c = at(0); c.push(P[i], P[i + 1], P[i + 2]); continue; }
    hit = true; let u0 = 0, u1 = 1;
    if (f(0) > 0) { let a = 0, b = m; for (let k = 0; k < 18; k++) { const q = (a + b) / 2; if (f(q) > 0) a = q; else b = q; } u0 = a; }
    if (f(1) > 0) { let a = m, b = 1; for (let k = 0; k < 18; k++) { const q = (a + b) / 2; if (f(q) > 0) b = q; else a = q; } u1 = b; }
    if (u0 > 0 && c) { c.push(...at(u0)); out.push(c); } c = null;
    if (u1 < 1) { c = at(u1); c.push(P[i], P[i + 1], P[i + 2]); }
  }
  if (c && c.length > 3) out.push(c);
  return hit ? out.filter(q => lengthOf(q) > 0.12) : null;
}
/* 지우기 전에 이어진 선 하나로 편다 (네모와 동그라미는 닫힌 선이라 처음 점으로 돌아온다) */
const openUp = s => s.g === 'R' || s.g === 'E' ? s.P.concat(s.P.slice(0, 3)) : s.P;

/* 모양이 안 변하는 만큼만 점을 덜어 낸다 */
function simplify(P, tol = 0.028, ptol = 0.07) {
  const n = P.length / 3; if (n < 3) return P;
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const st = [[0, n - 1]];
  while (st.length) {
    const [a, b] = st.pop(); if (b <= a + 1) continue;
    const ax = P[a * 3], ay = P[a * 3 + 1], ap = P[a * 3 + 2], dx = P[b * 3] - ax, dy = P[b * 3 + 1] - ay, dp = P[b * 3 + 2] - ap, l2 = dx * dx + dy * dy;
    let bi = -1, bd = 1;
    for (let i = a + 1; i < b; i++) {
      const x = P[i * 3] - ax, y = P[i * 3 + 1] - ay;
      const u = l2 ? max(0, min(1, (x * dx + y * dy) / l2)) : 0;
      const d = max(hypot(x - u * dx, y - u * dy) / tol, abs(P[i * 3 + 2] - ap - u * dp) / ptol);
      if (d > bd) { bd = d; bi = i; }
    }
    if (bi > 0) { keep[bi] = 1; st.push([a, bi], [bi, b]); }
  }
  const Q = [];
  for (let i = 0; i < n; i++) if (keep[i]) Q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  return Q;
}

/* ── 줄여 담기: 0.01mm 정수 차이값 → 가변 길이 → base64 ── */
function enc(P) {
  const out = []; let px = 0, py = 0, pp = 0;
  const put = v => { v = v < 0 ? -v * 2 - 1 : v * 2; while (v > 127) { out.push(v & 127 | 128); v = floor(v / 128); } out.push(v); };
  for (let i = 0; i < P.length; i += 3) {
    const x = round(P[i] * 100), y = round(P[i + 1] * 100), p = round(P[i + 2] * 60);
    put(x - px); put(y - py); put(p - pp); px = x; py = y; pp = p;
  }
  let s = ''; for (let i = 0; i < out.length; i += 4096) s += String.fromCharCode.apply(null, out.slice(i, i + 4096));
  return btoa(s);
}
function dec(str) {
  const b = atob(str), P = []; let i = 0, x = 0, y = 0, p = 0;
  const get = () => { let v = 0, m = 1, c; do { c = b.charCodeAt(i++); v += (c & 127) * m; m *= 128; } while (c > 127 && i < b.length); return v % 2 ? -(v + 1) / 2 : v / 2; };
  while (i < b.length) { x += get(); y += get(); p += get(); P.push(x / 100, y / 100, p / 60); }
  return P;
}

/* ── 재기 ─────────────────────────────────────────── */
function lengthOf(P) { let l = 0; for (let i = 3; i < P.length; i += 3) l += hypot(P[i] - P[i - 3], P[i + 1] - P[i - 2]); return l; }
function areaOf(P) { let a = 0; const n = P.length; for (let i = 0; i < n; i += 3) { const j = (i + 3) % n; a += P[i] * P[j + 1] - P[j] * P[i + 1]; } return abs(a) / 2; }
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, u = l ? max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return hypot(px - ax - u * dx, py - ay - u * dy);
}
function segSeg(ax, ay, bx, by, cx, cy, dx, dy) {
  const o = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const a = o(ax, ay, bx, by, cx, cy), b = o(ax, ay, bx, by, dx, dy), c = o(cx, cy, dx, dy, ax, ay), d = o(cx, cy, dx, dy, bx, by);
  if (a * b < 0 && c * d < 0) return 0;
  return min(segDist(ax, ay, cx, cy, dx, dy), segDist(bx, by, cx, cy, dx, dy), segDist(cx, cy, ax, ay, bx, by), segDist(dx, dy, ax, ay, bx, by));
}
/* 지우개가 지나간 토막 (a→b) 에 획이 닿는가 */
function hitStroke(s, ax, ay, bx, by, r) {
  if (s.k === 'l') return false; if (s.k === 'm' || s.k === 'i' || s.k === 't') return HY.stick.hit(s, ax, ay, bx, by, r); const B = s.b, rr = r + s.w / 2;
  if (max(ax, bx) + rr < B[0] || min(ax, bx) - rr > B[2] || max(ay, by) + rr < B[1] || min(ay, by) - rr > B[3]) return false;
  const P = s.P;
  if (P.length === 3) return segDist(P[0], P[1], ax, ay, bx, by) <= rr;
  for (let i = 3; i < P.length; i += 3) if (segSeg(ax, ay, bx, by, P[i - 3], P[i - 2], P[i], P[i + 1]) <= rr) return true;
  return s.g === 'R' || s.g === 'E' ? segSeg(ax, ay, bx, by, P[P.length - 3], P[P.length - 2], P[0], P[1]) <= rr : false;
}
function inPoly(x, y, V) {
  let c = false; const n = V.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) if ((V[i + 1] > y) !== (V[j + 1] > y) && x < (V[j] - V[i]) * (y - V[i + 1]) / (V[j + 1] - V[i + 1]) + V[i]) c = !c;
  return c;
}
function inLasso(s, V, B) {
  if (s.b[0] > B[2] || s.b[2] < B[0] || s.b[1] > B[3] || s.b[3] < B[1]) return false;
  let k = 0, n = 0; const P = s.P, st = max(1, floor(P.length / 3 / 24)) * 3;
  for (let i = 0; i < P.length; i += st) { n++; if (inPoly(P[i], P[i + 1], V)) k++; }
  return k / n >= 0.6;
}

/* ── 긋고 멈추면 곧게 ─────────────────────────────── */
function fitShape(P) {
  const n = P.length / 3, len = lengthOf(P); if (n < 3 || len < 4) return null;
  const x0 = P[0], y0 = P[1], x1 = P[n * 3 - 3], y1 = P[n * 3 - 2], ch = hypot(x1 - x0, y1 - y0);
  let dev = 0; for (let i = 0; i < n; i++) dev = max(dev, segDist(P[i * 3], P[i * 3 + 1], x0, y0, x1, y1));
  if (ch > len * 0.86 && dev < ch * 0.09) {
    let ex = x1, ey = y1; const a = atan2(y1 - y0, x1 - x0) * 180 / PI, near = v => abs(((a - v) % 180 + 270) % 180 - 90) < 3.5;
    if (near(0)) ey = y0; else if (near(90)) ex = x0;
    return { g: 'L', P: [x0, y0, .45, ex, ey, .45] };
  }
  if (ch > max(5, len * 0.2)) return null;
  let best = null;
  for (let d = 0; d < 90; d += 2.5) {
    const c = Math.cos(d * PI / 180), s = Math.sin(d * PI / 180); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (let i = 0; i < n; i++) { const u = P[i * 3] * c + P[i * 3 + 1] * s, v = P[i * 3 + 1] * c - P[i * 3] * s; a0 = min(a0, u); a1 = max(a1, u); b0 = min(b0, v); b1 = max(b1, v); }
    const A = (a1 - a0) * (b1 - b0) * (d > 7 && d < 83 ? 1.06 : 1); if (!best || A < best.A) best = { A, d, c, s, a0, a1, b0, b1 };
  }
  if (best.d <= 7 || best.d >= 83) { const b = bboxOf(P); best = { c: 1, s: 0, a0: b[0], a1: b[2], b0: b[1], b1: b[3] }; }
  const { c, s, a0, a1, b0, b1 } = best, W = a1 - a0, H = b1 - b0, cu = (a0 + a1) / 2, cv = (b0 + b1) / 2;
  if (min(W, H) < 1.5) return null;
  let re = 0, ee = 0;
  for (let i = 0; i < n; i++) {
    const u = P[i * 3] * c + P[i * 3 + 1] * s, v = P[i * 3 + 1] * c - P[i * 3] * s;
    re += min(u - a0, a1 - u, v - b0, b1 - v) / min(W, H);
    ee += abs(hypot((u - cu) / (W / 2), (v - cv) / (H / 2)) - 1) / 2;
  }
  re /= n; ee /= n;
  const back = (u, v) => [u * c - v * s, u * s + v * c, .45];
  if (re < ee && re < 0.09) return { g: 'R', P: [].concat(back(a0, b0), back(a1, b0), back(a1, b1), back(a0, b1)) };
  if (ee < 0.1) {
    let rx = W / 2, ry = H / 2; if (abs(rx - ry) < 0.12 * max(rx, ry)) rx = ry = (rx + ry) / 2;
    const Q = []; for (let i = 0; i < 48; i++) Q.push(...back(cu + rx * Math.cos(i * PI / 24), cv + ry * Math.sin(i * PI / 24)));
    Q.push(Q[0], Q[1], .45); return { g: 'E', P: Q };
  }
  return null;
}

/* ── 표식 알아보기 ────────────────────────────────────
   글씨 속 'ㅁ' 이나 도면의 기둥 네모와 헷갈리지 않도록
   ① 네 변이 다 있고 속이 빈 네모  ② 앞뒤 획과 붙어 있지 않고  ③ 옆에 글이 있을 때만 할 일로 본다 */
function sample(ss, step) {
  const o = [];
  for (const s of ss) {
    const P = s.P; if (P.length === 3) { o.push(P[0], P[1]); continue; }
    const m = s.g === 'R' || s.g === 'E' ? P.length : P.length - 3;
    for (let i = 0; i < m; i += 3) {
      const j = (i + 3) % P.length, l = hypot(P[j] - P[i], P[j + 1] - P[i + 1]), k = max(1, ceil(l / step));
      for (let q = 0; q < k; q++) o.push(P[i] + (P[j] - P[i]) * q / k, P[i + 1] + (P[j + 1] - P[i + 1]) * q / k);
    }
    if (m < P.length) o.push(P[P.length - 3], P[P.length - 2]);
  }
  return o;
}
const uni = (a, b) => [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])];
const gapX = (a, b) => max(a[0], b[0]) - min(a[2], b[2]);
const gapY = (a, b) => max(a[1], b[1]) - min(a[3], b[3]);

function isBox(ss, b) {
  const w = b[2] - b[0], h = b[3] - b[1], z = max(w, h);
  if (z < 2.4 || z > 12 || w / h > 1.75 || h / w > 1.75) return false;
  const S = sample(ss, z / 26), N = 10, bins = [0, 0, 0, 0].map(() => new Uint8Array(N)); let mid = 0;
  for (let i = 0; i < S.length; i += 2) {
    const u = (S[i] - b[0]) / w, v = (S[i + 1] - b[1]) / h, t = 0.2; let on = false;
    const bin = q => max(0, min(N - 1, floor(q * N)));
    if (u < t) { bins[0][bin(v)] = 1; on = true; } if (u > 1 - t) { bins[1][bin(v)] = 1; on = true; }
    if (v < t) { bins[2][bin(u)] = 1; on = true; } if (v > 1 - t) { bins[3][bin(u)] = 1; on = true; }
    if (!on) mid++;
  }
  if (mid / (S.length / 2) > 0.06) return false;
  for (const q of bins) { let c = 0; for (const v of q) c += v; if (c < N - 1) return false; }
  // 동그라미는 귀퉁이가 비어 있다
  let cor = 0; for (const [cu, cv] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    let d = 9; for (let i = 0; i < S.length; i += 2) d = min(d, hypot((S[i] - b[0]) / w - cu, (S[i + 1] - b[1]) / h - cv)); if (d < 0.155) cor++;
  }
  return cor >= 3;
}
function isStar(s) {
  const b = s.b, w = b[2] - b[0], h = b[3] - b[1], z = max(w, h), n = s.P.length / 3;
  if (z < 3 || z > 18 || w / h > 1.7 || h / w > 1.7 || n < 5 || s.g) return false;
  const Q = simplify(s.P, z * 0.11, 9), m = Q.length / 3; if (m < 5 || m > 8) return false;
  if (hypot(Q[0] - Q[m * 3 - 3], Q[1] - Q[m * 3 - 2]) > z * 0.42) return false;
  let tot = 0, big = 0, sg = 0;
  for (let i = 1; i < m - 1; i++) {
    const a = atan2(Q[i * 3 + 1] - Q[i * 3 - 2], Q[i * 3] - Q[i * 3 - 3]), c = atan2(Q[i * 3 + 4] - Q[i * 3 + 1], Q[i * 3 + 3] - Q[i * 3]);
    let d = (c - a) * 180 / PI; while (d > 180) d -= 360; while (d < -180) d += 360;
    if (abs(d) > 100) { big++; sg += Math.sign(d); } tot += d;
  }
  return big >= 4 && abs(sg) === big && abs(tot) > 470 && abs(tot) < 760;
}
const HOOKS = [
  [.02, .3, .12, .1, .38, 0, .7, .06, .86, .26, .78, .46, .56, .6, .44, .74, .42, 1],
  [.05, .22, .3, .03, .6, .02, .82, .18, .84, .38, .66, .56, .48, .68, .46, .84, .47, 1],
  [0, .12, .3, 0, .62, .06, .72, .24, .62, .44, .42, .6, .34, .78, .34, 1]];
function resample(P, st, n) {
  const m = P.length / st, D = [0]; for (let i = 1; i < m; i++) D.push(D[i - 1] + hypot(P[i * st] - P[i * st - st], P[i * st + 1] - P[i * st - st + 1]));
  const T = D[m - 1] || 1, o = []; let j = 0;
  for (let i = 0; i < n; i++) { const d = T * i / (n - 1); while (j < m - 2 && D[j + 1] < d) j++; const u = (d - D[j]) / ((D[j + 1] - D[j]) || 1); o.push(P[j * st] + (P[j * st + st] - P[j * st]) * u, P[j * st + 1] + (P[j * st + st + 1] - P[j * st + 1]) * u); }
  return o;
}
const norm = o => { let y0 = 1e9, y1 = -1e9, cx = 0, cy = 0; const n = o.length / 2; for (let i = 0; i < o.length; i += 2) { cx += o[i] / n; cy += o[i + 1] / n; y0 = min(y0, o[i + 1]); y1 = max(y1, o[i + 1]); } const h = y1 - y0 || 1; return o.map((v, i) => (v - (i % 2 ? cy : cx)) / h); };
const HN = HOOKS.map(h => norm(resample(h, 2, 24)));
function isHook(s) {
  const b = s.b, w = b[2] - b[0], h = b[3] - b[1]; if (h < 1.8 || h > 16 || w / h < 0.28 || w / h > 1.05 || s.g) return false;
  const A = norm(resample(s.P, 3, 24)); let bd = 9;
  for (const T of HN) { let d = 0; for (let i = 0; i < A.length; i += 2) d += hypot(A[i] - T[i], A[i + 1] - T[i + 1]) / 24; bd = min(bd, d); }
  return bd < 0.145;
}

/* list: 한 장에 살아 있는 펜 획(시간순), all: 종이 전체의 살아 있는 획(체크 확인용) */
const put = s => s.k === 'p' && /^(td|sr|as|ad)$/.test(s.f || '');
const typed = (b, all, dir) => { const h = b[3] - b[1], y = (b[1] + b[3]) / 2, t = all.filter(t => t.k === 't' && t.b[1] < y && t.b[3] > y && (dir > 0 ? t.b[0] > b[0] && t.b[0] < b[2] + 3 * h : t.b[2] < b[2] && t.b[2] > b[0] - 3 * h)); return t.slice(0, 1); };
function findMarks(list, all) {
  const L = list.filter(s => s.k === 'p'), out = [], used = new Set(), n = L.length;
  for (let i = 0; i < n; i++) {
    const s = L[i]; if (used.has(s)) continue;
    // 네모: 한 번에 그어도, 두세 번에 나눠 그어도
    /* 도구에서 꺼내 놓은 표시. 모양을 따지지 않는다. 옆의 글 상자도 글로 친다 */
    if (put(s)) {
      const k = { td: 'todo', sr: 'star', as: 'ask' }[s.f], d = k === 'ask' && L.find(t => t.f === 'ad' && t.t0 === s.t0 + 1), me = d ? [s, d] : [s], bb = d ? uni(s.b, d.b) : s.b; me.forEach(t => used.add(t)); if (!k) continue;
      const near = dir => { const o = lineOf(bb, L, me, all, dir); return o.length ? o : typed(bb, all, dir); }, lt = k === 'ask' ? near(-1) : [], text = lt.length ? lt : near(1); if (!text.length) continue;
      const chk = k === 'star' ? [] : checksOn(bb, all, me, text, k === 'ask'); out.push({ k, b: bb, t: s.t0, ink: me, text: text.filter(t => !chk.includes(t)), chk, done: chk.length > 0, put: 1 }); continue;
    }
    let b = s.b, ss = [s], ok = false;
    const z0 = max(b[2] - b[0], b[3] - b[1]);
    if (z0 >= 1.8 && z0 <= 12) for (let m = 1; m <= 4; m++) {
      if (m > 1) { const t = L[i + m - 1]; if (!t || used.has(t) || t.t0 - (L[i + m - 2].t0 + L[i + m - 2].du) > 1600) break; b = uni(b, t.b); ss = ss.concat(t); if (max(b[2] - b[0], b[3] - b[1]) > 12) break; }
      if (isBox(ss, b)) { ok = true; break; }
    }
    if (ok) {
      const z = max(b[2] - b[0], b[3] - b[1]), pv = L[i - 1], nx = L[i + ss.length];
      const touch = (q, gx, gy) => (gapX(b, q.b) < gx * z && gapY(b, q.b) < -0.25 * min(z, q.b[3] - q.b[1] + .3)) || (gapY(b, q.b) < gy * z && gapX(b, q.b) < -0.25 * min(z, q.b[2] - q.b[0] + .3));
      const inside = q => { const cx = (q.b[0] + q.b[2]) / 2, cy = (q.b[1] + q.b[3]) / 2; return cx > b[0] && cx < b[2] + z * .4 && cy > b[1] - z * .5 && cy < b[3] && q.P[0] > b[0] - z * .1 && q.P[0] < b[2]; };
      if (pv && s.t0 - pv.t0 - pv.du < 2500 && touch(pv, .22, .32) && !inside(pv)) continue;
      if (nx && nx.t0 - s.t0 < 4000 && touch(nx, .22, .32) && !inside(nx)) continue;
      const text = lineOf(b, L, ss, all, 1);
      if (text.length >= 2 && !(text.length <= 4 && isBox(text, text.reduce((a, t) => uni(a, t.b), text[0].b)))) {
        ss.forEach(t => used.add(t));
        const chk = checksOn(b, all, ss, text);
        out.push({ k: 'todo', b, t: s.t0, ink: ss, text: text.filter(t => !chk.includes(t)), chk, done: chk.length > 0 });
        i += ss.length - 1; continue;
      }
    }
    if (isStar(s)) {
      const text = lineOf(s.b, L, [s], all, 1); used.add(s);
      out.push({ k: 'star', b: s.b, t: s.t0, ink: [s], text, chk: [], done: false }); continue;
    }
    const d = L[i + 1];
    if (d && d.t0 - s.t0 - s.du < 1800 && isHook(s)) {
      // 점은 갈고리 끝보다 분명히 아래에 있어야 한다 ('7.' '2,' 와 구별), 갈고리는 아래로 끝난다
      const h = s.b[3] - s.b[1] - s.w, dz = max(d.b[2] - d.b[0], d.b[3] - d.b[1]) - d.w, P = s.P, m = P.length, ex = P[m - 3], ey = P[m - 2], q = floor(m / 3 * .75) * 3, dy = d.b[1] + d.w / 2 - ey;
      if (dz < 0.26 * h && abs((d.b[0] + d.b[2]) / 2 - ex) < 0.4 * h && dy > 0.07 * h && dy < 0.7 * h && ey - P[q + 1] > abs(ex - P[q]) * .9) {
        const b2 = uni(s.b, d.b), lt = lineOf(b2, L, [s, d], all, -1), rt = lineOf(b2, L, [s, d], all, 1), text = lt.length >= 2 ? lt : rt;
        used.add(s); used.add(d);
        const chk = checksOn(b2, all, [s, d], text, true);
        if (text.length >= 2) out.push({ k: 'ask', b: b2, t: s.t0, ink: [s, d], text: text.filter(t => !chk.includes(t)), chk, done: chk.length > 0 });
      }
    }
  }
  return out;
}
/* 표식과 같은 줄에 이어진 글씨 */
function lineOf(b, L, self, all, dir) {
  const h = max(b[3] - b[1], 3.2), y0 = b[1] - .5 * h, y1 = b[3] + .5 * h, o = [];
  const C = L.filter(s => { if (self.includes(s)) return false; const cy = (s.b[1] + s.b[3]) / 2; return cy > y0 && cy < y1 && s.b[3] - s.b[1] < 2.6 * h && (dir > 0 ? s.b[2] > b[2] : s.b[0] < b[0]); });
  C.sort((p, q) => dir > 0 ? p.b[0] - q.b[0] : q.b[2] - p.b[2]);
  let e = dir > 0 ? b[2] : b[0];
  for (const s of C) { const g = dir > 0 ? s.b[0] - e : e - s.b[2]; if (g > (o.length ? 1.9 : 2.4) * h) break; o.push(s); e = dir > 0 ? max(e, s.b[2]) : min(e, s.b[0]); }
  return o;
}
/* 표식 위에 그은 ✓ 나 줄: 끝난 것으로 본다 */
function checksOn(b, all, self, text, loose) {
  const w = b[2] - b[0], h = b[3] - b[1], z = max(w, h), t0 = self[self.length - 1].t0, i = loose ? 0 : .14, o = [];
  for (const s of all) {
    if (s.t0 <= t0 || self.includes(s) || s.k !== 'p' || s.b[0] > b[2] || s.b[2] < b[0] || s.b[1] > b[3] || s.b[3] < b[1]) continue;
    const S = sample([s], z / 12); let c = 0;
    for (let k = 0; k < S.length; k += 2) if (S[k] > b[0] + i * w && S[k] < b[2] - i * w && S[k + 1] > b[1] + i * h && S[k + 1] < b[3] - i * h) c++;
    if (c * z / 12 > .3 * z) o.push(s);
  }
  return o;
}

HY.ink = { hiPath, ends, feel, settle, rubOut, openUp, bboxOf, outlinePath, centerPath, drawStroke, soften, simplify, enc, dec, lengthOf, areaOf, segDist, hitStroke, inPoly, inLasso, fitShape, findMarks, put, isBox, isStar, isHook, uni, gapX, gapY, rad };
})();
