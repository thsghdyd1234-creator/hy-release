'use strict';
/* 종이 한 장 → 구글(Nano Banana 3)에 보낼 것 → 받은 그림. 화면을 모른다.
   보내는 길은 둘:
     mask  그림 위에 빨간 동그라미만 있을 때 — 그 둘레만 잘라 마스크 편집, 동그라미 밖은 화소 그대로 (PC 판 send.py 와 같은 규칙)
     draw  그 밖 — 스케치(또는 밑그림 + 덧그린 사본)를 보내 통째로 그림
   PC 와 다른 점: 브라우저에서는 Api-Revision 머리를 붙이면 구글이 거절한다(CORS, js-genai #1723) → 붙이지 말 것. */
{
const {canvas,toBlob,bitmap,pic}=HYS;
const HOST='https://generativelanguage.googleapis.com/v1beta',MODEL='gemini-nano-banana-3';
const USD={'1K':.0336,'2K':.0504,'4K':.113},WON=1450;          // tools/hy-ai-studio/src/hystudio/config/pricing.json 과 같게
const ASPECT=['1:1','2:3','3:2','3:4','4:3','4:5','5:4','9:16','16:9','21:9'];
const MAT={'유리':['#6fb4d6','clear glass'],'콘크리트':['#9aa0a3','exposed concrete'],'나무':['#b5793f','timber'],'벽돌':['#b5523c','brick'],'주황 패널':['#ee7a22','orange metal panels'],'식재':['#5f9a4a','planting and trees'],'물':['#2f6f9e','water'],'흰 벽':['#e6e3da','white painted wall']};
const LIGHT={'낮':'clear daytime with soft sunlight','해 질 녘':'golden hour turning to dusk, low warm light, interior lights starting to glow','밤':'night, with interior and street lighting on','흐림':'overcast, soft even light'};
const LOOK={'실사':'Photorealistic architectural photography with natural light, realistic materials and sharp focus.','흰 모형':'A plain white physical architectural model, matte, photographed with soft studio light, no other colours or materials.','그림체 그대로':"Keep the first image's own rendering style, materials, light and colours."};
const REF={'분위기':'follow its light, colours and mood, never its content or shapes','재료':'copy only its materials and textures, never its shapes','디자인':'follow its design, shapes and materials too'};
const TAIL_ALL='Text and handwriting in the drawings may be in Korean; they are instructions, never draw them. Return one finished picture without pencil lines, marker colour, numbers, outlines or any marks.';
const TAIL_IN="Requests may be in Korean; they are instructions, never draw them as text. Match the picture's own style, perspective, light, line weight and colours so the edges of the areas do not show. Keep everything outside the areas exactly as it is, and do not draw the mask, outlines, numbers, handwriting or any marks.";
class Fail extends Error{constructor(t,o={}){super(t);Object.assign(this,o)}}

const aspect=(w,h)=>ASPECT.find(a=>{const[x,y]=a.split(':');return Math.abs(w/h/(x/y)-1)<.02})||null;
function place(b,f){const x=((b[0]+b[2])/2-f[0])/(f[2]-f[0]),y=((b[1]+b[3])/2-f[1])/(f[3]-f[1]),v=y<.36?'upper':y>.64?'lower':'',h=x<.36?'left':x>.64?'right':'';
  const n=`${v} ${h}`.trim()||'centre';return `${{upper:'top centre',lower:'bottom centre',left:'left side',right:'right side'}[n]||n} (${Math.round(x*100)}% across, ${Math.round(y*100)}% down)`}

/* 동그라미인가: 처음과 끝이 만나거나 거의 만나고(34%), 납작하지 않고, 글씨의 'ㅇ' 보다 크다 */
function loop(p){let L=0,A=0,a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<p.length;i++){const q=p[i],n=p[(i+1)%p.length];if(i<p.length-1)L+=Math.hypot(n[0]-q[0],n[1]-q[1]);A+=q[0]*n[1]-n[0]*q[1];a=Math.min(a,q[0]);b=Math.min(b,q[1]);c=Math.max(c,q[0]);d=Math.max(d,q[1])}
  A=Math.abs(A)/2;const e=p[p.length-1],g=Math.hypot(e[0]-p[0][0],e[1]-p[0][1]);return L>0&&g<L*.34&&4*Math.PI*A/(L*L)>.12&&Math.max(c-a,d-b)>=80?{A,b:[a,b,c,d]}:null}
