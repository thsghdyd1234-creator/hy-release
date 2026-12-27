/* 연구실 PC 서버 대신 구글 드라이브 우편함(Code.gs)과 말한다. 화면(index.html)은 같은 것을 쓴다. PDF 는 아이패드가 직접 그린다. */
import * as pdfjs from './pdf/pdf.min.mjs';
import{arrange,clean,sizeText}from'./layout.js';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('./pdf/pdf.worker.min.mjs',import.meta.url).href;
const MM=25.4/72,LS={get(k){try{return JSON.parse(localStorage.getItem('hyprint.'+k))}catch{return null}},set(k,v){try{localStorage.setItem('hyprint.'+k,JSON.stringify(v))}catch{}}};
const hash=()=>new URLSearchParams(location.hash.slice(1));
let q=hash(),cfg=q.get('s')&&q.get('k')?{s:q.get('s'),k:q.get('k')}:LS.get('cfg');if(cfg&&/^[\w-]{10,}$/.test(cfg.s))LS.set('cfg',cfg);else cfg=null;
/* 홈 화면에 추가하면 주소째 저장되므로 열쇠를 주소(#)에 늘 남긴다. # 뒤는 서버로 가지 않는다. */
const setHash=i=>history.replaceState(null,'',cfg?`#s=${cfg.s}&k=${cfg.k}${i?'&j='+i:''}`:'#');
const BASE=window.HY_GAS||'https://script.google.com/macros/s/';
const fail=(m,code)=>{throw Object.assign(new Error(m),{code})};
async function ask(a,d={}){let r;try{r=await(await fetch(BASE+cfg.s+'/exec',{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...d,a,k:cfg.k})})).json()}catch{fail('구글 드라이브에 닿지 않아요. 인터넷 연결을 봐 주세요',0)}
 if(r.err)fail(r.err,/QR/.test(r.err)?401:/이제 없어요/.test(r.err)?404:400);return r}
