/* sample.js — 처음 열었을 때 들어 있는 보기용 종이
   배치도는 법규 검토 때 쓴 실제 도면, 도서관은 hy Layer Export 에 든 견본 도면, 필기는 모두 보기용.
   획도 사람이 쓴 것처럼 시각과 필압이 들어 있다 */
(function () {
'use strict';
const HY = window.HY, { mkStroke, mkSheet, mkPage, mkStack } = HY.store;
const BLACK = '#17181A', RED = '#CF2A1E', BLUE = '#1D55B0', YEL = '#FFD400';
const T = (d, h, m) => new Date(2026, 11, d, h, m).getTime();

function pen(pg, hand) {
  let seed = 7, t = 0, sh = null, n = 0;
  const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, J = a => (R() - .5) * 2 * a;
  const put = (P, o) => { let l = 0; for (let i = 3; i < P.length; i += 3) l += Math.hypot(P[i] - P[i - 3], P[i + 1] - P[i - 2]); const du = Math.round(50 + l * 14); const s = mkStroke(Object.assign({ id: pg.id + '-' + sh.id + '-' + n++, sh: sh.id, P, t0: t, du, seed: 1, dev: 'seed' }, o)); pg.S.push(s); t += du + 70 + R() * 90; return s; };
  const api = {
    link(ss, a, n) { const b = ss.reduce((b, s) => [Math.min(b[0], s.b[0]), Math.min(b[1], s.b[1]), Math.max(b[2], s.b[2]), Math.max(b[3], s.b[3])], [1e9, 1e9, -1e9, -1e9]); const s = mkStroke({ id: `${pg.id}-${sh.id}-l${pg.S.length}`, sh: sh.id, k: 'l', c: HY.link.INK, w: 0, g: a + '\n' + n, P: HY.stick.quad(...b), t0: t, du: 60, dev: 'seed' }); pg.S.push(s); return s; },   // 실. 번호를 따로 매겨 다른 획의 번호가 밀리지 않는다
    on(s, at) { sh = s; t = at; return api; }, at(v) { t = v; return api; }, wait(ms) { t += ms; return api; },
    /* 손글씨 한 줄. y 는 글자 밑선, h 는 글자 높이(mm) */
    text(str, x, y, h, c = BLACK, w = .42) {
      const k = h / .54 / 100; let cx = x; const out = [], sl = J(.006);
      for (const ch of str) {
        if (ch === ' ') { cx += h * .62; t += 160; continue; }
        const G = hand[ch]; if (!G) { cx += h * .6; continue; }
        const ks = k * (1 + J(.05)), ox = cx + J(h * .02), oy = y - 66 * ks + J(h * .05) + (cx - x) * sl, sk = J(.05);
        for (const q of G[1]) { const P = []; for (let i = 0; i < q.length; i += 3) P.push(ox + (q[i] - q[i + 1] * sk + J(.7)) * ks, oy + (q[i + 1] + J(.7)) * ks, Math.max(.2, Math.min(.85, q[i + 2] / 112 + J(.03)))); out.push(put(P, { c, w })); }
        cx += G[0] * ks * .985;
      }
      t += 500; api.end = cx; (pg.T0 = pg.T0 || []).push({ ss: out, t: str }); return out;
    },
    /* 손으로 그은 선: 가운데가 살짝 흐르고 끝이 가벼운 */
    line(pts, c = BLACK, w = .5, wob = .35) {
      const P = [], m = pts.length / 2; let ph = R() * 6;
      for (let i = 0; i < m - 1; i++) {
        const ax = pts[i * 2], ay = pts[i * 2 + 1], bx = pts[i * 2 + 2], by = pts[i * 2 + 3], l = Math.hypot(bx - ax, by - ay), k = Math.max(2, Math.ceil(l / 5));
        for (let j = i ? 1 : 0; j <= k; j++) { const u = j / k; ph += .7 + R() * .5; P.push(ax + (bx - ax) * u + Math.sin(ph) * wob * .35 + J(wob * .2), ay + (by - ay) * u + Math.cos(ph * .8) * wob * .35 + J(wob * .2), .45 + J(.07)); }
        if (i < m - 2) P.push(...P.slice(-3));   // 꺾이는 곳은 두 번 찍어 뾰족하게
      }
      P[2] = .3; P[P.length - 1] = .25; return put(P, { c, w });
    },
    curve(pts, c = BLACK, w = .5) {                       // 점을 지나는 매끈한 곡선
      const P = [], m = pts.length / 2, g = (i, k) => pts[Math.max(0, Math.min(m - 1, i)) * 2 + k];
      for (let i = 0; i < m - 1; i++) for (let j = 0; j < 7; j++) { const u = j / 7, a = [0, 1].map(k => { const p0 = g(i - 1, k), p1 = g(i, k), p2 = g(i + 1, k), p3 = g(i + 2, k); return .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u); }); P.push(a[0] + J(.09), a[1] + J(.09), .46 + J(.06)); }
      P.push(g(m - 1, 0), g(m - 1, 1), .25); P[2] = .3; return put(P, { c, w });
    },
    loop(cx, cy, rx, ry, c = RED, w = .7, turns = 1.12, rot = 0) {
      const P = [], k = 46, a0 = -2.2 + J(.3);
      for (let i = 0; i <= k; i++) { const a = a0 + i / k * Math.PI * 2 * turns, g = 1 + Math.sin(a * 1.5 + 1) * .035 + i / k * .035, x = Math.cos(a) * rx * g, y = Math.sin(a) * ry * g; P.push(cx + x * Math.cos(rot) - y * Math.sin(rot) + J(.12), cy + x * Math.sin(rot) + y * Math.cos(rot) + J(.12), .42 + J(.08)); }
      return put(P, { c, w });
    },
    arrow(pts, c = RED, w = .6, z = 3.2) { api.curve(pts, c, w); const n = pts.length, x = pts[n - 2], y = pts[n - 1], a = Math.atan2(y - pts[n - 3], x - pts[n - 4]); api.line([x - z * Math.cos(a - .5), y - z * Math.sin(a - .5), x, y, x - z * Math.cos(a + .5), y - z * Math.sin(a + .5)], c, w, .1); },
    box(x, y, z, c = BLACK, w = .45) {                   // 왼쪽 위에서 시작해 한 번에 그은 네모
      const C = [[x, y], [x, y + z], [x + z, y + z], [x + z, y], [x - .1, y + .1]].map(q => [q[0] + J(.14), q[1] + J(.14)]), P = [];
      C.forEach((q, i) => { if (i) { const o = C[i - 1]; P.push((q[0] + o[0]) / 2 + J(.08), (q[1] + o[1]) / 2 + J(.08), .5); } P.push(q[0], q[1], i ? .48 : .38); if (i && i < 4) P.push(q[0], q[1], .48); });
      put(P, { c, w }); t += 260;
    },
    check(x, y, z, c = RED, w = .7) { put([x + z * .12, y + z * .45, .45, x + z * .3, y + z * .7, .5, x + z * .45, y + z * .88, .62, x + z * .8, y + z * .2, .5, x + z * 1.35, y - z * .5, .28], { c, w }); },
    star(x, y, r, c = RED, w = .5) {                     // 한붓 별
      const P = []; for (let i = 0; i <= 5; i++) { const g = -Math.PI / 2 + i * Math.PI * .8 + Math.PI * .8 * 2, qx = x + r * Math.cos(g) + J(r * .06), qy = y + r * Math.sin(g) + J(r * .06); P.push(qx, qy, .48); if (i && i < 5) P.push(qx, qy, .48); }
      put(P, { c, w }); t += 200;
    },
    hi(x0, y0, x1, y1, c = YEL, w = 5) { put([x0, y0, .5, (x0 + x1) / 2, (y0 + y1) / 2 + .2, .5, x1, y1, .5], { c, w, k: 'h' }); },
    tree(x, y, r, c = BLACK, w = .35) { const P = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI * 2.05 - 1, q = r * (.86 + .17 * Math.abs(Math.sin(a * 3.5))); P.push(x + q * Math.cos(a), y + q * Math.sin(a), .42 + J(.08)); } put(P, { c, w }); api.line([x, y + r * .2, x + J(.2), y + r * 1.9], c, w, .1); },
    man(x, y, h, c = BLACK, w = .32) { const r = h * .09; const P = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * 6.4; P.push(x + r * Math.cos(a), y - h + r + r * Math.sin(a), .4); } put(P, { c, w }); api.line([x, y - h + r * 2, x + J(.1), y - h * .42], c, w, .05); api.line([x - h * .14, y - h * .02, x, y - h * .42, x + h * .15, y], c, w, .05); api.line([x - h * .17, y - h * .5, x, y - h * .74, x + h * .16, y - h * .47], c, w, .05); },
    kill(ss, at) { ss.forEach((s, i) => { s.t1 = at + i * 120; }); }
  };
  return api;
}

