/* acct.js — 구글 계정
   나눠 쓰는 판에서만 켜진다(drive.js 가 있을 때). 비밀번호는 구글 화면에만 넣는다. 이 앱도 서버도 보지 못한다.
   로그인은 잠긴 표로 이 기기에 남아서 앱을 껐다 켜도 풀리지 않는다 */
(function () {
'use strict';
const HY = window.HY, M = HY.store, G = HY.gd; if (!G) return;
const UA = navigator.userAgent, el = (...a) => HY.app.el(...a), toast = (...a) => HY.app.toast(...a), GB = n => n < 1e9 ? `${Math.max(1, Math.round(n / 1e6))}MB` : `${(n / 1e9).toFixed(n < 1e10 ? 1 : 0).replace(/\.0$/, '')}GB`;
let me = null, left = false, came = '', shut = null, ready = null;

/* ── 들어가기 ── */
const inapp = /KAKAOTALK/i.test(UA) ? '카톡' : /NAVER\(|Instagram|FBAN|FBAV|\bLine\//i.test(UA) ? '이 앱' : '';
/* 카톡 안에서 연 화면에서는 구글이 로그인을 막는다. 사파리나 크롬으로 넘긴다 */
function outside(u = location.href) {
  if (/KAKAOTALK/i.test(UA)) { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(u); return; }
  box('브라우저에서 열어 주세요', [el('p', {}, '지금 화면에서는 구글이 로그인을 막아요. 아래 주소를 사파리나 크롬에서 열면 돼요.'), el('p', { cls: 'url' }, u), el('div', { cls: 'go' }, el('button', { on: { click: () => shut() } }, '닫기'), el('button', { type: 'submit', on: { click: async e => { try { await navigator.clipboard.writeText(u); e.target.textContent = '복사했어요'; } catch (x) { e.target.textContent = '길게 눌러 복사하세요'; } } } }, '주소 복사'))]);
}
async function login() {
  if (inapp) return outside(); if (navigator.onLine === false) return toast('인터넷이 이어져야 로그인할 수 있어요'); await M.flushLocal(); const c = await (G.S.conf ? Promise.resolve(G.S.conf) : ready).catch(() => null);
  if (c && !c.ready) return box('아직 구글과 이어지지 않았어요', [el('p', {}, '이 앱을 올린 사람이 구글 연결을 마치면 로그인할 수 있어요. 그때까지 쓴 것은 이 기기에 있어요.'), el('div', { cls: 'go' }, el('button', { type: 'submit', on: { click: () => shut() } }, '닫기'))]);
  /* 이 기기만 아는 말(v)을 남기고 그 지문(c)만 보낸다. 돌아올 때 받은 표는 이 말이 있어야 열린다 */
  const b = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), v = b(crypto.getRandomValues(new Uint8Array(32))), ch = b(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))), r = /^#r=([\w-]+)/.exec(location.hash);
  await M.base.put('knock', v); location.href = `${G.DOOR}/auth/go?c=${ch}${r ? '&r=' + r[1] : ''}${me ? '&hint=' + encodeURIComponent(me.mail) : ''}`;
}