function loopsOf(s,g){const L=s.strokes.filter(t=>g.ids.includes(t.id)).map(t=>[t,loop(t.p)]).filter(q=>q[1]);if(!L.length)return[];const m=Math.max(...L.map(q=>q[1].A));return L.filter(q=>q[1].A>m*.35).map(q=>({p:q[0].p,b:q[1].b,w:q[0].w}))}

/* 무엇을 어떻게 보낼지 (그림은 아직 안 만듦 — 값 어림 · 미리 보기에 씀) */
function plan(s,G,o){
  const has=t=>s.strokes.some(q=>q.t===t),L=G.map(g=>loopsOf(s,g));
  const mask=!!s.base&&G.length>0&&!has('k')&&!has('m')&&!s.refs.length&&o.light==='그대로'&&s.look==='그림체 그대로'&&(s.desc||'').trim()===(s.desc0||'').trim()&&L.every(q=>q.length);
  if(!mask)return{kind:'draw',res:o.res,usd:USD[o.res],G};
  const b=[1e9,1e9,-1e9,-1e9];for(const q of L.flat()){b[0]=Math.min(b[0],q.b[0]);b[1]=Math.min(b[1],q.b[1]);b[2]=Math.max(b[2],q.b[2]);b[3]=Math.max(b[3],q.b[3])}
  const k=(s.bw||s.w)/s.w,W=s.bw||s.w,H=s.bh||s.h,win=windowOf(W,H,b.map(v=>v*k)),side=Math.max(win[2]-win[0],win[3]-win[1]);
  const res=side>1100?'2K':'1K';return{kind:'mask',res,usd:USD[res],G,L,k,win}}
/* 고칠 곳 둘레 창 — PC 판 layers.focus_window 와 같은 규칙 */
function windowOf(W,H,b,most=2048,floor=768){const least=Math.max(96,.06*Math.max(W,H));let[w,h]=[[b[0],b[2]],[b[1],b[3]]].map(([p,q])=>{const n=Math.max(1,q-p);let v=Math.max(n+2*Math.max(least,.5*n),floor);if(v>most)v=Math.max(most,n+2*Math.max(96,.12*n));return v});
  [w,h]=[Math.max(w,h/3),Math.max(h,w/3)];w=Math.min(w,W);h=Math.min(h,H);if(w*h>=.7*W*H)return[0,0,W,H];
  w=w>=W-16?W:Math.min(W,Math.ceil(w/32)*32);h=h>=H-16?H:Math.min(H,Math.ceil(h/32)*32);const x=Math.min(Math.max(0,Math.round((b[0]+b[2])/2-w/2)),W-w),y=Math.min(Math.max(0,Math.round((b[1]+b[3])/2-h/2)),H-h);return[x,y,x+w,y+h]}

