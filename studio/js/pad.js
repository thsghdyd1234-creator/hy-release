'use strict';
/* hy AI Studio 아이패드 판 — 종이 한 장에 그리고 두루마리를 밀어 나온 그림을 본다. 종이 좌표는 폭 1600.
   보관은 store.js, 구글과 주고받기는 engine.js, 여기는 그리기와 화면. */
{
const DB=self.HYS,HYE=self.HYE;
const $=i=>document.getElementById(i), cv=$('c'), ctx=cv.getContext('2d');
const TAU=Math.PI*2, clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const MATS=Object.entries(HYE.MAT).map(([n,q])=>[n,q[0]]);
const MAT=Object.fromEntries(MATS);
const TOOLS=[
 ['k','모양','<rect width="80" height="22" y="2" fill="#3c4246"/><rect width="80" height="7" y="2" fill="#596167"/><path d="M80 2 106 11.500 80 24z" fill="#d9b98c"/><path d="M99 9 108 12.500 99 15.700z" fill="#23262a"/>'],
 ['r','지시','<rect width="84" height="20" y="3" rx="2" fill="#d8322a"/><rect width="84" height="6" y="3" fill="#ec6a62"/><path d="M84 5 100 10v6l-16 5z" fill="#eceeee"/><path d="M100 10.500h7v5h-7z" fill="#d8322a"/>'],
 ['m','재료','<rect width="82" height="26" rx="3" fill="#eef0f0"/><rect width="82" height="8" rx="3" fill="#fff"/><rect x="62" width="9" height="26" fill="VAR"/><path d="M82 4h12v18H82z" fill="#50575b"/><path d="M94 5l14 5v6l-14 5z" fill="VAR"/>'],
 ['e','지우개','<rect width="66" height="26" rx="3" fill="#4a7fb0"/><rect width="66" height="8" rx="3" fill="#6c9cc8"/><rect x="60" width="44" height="26" rx="7" fill="#f4f4f2"/><rect x="60" width="10" height="26" fill="#f4f4f2"/>']];

const S={tool:'k',w:{k:3,r:3.6,m:36,e:26},mat:'유리',hand:'right',finger:false,seen:false,count:1,res:'1K',follow:'선 그대로',ruler:false};
try{Object.assign(S,JSON.parse(localStorage.hyStudioPad||'{}'),{seen:false,ruler:false,tool:'k'})}catch(e){}
const keep=()=>{try{localStorage.hyStudioPad=JSON.stringify(S)}catch(e){}};

/* 화면에 띄운 그림: 최근 것만 들고 있고 나머지는 놓아준다 (보관함에 있음) */
const imgs=new Map();
function load(k){let q=imgs.get(k);if(q){imgs.delete(k);imgs.set(k,q);return q}
  q=new Image();imgs.set(k,q);DB.pic(k).then(async b=>{if(!b)throw 0;q.src=URL.createObjectURL(b);await q.decode();q.ok=1;scene();thumbs()}).catch(()=>{q.bad=1});
  if(imgs.size>14){const s=sheets[si],use=new Set(s?[s.base,...s.results.map(r=>r.k)]:[]);for(const[n,i]of imgs){if(imgs.size<=14)break;if(n!==k&&!use.has(n)&&(i.ok||i.bad)){URL.revokeObjectURL(i.src);imgs.delete(n)}}}
  return q}
let kid=0;
const mk=o=>({id:DB.uid(),w:1600,h:1067,base:null,bw:0,bh:0,strokes:[],past:[],next:[],results:[],cur:0,roll:0,state:'idle',veil:.34,desc:'',desc0:'',notes:{},vp:null,refs:[],look:'실사',light:'그대로',from:null,t:'',...o});
let sheets=[],si=0; const sheet=()=>sheets[si];
const view={x:0,y:0,s:1,a:0}; let W=0,H=0,D=1,fitted=true;

/* ── 좌표 ── */
const toSheet=(x,y)=>{const c=Math.cos(-view.a),s=Math.sin(-view.a),u=(x-view.x)/view.s,v=(y-view.y)/view.s;return[u*c-v*s,u*s+v*c]};
const toScr=(x,y)=>{const c=Math.cos(view.a),s=Math.sin(view.a);return[view.x+(x*c-y*s)*view.s,view.y+(x*s+y*c)*view.s]};
const rollT=()=>(30+14*sheet().roll)/view.s;
const rollX=()=>{const s=sheet();return s.w-s.roll*(s.w+rollT())};
let slide=0,at=0;
function settle(){if(fitted&&sheets.length){const d=slide*(sheet().roll-at);view.x+=d;at=sheet().roll}}
function fit(anim){
  const s=sheet(),small=W<700,l=S.hand==='left',a=small?46:96,b=small?44:52;
  const L=l?12:a,R=l?a+36:b,T=small?124:76,B=100;
  const k=Math.min((W-L-R)/s.w,(H-T-B)/s.h), to={s:k,a:0,x:L+(W-L-R-s.w*k)/2,y:T+(H-T-B-s.h*k)/2};
  slide=l?0:(small?0:46);at=s.roll;to.x+=slide*at;if(small)slide=0;fitted=true;$('fit').hidden=true;
  if(!anim||still){Object.assign(view,to);return scene()}
  const fr={...view};fr.a=((fr.a+Math.PI)%TAU+TAU)%TAU-Math.PI;
  tween(220,t=>{for(const q in to)view[q]=fr[q]+(to[q]-fr[q])*t;scene()});
}
let moving=0;
function tween(ms,f,end){if(still){f(1);end&&end();return}const t0=performance.now();moving++;const go=n=>{const t=clamp((n-t0)/ms,0,1);f(1-(1-t)**3);if(t<1)requestAnimationFrame(go);else{moving--;scene();end&&end()}};requestAnimationFrame(go)}

/* ── 획 ── */
const COL={k:'#24282b',r:'#d8322a'};
function path(st){
  if(st.path&&st.n===st.p.length)return st.path;
  const p=st.p,q=new Path2D();st.n=p.length;st.path=q;
  if(st.t==='m'){q.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length-1;i++)q.quadraticCurveTo(p[i][0],p[i][1],(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2);const e=p[p.length-1];q.lineTo(e[0]+.01,e[1]);return q}
  if(p.length<3){q.arc(p[0][0],p[0][1],st.w*.55,0,TAU);if(p.length<2)return q}
  const A=[],B=[];
  for(let i=0;i<p.length;i++){const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const d=Math.hypot(dx,dy)||1;const h=st.w*(.28+p[i][2]*.62)/1.2;dx*=h/d;dy*=h/d;A.push([p[i][0]-dy,p[i][1]+dx]);B.push([p[i][0]+dy,p[i][1]-dx])}
  const run=L=>{for(let i=1;i<L.length-1;i++)q.quadraticCurveTo(L[i][0],L[i][1],(L[i][0]+L[i+1][0])/2,(L[i][1]+L[i+1][1])/2);const e=L[L.length-1];q.lineTo(e[0],e[1])};
  q.moveTo(A[0][0],A[0][1]);run(A);B.reverse();q.lineTo(B[0][0],B[0][1]);run(B);q.closePath();return q}
let bmp={};
function inkFast(g,s){
  const L=s.strokes;if(L.length<250||!(pinch||drag||moving))return ink(g,L);
  if(bmp.L!==L){const c=document.createElement('canvas'),k=1.5;c.width=s.w*k;c.height=s.h*k;const q=c.getContext('2d');q.scale(k,k);ink(q,L.filter(t=>t.t!=='m'));bmp={L,c}}
  ink(g,L.filter(t=>t.t==='m'));g.drawImage(bmp.c,0,0,s.w,s.h)}
function ink(g,list){
  g.lineCap='round';g.lineJoin='round';
  for(const st of list)if(st.t==='m'){g.globalCompositeOperation='multiply';g.globalAlpha=.62;g.strokeStyle=MAT[st.m]||'#999';g.lineWidth=st.w;g.stroke(path(st))}
  g.globalCompositeOperation='source-over';g.globalAlpha=1;
  for(const st of list)if(st.t!=='m'){g.fillStyle=COL[st.t];g.globalAlpha=st.t==='k'?.9:1;g.fill(path(st))}
  g.globalAlpha=1}
/* 빨간펜은 가까운 것끼리 한 메모 */
function groups(s){
  const R=s.strokes.filter(t=>t.t==='r').map(t=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const p of t.p){a=Math.min(a,p[0]);b=Math.min(b,p[1]);c=Math.max(c,p[0]);d=Math.max(d,p[1])}return{b:[a,b,c,d],ids:[t.id]}});
  const M=46;let G=R,go=true;
  while(go){go=false;out:for(let i=0;i<G.length;i++)for(let j=i+1;j<G.length;j++){const a=G[i].b,b=G[j].b;if(a[0]-M<b[2]&&b[0]-M<a[2]&&a[1]-M<b[3]&&b[1]-M<a[3]){G[i]={b:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])],ids:G[i].ids.concat(G[j].ids)};G.splice(j,1);go=true;break out}}}
  return G.map(g=>({...g,key:Math.min(...g.ids)})).sort((a,b)=>a.key-b.key)}

