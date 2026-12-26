/* stick.js — 붙이기: 가림 테이프, 사진, 글 상자, 합격노트 문제 조각
   종이에 붙는 것도 획 하나다(k). 그래서 되감기, 올가미, 장 옮기기, 되돌리기, 보관, 보내기가 펜으로 쓴 것과 똑같이 된다.
   m 테이프, i 사진(g = 그림 열쇠), t 글(g = 글, w = 글자 크기 mm). P 는 네 귀퉁이: 왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래 */
(function () {
'use strict';
const HY = window.HY, K = HY.ink, M = HY.store, W = HY.view, { max, min, round, abs, hypot } = Math, LH = 1.42, KEY = /^[\w-]{4,60}$/;
const A = () => HY.app, is = s => s.k === 'm' || s.k === 'i' || s.k === 't', quad = (x0, y0, x1, y1) => [x0, y0, .5, x1, y0, .5, x1, y1, .5, x0, y1, .5], boxOf = s => { const P = s.P; return [min(P[0], P[3], P[6], P[9]), min(P[1], P[4], P[7], P[10]), max(P[0], P[3], P[6], P[9]), max(P[1], P[4], P[7], P[10])]; };
/* 돌려 놓은 것도 있다: 왼쪽 위 자리, 폭, 높이, 돌린 각 */
const frame = s => { const P = s.P; return { x: P[0], y: P[1], w: hypot(P[3] - P[0], P[4] - P[1]), h: hypot(P[9] - P[0], P[10] - P[1]), a: abs(P[4] - P[1]) < .01 && P[3] > P[0] ? 0 : Math.atan2(P[4] - P[1], P[3] - P[0]) }; }, NOTE = ['#F9E58B', '#FFD0DA', '#CDE8C9', '#CFE0F5', '#EAE7DF'], PAD = 3;
const inside = (s, x, y, e = 0) => { const f = frame(s), c = Math.cos(f.a), n = Math.sin(f.a), dx = x - f.x, dy = y - f.y, u = dx * c + dy * n, v = dy * c - dx * n; return u > -e && u < f.w + e && v > -e && v < f.h + e; };
const TAPE = ['#F2CB52', '#9CCBB8', '#EBA79C', '#A9BEDB', '#C9CAC4'], shade = (c, k = .72) => '#' + [1, 3, 5].map(i => round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

/* ── 그림 창고 ── */
const wait = new Set(), asset = k => { for (const s of M.D.stacks) if (s.files && s.files[k] && s.files[k].asset) return s.files[k].asset; return null; };
const open = b => new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(b); im.onload = () => { im._t = b.type; ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('그림')); }; im.src = u; });
const blobOf = async k => { let v = await M.kv.get('im:' + k); if (!v) { const a = asset(k); v = a ? await HY.files.get(a) : null; if (v) await M.kv.put('im:' + k, v); } return v instanceof Blob ? v : null; };
const fresh = k => { for (const s of M.D.stacks) if (s.files && s.files[k]) s.bv = (s.bv || 0) + 1; if (A().s.st) A().req(); if (!document.getElementById('desk').hidden) A().desk(); };
async function load(k) { if (wait.has(k) || !KEY.test(k)) return; wait.add(k); let v = null; try { v = await blobOf(k); if (v) { W.img.set(k, await open(v)); fresh(k); } } catch (e) { } setTimeout(() => wait.delete(k), v ? 0 : 15000); }
const pic = k => W.img.get(k) || (load(k), null);
/* 찍거나 내보내기 전에 그 쪽 사진을 모두 갖춘다 */
const need = pg => Promise.all(pg.S.filter(s => s.k === 'i' && s.t1 === 0 && !W.img.has(s.g)).map(async s => { try { const v = await blobOf(s.g); if (v) W.img.set(s.g, await open(v)); } catch (e) { } }));
const url = k => { const im = W.img.get(k); if (!im) return ''; const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); return c.toDataURL(im._t === 'image/png' ? 'image/png' : 'image/jpeg', .9); };
const blob = (c, t, q) => new Promise(r => c.toBlob(r, t, q));
/* 사진은 2200점 안으로 줄여 바로 세운다. 화면을 찍은 것처럼 선이 많은 그림은 PNG 그대로 둔다 */
async function keep(f) {
  const im = await open(f), z = min(1, 2200 / max(im.naturalWidth, im.naturalHeight)), w = max(1, round(im.naturalWidth * z)), h = max(1, round(im.naturalHeight * z)), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  let b = null; if (/png/.test(f.type)) { g.drawImage(im, 0, 0, w, h); b = z === 1 && f.size < 12e5 ? f : await blob(c, 'image/png'); if (b && b.size > 12e5) b = null; }
  if (!b) { g.globalCompositeOperation = 'destination-over'; if (!/png/.test(f.type)) g.drawImage(im, 0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); b = await blob(c, 'image/jpeg', .9); }
  c.width = c.height = 0; b = new Blob([await b.arrayBuffer()], { type: b.type }); const k = M.uid(); await M.kv.put('im:' + k, b); W.img.set(k, await open(b)); return { k, w, h, size: b.size };
}