const nap=t=>new Promise(r=>setTimeout(r,t)),EXT=n=>(n.match(/\.(\w+)$/)||[,''])[1].toLowerCase();
const KIND={pdf:'PDF',ppt:'슬라이드',pptx:'슬라이드',pps:'슬라이드',ppsx:'슬라이드',doc:'워드',docx:'워드',rtf:'워드',xls:'엑셀',xlsx:'엑셀',csv:'엑셀',hwp:'한글',hwpx:'한글',jpg:'그림',jpeg:'그림',jfif:'그림',png:'그림',gif:'그림',webp:'그림',bmp:'그림',tif:'그림',tiff:'그림'};
const VIEWABLE=['jpg','jpeg','jfif','png','gif','webp','bmp'];
/* 문서 */
const docs=new Map();let last={q:0,txt:''},files=[],S=null,skew=0,mine='',sent=null,seenAt=0,held=[],hot=0;
function bytes(b){const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
async function load(id,D){const a=[];for(let i=0;;i++){const r=await ask('get',{id,i});a.push(bytes(r.b));D.pct=Math.min(99,Math.round(a.reduce((s,x)=>s+x.length,0)/r.n*100));if(!r.more)break}const n=a.reduce((s,x)=>s+x.length,0),u=new Uint8Array(n);let p=0;for(const x of a){u.set(x,p);p+=x.length}return u}
async function start(D){try{
  let f=files.find(x=>x.id==D.id)||await ask('file',{id:D.id});D.name=f.name;const e=EXT(f.name);D.ext=e;
  if(!KIND[e]&&!f.g)fail('이 종류의 파일은 아직 뽑을 수 없어요');
  D.src=D.id;
  if(e!='pdf'&&!VIEWABLE.includes(e)||f.g){for(;;){const r=await ask('conv',{id:D.id});if(r.id){D.src=r.id;break}D.slow=1;await nap(4000);if(!docs.has(D.id))return}}
  D.data=await load(D.src,D);await ready(D)}catch(x){if(x.code===0||x.code==401){docs.delete(D.id);D.gone=x}else{D.state='error';D.err=x.message}}}
async function ready(D,pw){
 if(D.src==D.id&&VIEWABLE.includes(D.ext)){let im;try{im=await createImageBitmap(new Blob([D.data]),{imageOrientation:'from-image'})}catch{fail('그림을 읽지 못했어요')}const k=Math.max(Math.max(im.width,im.height)/297,Math.min(im.width,im.height)/210);D.im=im;D.sizes=[[im.width/k,im.height/k]]}
 else{let p;try{p=await pdfjs.getDocument({data:D.data.slice(),password:pw,cMapUrl:new URL('./pdf/cmaps/',import.meta.url).href,cMapPacked:true,standardFontDataUrl:new URL('./pdf/standard_fonts/',import.meta.url).href,isEvalSupported:false}).promise}catch(x){if(x?.name=='PasswordException'){D.state='pw';if(pw!==undefined)fail('암호가 맞지 않아요');return}fail('PDF가 깨졌거나 읽을 수 없어요')}
  D.pdf=p;D.pw=pw;D.sizes=[];for(let i=1;i<=p.numPages;i++){const v=(await p.getPage(i)).getViewport({scale:MM});D.sizes.push([v.width,v.height])}
  const perm=await p.getPermissions();if(perm&&!perm.includes(pdfjs.PermissionFlag.PRINT))fail('만든 사람이 인쇄를 막아 둔 PDF예요')}
 D.data=null;D.n=D.sizes.length;const s=sizeText(...D.sizes[0]),big=Math.max(...D.sizes[0])>425,ks=KIND[D.ext]=='슬라이드'&&s.includes('×')?'16:9 슬라이드':s;
 D.kind=`${KIND[D.ext]||'구글 문서'} ${big?'큰 도면':ks.replace(' 가로','')}`;D.size=ks;D.big=big;D.boxes={};
 const last=(LS.get('last')||{})[D.kind];D.again=!!last;D.o=last?{...clean(last),copies:1}:clean({t:big||s.startsWith('A3')?'A3':'A4',col:1,dup:big||D.n<2?0:1,up:1});D.state='ready'}
/* 그리기 — 한 번에 둘까지, 보이는 것 먼저 */
const pics=new Map(),line=[];let going=0;
async function draw(D,p,w,gray){const[a,b]=D.sizes[p-1],W=Math.round(Math.min(w,3000*a/b)),H=Math.max(1,Math.round(W*b/a)),c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:!!gray});g.fillStyle='#fff';g.fillRect(0,0,W,H);
 if(D.im)g.drawImage(D.im,0,0,W,H);else{const P=await D.pdf.getPage(p),v=P.getViewport({scale:1});await P.render({canvasContext:g,viewport:P.getViewport({scale:W/v.width}),intent:'print'}).promise;P.cleanup()}return c}
function pump(){while(going<2&&line.length){const j=line.pop();if(pics.has(j.k)){j.ok(pics.get(j.k));continue}going++;(async()=>{const c=await draw(j.D,j.p,j.w),b=await new Promise(r=>c.toBlob(r,'image/jpeg',.92));c.width=0;const u=URL.createObjectURL(b);pics.set(j.k,u);if(pics.size>240){const[k,v]=pics.entries().next().value;pics.delete(k);URL.revokeObjectURL(v)}j.ok(u)})().catch(()=>j.ok('')).finally(()=>{going--;pump()})}}
const pic=(D,p,w)=>{const k=`${D.id}:${p}:${w}`;return pics.has(k)?Promise.resolve(pics.get(k)):new Promise(ok=>{line.push({D,p,w,k,ok});pump()})};
const eye=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){const m=e.target;eye.unobserve(m);const[i,p,w]=m.dataset.hy.split(':'),D=docs.get(i);if(D)pic(D,+p,+w).then(u=>{if(u)m.src=u})}},{rootMargin:'300px'});
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.querySelectorAll){if(n.matches('img[data-hy]'))eye.observe(n);n.querySelectorAll('img[data-hy]').forEach(x=>eye.observe(x))}}).observe(document.documentElement,{childList:true,subtree:true});
/** 쪽에서 무언가 찍힌 자리 — view.py ink 와 같은 셈 */
async function ink(D,i){if(D.boxes[i])return;const[pw,ph]=D.sizes[i],k=Math.min(3,1400/Math.max(pw,ph)),c=await draw(D,i+1,Math.max(8,Math.round(pw*k)),1),w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const o=(y*w+x)*4;if((255-d[o])*.299+(255-d[o+1])*.587+(255-d[o+2])*.114>10.5){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;y1=y}}
 c.width=0;D.boxes[i]=x1<0?[0,0,pw,ph]:[Math.max(0,(x0-1)*pw/w),Math.max(0,(y0-1)*ph/h),Math.min(pw,(x1+2)*pw/w),Math.min(ph,(y1+2)*ph/h)]}