/* ── 그리기 ── */
let sc=document.createElement('canvas'),sg=sc.getContext('2d'),dirty=true,want=false,live=null,hover=null,cachedGroups=[];
function resize(){W=innerWidth;H=innerHeight;D=Math.min(2,devicePixelRatio||1);for(const c of[cv,sc]){c.width=W*D;c.height=H*D}if(sheets.length){fitted?fit():scene()}}
const scene=()=>{dirty=true;paint()}, paint=()=>{if(!want){want=true;requestAnimationFrame(frame)}};
const xf=g=>{const c=Math.cos(view.a)*view.s*D,s=Math.sin(view.a)*view.s*D;g.setTransform(c,s,-s,c,view.x*D,view.y*D)};
function put(g,k,s){const i=k&&load(k);if(!i||!i.ok){g.fillStyle='#e9ebeb';g.fillRect(0,0,s.w,s.h);return}cover(g,i,s.w,s.h)}
function cover(g,i,W,H){const r=Math.max(W/i.width,H/i.height),w=i.width*r,h=i.height*r;g.drawImage(i,(W-w)/2,(H-h)/2,w,h)}
function paper(g,s,list){
  if(s.base){put(g,s.base,s);g.fillStyle=`rgba(247,249,249,${s.veil})`;g.fillRect(0,0,s.w,s.h)}
  else{g.fillStyle='#f6f8f8';g.fillRect(0,0,s.w,s.h)}
  list===s.strokes?inkFast(g,s):ink(g,list)}
function drawScene(){
  const s=sheet(),g=sg;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,sc.width,sc.height);xf(g);
  const rx=rollX(),T=rollT(),res=(s.results[s.cur]||{}).k,px=1/view.s;
  g.save();g.shadowColor='rgba(0,0,0,.28)';g.shadowBlur=26*D;g.shadowOffsetY=8*D;g.fillStyle='#fff';g.fillRect(0,0,s.w,s.h);g.restore();
  g.save();g.beginPath();g.rect(0,0,s.w,s.h);g.clip();
  if(rx<s.w){if(res||s.base)put(g,res||s.base,s);else{g.fillStyle='#fff';g.fillRect(0,0,s.w,s.h)}}
  if(rx>0){g.save();g.beginPath();g.rect(0,0,rx,s.h);g.clip();paper(g,s,s.strokes);if(S.ruler)rulerDraw(g,s,px);g.restore()}
  if(s.roll>.001){const x0=rx+T,gr=g.createLinearGradient(x0,0,x0+26*px,0);gr.addColorStop(0,'rgba(0,0,0,.34)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x0,0,26*px,s.h)}
  g.restore();
  /* 두루마리 */
  const o=9*px,gr=g.createLinearGradient(rx,0,rx+T,0);
  for(const[a,c]of[[0,'#c4caca'],[.16,'#eef1f1'],[.42,'#ffffff'],[.7,'#d8dddd'],[1,'#9da5a6']])gr.addColorStop(a,c);
  g.save();g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=12*D;g.shadowOffsetX=3*D;g.fillStyle=gr;g.fillRect(rx,-o,T,s.h+2*o);g.restore();
  g.fillStyle='#8b6f4d';g.fillRect(rx+T*.3,-o-6*px,T*.4,6*px);g.fillRect(rx+T*.3,s.h+o,T*.4,6*px);
  g.fillStyle='rgba(40,48,50,.5)';for(let i=-2;i<3;i++)g.fillRect(rx+T*.34,s.h/2+i*8*px,T*.32,2*px);
  /* 메모 번호 */
  cachedGroups=groups(s);
  if(rx>40)cachedGroups.forEach((q,i)=>{const X=clamp(q.b[0]-32*px,4*px,s.w-30*px),Y=clamp(q.b[1]-4*px,4*px,s.h-30*px);q.at=[X,Y];if(X>rx)return;g.save();g.translate(X,Y);g.scale(px,px);g.fillStyle='#d8322a';g.beginPath();g.roundRect(0,0,26,26,7);g.fill();g.fillStyle='#fff';g.font='700 15px Pretendard,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(i+1,13,14);if(s.notes[q.key]){const t=s.notes[q.key];g.font='600 15px Pretendard,sans-serif';const w=Math.min(260,g.measureText(t).width);g.fillStyle='#d8322a';g.beginPath();g.roundRect(30,0,w+18,26,7);g.fill();g.fillStyle='#fff';g.textAlign='left';g.fillText(t,39,14,260)}g.restore()});
  dirty=false}
function frame(){
  want=false;if(!sheets.length)return;if(dirty)drawScene();
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);ctx.drawImage(sc,0,0);
  const s=sheet();
  if(live&&live.st){ctx.save();xf(ctx);ctx.beginPath();ctx.rect(0,0,rollX(),s.h);ctx.clip();ink(ctx,[live.st]);ctx.restore()}
  if(hover&&(S.tool==='e'||S.tool==='m')){const r=S.w[S.tool]*view.s*(S.tool==='e'?1:.5);ctx.setTransform(D,0,0,D,0,0);ctx.beginPath();ctx.arc(hover[0],hover[1],Math.max(4,r),0,TAU);ctx.strokeStyle='rgba(20,24,26,.75)';ctx.lineWidth=1.500;ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=.7;ctx.stroke()}
}

/* ── 투시 자 : 소실점 둘 + 세로 ── */
const vps=s=>s.vp||(s.vp=[[-s.w*.12,s.h*.42],[s.w*1.12,s.h*.42]]);
function rulerDraw(g,s,px){
  const v=vps(s);g.save();g.lineWidth=px;g.strokeStyle='rgba(40,110,170,.30)';
  for(const p of v)for(let i=0;i<36;i++){const a=i/36*TAU;g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(p[0]+Math.cos(a)*4000,p[1]+Math.sin(a)*4000);g.stroke()}
  g.strokeStyle='rgba(40,110,170,.8)';g.lineWidth=1.500*px;g.beginPath();g.moveTo(-9999,v[0][1]);g.lineTo(9999,v[0][1]);g.stroke();
  for(const p of knobs(s)){g.fillStyle='#fff';g.strokeStyle='#286eaa';g.lineWidth=2.500*px;g.beginPath();g.roundRect(p[0]-11*px,p[1]-11*px,22*px,22*px,5*px);g.fill();g.stroke()}
  g.restore()}
const knobs=s=>vps(s).map((p,i)=>[clamp(p[0],22/view.s,s.w-22/view.s),p[1]]);

/* ── 기록 ── */
const mark=s=>{s.past.push(s.strokes);if(s.past.length>200)s.past.shift();s.next=[]};
function undo(){const s=sheet();
  if(!s.strokes.length&&!s.past.length&&s.from&&!s.results.length&&s.state==='idle')return unlay(s);
  if(!s.past.length)return;s.next.push(s.strokes);s.strokes=s.past.pop();if(!s.strokes.length&&!s.past.length&&s.from&&!s.results.length&&s.state==='idle')return unlay(s);if(s.roll>.6)rollTo(0);after()}
/* 그림 위에 깔린 새 종이를 첫 획까지 되돌리면 종이도 걷힌다 */
function unlay(s){const b=sheets.findIndex(q=>q.id===s.from);drop(si,true);if(b>=0){open(sheets.findIndex(q=>q.id===s.from));if(sheet().results.length){sheet().roll=1;scene();bar()}}}
function redo(){const s=sheet();if(s.next.length){s.past.push(s.strokes);s.strokes=s.next.pop();after()}}
/* one = 방금 그은 연필 선 하나: 획이 많아도 손을 뗄 때 멈칫하지 않게 그것만 얹는다 */
function after(one){const s=sheet();s.changed=true;save(s);if(one){sg.save();xf(sg);sg.beginPath();sg.rect(0,0,Math.min(s.w,rollX()),s.h);sg.clip();ink(sg,[one]);sg.restore();paint()}else scene();thumbs();bar()}

/* ── 펜 · 손가락 ── */
const pts=new Map();let pinch=null,drag=null,lastPen=0,taps=null;
const busy=b=>document.body.classList.toggle('busy',b);
const draws=e=>e.pointerType==='pen'||e.pointerType==='mouse'||(!S.seen||S.finger);
const onRoll=(x,y)=>{const[u,v]=toSheet(x,y),r=rollX(),T=rollT(),m=16/view.s;return u>r-m&&u<r+T+m&&v>-30/view.s&&v<sheet().h+30/view.s};
function numAt(x,y){const[u,v]=toSheet(x,y),k=34/view.s;return cachedGroups.find(q=>q.at&&u>q.at[0]-6/view.s&&u<q.at[0]+k&&v>q.at[1]-6/view.s&&v<q.at[1]+k&&q.at[0]<rollX())}
cv.addEventListener('pointerdown',e=>{
  if(!sheets.length)return;
  e.preventDefault();if(document.activeElement!==document.body)document.activeElement.blur();closePop();
  if(e.pointerType==='pen'){lastPen=e.timeStamp;if(!S.seen){S.seen=true}}
  if(e.pointerType==='touch'&&(S.seen&&(live||e.timeStamp-lastPen<300)||Math.max(e.width,e.height)>70))return;
  if(e.button===1||e.button===2){drag={k:'pan',x:e.clientX,y:e.clientY,id:e.pointerId};cv.setPointerCapture(e.pointerId);return}
  cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY,e.pointerType]);
  const T=[...pts.values()].filter(p=>p[2]==='touch');
  if(T.length>=2){cancelLive();drag=null;taps={n:T.length,t:e.timeStamp,mv:0};startPinch();return}
  const[u,v]=toSheet(e.clientX,e.clientY),s=sheet();
  if(onRoll(e.clientX,e.clientY)){drag={k:'roll',id:e.pointerId,dx:u-rollX(),r0:s.roll,x:e.clientX,mv:0};return}
  if(S.ruler){const n=knobs(s).findIndex(p=>Math.hypot(p[0]-u,p[1]-v)<24/view.s);if(n>=0){drag={k:'vp',n,id:e.pointerId,u,v,p:vps(s).map(q=>[...q])};return}}
  const g=numAt(e.clientX,e.clientY);if(g){drag={k:'num',g,id:e.pointerId,x:e.clientX,y:e.clientY};return}
  if(!draws(e)){drag={k:'pan',id:e.pointerId,x:e.clientX,y:e.clientY};return}
  if(u<-20||v<-20||u>s.w+20||v>s.h+20){if(e.pointerType!=='pen')drag={k:'pan',id:e.pointerId,x:e.clientX,y:e.clientY};return}
  live={id:e.pointerId,sx:e.clientX,sy:e.clientY,bare:u>rollX()+2,raw:[],hold:0,t:e.timeStamp,type:e.pointerType};
  if(!live.bare)begin(e);
});
function begin(e){
  const s=sheet();busy(true);
  if(S.tool==='e'){live.er=true;live.was=s.strokes}
  else live.st={id:++kid,t:S.tool,w:S.w[S.tool],m:S.tool==='m'?S.mat:undefined,p:[]};
  feed(e)}
