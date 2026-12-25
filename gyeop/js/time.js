/* time.js — 공부 시간: 종이에 쓴 시각과 합격노트를 푼 시각을 모아, '하루' 종이의 10분 칸에 저절로 칠한다
   따로 재지 않는다. 획마다 남아 있는 시각을 그대로 쓰므로 지난날 종이를 붙여도 그날 것이 채워진다 */
(function () {
'use strict';
const HY = window.HY, M = HY.store, W = HY.view, { max, min, floor, round } = Math, GAP = 5, N = 1440;
const COL = ['#8DB1DA', '#E8BE55', '#8FC4A6', '#E59E90', '#B9A9D8', '#AEB1A8'], DARK = ['#4E78A8', '#A8842F', '#4F8A69', '#A8604F', '#7C6BA3', '#74776E'];
let act = {}, ver = 0, last = ''; const memo = new Map();
const on = () => HY.app.LS.get('time', 1);
/* 한 쪽에 쓴 분(分). 예시와 친구가 쓴 장은 뺀다. 지운 획도 그때 쓴 것이라 센다 */
function minutes(pg) {
  const n = pg.S.length, k = pg.sheets.length, c = pg._tm; if (c && c.n === n && c.k === k) return c.m;
  const no = new Set(pg.sheets.filter(s => s.by || s.type === 'ai').map(s => s.id)), m = new Set(); for (const s of pg.S) if (!s.seed && s.t1 !== -1 && s.t0 > 1e12 && !no.has(s.sh)) m.add(floor(s.t0 / 6e4)); pg._tm = { n, k, m }; return m;
}
const subj = s => { const m = /^h[quv]-(\w+)/.exec(s.id); return m && HY.quiz.EX[m[1]] || s.title; };
/* 합격노트가 적어 둔 시간. 합격노트를 닫아 둔 동안에도 쓰도록 이 기기에 남겨 둔다 */
function take(U, X) { const o = {}; for (const k in U.act || {}) { const [y, m, d] = k.split('-').map(Number), t = new Date(y, m - 1, d); if (!y || isNaN(t)) continue; o[HY.paper.ymd(t)] = U.act[k].map(b => [b[0], max(b[1], b[0] + 1), HY.quiz.EX[X[b[2]]] || '합격노트']); } const j = JSON.stringify(o); if (j === last) return; last = j; act = o; ver++; M.kv.put('hap-act', o); wake(); }
async function boot() { const o = await M.kv.get('hap-act').catch(() => null); if (o && typeof o === 'object' && !ver) { act = o; last = JSON.stringify(o); ver++; wake(); } }
/* 그날 아침 여섯 시부터 다음 날 여섯 시까지, 1분마다 무엇을 했나 */
function of(v) {
  const D = HY.paper.day(v), t0 = round(new Date(D.getFullYear(), D.getMonth(), D.getDate(), 6).getTime() / 6e4), key = HY.paper.ymd(D); let n = 0; for (const s of M.D.stacks) if (!s.gone) for (const p of s.pages) n += p.S.length; const sig = `${n}/${ver}/${M.D.stacks.length}`, c = memo.get(key); if (c && c.sig === sig) return c;
  const L = new Map(), put = (name, a, b) => { a = max(0, a); b = min(N, b); if (b > a) { let s = L.get(name); if (!s) L.set(name, s = new Uint8Array(N)); s.fill(1, a, b); } };
  for (const s of M.D.stacks) if (!s.gone) for (const p of M.every(s)) { let has = false; const m = minutes(p); for (const q of m) if (q >= t0 && q < t0 + N) { has = true; break; } if (has) for (const q of m) put(subj(s), q - t0, q - t0 + 1); }
  const next = HY.paper.ymd(new Date(D.getFullYear(), D.getMonth(), D.getDate() + 1)); for (const [k, o] of [[key, -360], [next, 1080]]) for (const [a, b, x] of act[k] || []) put(x, a + o, b + o);
  const sum = [], own = new Int8Array(N).fill(-1), all = new Uint8Array(N); const E = [...L].map(([name, s]) => { let l = -1; for (let i = 0; i < N; i++) if (s[i]) { if (l >= 0 && i - l <= GAP) s.fill(1, l, i); l = i; } return { name, s, n: s.reduce((a, b) => a + b, 0) }; }).sort((a, b) => b.n - a.n);
  E.forEach((e, i) => { const j = min(i, COL.length - 1); if (i < COL.length - 1 || !sum[j]) sum[j] = { name: e.name, n: e.n, c: j }; else { sum[j].name = '그 밖'; sum[j].n += e.n; } }); for (let i = E.length; i-- > 0;) { const j = min(i, COL.length - 1), s = E[i].s; for (let k = 0; k < N; k++) if (s[k]) { own[k] = j; all[k] = 1; } }   // 겹친 시간은 오래 한 쪽으로
  const runs = []; for (let i = 0; i < N;) { if (own[i] < 0) { i++; continue; } let j = i + 1; while (j < N && own[j] === own[i] && j % 60) j++; runs.push([i, j, own[i]]); i = j; }
  const r = { sig, runs, sum, total: all.reduce((a, b) => a + b, 0) }; if (memo.size > 60) memo.clear(); memo.set(key, r); return r;
}
const say = n => n < 60 ? `${n}분` : `${floor(n / 60)}시간${n % 60 ? ` ${n % 60}분` : ''}`;
const mineOf = pg => !(pg._st && pg._st.from && pg._st.from.w);
const is = pg => !!pg && !pg.base && on() && HY.paper.parse(pg.kind).t === 'day' && (!!pg.tm || mineOf(pg));
/* 보낼 때 함께 담는 꼴과, 받은 것이 그 꼴인지 */
const pack = pg => { if (!is(pg)) return null; if (pg.tm) return pg.tm; const T = of(HY.paper.parse(pg.kind).v); return T.total ? { r: T.runs, s: T.sum.map(e => [e.name, e.n, e.c]), n: T.total } : null; };
const good = t => { const I = (v, m) => Number.isInteger(v) && v >= 0 && v <= m; return !!t && I(t.n, N) && Array.isArray(t.r) && t.r.length <= N && t.r.every(r => Array.isArray(r) && I(r[0], N) && I(r[1], N) && r[1] > r[0] && r[1] - r[0] <= 60 && I(r[2], COL.length - 1)) && Array.isArray(t.s) && t.s.length <= COL.length && t.s.every(e => Array.isArray(e) && typeof e[0] === 'string' && e[0].length < 200 && I(e[1], N * 20) && I(e[2], COL.length - 1)); };
/* 종이 위의 자리. paper.js 의 '하루'와 같은 셈이다 */
const me = document.createElement('canvas').getContext('2d'), wid = (t, z, b) => { me.font = `${b ? 700 : 500} 100px ${W.FONT}`; return me.measureText(t).width * z / 100; };
function items(pg) {
  if (!is(pg)) return null; const p = HY.paper.parse(pg.kind), T = pg.tm ? { runs: pg.tm.r, sum: pg.tm.s.map(([name, n, c]) => ({ name, n, c })), total: pg.tm.n } : of(p.v); if (!T.total) return null; const G = HY.paper.frame(pg), dk = HY.paper.dark(pg), P = dk ? DARK : COL, R = [], X = [], h = G.H * .74;
  for (const [a, b, c] of T.runs) R.push([G.lx + a % 60 / 10 * G.cw, G.Y + floor(a / 60) * G.H + (G.H - h) / 2, (b - a) / 10 * G.cw, h, P[c]]);
  const z = min(4.4, pg.w * .024), ink = dk ? '#EDEBE4' : '#17181A', mut = dk ? '#B7B8B2' : '#5B5D59', r = pg.w - G.m, t = say(T.total); X.push([r - wid(t, z, 1), G.y - 6.6, z, t, ink, 1]);
  /* 과목은 오래 한 것부터 셋까지. 자리가 모자라면 긴 이름부터 줄이고, 그래도 모자라면 적게 한 과목을 뺀다 */
  const s = z * .6, lim = r - G.m - pg.w * .3, end = e => ' ' + say(e.n), clip = (n, c) => { if (wid(n, s) <= c) return n; while (n.length > 1 && wid(n + '…', s) > c) n = n.slice(0, -1); return n.trimEnd() + '…'; }; let L = T.sum.slice(0, 3), N = [];
  for (; L.length; L = L.slice(0, -1)) { let free = lim - L.reduce((v, e) => v + wid(end(e), s) + s * 2.6, 0), cut = 0, k = L.length; for (const w of L.map(e => wid(e.name, s)).sort((a, b) => a - b)) { cut = free / k--; if (w > cut) break; free -= w; cut = 1e9; } N = L.map(e => clip(e.name, cut)); if (N.every((n, i) => n === L[i].name || n.length > 4)) break; }
  let x = r; L.map((e, i) => [e, N[i]]).reverse().forEach(([e, n]) => { x -= wid(n + end(e), s) + s * 1.5; R.push([x, G.y - 2 - s * .78, s * .85, s * .85, P[e.c]]); X.push([x + s * 1.2, G.y - 2, s, n + end(e), mut, 0]); x -= s * 1.1; });
  return { R, X };
}
/* 칠해진 칸을 톡: 그 10분에 가장 많이 쓴 쪽으로. 없으면 앞뒤로 가장 가까운 쪽, 종이에 쓴 것이 없으면 합격노트만 본 때 */
function at(pg, x, y) {
  if (!is(pg) || pg.tm) return null; const v = HY.paper.parse(pg.kind).v, G = HY.paper.frame(pg), i = floor((x - G.lx) / G.cw), j = floor((y - G.Y) / G.H); if (i < 0 || i > 5 || j < 0 || j > 23) return null;
  const a = j * 60 + i * 10, r = of(v).runs.find(r => r[0] < a + 10 && r[1] > a); if (!r) return null; const D = HY.paper.day(v), t = new Date(D.getFullYear(), D.getMonth(), D.getDate(), 6).getTime() + a * 6e4; return { t, to() {
    let best = null; for (const st of M.D.stacks) if (!st.gone) for (const p of st.pages) { const no = new Set(p.sheets.filter(s => s.by || s.type === 'ai').map(s => s.id)); let n = 0, far = 1e12, b = null, near = null; for (const s of p.S) { if (s.seed || s.t1 === -1 || no.has(s.sh)) continue; const d = s.t0 < t ? t - s.t0 : s.t0 >= t + 6e5 ? s.t0 - t - 6e5 + 1 : 0; if (d > GAP * 6e4) continue; if (!d) n++; if (d < far) { far = d; near = s; } if (!d && s.t1 === 0) b = b ? [min(b[0], s.b[0]), min(b[1], s.b[1]), max(b[2], s.b[2]), max(b[3], s.b[3])] : s.b.slice(); } if (near && (!best || n > best.n || n === best.n && far < best.far)) best = { st, pg: p, n, far, b: b || near.t1 === 0 && near.b || null }; }
    return best; } };
}
function draw(g, pg) { const I = items(pg); if (!I) return; for (const [x, y, w, h, c] of I.R) { g.fillStyle = c; g.fillRect(x, y, w, h); } g.textAlign = 'left'; g.textBaseline = 'alphabetic'; for (const [x, y, z, t, c, b] of I.X) { g.font = `${b ? 700 : 500} ${z}px ${W.FONT}`; g.fillStyle = c; g.fillText(t, x, y); } }
const svg = pg => { const I = items(pg), f = v => +v.toFixed(2), e = t => t.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])); return I ? I.R.map(([x, y, w, h, c]) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${c}"/>`).join('') + I.X.map(([x, y, z, t, c, b]) => `<text x="${f(x)}" y="${f(y)}" font-size="${f(z)}" font-weight="${b ? 700 : 500}" font-family="Pretendard" fill="${c}">${e(t)}</text>`).join('') : ''; };
function wake() { const s = HY.app && HY.app.s; if (s && s.st && is(s.pg)) { s.st.bv = (s.st.bv || 0) + 1; HY.app.req(); } }
setInterval(() => { if (!document.hidden) wake(); }, 30000);
HY.time = { pack, good, on, of, is, at, items, draw, svg, take, boot, say, wake, set(v) { HY.app.LS.set('time', v ? 1 : 0); const s = HY.app.s; s.st.bv = (s.st.bv || 0) + 1; HY.app.refresh(); } };
})();