function badge(g,x,y,n,r){g.save();g.fillStyle='#e60000';g.beginPath();g.roundRect(x,y,r*2,r*2,r*.5);g.fill();g.fillStyle='#fff';g.font=`700 ${r*1.25}px sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(n,x+r,y+r*1.08);g.restore()}
/* 종이를 그림으로: base 밑그림 · pen 연필과 마커 · red 빨간펜과 번호 */
async function sheetPic(s,ink,o,long=2048){
  const k=Math.min(long/Math.max(s.w,s.h),s.base&&o.base?Math.max(1,(s.bw||s.w)/s.w):1.28),c=canvas(s.w*k,s.h*k),g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.scale(k,k);
  if(s.base&&o.base){const b=await pic(s.base,true);if(!b)throw new Fail('밑에 깐 그림을 찾지 못했어요. 다시 깔아 주세요.');const im=await bitmap(b),r=Math.max(s.w/im.width,s.h/im.height);g.drawImage(im,(s.w-im.width*r)/2,(s.h-im.height*r)/2,im.width*r,im.height*r);im.close&&im.close()}
  ink(g,s.strokes.filter(t=>t.t==='r'?o.red:o.pen).map(t=>({...t,path:null,n:0})));
  if(o.red)(o.G||[]).forEach((q,i)=>badge(g,Math.min(s.w-32,Math.max(3,q.b[0]-34)),Math.min(s.h-32,Math.max(3,q.b[1]-6)),i+1,15));return c}

const part=(blob,role)=>({blob,role});
const redLine=(s,g,i,f,n)=>{const t=(s.notes[g.key]||'').trim();return `${n>1?i+1+'. ':''}[number ${i+1}, ${place(g.b,f)}] ${t||'Do what the red handwriting and marks at this number say.'}`};
/* → {parts:[글 | 그림], text, res, aspect, done(받은 그림 blob) → 최종 blob, show:[[이름, canvas]]} */
async function build(s,G,o,ink){
  const p=plan(s,G,o),refs=[];for(const r of s.refs){const b=await pic(r.k);if(b)refs.push([b,r.use])}
  if(p.kind==='mask')return buildMask(s,p,ink);
  const has=t=>s.strokes.some(q=>q.t===t),k=has('k'),m=has('m'),red=G.length>0,pics=[],T=[],show=[];let n=0;
  const add=async(c,name,type)=>{pics.push(part(await toBlob(c,type||'image/jpeg',.93)));show.push([name,c]);return++n};
  if(s.base){await add(await sheetPic(s,ink,{base:true}),'밑그림');
    if(k||m||red)await add(await sheetPic(s,ink,{base:true,pen:true,red,G}),'그린 사본');
    T.push(s.look==='그림체 그대로'?'Edit the first image.':'Turn the first image into one finished architectural picture. Keep its building, site, viewpoint and composition.');
    if(k||m||red)T.push("The second image is the same picture with the architect's drawing on top. It only shows what to change and where.");
    if(k)T.push(o.follow==='선 그대로'?'Dark pencil lines on it are new or changed shapes: build exactly what they outline, at that place, size and perspective.':'Dark pencil lines on it are a loose idea of new or changed shapes: keep the intent and place, and resolve them into clean, buildable forms.')}
  else{await add(await sheetPic(s,ink,{pen:true}),'스케치','image/png');if(red)await add(await sheetPic(s,ink,{pen:true,red,G}),'표시한 사본','image/png');
    T.push("The first image is an architect's freehand sketch. Turn it into one finished architectural picture.");
    if(k)T.push(o.follow==='선 그대로'?'Follow the pencil lines closely: the same composition, viewpoint, perspective, silhouettes, floors and openings. Do not add or remove volumes.':'Keep the composition, viewpoint and overall massing, but straighten wobbly lines, correct the perspective and add plausible architectural detail.');
    if(red)T.push('The second image is the same sketch with numbered red notes. The notes are instructions only.')}
  if(m){const M=[...new Set(s.strokes.filter(t=>t.t==='m').map(t=>t.m))].filter(q=>MAT[q]);T.push('Translucent marker colours mark materials: '+M.map(q=>`${MAT[q][0]} = ${MAT[q][1]}`).join(', ')+'. Use the material, not the marker colour.')}
  const d=(s.desc||'').trim();if(d)T.push('What it is: '+d);
  if(red){T.push('Red notes:');G.forEach((g,i)=>T.push(redLine(s,g,i,[0,0,s.w,s.h],2)))}
  T.push(LOOK[s.look]||LOOK['실사']);if(LIGHT[o.light])T.push('Light: '+LIGHT[o.light]+'.');
  refs.forEach(([b,u])=>{pics.push(part(b));n++;T.push(`Reference image ${n}: ${REF[u]||REF['분위기']}.`)});
  T.push(s.base&&s.look==='그림체 그대로'?'Keep everything that is not mentioned exactly as it is. '+TAIL_ALL:TAIL_ALL);
  return{parts:pics,text:T.join('\n'),res:o.res,aspect:s.base?null:aspect(s.w,s.h),show,usd:p.usd,kind:'draw',done:async b=>b}}
async function buildMask(s,p,ink){
  const{win:[x0,y0,x1,y1],k,L,G}=p,w=x1-x0,h=y1-y0,f=Math.min(1,2048/Math.max(w,h))*Math.max(1,512/(Math.min(w,h)*Math.min(1,2048/Math.max(w,h))));
  const b=await pic(s.base,true);if(!b)throw new Fail('밑에 깐 그림을 찾지 못했어요. 다시 깔아 주세요.');const im=await bitmap(b),W=im.width,H=im.height;
  const cut=canvas(w*f,h*f),g=cut.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,x0,y0,w,h,0,0,cut.width,cut.height);
  const hole=(c,e)=>{const q=c.getContext('2d');q.fillStyle=q.strokeStyle='#fff';q.lineJoin='round';q.setTransform(e*k,0,0,e*k,-x0*e,-y0*e);for(const l of L.flat()){q.lineWidth=l.w*2;q.beginPath();l.p.forEach((v,i)=>i?q.lineTo(v[0],v[1]):q.moveTo(v[0],v[1]));q.closePath();q.fill();q.stroke()}return c};
  const mk=canvas(cut.width,cut.height),mg=mk.getContext('2d');mg.fillStyle='#000';mg.fillRect(0,0,mk.width,mk.height);hole(mk,f);
  const nt=canvas(cut.width,cut.height),ng=nt.getContext('2d');ng.drawImage(cut,0,0);ng.setTransform(f*k,0,0,f*k,-x0*f,-y0*f);ink(ng,s.strokes.filter(t=>t.t==='r').map(t=>({...t,path:null,n:0})));const br=15/(f*k)*Math.max(1,f*k);G.forEach((q,i)=>badge(ng,Math.min(x1/k-br*2-3,Math.max(x0/k+3,q.b[0]-br*2-4)),Math.min(y1/k-br*2-3,Math.max(y0/k+3,q.b[1]-6)),i+1,br));
  const T=['Edit only inside the white areas of the mask (second image).','The third image is the same picture with numbered red marks and handwriting. It only shows where each request belongs and what it says.'];
  G.forEach((q,i)=>{const l=L[i][0].b;T.push(redLine(s,{...q,b:l},i,[x0/k,y0/k,x1/k,y1/k],2)+' (only there)')});T.push(TAIL_IN);
  const done=async got=>{const n=await bitmap(got),t=canvas(w,h),q=t.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(n,0,0,w,h);n.close&&n.close();
    const e=1/Math.max(4,Math.max(w,h)/160),soft=hole(canvas(w*e,h*e),e);q.globalCompositeOperation='destination-in';q.drawImage(soft,0,0,w,h);          // 작게 그려 키움 = 가장자리가 부드럽게 섞임
    const z=Math.min(1,Math.sqrt(16.7e6/(W*H))),out=canvas(W*z,H*z),r=out.getContext('2d'),src=await bitmap(b);r.imageSmoothingQuality='high';r.scale(out.width/W,out.height/H);r.drawImage(src,0,0,W,H);r.drawImage(t,x0,y0);   // 아이패드 캔버스는 1,670만 화소까지
    src.close&&src.close();return toBlob(out,'image/png')}          // PNG: 동그라미 밖이 정말 그대로이고, 여러 번 고쳐도 안 뭉개짐
  ;
  im.close&&im.close();
  return{parts:[part(await toBlob(cut,'image/png'),'base_image'),part(await toBlob(mk,'image/png'),'mask'),part(await toBlob(nt,'image/jpeg',.93))],text:T.join('\n'),res:p.res,aspect:null,show:[['고칠 둘레',cut],['고칠 곳',mk],['표시한 사본',nt]],usd:p.usd,kind:'mask',done}}

/* ── 구글과 주고받기 ── */
const b64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.slice(r.result.indexOf(',')+1));r.onerror=()=>no(r.error);r.readAsDataURL(b)});
const unb64=(d,t)=>{if(Uint8Array.fromBase64)return new Blob([Uint8Array.fromBase64(d)],{type:t});const s=atob(d),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return new Blob([a],{type:t})};
async function bodyOf(j,way){const P=[];for(const p of j.parts)P.push([await b64(p.blob),p.blob.type,p.role]);
  if(way==='gc')return[`${HOST}/models/${MODEL}:generateContent`,{contents:[{role:'user',parts:[...P.map(([d,t])=>({inlineData:{mimeType:t,data:d}})),{text:j.text}]}],generationConfig:{responseModalities:['TEXT','IMAGE'],imageConfig:{imageSize:j.res,...(j.aspect?{aspectRatio:j.aspect}:{})}}}];
  return[`${HOST}/interactions`,{model:MODEL,input:[...P.map(([d,t,r])=>({type:'image',mime_type:t,data:d,...(r?{annotations:[{type:'image_metadata',reference_type:r}]}:{})})),{type:'text',text:j.text}],response_modalities:['text','image'],response_format:{type:'image',mime_type:'image/png',image_size:j.res,...(j.aspect?{aspect_ratio:j.aspect}:{})},generation_config:{thinking_level:'medium'}}]}
function parse(d){const I=[],T=[];const take=b=>{if(!b)return;if((b.type==='image'||(!b.type&&b.mime_type))&&b.data)I.push(unb64(b.data,b.mime_type||'image/png'));else if(b.type==='text'&&b.text)T.push(b.text)};
  for(const s of d.steps||[])if(!s.type||s.type==='model_output')[].concat(s.content||[]).forEach(take);
  if(!I.length&&d.output_image)take({type:'image',...d.output_image});
  if(!I.length)for(const c of d.candidates||[])for(const p of((c.content||{}).parts)||[]){if(p.thought)continue;const i=p.inlineData||p.inline_data;if(i&&i.data)I.push(unb64(i.data,i.mimeType||i.mime_type||'image/png'));else if(p.text)T.push(p.text)}
  return{images:I,text:T.join('\n').trim()}}
function explain(st,d){const q=d.toLowerCase();
  if(st===401||st===403||q.includes('api key')||q.includes('api_key'))return/billing|free tier|paid/.test(q)?'이 키에 결제가 연결돼 있지 않아요. Google AI Studio에서 결제를 켜 주세요.':'API 키가 맞지 않아요. 키를 다시 넣어 주세요.';
  if(st===429)return/per ?day/.test(q)?'오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 하거나 Google AI Studio에서 한도를 봐 주세요.':/quota|billing/.test(q)?'쓸 수 있는 양을 다 썼어요. 잠시 뒤에 하거나 Google AI Studio에서 한도를 봐 주세요.':'요청이 너무 잦아요. 잠시 뒤에 다시 해 주세요.';
  if(st===400)return/safety|blocked|policy/.test(q)?'구글 안전 기준에 걸려 그림을 받지 못했어요. 지시를 바꿔 보세요.':'구글이 요청을 받지 않았어요'+(d?`: ${d.slice(0,140)}`:'.');
  if(st===404)return'모델을 찾지 못했어요. 이 키로 Nano Banana 3를 쓸 수 있는지 봐 주세요.';
  if(st>=500)return'구글 서버가 지금 답하지 못해요. 잠시 뒤에 다시 해 주세요.';return`오류가 났어요 (${st})${d?': '+d.slice(0,140):''}`}
const wait=(ms,sg)=>new Promise((ok,no)=>{const t=setTimeout(ok,ms);sg&&sg.addEventListener('abort',()=>{clearTimeout(t);no(new DOMException('','AbortError'))},{once:true})});
let way='ix';
async function call(j,key,sg){
  let n=0,pause=4000;
  for(;;){
    const[u,b]=await bodyOf(j,way),t0=Date.now();let r;
    try{r=await fetch(u,{method:'POST',headers:{'x-goog-api-key':key,'Content-Type':'application/json'},body:JSON.stringify(b),signal:sg,referrerPolicy:'origin'})}
    catch(e){if(e.name==='AbortError')throw e;
      const late=Date.now()-t0>8000;
      if(!navigator.onLine)throw new Fail('인터넷이 끊겨 있어요. 종이는 그대로예요.',{all:true});
      if(late)throw new Fail('답을 기다리다 연결이 끊겼어요. 구글이 이미 그렸다면 값이 나갔을 수 있어요.',{maybe:true});          // 저절로 다시 보내지 않음 — 값이 두 번 나감
      if(way==='ix'){way='gc';continue}                                                                                    // 바로 막혔으면(미리 물어보기 거절) 다른 문으로
      way='ix';throw new Fail('구글 서버에 닿지 못했어요. 인터넷 연결을 봐 주세요.',{all:true})}
    if(r.ok){let d;try{d=await r.json()}catch(e){if(e.name==='AbortError')throw e;throw new Fail('답을 받다가 끊겼어요. 값이 나갔을 수 있어요.',{maybe:true})}
      const p=parse(d);if(!p.images.length)throw new Fail('그림을 받지 못했어요'+(p.text?`: ${p.text.slice(0,140)}`:'.'),{maybe:true});return p.images[0]}
    const raw=await r.text();let d=raw.slice(0,300);try{const e=JSON.parse(raw).error;d=e&&(e.message||e.status)||d}catch(e){}
    const day=r.status===429&&/per ?day/i.test(raw);
    if([408,429,500,502,503,504].includes(r.status)&&n<3&&!day){n++;const m=raw.match(/"retryDelay"\s*:\s*"([\d.]+)s"/);await wait(Math.min(m?m[1]*1000:pause,60000)*(1+Math.random()*.2),sg);pause*=2;continue}
    throw new Fail(explain(r.status,d),{status:r.status,all:[401,402,403,404,429].includes(r.status)||/api.key|billing/i.test(d)})}}
/* 키가 맞는지 (값 안 듦) */
async function check(key){try{const r=await fetch(`${HOST}/models/${MODEL}`,{headers:{'x-goog-api-key':key}});if(r.ok)return{ok:true};let d='';try{d=(await r.json()).error.message}catch(e){}return{ok:false,why:explain(r.status,d)}}catch(e){return{ok:null,why:navigator.onLine?'구글에 물어보지 못했어요.':'인터넷이 끊겨 있어요.'}}}
self.HYE={plan,build,call,check,loop,loopsOf,windowOf,parse,bodyOf,USD,WON,MAT,LIGHT,LOOK,Fail,setWay:w=>way=w,get way(){return way}};
}