function press(e){if(e.pointerType==='pen')return clamp(e.pressure||.3,.08,1);const n=live.raw.length;return clamp(.35+Math.min(.25,n*.03),.1,.7)}
function feed(e){
  const L=e.getCoalescedEvents&&e.getCoalescedEvents().length?e.getCoalescedEvents():[e];
  for(const q of L){
    let[x,y]=toSheet(q.clientX,q.clientY);
    if(live.er){erase(x,y);continue}
    if(live.shape){reshape(x,y);continue}
    const p=live.st.p,l=p[p.length-1];
    if(S.ruler&&live.st.t==='k'){ruled(x,y,press(q));continue}
    if(l){const k=.55;x=l[0]+(x-l[0])*k;y=l[1]+(y-l[1])*k;if(Math.hypot(x-l[0],y-l[1])<.7/view.s)continue}
    p.push([x,y,press(q)]);live.raw.push([x,y]);
  }
  if(!live.er&&!live.shape&&!S.ruler&&live.st.t!=='m'){
    const m=Math.hypot(e.clientX-(live.hx??1e9),e.clientY-(live.hy??1e9));
    if(m>5){live.hx=e.clientX;live.hy=e.clientY;clearTimeout(live.hold);live.hold=setTimeout(snap,480)}}
  paint()}
function ruled(x,y,pr){
  const st=live.st;if(!live.o)live.o=[x,y];const o=live.o,dx=x-o[0],dy=y-o[1],d=Math.hypot(dx,dy);
  if(d<10/view.s){st.p=[[o[0],o[1],pr],[x,y,pr]];st.n=0;return}
  if(!live.dir){let best=[.26,null];for(const v of[...vps(sheet()),null]){let a=v?v[0]-o[0]:0,b=v?v[1]-o[1]:1;const n=Math.hypot(a,b)||1;a/=n;b/=n;const ang=Math.acos(clamp(Math.abs((a*dx+b*dy)/d),0,1));if(ang<best[0])best=[ang,[a,b]]}live.dir=best[1]||[dx/d,dy/d]}
  const t=dx*live.dir[0]+dy*live.dir[1],e=[o[0]+live.dir[0]*t,o[1]+live.dir[1]*t];st.p=line(o,e);st.n=0}
const line=(a,b)=>{const n=Math.max(3,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/24));return Array.from({length:n+1},(_,i)=>{const t=i/n;return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.42+.16*Math.sin(t*Math.PI)]})};
/* 멈추고 있으면 반듯하게: 직선 · 원호 · 타원 */
function snap(){
  if(!live||!live.st||live.shape)return;const p=live.st.p;if(p.length<4)return;
  let L=0;for(let i=1;i<p.length;i++)L+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(L<36/view.s)return;
  const a=p[0],b=p[p.length-1],c=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(c<L*.2){let mx=0,my=0;const Q=[];let acc=0;Q.push(a);for(let i=1;i<p.length;i++){acc+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(acc>L/64){Q.push(p[i]);acc=0}}
    for(const q of Q){mx+=q[0];my+=q[1]}mx/=Q.length;my/=Q.length;let xx=0,yy=0,xy=0;for(const q of Q){const u=q[0]-mx,v=q[1]-my;xx+=u*u;yy+=v*v;xy+=u*v}
    const th=.5*Math.atan2(2*xy,xx-yy),C=Math.cos(th),Z=Math.sin(th);let ra=0,rb=0;for(const q of Q){const u=q[0]-mx,v=q[1]-my;ra+=(u*C+v*Z)**2;rb+=(v*C-u*Z)**2}ra=Math.sqrt(2*ra/Q.length);rb=Math.sqrt(2*rb/Q.length);
    live.st.p=Array.from({length:73},(_,i)=>{const t=i/72*TAU;return[mx+ra*Math.cos(t)*C-rb*Math.sin(t)*Z,my+ra*Math.cos(t)*Z+rb*Math.sin(t)*C,.5]});live.shape='ring'}
  else{let far=0,fp=null;for(const q of p){const d=((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))/c;if(Math.abs(d)>Math.abs(far)){far=d;fp=q}}
    if(Math.abs(far)<c*.07){live.shape='line';live.st.p=line(a,b)}else{live.shape='arc';live.mid=fp;live.st.p=arc(a,fp,b)}}
  live.a=a;live.st.n=0;paint()}
function arc(a,m,b){const A=b[0]-a[0],B=b[1]-a[1],C=m[0]-a[0],D2=m[1]-a[1],E=2*(A*D2-B*C);if(Math.abs(E)<1)return line(a,b);const p=A*A+B*B,q=C*C+D2*D2,x=a[0]+(D2*p-B*q)/E,y=a[1]+(A*q-C*p)/E,r=Math.hypot(a[0]-x,a[1]-y),t=v=>Math.atan2(v[1]-y,v[0]-x);let s=t(a),k=((t(m)-s)%TAU+TAU)%TAU,e=((t(b)-s)%TAU+TAU)%TAU;if(k>e)e-=TAU;return Array.from({length:49},(_,i)=>{const w=s+e*i/48;return[x+r*Math.cos(w),y+r*Math.sin(w),.5]})}
function reshape(x,y){if(live.shape==='line'){live.st.p=line(live.a,[x,y]);live.st.n=0}else if(live.shape==='arc'){live.st.p=arc(live.a,live.mid,[x,y]);live.st.n=0}}
function erase(x,y){
  const s=sheet(),r=S.w.e;let hit=false;const out=[];
  for(const st of s.strokes){const R=r+(st.t==='m'?st.w*.3:0);if(!st.p.some(p=>Math.hypot(p[0]-x,p[1]-y)<R)){
      /* 점 사이가 넓은 획은 선분으로도 본다 */
      let cut=-1;for(let i=1;i<st.p.length;i++){const a=st.p[i-1],b=st.p[i],dx=b[0]-a[0],dy=b[1]-a[1],q=dx*dx+dy*dy;if(q<R*R)continue;const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/q,0,1);if(Math.hypot(a[0]+dx*t-x,a[1]+dy*t-y)<R){cut=i;break}}
      if(cut<0){out.push(st);continue}hit=true;for(const p of[st.p.slice(0,cut),st.p.slice(cut)])if(p.length>1)out.push({...st,id:++kid,p,path:null,n:0});continue}
    hit=true;let seg=[];const push=()=>{if(seg.length>1)out.push({...st,id:out.some(o=>o.id===st.id)?++kid:st.id,p:seg,path:null,n:0});seg=[]};
    for(const p of st.p)Math.hypot(p[0]-x,p[1]-y)<R?push():seg.push(p);push()}
  if(hit){s.strokes=out;dirty=true}}