/* ── 글 줄 나누기 ── */
const me = document.createElement('canvas').getContext('2d');
function lines(t, z, w) {
  me.font = `500 100px ${W.FONT}`; const R = [], lim = w / z * 100 + .5, long = s => me.measureText(s).width > lim;
  for (const p of String(t).split('\n')) { let l = ''; for (const q of p.split(/(\s+)/)) { if (!q) continue; if (!long(l + q)) { l += q; continue; } if (l.trim() && !long(q)) { R.push(l.trimEnd()); l = q.trimStart(); continue; } for (const c of q) { if (long(l + c) && l) { R.push(l.trimEnd()); l = ''; } l += c; } } R.push(l.trimEnd()); }
  return R;
}
const wide = (t, z) => { me.font = `500 100px ${W.FONT}`; return max(...String(t).split('\n').map(l => me.measureText(l).width)) * z / 100; };

/* ── 그리기 ── 테이프 끝은 손으로 뜯은 모양 */
function edge(p, x, y, w, h) { const n = max(2, round(h / 1.8)), d = h / n, t = min(1, h / 5); p.moveTo(x, y); p.lineTo(x + w, y); for (let i = 0; i < n; i++) { p.lineTo(x + w + t, y + d * (i + .5)); p.lineTo(x + w, y + d * (i + 1)); } p.lineTo(x, y + h); for (let i = n; i > 0; i--) { p.lineTo(x - t, y + d * (i - .5)); p.lineTo(x, y + d * (i - 1)); } p.closePath(); }
function draw(g, s, dark) {
  const P = s.P, F = frame(s), w = F.w, h = F.h; if (F.a && s.k !== 'i') { g.save(); g.translate(F.x, F.y); g.rotate(F.a); draw(g, { ...s, P: quad(0, 0, w, h) }, dark); g.restore(); return; } const b = [F.x, F.y, F.x + w, F.y + h];
  if (s.k === 'm') {
    g.save(); g.beginPath(); edge(g, b[0], b[1], w, h);
    if (s._open) { const a = g.globalAlpha; g.globalAlpha = a * .2; g.fillStyle = s.c; g.fill(); g.globalAlpha = a; g.strokeStyle = shade(s.c); g.lineWidth = .28; g.setLineDash([1.3, 1.1]); g.stroke(); }
    else { g.fillStyle = s.c; g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(b[0], b[1] + h * .1, w, min(.5, h * .08)); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(b[0], b[3] - min(.4, h * .06), w, min(.4, h * .06)); }
    g.restore();
  } else if (s.k === 'i') {
    const im = pic(s.g); if (im) { g.save(); g.imageSmoothingQuality = 'high'; g.transform(P[3] - P[0], P[4] - P[1], P[9] - P[0], P[10] - P[1], P[0], P[1]); g.drawImage(im, 0, 0, 1, 1); g.restore(); }
    else { g.fillStyle = 'rgba(120,122,118,.16)'; g.fillRect(b[0], b[1], w, h); }
  } else if (s.f) { g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(b[0] + .5, b[1] + .8, w, h); g.fillStyle = s.f; g.fillRect(b[0], b[1], w, h); g.fillStyle = 'rgba(0,0,0,.045)'; g.fillRect(b[0], b[1], w, min(6, h * .14)); g.font = `500 ${s.w}px ${W.FONT}`; g.fillStyle = s.c; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; if (s.g) lines(s.g, s.w, w - PAD * 2).forEach((l, i) => g.fillText(l, b[0] + PAD, b[1] + PAD + s.w * (1.065 + i * LH))); }
  else { g.font = `500 ${s.w}px ${W.FONT}`; g.fillStyle = dark ? HY.paper.lift(s.c) : s.c; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; (s._L || (s._L = lines(s.g, s.w, w))).forEach((l, i) => g.fillText(l, b[0], b[1] + s.w * (1.065 + i * LH))); }
}
/* 지우개와 올가미: 안쪽 어디를 대도 닿은 것으로 본다 */
const hit = (s, ax, ay, bx, by, r) => { const n = max(1, round(hypot(bx - ax, by - ay) / 2)); for (let i = 0; i <= n; i++) if (inside(s, ax + (bx - ax) * i / n, ay + (by - ay) * i / n, r)) return true; return false; };