/* ── 켤 때 ── */
async function boot() {
  const q = new URLSearchParams(location.hash.slice(1)); came = q.get('g') || ''; const k = q.get('k'); if (came) { history.replaceState(null, '', location.pathname + (q.get('r') ? '#r=' + q.get('r') : '')); }
  if (came === 'in') { const v = await M.base.get('knock'); try { if (!k || !v) throw { code: 'unavailable' }; await G.ask('take', 'POST', 20000, { k, v }); } catch (e) { came = 'again'; } }
  if (came) await M.base.del('knock');
  G.S.conf = await M.base.get('conf') || null; ready = G.conf(); ready.catch(() => { }); G.S.onout = () => toast('구글과 연결이 풀렸어요. 쓴 것은 이 기기에 있어요', '다시 잇기', login);
  left = !!await M.base.get('left'); if (came === 'in') { left = false; await M.base.del('left'); } if (left) G.ask('out').then(() => M.base.del('left')).catch(() => { });   // 끊긴 채 로그아웃한 것 마저 닫기
  me = await M.base.get('who') || null;
  if (came === 'in') { try { await G.token(true); const w = G.tokenMe; if (w) { me = w; await M.base.put('who', me); } } catch (e) { came = 'far'; } }
  if (me) { G.S.me = me; M.use(me.id); await G.wakeUp(); HY.cloud = G.cloud; return; }
  /* 브라우저 기록은 지워졌는데 로그인이 남아 있으면 저절로 다시 들어간다 */
  if (!left && !came) G.token().then(async () => { const w = G.tokenMe; if (!w) return; await M.flushLocal(); await M.base.put('who', w); location.reload(); }).catch(() => { });
}
/* 로그인하기 전에 이 기기에서 쓰던 종이와 파일을 드라이브로 옮긴다 */
async function carry(merge) {
  if (!me) return; const st = await M.base.all('st:'), K = Object.keys(st); if (!K.length) return; const pg = await M.base.all('pg:');
  for (const p of ['im:', 'th:', 'tx:']) for (const k of await M.base.keys(p)) if (await M.kv.get(k) === undefined) await M.kv.put(k, await M.base.get(k));
  merge({ folds: await M.base.get('fold') || {}, stacks: K.map(k => ({ s: st[k], p: Object.fromEntries(st[k].pages.filter(p => pg['pg:' + p.id]).map(p => [p.id, pg['pg:' + p.id]])) })) });
  await M.flushLocal(); const c = await M.base.get('conf'), s = await G.ses.get(); await M.base.wipe(); await M.base.put('who', me); await G.ses.set(s); if (c) await M.base.put('conf', c);
}

/* ── 창 ── */
function box(title, kids, onclose) {
  if (shut) shut(); const d = el('dialog', { cls: 'dlg ac' }, el('h2', {}, title), ...kids.filter(Boolean)); const end = shut = () => { shut = null; d.close(); d.remove(); }; d.addEventListener('cancel', e => { e.preventDefault(); if (onclose !== false) end(); }); document.body.append(d); d.showModal(); return { d, end };
}
const FOOT = () => el('p', { cls: 'ft' }, '이 앱은 스스로 만든 파일만 볼 수 있어요. 드라이브의 다른 파일은 보지 못해요. ', el('a', { href: 'privacy.html', target: '_blank', rel: 'noopener', style: 'color:inherit' }, '개인정보 안내'));
/* 로그아웃: 못 올린 것이 있으면 먼저 알리고, 다 올라갔으면 이 기기에서 치운다 */
async function logout(sure) {
  if (!sure) { toast('로그아웃하는 중이에요'); await M.flushLocal(); await M.flushCloud().catch(() => { }); const n = M.S.left, f = HY.keep.files.left; if (n || f || !M.S.cloud) return box('아직 못 올린 것이 있어요', [el('p', {}, `${n ? `${n}쪽` : ''}${n && f ? '과 ' : ''}${f ? `파일 ${f}개` : ''}${n || f ? '는 이 기기에만 있어요. ' : '드라이브에 닿지 못해서 모두 올라갔는지 모르겠어요. '}지금 로그아웃하면 이 기기에서 지워져요.`), el('div', { cls: 'go' }, el('button', { on: { click: () => shut() } }, '그대로 있기'), el('button', { cls: 'del', type: 'submit', on: { click: () => logout(true) } }, '지우고 로그아웃'))]); }
  const w = M.base; await w.put('left', 1); await G.ask('out', 'POST', 6000).then(() => w.del('left')).catch(() => { }); await M.kv.wipe(); await w.del('who'); M.bye(M.kv.name, 2); location.reload();
}
async function mine() {
  const u = el('p', {}, '확인하는 중이에요'), bar = el('div', { cls: 'bar' }, el('i')), see = el('a', { cls: 'li', target: '_blank', rel: 'noopener', href: 'https://drive.google.com/drive/my-drive' }, '드라이브에서 보기', el('small', {}, 'hy note 폴더'));
  box(me.mail || me.name, [bar, u, see, el('button', { cls: 'li', on: { click: () => { shut(); logout(); } } }, '로그아웃'), el('div', { cls: 'go' }, el('button', { on: { click: () => shut() } }, '닫기')), FOOT()]);
  G.folder().then(id => see.href = 'https://drive.google.com/drive/folders/' + id).catch(() => { });
  try { const q = (await G.about()).storageQuota, l = +q.limit, n = +q.usage; if (!l) { bar.remove(); u.textContent = `${GB(n)} 썼어요. 자리 제한이 없어요`; return; } u.textContent = `${GB(l)} 가운데 ${GB(n)} 썼어요. 메일과 사진까지 더한 크기예요`; bar.firstChild.style.width = Math.min(100, 100 * n / l) + '%'; if (n > l * .9) bar.className = 'bar full'; } catch (e) { u.textContent = '드라이브에 닿지 못했어요. 인터넷을 확인해 주세요'; }
}
/* 드라이브에서 필기 기록을 지웠을 때 */
async function revive() { toast('되살리는 중이에요'); try { if (await G.revive() === 'reload') { location.reload(); return; } toast('되살렸어요'); } catch (e) { toast('드라이브에 닿지 못했어요. 잠시 뒤 다시 해 주세요'); } }