HY.buildSample = function (hand, plan, quiz, note) {
  const out = [];
  /* 필기 노트 */
  if (HY.book) {
    const st = HY.book.make('건축기사 필기 노트 (보기용)', { id: 'sF', made: T(21, 10, 0), cover: 'kraft', paper: 'line7' }), [, a] = st.pages, b = HY.book.sheet(st, 2, a.w, a.h, 'line7'), c = HY.book.sheet(st, 3, a.w, a.h, 'line7'); b.ord = a.ord + 1; c.ord = a.ord + 2; st.pages.push(b, c);
    let p = pen(a, hand).on(a.sheets[0], T(21, 10, 2)); const w = .42;
    const w1 = p.text('콘크리트 양생', 12, 22.4, 6.6, BLACK, .55), u1 = p.line([11.5, 25.6, 64, 25.2], BLACK, .5);
    p.text('- 마르지 않게 젖은 채로 둔다', 13, 36.8, 4.7, BLACK, w); p.text('- 보통 시멘트는 하루 평균 기온에 따라', 13, 43.8, 4.7, BLACK, w);
    p.text('15도 이상   5일', 24, 51.8, 4.7, BLACK, w); p.text('10도 이상   7일', 24, 58.8, 4.7, BLACK, w); p.text('5도 이상   9일', 24, 65.8, 4.7, BLACK, w); p.line([20.6, 47, 20.2, 66.4], BLACK, .45);
    p.at(T(21, 10, 20)); p.star(16.4, 77.6, 2.7, RED); p.text('추울수록 길게', 22, 79.8, 5, RED, .5); p.hi(22, 78, p.end, 77.8, undefined, 4.4);
    p.at(T(21, 10, 24)); p.text('조강은 며칠이더라?', 14, 93.8, 4.9, BLUE, w); p.box(13.4, 103.2, 4.4); const w2 = p.text('거푸집 떼는 때 외우기', 21, 107.8, 4.9, BLACK, w);
    p.at(T(21, 10, 40)); p.link(w1.concat(u1), 'hn:u/archp/a3u4', '콘크리트 타설 · 이음 · 양생');
    p.at(T(23, 20, 25)); p.check(13.4, 103.2, 4.4); p.link(w2, `gy:sF/${b.id}`, '건축기사 필기 노트 (보기용), 2쪽');
    p = pen(b, hand).on(b.sheets[0], T(23, 20, 2)); p.text('거푸집 떼는 때', 12, 22.4, 6.6, BLACK, .55); p.line([11.5, 25.6, 60, 25.2], BLACK, .5);
    const w3 = p.text('- 옆면은 5MPa 이상', 13, 36.8, 4.7, BLACK, w); p.text('- 밑면은 설계 강도의 2/3 이상, 그리고 14MPa 이상', 13, 50.8, 4.7, BLACK, w);
    p.line([20, 74, 158, 73.6], BLACK, .55); p.line([20, 82, 78, 81.8, 78, 97, 98, 97, 98, 81.8, 158, 81.6], BLACK, .55); p.line([76.4, 83.4, 76.4, 98.8, 99.8, 98.8, 99.8, 83.4], BLACK, .35); p.line([20, 83.6, 76, 83.4], BLACK, .35); p.line([100, 83.4, 158, 83.2], BLACK, .35);
    for (const x of [34, 60, 137, 153]) { p.line([x, 84, x + .2, 124], BLACK, .4); p.line([x - 3.4, 124.4, x + 3.6, 124.2], BLACK, .4); } p.line([84, 99.4, 84, 124], BLACK, .4); p.line([92, 99.4, 92, 124], BLACK, .4); p.line([16, 126.6, 163, 126], BLACK, .5);
    p.at(T(23, 20, 20)); p.arrow([117, 105, 108, 104, 101.4, 94], RED, .5, 2.6); p.text('옆면', 119, 107.4, 4.7, RED, w); p.arrow([47, 104, 46, 98, 45, 86], RED, .5, 2.6); p.text('밑면', 42.4, 110.6, 4.7, RED, w);
    p.at(T(23, 20, 12)); p.link(w3, 'hn:u/archp/a3u2#k:측면 거푸집 해체', '측면 거푸집 해체');
    p.at(T(23, 20, 30)); p.box(13.4, 138.2, 4.4); p.text('받침 기둥은 왜 남기는지 찾기', 21, 142.8, 4.9, BLACK, w);
    HY.store.arrange(st); st.seen = T(23, 20, 31); st.sample = 1; out.push(st);
  }
  /* 4 ── 노트로 보낸 것: 캐드 평면(고쳐서 두 번 보냄)과 스케치업 입면. data/note 의 파일은 두 툴이 보낼 꼴 그대로다 */
  if (note && note[0] && note[1]) {
    const C = HY.cad, seed = (j, key) => { const p = C.fromJob(j, j.geom); p.base.key = key; p.base.seed = 1; C.data.set(key, p.D); return p; }, p1 = seed(note[0], 'seed-plan1'), p2 = seed(note[1], 'seed-plan2'), pages = [];
    {
      const pg = mkPage({ id: 'sE1', w: p2.w, h: p2.h, kind: 'plain', scale: p2.scale, name: p2.name, base: p2.base }); pg.hist = [{ until: T(24, 10, 12), base: p1.base }]; pg.cloud = { r: C.diff(p1.D, p2.D).r, on: true }; pages.push(pg);
      const a = mkSheet({ id: 'a', name: '1차 확인', t: T(22, 18, 20), type: 'white', a: .1, z: 1 }), b = mkSheet({ id: 'b', name: '시선', t: T(23, 21, 10), type: 'white', a: .14, z: 2 }); pg.sheets.push(a, b);
      const p = pen(pg, hand).on(a, T(22, 18, 20));
      p.box(362.5, 136.6, 4.4, RED, .5); p.text('벽 900 내리기', 369.6, 141.2, 4.3, RED, .48); p.arrow([371, 144, 367, 149.5, 360, 149.6, 353, 146.4], RED, .6, 3);
      p.at(T(22, 18, 26)); p.arrow([196, 259, 188, 254, 184, 241], RED, .6, 3); p.text('유모차는 어디에 두지?', 199, 264.4, 5, RED, .5);
      p.on(b, T(23, 21, 10)); for (const y of [135.4, 146, 155]) p.line([222, 156, 109, y], BLUE, .4, .25); p.loop(223, 156, 2.4, 2.2, BLUE, .55);
      p.wait(900); p.star(142.6, 167.6, 2.9, BLUE, .5); p.text('책상에서 서가가 다 보이게', 147.8, 170.2, 4.4, BLUE, .48);
      p.on(a, T(24, 10, 20)); p.check(362.5, 136.6, 4.4, BLACK, .8);
    }
    if (note[2]) {
      const j = note[2], sc = 100, h = j.camera.height * 1000 / sc, w = h * 1.6, pg = mkPage({ id: 'sE2', w: 420, h: 297, kind: 'plain', scale: sc, name: j.name, base: { type: 'img', key: 'seed-elev', seed: 1, id: j.id, name: j.name, file: j.file, from: j.from, at: Date.parse(j.at), cam: j.camera, x: (420 - w) / 2, y: (297 - h) / 2, w, h } }); pages.push(pg);
      const a = mkSheet({ id: 'a', name: '첫 장', t: T(23, 21, 30), type: 'white', a: .1, z: 1 }); pg.sheets.push(a); const Z = z => 204.5 - 10 * z, p = pen(pg, hand).on(a, T(23, 21, 30));
      p.line([63.6, Z(4.92), 51.5, Z(4.92), 51.5, Z(4.5), 63.6, Z(4.5)], RED, .6, .15); for (let i = 0; i < 4; i++) p.line([53 + i * 3, Z(4.5), 51.6 + i * 3, Z(4.92)], RED, .32, .08); p.wait(500); p.text('처마 1.2m', 26, 143, 6, RED, .5); p.arrow([50, 145, 55, 148, 57, 153.6], RED, .55, 3);
      p.at(T(23, 21, 36)); p.box(64, 214.6, 5.2, RED, .5); p.text('창 높이 맞추기', 73, 220.2, 5.6, RED, .5); p.arrow([92, 212, 94, 205, 98, 197.6], RED, .55, 3);
      p.at(T(23, 21, 44)); p.line([142, Z(1.1), 178, Z(1.1) + .3, 226, Z(1.1) - .2, 284, Z(1.1)], BLUE, .5, .2); p.text('1.1m', 287, Z(1.1) + 1.6, 4.6, BLUE, .45); p.arrow([210, 214, 206, 210, 203, 205.6], BLUE, .5, 2.6); p.text('아이 눈에는 뭐가 보이나?', 212, 219, 5.6, BLUE, .5);
    }
    out.push(mkStack({ id: 'sE', title: '어린이 도서관 (보기용)', pages, made: T(22, 18, 5), seen: T(24, 10, 24), sample: 1 }));
  }
  /* 5 ── 빈 종이 */
  {
    const pg = mkPage({ id: 'sD1', w: 210, h: 297, kind: 'dot' }), a = mkSheet({ id: 'a', name: '첫 장', type: 'direct', t: T(24, 9, 0), a: 0, z: 1 }); pg.sheets.push(a);
    out.push(mkStack({ id: 'sD', title: '써 보는 종이', pages: [pg], made: T(24, 9, 0), seen: T(24, 9, 0), sample: 1 }));
  }
  for (const st of out) HY.store.arrange(st); for (const st of out) for (const pg of st.pages) pg.S.sort((x, y) => x.t0 - y.t0);
  return out;
};
})();
