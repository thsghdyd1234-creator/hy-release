/* rec.js — 강의 녹음
   쓰면서 녹음하고, 나중에 글씨를 누르면 그때 들은 말이 나온다. 획마다 쓴 시각이 이미 있으므로 녹음은 '언제 시작해서 언제 쉬었나'만 적는다.
   녹음은 5초마다 이 기기에 적어 두어서, 앱이 꺼져도 거기까지는 남는다. 다 되면 묶음의 파일이 되어 PDF처럼 보관된다
     st.files[번호] = { au: 1, name, size, t0, du, sg: [[시각, 소리 자리]…], ty, asset, gone, gm } */
(function () {
'use strict';
const HY = window.HY, M = HY.store, { max, min, abs, round, hypot } = Math, now = Date.now, $ = id => document.getElementById(id), A = () => HY.app, el = (...a) => HY.app.el(...a);
const ok_ = () => { try { const p = document.permissionsPolicy || document.featurePolicy; return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) && (!p || p.allowsFeature('microphone')); } catch (e) { return true; } };
const mmss = ms => { const s = max(0, round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), z = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${z}` : `${m}:${z}`; }, long = ms => ms < 60000 ? `${max(1, round(ms / 1000))}초` : ms < 3600000 ? `${round(ms / 60000)}분` : `${Math.floor(ms / 3600000)}시간 ${round(ms % 3600000 / 60000)}분`;
const at_ = s => s.o || s.t0, when = t => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}시 ${String(d.getMinutes()).padStart(2, '0')}분`; };
/* 시각 ↔ 소리 자리 */
const toAu = (f, t) => { const S = f.sg; let r = null; for (let i = 0; i < S.length; i++) { const e = (i + 1 < S.length ? S[i + 1][1] : f.du) - S[i][1]; if (t < S[i][0]) return r === null ? S[i][1] : r; r = S[i][1] + min(e, t - S[i][0]); } return r; };
const toWall = (f, a) => { const S = f.sg; let k = S[0]; for (const s of S) if (s[1] <= a) k = s; return k[0] + a - k[1]; };
const covers = (f, t) => t >= f.sg[0][0] - 1500 && t <= toWall(f, f.du) + 1500;
const all = () => M.D.stacks.filter(s => !s.gone).flatMap(s => Object.entries(s.files || {}).filter(([, f]) => f.au && !f.gone).map(([k, f]) => ({ k, f, s })));
/* 이 묶음의 녹음, 그리고 다른 노트에서 녹음하는 동안 여기에 쓴 것이 있으면 그것도 */
const listOf = st => all().filter(r => r.s === st || st.pages.some(p => p.S.some(s => s.t1 === 0 && covers(r.f, at_(s))))).sort((a, b) => b.f.t0 - a.f.t0);

/* ── 녹음 ── */
let R = null;
const head = () => M.base.put('ar:' + R.id, { st: R.st.id, t0: R.t0, sg: R.sg, du: long_(), ty: R.ty, n: R.n, hb: now() });
const long_ = () => R.au + (R.on ? now() - R.from : 0);
async function start() {
  if (R) return; const { st } = A().s; A().hidePop(); stopPlay(); let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
  catch (e) { return A().toast(e && e.name === 'NotAllowedError' ? '마이크를 허락해야 녹음할 수 있어요. 기기 설정에서 이 앱의 마이크를 켜 주세요' : e && e.name === 'NotFoundError' ? '마이크를 찾지 못했어요' : '마이크를 켜지 못했어요. 앱을 완전히 껐다 켜 보세요'); }
  const ty = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)) || ''; let mr; try { mr = new MediaRecorder(stream, { ...(ty ? { mimeType: ty } : {}), audioBitsPerSecond: 40000 }); } catch (e) { stream.getTracks().forEach(t => t.stop()); return A().toast('이 브라우저에서는 녹음이 안 돼요'); }
  R = { id: M.uid(), st, t0: now(), sg: [[now(), 0]], au: 0, from: now(), on: true, n: 0, got: 0, last: now(), ty: (mr.mimeType || ty || 'audio/mp4').split(';')[0], mr, stream, jobs: Promise.resolve() }; const r = R;
  mr.ondataavailable = e => { if (!e.data || !e.data.size) return; r.got += e.data.size; r.last = now(); const k = `ar:${r.id}:${String(r.n++).padStart(6, '0')}`, b = e.data; r.jobs = r.jobs.then(() => M.base.put(k, b)).then(() => R === r && head()).catch(() => { r.bad = 1; }); };
  mr.onstop = () => done(r); const tr = stream.getAudioTracks()[0]; tr.onmute = () => R === r && r.on && pause(1); tr.onunmute = () => R === r && !r.on && r.auto && resume(); tr.onended = () => { if (R === r) { r.cut = 1; stop(); } };
  mr.start(5000); await head(); bar(); awake(); r.tick = setInterval(() => { if (R !== r) return clearInterval(r.tick); if (r.on && !r.got && now() - r.from > 11000) { r.cut = 2; return stop(); } bar(); }, 500);
  if (!A().LS.get('told-rec', 0)) { A().LS.set('told-rec', 1); A().toast('녹음하고 있어요. 화면을 끄면 멈추니 켜 두세요. 수업이면 먼저 여쭤보세요'); }
}
function pause(auto) { if (!R || !R.on) return; R.au = long_(); R.on = false; R.auto = !!auto; try { R.mr.pause(); } catch (e) { } head(); bar(); if (auto) A().toast('마이크가 멈춰서 녹음도 쉬고 있어요'); }
function resume() { if (!R || R.on) return; try { R.mr.resume(); } catch (e) { } R.on = true; R.auto = false; R.from = R.last = now(); R.sg.push([now(), R.au]); head(); bar(); }
function stop() { if (!R) return; R.au = long_(); R.on = false; try { R.mr.state === 'inactive' ? done(R) : R.mr.stop(); } catch (e) { done(R); } }
async function done(r) {
  if (r.over) return; r.over = 1; r.stream.getTracks().forEach(t => t.stop()); clearInterval(r.tick); await r.jobs; if (R === r) R = null; bar();
  const k = await gather(r.id, { st: r.st.id, t0: r.t0, sg: r.sg, du: r.au, ty: r.ty }); if (!k) return A().toast(r.cut === 2 ? '소리가 들어오지 않아요. 앱을 완전히 껐다 켠 다음 다시 해 보세요' : '녹음된 소리가 없어요');
  A().toast((r.cut ? '마이크가 끊겨서 여기까지 담았어요, ' : '녹음을 담았어요, ') + long(r.au), '들어 보기', () => play(k));
}
/* 조각을 모아 파일 하나로 */
async function gather(id, h) {
  const B = M.base, K = (await B.keys(`ar:${id}:`)).sort(), P = []; for (const k of K) { const b = await B.get(k); if (b) P.push(b); } const wipe = async () => { for (const k of [...K, 'ar:' + id]) await B.del(k); }; const st = M.D.stacks.find(s => s.id === h.st) || A().s.st;
  if (!P.length || !(h.du > 300)) { await wipe(); return ''; } const b = new Blob(P, { type: h.ty }), key = M.uid(); await M.kv.put('im:' + key, b); st.files[key] = { au: 1, name: '녹음 ' + when(h.t0), size: b.size, t0: h.t0, du: round(h.du), sg: h.sg, ty: h.ty }; M.touchStack(st); await M.flushLocal(); await wipe(); A().later(st.pages); return key;
}
/* 녹음하다가 앱이 꺼졌으면 다음에 켤 때 살린다 */
async function rescue() { const B = M.base; let n = 0; for (const k of await B.keys('ar:')) { if (k.split(':').length !== 2 || R && k === 'ar:' + R.id) continue; const h = await B.get(k); if (!h || now() - h.hb < 20000) continue; if (await gather(k.slice(3), h)) n++; } if (n) A().toast('앱이 꺼지기 전까지 녹음한 것을 담아 뒀어요'); }
let wl = null; async function awake() { try { if (navigator.wakeLock && !wl && document.visibilityState === 'visible') { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => wl = null); } } catch (e) { } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') { if (R) head(); return; } if (!R) return; awake(); const t = R.stream.getAudioTracks()[0]; if (t.readyState === 'ended') { R.cut = 1; stop(); } });
addEventListener('beforeunload', e => { if (R) { e.preventDefault(); e.returnValue = ''; } });