/* ── 테이프 ── */
const live = pg => { const o = new Map(M.sheetsOf(pg).filter(s => !s.off).map((s, i) => [s.id, i])); return pg.S.filter(s => is(s) && s.t1 === 0 && o.has(s.sh)).sort((a, b) => o.get(a.sh) - o.get(b.sh) || a.t0 - b.t0); };
const at = (pg, x, y, k, e = 0) => live(pg).reverse().find(s => (!k || k.includes(s.k)) && inside(s, x, y, e)) || null;
const tapes = P => P.flatMap(p => live(p).filter(s => s.k === 'm'));
function flip(s, on) { s._open = on === undefined ? !s._open : on; touch([s]); }
function touch() { const { st } = A().s; st.bv = (st.bv || 0) + 1; A().req(); }
function all(open_) { const T = tapes(A().s.st.pages); T.forEach(s => s._open = open_); touch(); return T.length; }
/* 옆으로 그으면 글줄 하나만 한 띠, 비스듬히 끌면 그 네모를 덮는다. 줄 친 종이에서는 그 줄에 꼭 맞는다 */
function strip(a, h, pg) { let [x0, y0, x1, y1] = a; if (abs(y1 - y0) < h * .9) { const c = (y0 + y1) / 2, r = !pg.base && h < 9 && HY.paper.row(pg, c, HY.book.is(pg._st)); y0 = r ? r[0] + .35 : c - h / 2; y1 = r ? r[1] - .35 : c + h / 2; } const q = [max(0, min(x0, x1)), max(0, min(y0, y1)), min(pg.w, max(x0, x1)), min(pg.h, max(y0, y1))]; return quad(...q); }