function cancelLive(){if(!live)return;clearTimeout(live.hold);if(live.er&&live.was){sheet().strokes=live.was;dirty=true}live=null;busy(false);paint()}
function startPinch(){const[a,b]=[...pts.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),a:Math.atan2(b[1]-a[1],b[0]-a[0]),m:[(a[0]+b[0])/2,(a[1]+b[1])/2],v:{...view}}}
cv.addEventListener('pointermove',e=>{
  if(!sheets.length)return;
  if(e.pointerType==='pen')lastPen=e.timeStamp;
  hover=e.pointerType==='touch'?null:[e.clientX,e.clientY];
  if(e.pointerType!=='touch'&&!e.buttons){cv.style.cursor=onRoll(e.clientX,e.clientY)?'ew-resize':'crosshair';paint();return}
  if(pts.has(e.pointerId))pts.set(e.pointerId,[e.clientX,e.clientY,e.pointerType]);
  if(pinch&&pts.size>=2){
    const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2],v=pinch.v;
    let da=Math.atan2(b[1]-a[1],b[0]-a[0])-pinch.a;const mv=Math.abs(d-pinch.d)+Math.hypot(m[0]-pinch.m[0],m[1]-pinch.m[1]);if(taps)taps.mv=Math.max(taps.mv,mv);if(mv<8)return;
    let na=v.a+da;na=((na+Math.PI)%TAU+TAU)%TAU-Math.PI;if(Math.abs(na)<.09)na=0;da=na-v.a;
    const s=clamp(v.s*d/pinch.d,.12,8),k=s/v.s,c=Math.cos(da)*k,z=Math.sin(da)*k,dx=v.x-pinch.m[0],dy=v.y-pinch.m[1];
    view.s=s;view.a=na;view.x=m[0]+dx*c-dy*z;view.y=m[1]+dx*z+dy*c;moved();scene();return}
  if(drag&&drag.id===e.pointerId){
    if(drag.k==='pan'){view.x+=e.clientX-drag.x;view.y+=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;moved();scene()}
    else if(drag.k==='roll'){const s=sheet(),[u]=toSheet(e.clientX,e.clientY);s.roll=clamp((s.w-(u-drag.dx))/(s.w+rollT()),0,1);settle();drag.mv=Math.max(drag.mv,Math.abs(e.clientX-drag.x));scene()}
    else if(drag.k==='vp'){const[u,v]=toSheet(e.clientX,e.clientY),q=vps(sheet());q[drag.n][0]=drag.p[drag.n][0]+(u-drag.u)*(Math.abs(drag.p[drag.n][0]-sheet().w/2)>sheet().w/2?2.500:1);q[0][1]=q[1][1]=drag.p[0][1]+v-drag.v;scene()}
    return}
  if(live&&live.id===e.pointerId){
    if(live.bare){if(Math.hypot(e.clientX-live.sx,e.clientY-live.sy)<6)return;live.bare=false;if(S.tool==='e'){live=null;return}lay();begin(e);return}
    feed(e)}
});
function moved(){fitted=false;$('fit').hidden=false}
function up(e){
  if(!pts.has(e.pointerId)&&!(drag&&drag.id===e.pointerId))return;pts.delete(e.pointerId);if(drag||pinch)scene();
  if(pinch||taps){if(pts.size<2){pinch=null;drag=null}
    if(taps&&!pts.size){if(taps.mv<9&&e.timeStamp-taps.t<320){taps.n>=3?redo():undo()}taps=null}return}
  if(drag&&drag.id===e.pointerId){const d=drag;drag=null;if(d.k==='roll'){const s=sheet();if(d.mv<5)rollTo(s.roll>.5?0:1);else if(s.roll<.035)rollTo(0);else if(s.roll>.965)rollTo(1);else bar()}else if(d.k==='num')notePop(d.g);save(sheet());return}
  if(live&&live.id===e.pointerId){
    clearTimeout(live.hold);const s=sheet(),L=live;live=null;busy(false);
    if(e.type==='pointercancel'){if(L.er)s.strokes=L.was;scene();return}
    if(L.er){if(s.strokes!==L.was){s.past.push(L.was);s.next=[];after()}}
    else if(L.st&&L.st.p.length){mark(s);s.strokes=s.strokes.concat(L.st);after(!dirty&&L.st.t==='k'&&L.st)}
    paint()}}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('pointerleave',()=>{hover=null;paint()});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{e.preventDefault();if(!sheets.length)return;const k=Math.exp(-e.deltaY*.0015),s=clamp(view.s*k,.12,8),q=s/view.s;view.x=e.clientX+(view.x-e.clientX)*q;view.y=e.clientY+(view.y-e.clientY)*q;view.s=s;moved();scene()},{passive:false});
for(const t of['gesturestart','gesturechange','touchmove'])document.addEventListener(t,e=>{if(!e.target.closest||!e.target.closest('#pop,#strip,#sub'))e.preventDefault()},{passive:false});

function rollTo(r){const s=sheet(),a=s.roll;if(Math.abs(a-r)<.002){s.roll=r;scene();bar();return}tween(Math.abs(a-r)*700+120,t=>{s.roll=a+(r-a)*t;if(s===sheet())settle();scene()},()=>{bar();thumbs();save(s)})}
/* 드러난 그림에 펜을 대면 새 종이가 깔린다. 참고는 이미 그림에 녹아 있어 비우고, 동그라미만 치면 그 자리만 고친다 */
function lay(){const p=sheet(),r=p.results[p.cur],n=r?mk({base:r.k,bw:r.w,bh:r.h,h:Math.round(1600*r.h/r.w),look:'그림체 그대로'}):mk({w:p.w,h:p.h,base:p.base,bw:p.bw,bh:p.bh,look:p.look});
  Object.assign(n,{veil:.26,from:p.id,desc:p.desc,desc0:p.desc});if(p.results.length)p.roll=1;sheets.splice(si+1,0,n);si++;settle();$('desc').value=n.desc;scene();thumbs();bar();book()}

/* ── 보관 ── */
const lean=s=>{const{past,next,ab,all,left,gone,run,...o}=s;return{...o,strokes:s.strokes.map(t=>({id:t.id,t:t.t,w:t.w,m:t.m,p:t.p.map(p=>[Math.round(p[0]*10)/10,Math.round(p[1]*10)/10,Math.round(p[2]*100)/100])}))}};
const wait4=new Map();let work=null,broke=false;
function save(s){if(!s||s.gone)return;clearTimeout(wait4.get(s));wait4.set(s,setTimeout(()=>write(s),500))}
async function write(s){clearTimeout(wait4.get(s));wait4.delete(s);if(s.gone)return;
  if(s===sheet()&&(!s.base||load(s.base).ok)){try{s.t=thumb(s,184,124).toDataURL('image/jpeg',.8)}catch(e){}}
  try{await DB.many([['sheets','put',lean(s)]]);broke=false}catch(e){if(!broke){broke=true;say(/quota/i.test(e.name+e.message)?'아이패드에 남은 자리가 없어 저장하지 못했어요. 안 쓰는 작업을 지워 주세요.':'저장하지 못했어요. 앱을 껐다 켜기 전에 그림을 사진함에 저장해 두세요.',['다시 저장',()=>write(s)],true)}}}
function book(){if(!work)return Promise.resolve();work.order=sheets.map(s=>s.id);work.si=si;work.used=Date.now();return DB.many([['works','put',work]]).catch(()=>{})}
const flush=()=>{for(const s of[...wait4.keys()])write(s);book()};
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();else if(alive.size)lock()});
async function openWork(w){flush();work=w;const L=await Promise.all(w.order.map(id=>alive.get(id)||DB.get('sheets',id)));
  sheets=L.filter(Boolean).map(s=>{if(alive.has(s.id))return s;const q=mk(s);q.past=[];q.next=[];for(const t of q.strokes)kid=Math.max(kid,t.id);if(q.state==='making'){q.state='fail';q.why='만드는 동안 앱이 닫혔어요. 구글이 이미 그렸다면 값이 나갔을 수 있어요.'}return q});
  if(!sheets.length)sheets=[mk({h:H>W?2133:1067})];si=0;fitted=true;open(clamp(w.si||0,0,sheets.length-1));DB.setKv('last',w.id).catch(()=>{});if(!w.order.length)save(sheets[0]);book();if(sheet().state==='fail'&&sheet().why)say(sheet().why,['다시 만들기',()=>make()],true)}
const newWork=()=>openWork({id:DB.uid(),made:Date.now(),used:Date.now(),order:[],si:0});
async function dropWork(){const w=work,L=sheets;if(L.some(s=>s.state==='making')){say('만드는 중인 종이가 있어 아직 못 지워요.',null,true);return}
  L.forEach(s=>{s.gone=true;clearTimeout(wait4.get(s));wait4.delete(s)});await DB.many([['works','delete',w.id],...w.order.map(id=>['sheets','delete',id])]);work=null;
  const r=(await DB.all('works')).sort((a,b)=>b.used-a.used);await(r.length?openWork(r[0]):newWork());
  say('작업을 지웠어요.',['되돌리기',async()=>{L.forEach(s=>s.gone=false);await DB.many([['works','put',w],...L.map(s=>['sheets','put',lean(s)])]);openWork(w)}])}
function drop(i,quiet){const s=sheets[i];s.gone=true;if(s.ab)s.ab.abort();clearTimeout(wait4.get(s));wait4.delete(s);DB.many([['sheets','delete',s.id]]).catch(()=>{});sheets.splice(i,1);if(!sheets.length)sheets.push(mk({}));
  open(clamp(i<=si?si-1:si,0,sheets.length-1));book();if(!quiet)say('종이를 버렸어요.',['되돌리기',()=>{s.gone=false;if(s.state==='making')s.state='idle';sheets.splice(i,0,s);open(i);write(s);book()}])}