/* ── 듣기 ── */
let P = null, raf = 0; const SP = [1, 1.25, 1.5, 2, .75];
async function play(k, at) {
  const r = all().find(q => q.k === k); if (!r) return; if (P && P.k === k) { if (at !== undefined) seek(at); return P.a.play().catch(() => { }); } if (R) return A().toast('녹음을 끝내면 들을 수 있어요'); stopPlay();
  let b = await M.kv.get('im:' + k); if (!b && r.f.asset) { A().toast('녹음을 받는 중이에요'); b = await HY.files.get(r.f.asset).catch(() => null); if (b) { b = new Blob([b], { type: r.f.ty }); await M.kv.put('im:' + k, b); } } if (!b) return A().toast('녹음을 아직 받지 못했어요. 인터넷이 이어지면 다시 해 주세요'); HY.room && HY.room.seen(k, b.size);
  const a = new Audio(), u = URL.createObjectURL(b), p = P = { ...r, a, u, n: -1, sp: 0, touch: 0 }; a.preload = 'auto'; a.src = u; a.onended = () => { bar(); A().req(); }; a.onplay = a.onpause = () => { bar(); loop(); }; a.onerror = () => { if (P === p) { stopPlay(); A().toast('이 기기에서는 이 녹음이 안 열려요'); } };
  /* 브라우저가 녹음한 파일에는 길이가 안 적혀 있을 때가 있다. 끝까지 한 번 훑게 하면 어디로든 건너뛸 수 있다 */
  await new Promise(z => { a.onloadedmetadata = () => { if (isFinite(a.duration)) return z(); a.ontimeupdate = () => { a.ontimeupdate = null; a.currentTime = 0; setTimeout(z, 60); }; a.currentTime = 1e7; }; setTimeout(z, 4000); }); if (P !== p) return; p.f.sg = p.f.sg || [[p.f.t0, 0]]; a.currentTime = (at || 0) / 1000; bar(); a.play().catch(() => bar()); A().req(); if (!A().LS.get('told-au', 0)) { A().LS.set('told-au', 1); A().toast('글씨를 누르면 그때 들은 말이 나와요'); }
}
const pos = () => P ? P.a.currentTime * 1000 : 0;
function seek(ms) { P.a.currentTime = max(0, min(P.f.du - 100, ms)) / 1000; P.n = -1; P.touch = 0; follow(); bar(); }
function stopPlay() { if (!P) return; P.a.pause(); P.a.onerror = null; P.a.removeAttribute('src'); URL.revokeObjectURL(P.u); P = null; cancelAnimationFrame(raf); bar(); A().req(); }
function loop() { cancelAnimationFrame(raf); if (!P || P.a.paused) return; raf = requestAnimationFrame(() => { follow(); if (now() - (P.d || 0) > 200) { P.d = now(); paintBar(); } loop(); }); }
/* 아직 안 쓴 글씨는 흐리게, 쓰는 쪽을 따라간다 */
function follow() {
  if (!P) return; const { st } = A().s, w = toWall(P.f, pos()) + 250; let n = 0, last = null; for (const p of st.pages) for (const s of p.S) if (s.t1 === 0) { const t = at_(s); if (t <= w && covers(P.f, t)) { n++; if (!last || t > last[1]) last = [p, t]; } } if (n === P.n) return; P.n = n; if (last && !P.a.paused && now() - P.touch > 5000 && last[0] !== A().s.pg && w - last[1] < 4000) { A().setPage(st.pages.indexOf(last[0])); A().glide(A().fitView()); } A().req();
}
function late(p) { if (!P) return null; const w = toWall(P.f, pos()) + 250, S = new Set(); for (const s of p.S) { const t = at_(s); if (s.t1 === 0 && t > w && covers(P.f, t)) S.add(s.id); } return S.size ? S : null; }
/* 듣는 동안 글씨를 톡 누르면 그때로. 써 둔 글씨가 아니거나 끌면 평소처럼 */
let d0 = null; const near = (x, y) => { const [px, py, p] = hit(x, y); if (!p) return null; let b = null, z = 14 / A().s.V.s; for (const s of p.S) { if (s.t1 !== 0 || !s.P || !covers(P.f, at_(s)) || s.b && (px < s.b[0] - z || px > s.b[2] + z || py < s.b[1] - z || py > s.b[3] + z)) continue; const Q = s.P, st_ = Array.isArray(Q[0]) ? null : 3; let m = 1e9; if (st_) for (let i = 0; i + 1 < Q.length; i += st_) m = min(m, hypot(Q[i] - px, Q[i + 1] - py)); else for (const q of Q) m = min(m, hypot(q[0] - px, q[1] - py)); if (m < z && (!b || m < b[1])) b = [s, m]; } return b && b[0]; };
const hit = (x, y) => { const { V, st } = A().s, Y = (y - V.y) / V.s, X = (x - V.x) / V.s; for (let i = 0; i < st.pages.length; i++) { const t = A().top(i), l = A().left(i), p = st.pages[i]; if (Y >= t && Y <= t + p.h && (!A().duo() || X >= l && X <= l + p.w)) return [X - l, Y - t, p]; } return [0, 0, null]; };
addEventListener('pointerdown', e => { if (!P) return; if (e.target.id !== 'c1') { d0 = null; return; } P.touch = now(); d0 = d0 ? null : { x: e.offsetX, y: e.offsetY, t: now(), id: e.pointerId, m: 0 }; }, true);
addEventListener('pointermove', e => { if (d0 && e.pointerId === d0.id && hypot(e.offsetX - d0.x, e.offsetY - d0.y) > 7) d0.m = 1; }, true);
addEventListener('pointerup', e => { const d = d0; if (!P || !d || e.pointerId !== d.id) return; d0 = null; if (d.m || now() - d.t > 400) return; const s = near(d.x, d.y); if (!s) return; A().cancel(); seek(toAu(P.f, at_(s)) - 1500); if (P.a.paused) P.a.play().catch(() => { }); }, true);
addEventListener('pointercancel', () => d0 = null, true);