const HP={A4:{w:210,h:297,m:[[3.2,3.2,3.2,3.2],[3.2,3.2,3.2,3.2]]},A3:{w:297,h:420,m:[[3.2,3.2,3.2,3.2],[3.2,3.2,3.2,3.2]]}};
async function plan(D,o,off){const x=new Set(off),pages=D.sizes.map((_,i)=>i).filter(i=>!x.has(i+1)),PP=S?.paper&&Object.keys(S.paper).length?S.paper:HP;
 /* 여백은 많아야 24쪽만 재 본다. 뽑을 때는 PC 가 모든 쪽을 다시 재므로 배율이 1~3% 다를 수 있다. */
 if(o.fit=='real'||o.crop||o.up==1){const st=Math.max(1,Math.ceil(pages.length/24));for(let n=0;n<pages.length;n+=st)await ink(D,pages[n])}
 const some=pages.find(i=>D.boxes[i]),box=i=>D.boxes[i]||(some!==undefined&&D.sizes[i].join()==D.sizes[some].join()?D.boxes[some]:[0,0,...D.sizes[i]]);
 return Object.fromEntries(['A4','A3'].map(t=>[t,arrange(D.sizes,box,{...o,t},pages,PP[t])]))}
/* 화면이 부르는 것 (index.html 의 api 와 같은 모양) */
const off=()=>!S||Date.now()+skew-S.now*1000>150000;
function state(){const x=S?.res?.[mine],r=mine&&(sent?.id==mine?sent:x);
 return{printer:S?.printer||'',why:S?.why||[],err:S?.err||'',off:off(),run:r?{...r,id:mine,left:1,q:r.q||last.q,txt:r.txt||last.txt}:null,
  wait:[...held.map(w=>({...w,soft:1})),...(S?.wait||[]).map(w=>({...w,job:w.file}))],files:files.map(f=>{const D=docs.get(f.id);return{id:f.id,name:f.name,size:D?.size,n:D?.n,state:D?.state||'new',at:f.at/1000}}),
  hist:Object.entries(S?.res||{}).filter(([,r])=>['done','fail','stopped','cancel'].includes(r.ph)).map(([id,r])=>({id,job:r.file,name:r.name,txt:r.txt,when:r.at,ph:r.ph,here:true,o:r.o,off:r.off}))}}