/* ── 그림으로 ── */
const won=v=>'약 '+Math.round(v*HYE.WON).toLocaleString()+'원',opts=s=>({res:S.res,follow:S.follow,light:s.light});
const alive=new Map();let key='',spent={},wake=null;
const month=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
function spend(u){const m=spent[month()]||(spent[month()]={usd:0,n:0});m.usd+=u;m.n++;DB.setKv('spent',spent).catch(()=>{})}
async function lock(){try{if(!wake&&navigator.wakeLock){wake=await navigator.wakeLock.request('screen');wake.onrelease=()=>wake=null}}catch(e){}}
const ro=w=>{const c=(w.charCodeAt(w.length-1)-44032)%28;return w+(/[가-힣]$/.test(w)&&c&&c!==8?'으로':'로')};
const name=i=>i<26?String.fromCharCode(65+i):String(i+1);
async function tiny(k){const i=load(k);for(let n=0;n<200&&!i.ok&&!i.bad;n++)await new Promise(r=>setTimeout(r,25));const c=DB.canvas(184,124);if(i.ok)cover(c.getContext('2d'),i,184,124);return c.toDataURL('image/jpeg',.8)}
async function make(many){
  const s=sheet();if(s.state==='making')return;
  if(!s.strokes.length&&!s.desc.trim()&&!s.base){say('아직 빈 종이예요. 선을 몇 개 그리거나 무엇인지 적어 주세요.');return}
  if(s.base&&!s.strokes.length&&!s.refs.length&&s.light==='그대로'&&s.look==='그림체 그대로'&&(s.desc||'').trim()===(s.desc0||'').trim()){say('바꿀 것이 아직 없어요. 고칠 곳에 동그라미를 치고 옆에 적어 주세요.');return}
  if(!key){say('');keyPop(()=>make(many));return}
  if(!navigator.onLine){say('인터넷이 끊겨 있어요. 그림은 계속 그릴 수 있고, 연결되면 보내세요.',null,true);return}
  const n=many||S.count,ab=new AbortController();Object.assign(s,{state:'making',t0:Date.now(),all:n,left:n,ab,why:'',changed:false,run:(s.run||0)+1});const run0=s.run;alive.set(s.id,s);lock();closePop();say('');if(s.roll>.5)rollTo(0);bar();thumbs();tick();write(s);
  const bad=[];let first=true;
  const put1=async j=>{const b=await j.done(await HYE.call(j,key,ab.signal));spend(j.usd);const p=await DB.addPic(b);p.id&&s.results.push({k:p.id,w:p.w,h:p.h,t:await tiny(p.id),at:Date.now()});s.left--;save(s);await write(s);
    if(first){first=false;s.cur=s.results.length-1;if(s===sheet()){if(live||s.changed)say('그림이 나왔어요.',['보기',()=>rollTo(1)]);else{rollTo(1)}}}thumbs();bar()};
  try{const snap={...s,strokes:s.strokes.slice(),notes:{...s.notes},refs:s.refs.slice(),results:[]},j=await HYE.build(snap,groups(s),opts(s),ink);if(ab.signal.aborted)throw new DOMException('','AbortError');
    let i=0;const run=async()=>{while(i<n&&!ab.signal.aborted){i++;try{await put1(j)}catch(e){if(e.name==='AbortError')return;bad.push(e);if(e.all){ab.abort();return}}}};await Promise.all(Array.from({length:Math.min(3,n)},run))}
  catch(e){if(e.name!=='AbortError')bad.push(e)}
  if(s.run===run0){alive.delete(s.id);s.ab=null}if(!alive.size&&wake){wake.release().catch(()=>{});wake=null}
  if(s.gone||s.run!==run0)return;const got=n-s.left,e=bad[0];s.state=e?got?'done':'fail':got?'done':'idle';s.why=e?e.message||'만들지 못했어요.':'';await write(s);
  if(s!==sheet()){thumbs();say(e?`다른 종이를 만들지 못했어요. ${s.why}`:'다른 종이의 그림이 나왔어요.',sheets.includes(s)?['가 보기',()=>{open(sheets.indexOf(s));got&&rollTo(1)}]:null,!!e);return}
  bar();thumbs();
  if(e){const k=/키/.test(s.why)&&e.status!==429;if(!(e instanceof HYE.Fail))console.error(e);say((got?`${n}장 가운데 ${bad.length>1||e.all?n-got:1}장은 못 받았어요. `:'')+(e instanceof HYE.Fail?s.why:'만들다가 오류가 났어요. 종이는 그대로예요.'),k?['키 다시 넣기',()=>keyPop()]:[got?'남은 것 다시':'다시 만들기',()=>make(got?n-got:n)],true)}
  else if(got&&!s.laid&&!localStorage.hyStudioLaid){localStorage.hyStudioLaid=1;say('이 그림 위에 바로 그리면 새 종이가 깔려요. 고칠 곳에 동그라미를 치고 적어 보세요.')}}
function stop(){const s=sheet();s.run=(s.run||0)+1;if(s.ab)s.ab.abort();s.ab=null;alive.delete(s.id);s.state=s.results.length?'done':'idle';save(s);bar();thumbs();say('그만뒀어요. 구글이 이미 그리기 시작한 것은 값이 나갈 수 있어요.')}
$('make').onclick=()=>sheet().state==='making'?stop():make();
let tk;function tick(){clearInterval(tk);tk=setInterval(()=>{if(!alive.size)clearInterval(tk);if(sheets.length)bar(true)},500)}
function bar(q){
  const s=sheet(),m=$('make'),g=$('go'),ing=s.state==='making';g.classList.toggle('ing',ing);$('opt').hidden=ing;
  let a,b;if(ing){a=`만드는 중 ${Math.floor((Date.now()-s.t0)/1000)}초`;b=s.all>1?`${s.all-s.left}/${s.all}장 · 누르면 그만둬요`:'누르면 그만둬요'}
  else{const p=HYE.plan(s,groups(s),opts(s));a=p.kind==='mask'?`${p.G.length}곳만 고치기`:s.results.length?'다시 그림으로':'그림으로';b=`${p.res} · ${S.count}장 · ${won(p.usd*S.count)}`}
  if(m.dataset.a!==a+b){m.dataset.a=a+b;m.textContent=a;const t=document.createElement('small');t.textContent=b;m.append(t);m.style.paddingRight=ing?'18px':''}
  if(q)return;$('undo').disabled=!s.past.length&&!(s.from&&!s.strokes.length);$('redo').disabled=!s.next.length;$('ruler').classList.toggle('on',S.ruler);$('ruler').setAttribute('aria-pressed',S.ruler);$('keep').hidden=!(s.results.length&&s.roll>.5);refs()}
$('undo').onclick=undo;$('redo').onclick=redo;$('fit').onclick=()=>fit(true);
$('keep').onclick=e=>{const s=sheet();resPop(s,s.cur,e.currentTarget)};
$('ruler').onclick=()=>{S.ruler=!S.ruler;if(S.ruler){sheet().roll>.5&&rollTo(0);tool('k');say('선이 소실점과 세로에 맞춰 곧게 그어져요. 파란 네모를 끌어 소실점을 옮기세요.')}else say('');scene();bar()};
$('desc').oninput=e=>{const s=sheet();s.desc=e.target.value;if(s.state==='making')s.changed=true;save(s);bar(true)};$('desc').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)e.target.blur()};
addEventListener('focusout',()=>setTimeout(()=>scrollTo(0,0),60));

/* ── 말 한 줄 ── */
let sayT;function say(t,btn,bad){const b=$('say');clearTimeout(sayT);b.hidden=!t;if(!t)return;b.classList.toggle('bad',!!bad);b.textContent='';const x=document.createElement('span');x.textContent=t;b.append(x);if(btn){const q=document.createElement('button');q.textContent=btn[0];q.onclick=()=>{say('');btn[1]()};b.append(q)}if(!bad)sayT=setTimeout(()=>b.hidden=true,btn?12000:7000);else{const q=document.createElement('button');q.textContent='닫기';q.onclick=()=>say('');b.append(q)}}

/* ── 펜 자리 ── */
function pens(){$('pens').innerHTML=TOOLS.map(([k,n,v])=>`<button class="pen ${S.tool===k?'on':''}" data-t="${k}" role="radio" aria-checked="${S.tool===k}"><svg viewBox="0 0 110 26" preserveAspectRatio="none">${v.replaceAll('VAR',MAT[S.mat])}</svg><b>${n}</b></button>`).join('')}
function tool(k){S.tool=k;pens();keep();paint()}
$('pens').onclick=e=>{const b=e.target.closest('.pen');if(!b)return;const k=b.dataset.t,same=S.tool===k,was=!$('sub').hidden;tool(k);if((same||k==='m')&&!(same&&was))subs();else $('sub').hidden=true};
function subs(){
  const b=$('sub'),k=S.tool;b.hidden=false;
  if(k==='m')b.innerHTML=MATS.map(([n,c])=>`<button class="w ${S.mat===n?'on':''}" data-m="${n}"><i style="width:22px;height:22px;background:${c}"></i>${n}</button>`).join('');
  else{const W2={k:[1.800,3,5.500],r:[2.600,3.600,6],e:[12,26,60]}[k],N=k==='e'?['작게','보통','크게']:['가늘게','보통','굵게'];b.innerHTML=W2.map((w,i)=>`<button class="w ${S.w[k]===w?'on':''}" data-w="${w}"><i style="width:24px;height:${k==='e'?[8,14,22][i]:[2,4,7][i]}px;background:${k==='r'?'var(--red)':'currentColor'}"></i>${N[i]}</button>`).join('')}}