/* ── 종이에 놓기 ── */
/* 지금 보이는 자리에서 종이 위의 네모 */
function seen() { const { pg, pi, V, cw, ch } = A().s, a = A().area(), [x0, y0] = A().S2P(a.l, a.t), [x1, y1] = A().S2P(cw - a.r, ch - a.b); void pi; void V; return [max(4, x0), max(4, y0), min(pg.w - 4, x1), min(pg.h - 4, y1)]; }
function lay(s, say) { const { pg } = A().s; A().push(M.edit(pg, [s], [])); A().refresh(); if (say) A().toast(say, '무르기', A().undo); return s; }
const sheet = () => A().act() || (A().newSheet('white', true), A().act());
async function photo(files, at_) {
  const L = [...files].filter(f => /^image\//.test(f.type)); if (!L.length) return A().toast('그림 파일만 붙일 수 있어요. PDF는 책상에서 여세요'); const { st, pg } = A().s, out = []; let i = 0;
  for (const f of L) {
    let r = null; try { r = await keep(f); } catch (e) { A().toast(/quota/i.test(e && e.name) ? '이 기기에 자리가 없어 사진을 못 붙였어요' : '이 그림은 열 수 없어요'); continue; } if (A().s.pg !== pg) return;
    const v = seen(), aw = max(30, min(pg.w * .66, (v[2] - v[0]) * .8)), ah = max(30, min(pg.h * .6, (v[3] - v[1]) * .8)), k = min(aw / r.w, ah / r.h, .264), w = r.w * k, h = r.h * k, cx = (at_ ? at_[0] : (v[0] + v[2]) / 2) + i * 6, cy = (at_ ? at_[1] : (v[1] + v[3]) / 2) + i * 6, x = max(3, min(pg.w - w - 3, cx - w / 2)), y = max(3, min(pg.h - h - 3, cy - h / 2)); i++;
    (st.files = st.files || {})[r.k] = { name: '붙인 사진', size: r.size, im: 1 }; out.push(M.mkStroke({ sh: sheet().id, k: 'i', c: '#8A8C87', w: 0, g: r.k, P: quad(x, y, x + w, y + h) }));
  }
  if (!out.length) return; A().push(M.edit(pg, out, [])); M.touchStack(st); A().later([pg]); A().refresh(); A().hold(out); return out;
}
/* 합격노트 문제를 조각으로. 글과 그림만 남기고 풀이 칸은 잘라 낸다 */
async function question(q, n) {
  const base = { type: 'q', w: HY.quiz.SM, q: HY.quiz.slim(q), n: n || undefined }, H = HY.quiz.endOf(base); await HY.quiz.ready(base); const p = M.mkPage({ kind: 'plain', w: HY.quiz.SM, h: HY.quiz.height(base), base }), z = 9, c = W.pageCanvas(p, max(p.w, p.h) * z), x = 5, y = 4, w = p.w - 10, h = min(p.h - y, H - y + 4), o = document.createElement('canvas'); o.width = w * z; o.height = h * z; o.getContext('2d').drawImage(c, x * z, y * z, w * z, h * z, 0, 0, o.width, o.height); c.width = c.height = 0;
  const { st, pg } = A().s, b = await blob(o, 'image/png'), k = M.uid(); await M.kv.put('im:' + k, b); W.img.set(k, await open(b)); if (A().s.pg !== pg) return;
  const v = seen(), W_ = min(pg.w - 16, max(70, min(w, (v[2] - v[0]) * .9))), f = W_ / w, X = max(8, min(pg.w - W_ - 8, (v[0] + v[2] - W_) / 2)), Y = free(pg, v, h * f); (st.files = st.files || {})[k] = { name: '합격노트 문제', size: b.size, im: 1 };
  const s = M.mkStroke({ sh: sheet().id, k: 'i', c: '#8A8C87', w: 0, g: k, P: quad(X, Y, X + W_, Y + h * f) }); A().push(M.edit(pg, [s], [])); M.touchStack(st); A().later([pg]); A().refresh(); A().hold([s]); return s;
}
/* 쓴 것이 없는 자리를 위에서부터 찾는다 */
function free(pg, v, h) { const B = pg.S.filter(s => s.t1 === 0).map(s => s.b).sort((a, b) => a[1] - b[1]); let y = max(8, v[1]); for (const b of B) if (b[3] > y - 1 && b[1] < y + h + 1) y = b[3] + 4; return y + h < pg.h - 4 && y < v[3] ? y : max(8, min(pg.h - h - 6, (v[1] + v[3] - h) / 2)); }

/* ── 글 상자 ── */
let ed = null;
function write(old, at_, note) { if (note === true) note = NOTE[A().LS.get('nt', 0)] || NOTE[0]; if (old) note = old.f;
  if (ed) ed.end(); const { pg, V } = A().s, v = seen(), z = old ? old.w : M.base && A().LS.get('txz', 4.6), fr = old ? frame(old) : null, b = fr ? [fr.x, fr.y, fr.x + fr.w, fr.y + fr.h] : null, h0 = note ? b ? fr.h : 38 : 0, x = b ? b[0] : at_ ? at_[0] : max(10, v[0] + 6), y = b ? b[1] : at_ ? at_[1] : free(pg, v, note ? 40 : z * LH * 2), c0 = old ? old.c : note ? '#17181A' : A().s.T.pens[A().s.T.i].c, E = ed = { old, pg, x, y, z, c: c0, w0: b ? b[2] - b[0] : note ? 52 : 0, f: note };
  const dk = HY.paper.dark(pg); if (old) { old._hide = true; touch(); } const el = A().el, T = el('textarea', { id: 'tx', spellcheck: false, 'aria-label': '글 상자', placeholder: '여기에 쓰세요' }), bar = el('div', { id: 'txb', role: 'toolbar', 'aria-label': '글 모양' }); T.value = old ? old.g : '';
  const place = () => { const k = A().s.V.s, [sx, sy] = A().P2S(E.x, E.y), lim = E.pg.w - E.x - 4, w = E.f ? min(lim, E.w0) : min(lim, max(28, E.w0, wide(T.value || T.placeholder, E.z) + E.z * .4)); E.w = w; T.style.cssText = `left:${sx}px;top:${sy}px;width:${w * k + 2}px;font-size:${E.z * k}px;line-height:${LH};color:${dk ? HY.paper.lift(E.c) : E.c};${dk ? 'background:rgba(30,31,33,.82);outline-color:#9CC2F2' : ''}`; if (E.f) T.style.cssText += `;background:${E.f};color:${E.c};padding:${PAD * k}px;box-sizing:border-box`; T.style.height = '0'; T.style.height = max(E.z * LH * k, h0 * k, T.scrollHeight) + 'px'; const t = sy - 52 > 6 ? sy - 52 : sy + T.offsetHeight + 10; bar.style.left = max(8, min(A().s.cw - bar.offsetWidth - 8, sx)) + 'px'; bar.style.top = t + 'px'; };
  const size = d => { E.z = max(2.4, min(24, +(E.z * d).toFixed(2))); if (E.w0) E.w0 *= d; A().LS.set('txz', E.z); place(); };
  bar.append(el('button', { 'aria-label': '글자 작게', on: { click: () => size(1 / 1.15) } }, '작게'), el('button', { 'aria-label': '글자 크게', on: { click: () => size(1.15) } }, '크게'), ...(note ? NOTE.map((c, i) => el('button', { cls: 'dot nt', 'aria-label': '메모지 색', css: `--c:${c}`, on: { click: () => { E.f = c; A().LS.set('nt', i); place(); } } })) : []), ...(note ? [] : ['#17181A', '#CF2A1E', '#1C4E8F', '#1B6B57']).map(c => el('button', { cls: 'dot', 'aria-label': '글자 색', css: `--c:${dk ? HY.paper.lift(c) : c}`, on: { click: () => { E.c = c; place(); } } })), el('button', { cls: 'main', on: { click: () => E.end() } }, '다 썼어요'));
  bar.addEventListener('pointerdown', e => e.preventDefault()); T.addEventListener('input', place); T.addEventListener('blur', () => setTimeout(() => ed === E && document.activeElement !== T && E.end(), 0)); T.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); E.end(); } });
  E.end = () => { if (ed !== E) return; ed = null; const t = T.value.replace(/\s+$/, ''); T.remove(); bar.remove(); if (E.up && A().s.V.y === E.up[1]) A().shift(0, E.up[0] - E.up[1]); if (old) old._hide = false; const same = old && t === (old.g || '') && E.z === old.w && E.c === old.c && E.f === old.f; if (!same && (t || old || E.f)) { const h = E.f ? max(h0, lines(t, E.z, E.w - PAD * 2).length * E.z * LH + PAD * 2) : lines(t, E.z, E.w).length * E.z * LH, q = quad(E.x, E.y, E.x + E.w, E.y + h), a = fr && fr.a || 0, P = a ? q.map((v, i) => { const j = i - i % 3, dx = q[j] - E.x, dy = q[j + 1] - E.y; return i % 3 === 0 ? E.x + dx * Math.cos(a) - dy * Math.sin(a) : i % 3 === 1 ? E.y + dx * Math.sin(a) + dy * Math.cos(a) : v; }) : q, s = (t || E.f) && M.mkStroke({ sh: old ? old.sh : sheet().id, k: 't', c: E.c, w: E.z, g: t.slice(0, 4000), f: E.f, P, o: old ? old.o || old.t0 : undefined }); if (A().s.pg === E.pg) { A().push(M.edit(E.pg, s ? [s] : [], old ? [old] : [])); } else M.edit(E.pg, s ? [s] : [], old ? [old] : []); } touch(); A().refresh(); };
  E.place = place; document.getElementById('app').append(T, bar);
  if (matchMedia('(pointer:coarse)').matches && !old) { const a = A().area(), [, sy] = A().P2S(0, E.y); if (sy > A().s.ch * .4) { const y0 = A().s.V.y; A().shift(0, a.t + 60 - sy); E.up = [y0, A().s.V.y]; } }   // 자판에 가리지 않게 올렸다가, 다 쓰면 제자리로
  place(); T.focus({ preventScroll: true }); T.setSelectionRange(T.value.length, T.value.length); void V;
}
HY.stick = { need, url, is, draw, hit, inside, boxOf, quad, frame, NOTE, PAD, seen, edge, lines, LH, at, flip, all, tapes, strip, live, photo, question, write, load, blobOf, KEY, TAPE, shade, get on() { return !!ed; }, sync() { ed && ed.place(); }, end() { ed && ed.end(); } };
})();