HY.acct = {
  boot, carry, login, outside, inapp, box, get me() { return me; }, get out() { return G.S.out; },
  row(el, hide) {
    const li = (t, s, f, c = '') => el('button', { cls: 'li ' + c, on: { click: () => { hide(); f(); } } }, t, s ? el('small', {}, s) : null), no = G.S.conf && !G.S.conf.ready;
    return el('div', {}, G.S.lost ? li('되살리기', '', revive, 'hot') : null, me && !G.S.out ? li('내 구글 드라이브', me.mail, mine) : no ? null : li(me ? '다시 잇기' : '구글 드라이브에 잇기', me ? me.mail : '다른 기기에서도 이어 쓰기', login, 'hot'));
  },
  /* 로그인하고 돌아왔을 때 한마디, 처음 열었을 때 한 번 묻기 */
  async hello() {
    if (came === 'in') M.bye(M.base.name, 1); if (came === 'in') return toast(`${me.name} 님의 구글 드라이브에 보관해요`); if (came === 'no') return toast('구글 로그인을 그만뒀어요', '다시 하기', login); if (came === 'far' || came === 'again') return toast(came === 'far' ? '구글에 닿지 못했어요' : '로그인 시간이 지났어요', '다시 하기', login);
    if (came === 'scope') return box('드라이브 칸을 켜 주세요', [el('p', {}, '구글 화면에서 드라이브라고 적힌 칸을 켜야 필기를 보관할 수 있어요.'), el('div', { cls: 'go' }, el('button', { on: { click: () => shut() } }, '나중에'), el('button', { type: 'submit', on: { click: login } }, '다시 하기')), FOOT()]);
    let seen = 1; try { seen = localStorage.getItem('hy-gyeop-hello'); } catch (e) { } if (me || seen || /^#r=/.test(location.hash)) return; const c = await ready.catch(() => null); if (!c || !c.ready || me) return; try { localStorage.setItem('hy-gyeop-hello', '1'); } catch (e) { }
    box('필기를 어디에 둘까요', [el('p', {}, '구글 드라이브에 두면 아이패드와 PC에서 이어 쓰고, 브라우저 기록을 지워도 그대로예요.'), el('div', { cls: 'st' }, el('button', { type: 'submit', on: { click: login } }, '내 구글 드라이브'), el('button', { on: { click: () => shut() } }, '이 기기에만', el('small', {}, '나중에 드라이브로 옮길 수 있어요'))), FOOT()]);
  }
};
})();