$('sub').onclick=e=>{const b=e.target.closest('.w');if(!b)return;if(b.dataset.m)S.mat=b.dataset.m;else S.w[S.tool]=+b.dataset.w;pens();keep();$('sub').hidden=true};

/* ── 종이 묶음 ── */
let thT;function thumbs(){clearTimeout(thT);thT=setTimeout(strip,sheets.length&&sheet().strokes.length>400?900:120)}
function thumb(s,w,h){const c=DB.canvas(w,h),g=c.getContext('2d'),k=Math.max(w/s.w,h/s.h);g.translate((w-s.w*k)/2,(h-s.h*k)/2);g.scale(k,k);paper(g,s,s.strokes.map(t=>t.t==='m'?t:{...t,w:t.w*2.200,path:null,n:0}));return c}
const pict=u=>{const m=new Image();m.alt='';m.src=u||'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==';return m};
function strip(){
  if(live){thumbs();return}const b=$('strip'),was=b.scrollLeft;b.textContent='';let onEl;
  const tag=(q,t)=>{const n=document.createElement('span');n.textContent=t;q.append(n)};
  const w=document.createElement('button');w.className='ib';w.id='works';w.style.alignSelf='center';w.setAttribute('aria-label','작업 목록');w.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 8h16v12H4zM6.500 5h11M9 2h6"/></svg>';w.onclick=()=>workPop(w);b.append(w);
  sheets.forEach((s,i)=>{const q=document.createElement('button'),many=s.results.length>1;q.className='sh'+(i===si&&!(many&&s.roll>.5)?' on':'');q.setAttribute('aria-label',(i+1)+'번째 종이');
    q.append(s.results.length&&(i!==si||!many&&s.roll>.5)?pict((s.results[s.cur]||s.results[0]).t):i===si?thumb(s,184,124):pict(s.t));
    tag(q,s.state==='making'?'만드는 중':s.state==='fail'?'못 만듦':String(i+1));q.onclick=()=>{if(i!==si)open(i);else if(many&&s.roll>.5)rollTo(0);else sheetPop(i,q)};b.append(q);if(i===si)onEl=q;
    if(i===si&&many)s.results.forEach((r,j)=>{const v=document.createElement('button');v.className='sh v'+(j===s.cur&&s.roll>.5?' on':'');v.setAttribute('aria-label','그림 '+name(j));v.append(pict(r.t));tag(v,name(j));v.onclick=()=>{if(j===s.cur&&s.roll>.5)return resPop(s,j,v);s.cur=j;scene();rollTo(1);thumbs();save(s)};b.append(v);if(j===s.cur&&s.roll>.5)onEl=v})});
  const z=document.createElement('div');z.id='tail';b.append(z);
  const a=document.createElement('button');a.id='add';a.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>새 종이';a.onclick=()=>addPop(a);z.append(a);
  const m=document.createElement('button');m.id='more';m.className='ib';m.style.alignSelf='center';m.setAttribute('aria-label','설정');m.innerHTML='<svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/></svg>';m.onclick=()=>morePop(m);z.append(m);
  b.scrollLeft=was;if(onEl){const l=onEl.offsetLeft;if(l<b.scrollLeft||l+100>b.scrollLeft+b.clientWidth-126)b.scrollLeft=l-(b.clientWidth-126)/2+46}}
function open(i){say('');const p=sheet();if(p&&wait4.has(p))write(p);si=clamp(i,0,sheets.length-1);const s=sheet();$('desc').value=s.desc;closePop();$('sub').hidden=true;fitted?fit():scene();bar();strip();if(work){work.si=si}if(s.state==='fail'&&s.why)say(s.why,['다시 만들기',()=>make()],true)}

/* ── 펼치는 칸 ── */
const pop=$('pop');let popN=0;function closePop(){if(pop.hidden)return;pop.hidden=true;popN++;pop.textContent='';delete pop.dataset.o}
function show(el,at,o){popN++;pop.textContent='';pop.append(el);pop.hidden=false;pop.dataset.o=o||'';pop.style.cssText='';const r=at.getBoundingClientRect?at.getBoundingClientRect():at,w=pop.offsetWidth,h=pop.offsetHeight;pop.style.left=clamp(r.left+r.width/2-w/2,12,W-w-12)+'px';pop.style.top=clamp(r.top>H/2?r.top-h-10:r.bottom+8,12,Math.max(12,H-h-12))+'px';return popN}
const el=h=>{const d=document.createElement('div');d.innerHTML=h;return d};
const seg=(k,L,v,f)=>`<div class="seg" data-k="${k}">${L.map(q=>`<button class="${String(v)===String(q)?'on':''}" data-v="${q}">${f?f(q):q}</button>`).join('')}</div>`;
function sent(s,p){
  const L=[],G=p.G;if(p.kind==='mask'){L.push(['transparent','동그라미 안쪽만 다시 그려요. 밖은 화소까지 그대로예요']);G.forEach((g,i)=>L.push(['#d8322a',`${i+1}번: ${s.notes[g.key]||'옆에 쓴 손글씨대로'}`]));return L}
  const n=s.strokes.filter(t=>t.t==='k').length,M=[...new Set(s.strokes.filter(t=>t.t==='m').map(t=>t.m))];
  if(s.base)L.push(['#7b8488',s.look==='그림체 그대로'?'밑그림을 바탕으로 고쳐요':`밑그림의 건물과 시점으로 ${s.look} 그림을 만들어요`]);
  if(n)L.push(['#24282b',S.follow==='선 그대로'?'연필 선의 모양을 그대로 따라요':'연필 선을 다듬어 자연스럽게 풀어요']);
  M.forEach(m=>L.push([MAT[m],`${m} 마커를 칠한 자리는 ${ro(m)}`]));
  G.forEach((g,i)=>L.push(['#d8322a',`${i+1}번 빨간펜: ${s.notes[g.key]||'손글씨를 읽어 따라요'}`]));
  s.refs.forEach((q,i)=>L.push(['transparent',`참고 ${i+1}: ${USE[q.use]}`]));if((s.desc||'').trim())L.push(['transparent',s.desc.trim()]);if(s.light!=='그대로')L.push(['transparent','빛은 '+s.light]);return L}
function sendPop(at0){
  const s=sheet(),p=HYE.plan(s,groups(s),opts(s)),mask=p.kind==='mask',pen=s.strokes.some(t=>t.t==='k');
  const d=el(`<h3>몇 장</h3>${seg('count',[1,2,4],S.count,v=>v+'장')}${mask?'<p>동그라미 친 곳만 다시 그려서 화질은 저절로 정해요.</p>':`<h3>화질</h3>${seg('res',['1K','2K','4K'],S.res)}`}<h3>그림체</h3>${seg('look',s.base?['실사','흰 모형','그림체 그대로']:['실사','흰 모형'],s.look)}${pen?`<h3>연필 선을</h3>${seg('follow',['선 그대로','자연스럽게'],S.follow)}`:''}<h3>빛</h3>${seg('light',['그대로','낮','해 질 녘','밤','흐림'],s.light)}<h3>이렇게 보내요</h3><ol></ol><div class="lay" style="margin-top:12px"></div><details><summary>구글에 가는 글 보기</summary><pre></pre></details>`);
  const ol=d.querySelector('ol');for(const[c,t]of sent(s,p)){const li=document.createElement('li'),i=document.createElement('i'),q=document.createElement('span');i.style.background=c;if(c==='transparent')i.style.border='1.500px solid var(--dim)';q.textContent=t;li.append(i,q);ol.append(li)}
  d.addEventListener('click',e=>{const b=e.target.closest('.seg button');if(!b)return;const k=b.parentNode.dataset.k,v=b.dataset.v;if(k==='look'||k==='light'){s[k]=v;save(s)}else{S[k]=k==='count'?+v:v;keep()}bar();const y=pop.scrollTop;sendPop();pop.scrollTop=y});
  const no=show(d,$('go'),'send');if(!s.strokes.length&&!s.base&&!s.refs.length){return}
  HYE.build({...s,strokes:s.strokes.slice()},groups(s),opts(s),ink).then(j=>{if(no!==popN)return;const L=d.querySelector('.lay');for(const[t,c]of j.show){const q=document.createElement('div'),x=DB.canvas(240,150),g=x.getContext('2d');g.imageSmoothingQuality='high';g.fillStyle='#fff';g.fillRect(0,0,240,150);const k=Math.min(240/c.width,150/c.height);g.drawImage(c,(240-c.width*k)/2,(150-c.height*k)/2,c.width*k,c.height*k);q.append(x,t);L.append(q)}
    s.refs.forEach((r,i)=>{const q=document.createElement('div');q.append(pict(r.t),'참고 '+(i+1));L.append(q)});d.querySelector('pre').textContent=j.text}).catch(e=>{if(no===popN){const q=document.createElement('p');q.textContent=e.message;d.querySelector('.lay').after(q)}})}