/* ── 막대 하나: 녹음 중이거나 듣는 중일 때만 아래에 뜬다 ── */
const I = { play: '<path d="M5 3l9 5.500L5 14z"/>', pause: '<path d="M4 3h3v10H4zM9 3h3v10H9z"/>', x: '<path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.600"/>', back: '<path d="M8 3 3.500 8 8 13M13 3 8.500 8l4.500 5" fill="none" stroke="currentColor" stroke-width="1.600"/>' }, ic = (k, nm, f, c) => el('button', { 'aria-label': nm, cls: c || '', html: `<svg viewBox="0 0 16 16" aria-hidden="true">${I[k]}</svg>`, on: { click: f } });
function bar() {
  let b = $('rbar'); const b0 = $('cRec'); if (b0) b0.classList.toggle('on', !!R); const k = R ? `r${R.on}` : P ? `p${P.k}${P.a.paused}${P.sp}${A().s.st.id}` : ''; if (!k) { b && b.remove(); return; } if (!b) { b = el('div', { id: 'rbar', role: 'group', 'aria-label': '녹음' }); $('app').append(b); b._k = ''; }
  if (b._k !== k) { b._k = k; b.className = R ? 'rec' : 'play'; if (R) b.replaceChildren(el('i', { cls: R.on ? 'dot' : 'dot off' }), el('b', { cls: 'tm' }), el('span', { cls: 'wh' }, R.on ? '녹음하는 중' : '쉬는 중'), el('button', { on: { click: () => R.on ? pause() : resume() } }, R.on ? '쉬기' : '이어서'), el('button', { cls: 'end', on: { click: stop } }, '끝'));
    else { const c = el('canvas'), go = e => { const q = c.getBoundingClientRect(); seek((e.clientX - q.left) / q.width * P.f.du); }; c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); go(e); c.onpointermove = go; }); c.addEventListener('pointerup', () => c.onpointermove = null); b.replaceChildren(ic(P.a.paused ? 'play' : 'pause', P.a.paused ? '듣기' : '멈추기', () => P.a.paused ? (P.f.du - pos() < 300 && seek(0), P.a.play()) : P.a.pause(), 'pp'), ic('back', '10초 전', () => seek(pos() - 10000)), c, el('b', { cls: 'tm' }), el('button', { cls: 'sp', 'aria-label': '빠르기', on: { click: () => { P.sp = (P.sp + 1) % SP.length; P.a.playbackRate = SP[P.sp]; bar(); } } }, SP[P.sp] + '배'), ic('x', '듣기 끝', stopPlay)); } }
  if (R) { b.querySelector('.tm').textContent = mmss(long_()); b.querySelector('.dot').classList.toggle('wait', R.on && now() - R.last > 9000); } else paintBar();
}
/* 막대에 글씨를 쓴 때를 금으로 긋는다. 어디서 많이 적었는지 보인다 */
function paintBar() {
  const b = $('rbar'), c = b && b.querySelector('canvas'); if (!c || !P) return; const r = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight, g = c.getContext('2d'), S = getComputedStyle(b), ink = S.getPropertyValue('--ink') || '#17181A', x = w * min(1, pos() / P.f.du); if (c.width !== round(w * r)) { c.width = round(w * r); c.height = round(h * r); } g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
  g.fillStyle = ink; g.globalAlpha = .28; g.fillRect(0, h / 2 - .75, w, 1.5); for (const p of A().s.st.pages) for (const s of p.S) if (s.t1 === 0 && covers(P.f, at_(s))) { const q = w * toAu(P.f, at_(s)) / P.f.du; g.globalAlpha = q <= x ? .85 : .3; g.fillRect(q, h / 2 - 8, 1.2, 16); } g.globalAlpha = 1; g.fillRect(0, h / 2 - 1.25, x, 2.5); g.fillRect(x - 1.5, h / 2 - 12, 3, 24);
  b.querySelector('.tm').textContent = `${mmss(pos())} / ${mmss(P.f.du)}`;
}
function drop(k) { const r = all().find(q => q.k === k); if (!r) return; if (P && P.k === k) stopPlay(); const set = v => { r.f.gone = v ? now() : 0; r.f.gm = max(now(), (r.f.gm || 0) + 1); M.touchStack(r.s); }; set(1); A().toast('녹음을 지웠어요', '무르기', () => set(0)); }
function menu(a) {
  const L = listOf(A().s.st); if (!L.length && !R) return start();
  A().pop(a, [el('h2', {}, '강의 녹음'), R ? null : el('button', { cls: 'li hot', on: { click: start } }, '새로 녹음하기'), ...L.map(r => el('div', { cls: 'au' }, el('button', { cls: 'li', on: { click: () => { A().hidePop(); play(r.k); } } }, el('span', {}, r.f.name.replace(/^녹음 /, '')), el('small', {}, long(r.f.du))), el('button', { cls: 'xx', 'aria-label': r.f.name + ' 지우기', html: `<svg viewBox="0 0 16 16">${I.x}</svg>`, on: { click: () => { A().hidePop(); drop(r.k); } } }))), L.length ? el('p', {}, '듣는 동안 글씨를 누르면 그때로 가요.') : null]);
}
HY.rec = { menu, start, stop, pause, resume, play, seek, late, listOf, toAu, toWall, rescue, bar, get on() { return !!R; }, get p() { return P; }, get r() { return R; } };
const b = $('cRec'); if (b) { b.hidden = !ok_(); b.onclick = e => menu(e.currentTarget); }
})();