async function refresh(){const r=await ask('list');files=r.files;S=r.s;skew=r.now-Date.now();if(sent&&S?.res?.[sent.id]&&S.res[sent.id].ph!='wait')sent=null;held=held.filter(w=>!S?.res?.[w.id]);seenAt=Date.now();return state()}
async function api(u,d,raw){
 if(!cfg)fail('연결되지 않았어요',401);let m;
 if(u=='/api/state')return refresh();
 if(u=='/api/files'){const ids=[];for(const f of d.getAll('file')){if(f.size>33e6)fail('파일이 너무 커요 (33MB까지). 드라이브 앱으로 ‘보고 뽑기’에 넣어 주세요');const b=await new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(f)});ids.push((await ask('put',{name:decodeURIComponent(f.name),data:b})).id)}await refresh();return{ids}}
 if(m=u.match(/^\/api\/job\/([\w-]+)$/)){let D=docs.get(m[1]);if(!D){for(const[k,x]of docs)if(docs.size>4){x.pdf?.destroy();docs.delete(k)}D={id:m[1],state:'convert',name:files.find(f=>f.id==m[1])?.name||'',sizes:[]};docs.set(m[1],D);start(D)}if(D.gone)throw D.gone;return D}
 if(m=u.match(/^\/api\/job\/([\w-]+)\/(\w+)$/)){const D=docs.get(m[1]);
  if(m[2]=='plan')return plan(D,d.o,d.off);
  if(m[2]=='password'){await ready(D,d.pw);return{}}
  if(m[2]=='drop'){await ask('drop',{id:m[1]});D?.pdf?.destroy();docs.delete(m[1]);await refresh();return{}}
  if(m[2]=='print'){const o=clean(d.o),p=(await plan(D,o,d.off))[o.t],id=crypto.randomUUID().slice(0,18),txt=`${o.t} · ${p.sheets}장${p.dup?' 양면':''} · ${o.col?'컬러':'흑백'}${o.up>1?` · 한 면에 ${o.up}쪽`:o.fit=='real'?' · 100%':''}`;
   await ask('order',{oid:id,id:D.id,src:D.src,name:D.name,o,off:d.off,hold:d.hold?1:0,pw:D.pw});const l=LS.get('last')||{};l[D.kind]={...o,copies:1};LS.set('last',l);hot=Date.now()+25000;if(d.hold)held.push({id,name:D.name,t:o.t,txt,file:D.id});else{sent=last={id,ph:'sent',t:o.t,q:p.sheets,txt,i:0,note:'',file:D.id};mine=id}return{id,q:p.sheets,txt}}}
 if(m=u.match(/^\/api\/run\/([\w-]+)\/(\w+)$/)){const r=await ask('cmd',{c:m[2],oid:m[1]});if(m[2]=='stop'){if(r.gone&&sent?.id==m[1])sent={...sent,ph:'cancel'};else if(S?.res?.[m[1]])S.res[m[1]].ph='stopping'}return r}
 if(m=u.match(/^\/api\/wait\/([\w-]+)\/(\w+)$/)){await ask('cmd',{c:m[2],oid:m[1]});const w=S.wait.find(x=>x.id==m[1]);hot=Date.now()+25000;if(m[2]=='go'){mine=m[1];sent=last={id:mine,ph:'sent',t:w.t,q:S.res[mine]?.q||0,txt:w.txt,i:0,note:'',file:w.file}}else S.wait=S.wait.filter(x=>x!=w);return{}}
 fail('모르는 부탁이에요',400)}
/** 방금 넣은 파일이면 바로 펼친다 */
const fresh=()=>{const f=files[0],old=LS.get('open');if(f&&f.at>Date.now()+skew-15*60000&&old!=f.id){LS.set('open',f.id);return f.id}};
window.HY={api,on:()=>!!cfg,ask,img:(i,p,w)=>{const u=pics.get(`${i}:${p}:${w}`);return u?`src="${u}"`:`data-hy="${i}:${p}:${w}"`},hash:setHash,at:()=>hash().get('j'),fresh,state,pct:i=>docs.get(i)?.pct,slow:i=>docs.get(i)?.slow,
 every:b=>document.hidden?60000:b||Date.now()<hot?3500:Date.now()-seenAt>60000?1000:9000,link(t){const h=new URLSearchParams((t.split('#')[1]||''));if(!h.get('s')||!h.get('k'))return false;cfg={s:h.get('s'),k:h.get('k')};LS.set('cfg',cfg);setHash('');return true},
 cfg:()=>cfg&&{url:BASE+cfg.s+'/exec',key:cfg.k}};
navigator.serviceWorker?.register('sw.js').catch(()=>{});