$('opt').onclick=()=>pop.hidden||pop.dataset.o!=='send'?sendPop():closePop();
function notePop(g){const s=sheet(),n=cachedGroups.findIndex(q=>q.key===g.key)+1,d=el(`<h3>${n}번 표시</h3><input type="text" id="note" aria-label="메모" autocomplete="off" placeholder="손글씨 대신 글로 적어도 돼요"><div class="row"><button class="btn" data-d>이 표시 지우기</button><button class="btn main" data-k>됐어요</button></div>`),i=d.querySelector('input');i.value=s.notes[g.key]||'';i.oninput=()=>{s.notes[g.key]=i.value.trim();if(!i.value.trim())delete s.notes[g.key];save(s);scene()};i.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)closePop()};
  d.querySelector('[data-k]').onclick=()=>{closePop();bar()};d.querySelector('[data-d]').onclick=()=>{mark(s);s.strokes=s.strokes.filter(t=>!g.ids.includes(t.id));closePop();after()};const[x]=toScr(g.b[2],g.b[1]),[,y]=toScr(...g.at);show(d,{left:x+184,top:Math.min(y,H/2),bottom:Math.min(y,H/2),width:0})}
const RATIO={'3:2':1067,'16:9':900,'4:3':1200,'1:1':1600,'3:4':2133,'9:16':2844};
function addPop(at){const s=sheet(),d=el(`<h3>빈 종이</h3><div class="rat">${Object.entries(RATIO).map(([k,h])=>`<button data-b="${h}"><i style="width:${h>1600?1600/h*34:34}px;height:${h>1600?34:h/1600*34}px"></i>${k}</button>`).join('')}</div><h3>그림을 밑에 깔기</h3><div class="row" style="margin-top:0"><button class="btn" data-f>사진함 · 파일</button><button class="btn" data-p>붙여넣기</button></div><p>스케치업 화면, 현장 사진, 손 스케치를 깔고 그 위에 그려요.</p>${s.base?'<h3>종이 비침</h3><input type="range" min="0" max="80" aria-label="종이 비침">':''}`);
  d.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>addSheet(mk({h:+b.dataset.b})));d.querySelector('[data-f]').onclick=()=>pick('base');d.querySelector('[data-p]').onclick=()=>paste('base');
  const r=d.querySelector('input');if(r){r.value=80-s.veil*100;r.oninput=()=>{s.veil=(80-r.value)/100;scene()};r.onchange=()=>{thumbs();save(s)}}show(d,at)}
function addSheet(s){sheets.splice(si+1,0,s);fitted=true;open(si+1);save(s);book()}
function sheetPop(i,at){const s=sheets[i],d=el(`<h3>${i+1}번째 종이</h3><div class="row" style="margin-top:0"><button class="btn" data-c>똑같이 하나 더</button><button class="btn" data-d>버리기</button></div>`);
  d.querySelector('[data-c]').onclick=()=>addSheet(mk({...structuredClone(lean(s)),id:DB.uid(),results:[],cur:0,roll:0,state:'idle',why:'',from:null}));d.querySelector('[data-d]').onclick=()=>{closePop();drop(i)};show(d,at)}
async function file(s,j){const b=await DB.pic(s.results[j].k,true),x={'image/png':'png','image/webp':'webp'}[b.type]||'jpg';return new File([b],((s.desc||'').trim().replace(/[^0-9A-Za-z가-힣 ._-]/g,'').trim().slice(0,40)||'그림')+' '+name(j)+'.'+x,{type:b.type})}
function resPop(s,j,at){const r=s.results[j],d=el(`<h3>그림 ${name(j)} <small>${r.w} × ${r.h}</small></h3><div class="row" style="margin-top:0"><button class="btn main" data-s disabled>저장 · 보내기</button></div><div class="row"><button class="btn" data-o>이 위에 그리기</button><button class="btn" data-r>참고로 두기</button></div><div class="row"><button class="btn" data-x>버리기</button></div>`);
  let f=null;const b=d.querySelector('[data-s]');file(s,j).then(q=>{f=q;b.disabled=false}).catch(()=>{b.textContent='그림을 찾지 못했어요'});                          // 누른 순간에 바로 넘겨야 공유 창이 열려서 미리 꺼내 둔다
  b.onclick=async()=>{const q={files:[f]};if(navigator.canShare&&navigator.canShare(q)){try{await navigator.share(q);closePop()}catch(e){if(e.name!=='AbortError')down(f)}}else down(f)};
  d.querySelector('[data-o]').onclick=()=>{closePop();s.cur=j;lay()};d.querySelector('[data-r]').onclick=()=>{closePop();addRef({k:r.k,t:r.t})};
  d.querySelector('[data-x]').onclick=()=>{closePop();s.results.splice(j,1);const c=s.cur;s.cur=clamp(s.cur>=j?s.cur-1:s.cur,0,Math.max(0,s.results.length-1));if(!s.results.length)rollTo(0);scene();thumbs();bar();save(s);say('그림을 버렸어요.',['되돌리기',()=>{s.results.splice(j,0,r);s.cur=c;scene();thumbs();bar();save(s)}])};show(d,at)}
function down(f){const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)}

/* ── 밖에서 받기: 사진함 · 붙여넣기 · 끌어다 놓기 ── */
const USE={'분위기':'빛과 분위기만 따라가고 모양은 안 가져와요','재료':'재료와 질감만 따라가요','디자인':'입면과 형태의 말투까지 따라가요'};
let fileTo='base';function pick(to){fileTo=to;$('file').click()}
$('file').onchange=e=>{const f=[...e.target.files];e.target.value='';take(f,fileTo)};
async function under(k,w,h){if(!w){const i=await DB.get('blobs',k);if(!i)return;w=i.w;h=i.h}addSheet(mk({base:k,bw:w,bh:h,veil:.2,h:clamp(Math.round(1600*h/w),400,3600)}));say('밑그림의 건물과 시점으로 실사 그림을 만들어요.',['그림체 그대로 두기',()=>{sheet().look='그림체 그대로';save(sheet());bar();say('이제 표시한 곳만 바뀌어요.')}])}
function addRef(q){const s=sheet();if(s.refs.length>=6){say('참고는 여섯 장까지예요. 안 쓰는 것을 먼저 빼 주세요.',null,true);return}
  const r={...q,use:'분위기'};s.refs.push(r);if(s.state==='making')s.changed=true;bar();save(s);if(pop.dataset.o==='ref')refPop();say('그림을 참고에 두었어요.',['밑에 깔기',()=>{s.refs=s.refs.filter(v=>v!==r);save(s);under(r.k)}])}
async function take(files,to){const L=files.filter(f=>f&&(!f.type||f.type.startsWith('image/')));if(!L.length){if(files.length)say('사진 파일만 받을 수 있어요.',null,true);return}closePop();
  for(let i=0;i<L.length;i++){try{const p=await DB.addPic(L[i]);if(to==='base'&&!i)await under(p.id,p.w,p.h);else addRef({k:p.id,t:await tiny(p.id)})}catch(e){say(/quota/i.test(e.name)?'아이패드에 남은 자리가 없어요.':'이 파일은 열지 못했어요. 사진 파일인지 확인해 주세요.',null,true)}}}
async function paste(to){try{const L=[];for(const it of await navigator.clipboard.read()){const t=it.types.find(t=>t.startsWith('image/'));if(t)L.push(await it.getType(t))}
    if(L.length)take(L,to);else say('복사해 둔 그림이 없어요. 그림을 길게 눌러 복사한 뒤 다시 눌러 주세요.',null,true)}
  catch(e){say('붙여넣기를 허락하지 않았거나 복사해 둔 그림이 없어요.',null,true)}}
addEventListener('paste',e=>{const f=[...e.clipboardData.files];if(f.length){e.preventDefault();take(f,'ref')}});
const dz=$('drop'),zone=e=>{const z=e.target.closest&&e.target.closest('[data-z]');return z&&z.dataset.z};let dzT;
addEventListener('dragover',e=>{e.preventDefault();if(dz.hidden){closePop();dz.hidden=false}clearTimeout(dzT);dzT=setTimeout(()=>dz.hidden=true,900);const z=zone(e);dz.querySelectorAll('div').forEach(q=>q.classList.toggle('on',q.dataset.z===z))});
addEventListener('drop',e=>{e.preventDefault();const z=zone(e)||'ref',f=[...e.dataTransfer.files];dz.hidden=true;if(f.length)take(f,z);else say('그림이 아니라 주소만 왔어요. 그림을 길게 눌러 복사한 뒤 붙여넣어 주세요.',null,true)});
function refs(){const L=sheet().refs,b=$('refs'),h=L.map(q=>q.k).join();if(b.dataset.h===h&&b.firstChild)return;b.dataset.h=h;b.setAttribute('aria-label','참고 그림 '+L.length+'장');b.innerHTML=L.length?`<span style="width:${72+10*Math.min(2,L.length-1)}px"></span>참고 ${L.length}`:'<span class="none"><svg viewBox="0 0 24 24"><path d="M4 6h16v12H4zM4 15l4-4 4 4 3-3 5 5"/></svg></span>참고';
  L.slice(-3).forEach((q,i)=>{const m=pict(q.t);m.style.left=i*10+'px';b.firstChild.append(m)})}
function refPop(){const s=sheet(),d=el('<h3>참고 그림</h3><p style="margin:0 0 10px">종이에 깔지 않고 따라갈 것만 알려 줘요.</p><div class="row"><button class="btn" data-f>사진함 · 파일</button><button class="btn" data-p>붙여넣기</button></div>');
  d.querySelector('[data-f]').onclick=()=>pick('ref');d.querySelector('[data-p]').onclick=()=>paste('ref');
  s.refs.forEach((q,i)=>{const c=el(`<div class="rf"><div><div class="seg">${Object.keys(USE).map(u=>`<button class="${u===q.use?'on':''}" data-u="${u}">${u}</button>`).join('')}</div><div class="row"><button class="btn" data-b>밑에 깔기</button><button class="btn" data-x>빼기</button></div></div></div>`);c.firstChild.prepend(pict(q.t));
    c.onclick=e=>{const t=e.target.dataset;if(t.u){q.use=t.u;save(s);refPop()}else if('x' in t){s.refs.splice(i,1);save(s);bar();refPop()}else if('b' in t){s.refs.splice(i,1);save(s);under(q.k)}};d.append(c)});
  if(!s.refs.length)d.append(el('<p>핀터레스트에서 그림을 길게 눌러 복사하고 여기서 붙여넣거나, 옆에 띄워 놓고 끌어다 놓으세요.</p>'));show(d,$('refs'),'ref')}
$('refs').onclick=()=>pop.dataset.o==='ref'&&!pop.hidden?closePop():refPop();

/* ── 작업 목록 · 키 · 설정 ── */
async function workPop(at){await book();for(const s of[...wait4.keys()])await write(s);const L=(await DB.all('works')).sort((a,b)=>b.used-a.used),d=el(`<h3>작업</h3><div class="lay two"></div><div class="row"><button class="btn main" data-n>새 작업</button><button class="btn" data-d>이 작업 지우기</button></div>`),box=d.querySelector('.lay');
  for(const w of L.slice(0,60)){const s=await DB.get('sheets',w.order[Math.min(w.si||0,w.order.length-1)]),b=document.createElement('button');b.className=work&&w.id===work.id?'on':'';b.append(pict(s&&(s.results.length?(s.results[s.cur]||s.results[0]).t:s.t)));const t=document.createElement('b');t.textContent=s&&s.desc||'이름 없음';const m=document.createElement('small');m.textContent=new Date(w.used).toLocaleDateString('ko-KR',{month:'long',day:'numeric'})+` · 종이 ${w.order.length}장`;b.append(t,m);b.onclick=()=>{closePop();if(!work||w.id!==work.id)openWork(w)};box.append(b)}
  d.querySelector('[data-n]').onclick=()=>{closePop();newWork()};const x=d.querySelector('[data-d]');x.onclick=()=>{if(x.dataset.y){closePop();dropWork();return}x.dataset.y=1;x.textContent=`종이 ${sheets.length}장 지우기`;x.classList.add('danger')};show(d,at.isConnected?at:$('works'))}
function keyPop(then){const d=el(`<h3>구글 키</h3><p style="margin:0 0 10px">그림은 구글이 그려요. PC의 hy AI Studio에 넣은 Google AI Studio 키를 그대로 쓰면 돼요. 이 기기에만 저장되고 구글 말고는 보내지 않아요.</p><input type="password" id="gk" aria-label="구글 키" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${key?'새 키로 바꾸려면 붙여넣으세요':'키를 붙여넣으세요'}"><p id="gm" role="status"></p><div class="row">${key?'<button class="btn" data-x>키 지우기</button>':''}<button class="btn main" data-k>${then?'넣고 만들기':'넣기'}</button></div>`),i=d.querySelector('input'),m=d.querySelector('#gm'),b=d.querySelector('[data-k]');
  const x=d.querySelector('[data-x]');if(x)x.onclick=()=>{key='';DB.setKv('key','');closePop();say('이 기기에서 키를 지웠어요.')};
  b.onclick=async()=>{const v=i.value.replace(/\s/g,'');if(!/^[\x21-\x7e]{20,}$/.test(v)){m.textContent='키가 아닌 것 같아요. 통째로 복사했는지 봐 주세요.';return}
    b.disabled=true;m.textContent='맞는 키인지 묻는 중이에요.';const r=await HYE.check(v);b.disabled=false;if(r.ok===false){m.textContent=r.why;return}
    try{await DB.setKv('key',v)}catch(e){}key=v;i.value='';closePop();r.ok===null&&say(r.why+' 키는 넣어 두었어요.',null,true);if(then&&r.ok)then();else if(r.ok)say('키를 넣었어요.')};
  i.onkeydown=e=>{if(e.key==='Enter')b.click()};show(d,$('go'),'key')}
async function morePop(at){const m=spent[month()]||{usd:0,n:0},app=matchMedia('(display-mode:standalone)').matches||navigator.standalone;let room='';try{const q=await navigator.storage.estimate();room=q.usage>1e9?(q.usage/1e9).toFixed(1)+'GB':Math.max(1,Math.round(q.usage/1e6))+'MB'}catch(e){}
  const d=el(`<h3>펜을 쥔 손</h3>${seg('hand',['right','left'],S.hand,v=>v==='left'?'왼손':'오른손')}<h3>손가락 하나</h3>${seg('finger',['','1'],S.finger?'1':'',v=>v?'그리기':'종이 옮기기')}<p>펜슬이 없으면 손가락으로 그려져요. 두 손가락은 확대와 돌리기, 두 손가락 톡은 되돌리기, 세 손가락 톡은 다시 하기예요. 획 끝에서 잠깐 멈추면 반듯해져요.</p><h3>이번 달</h3><p style="margin:0">그림 ${m.n}장, ${won(m.usd)}쯤 썼어요. 정확한 값은 Google AI Studio에 있어요.${room?` 이 기기에 ${room} 저장돼 있어요.`:''}</p>${app?'':'<h3>앱으로 쓰기</h3><p style="margin:0">사파리 공유 버튼에서 홈 화면에 추가를 누르세요. 홈 화면 앱은 저장 공간이 따로라서, 먼저 추가하고 거기서 그리기 시작하는 편이 좋아요.</p>'}<div class="row"><button class="btn" data-k>구글 키</button></div><p>판 ${self.HYV||'개발'}</p>`);
  d.onclick=e=>{const b=e.target.closest('.seg button');if(b){const k=b.parentNode.dataset.k;if(k==='hand'){S.hand=b.dataset.v;document.body.classList.toggle('left',S.hand==='left');fit()}else S.finger=!!b.dataset.v;keep();closePop()}};d.querySelector('[data-k]').onclick=()=>keyPop();show(d,at.isConnected?at:$('more'))}
addEventListener('pointerdown',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!e.target.closest('#go,#strip,#c,#refs,#keep'))closePop();if(!$('sub').hidden&&!e.target.closest('#sub,#pens'))$('sub').hidden=true},true);
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;const k=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();e.shiftKey?redo():undo()}else if((e.ctrlKey||e.metaKey)&&k==='y'){e.preventDefault();redo()}else if(e.ctrlKey||e.metaKey)return;else if('1234'.includes(k))tool('krme'[k-1]);else if(k===' '){e.preventDefault();rollTo(sheet().roll>.5?0:1)}else if(k==='escape')closePop()});
addEventListener('resize',resize);

/* ── 시작 ── */
async function start(){
  document.body.classList.toggle('left',S.hand==='left');pens();resize();let L=[];
  try{key=await DB.kv('key','');spent=await DB.kv('spent',{});L=await DB.all('works');const last=await DB.kv('last','');const w=L.find(q=>q.id===last)||L.sort((a,b)=>b.used-a.used)[0];await(w?openWork(w):newWork())}
  catch(e){console.error(e);sheets=[mk({})];open(0);say('이 기기의 보관함을 열지 못했어요. 그릴 수는 있지만 앱을 닫으면 사라져요.',null,true);return}
  if(!L.length)say('종이에 바로 그려 보세요. 연필은 모양, 빨간펜은 지시, 마커는 재료예요.');
  navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{});setTimeout(()=>DB.sweep().catch(()=>{}),4000);
  if('serviceWorker'in navigator&&self.HYV)navigator.serviceWorker.register('sw.js').catch(()=>{})}
Object.assign(self,{PAD:{S,view,get sheets(){return sheets},get sheet(){return sheet()},get work(){return work},toScr,rollX,rollT,flush,groups,ink,setKey:k=>key=k,ready:start()}});
}
