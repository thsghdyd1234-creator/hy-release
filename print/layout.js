/* 배치 계산 — src/pad/view.py arrange · pack 과 hyprint/plan.py layout 을 옮긴 것. 한쪽을 고치면 다른 쪽도 (web/test/same.py 가 견준다). */
const STD={A0:[841,1189],A1:[594,841],A2:[420,594],A3:[297,420],A4:[210,297],A5:[148,210],A6:[105,148],B4:[257,364],B5:[182,257],B3:[364,515],B2:[515,728],B1:[728,1030],Letter:[215.9,279.4],Legal:[215.9,355.6],Tabloid:[279.4,431.8]};
export function sizeText(w,h){const a=Math.min(w,h),b=Math.max(w,h);for(const n in STD)if(Math.abs(a-STD[n][0])<=2.5&&Math.abs(b-STD[n][1])<=2.5)return n+(w>h+1?' 가로':'');return`${w.toFixed(0)}×${h.toFixed(0)}`}
export function clean(o={}){const r={t:'A4',dup:1,col:1,up:1,fit:'fit',crop:0,copies:1};if(o.t=='A3'||o.t=='A4')r.t=o.t;for(const k of['dup','col','crop'])if(k in o)r[k]=o[k]?1:0;if([1,2,4].includes(o.up))r.up=o.up;if(['fit','real'].includes(o.fit))r.fit=o.fit;if(Number.isInteger(o.copies))r.copies=Math.max(1,Math.min(99,o.copies));if(r.fit=='real'){r.up=1;r.crop=0}return r}
const EPS=.05;
function tiles([pw,ph],box,P){
 if((pw<=P.w+2&&ph<=P.h+2)||(pw<=P.h+2&&ph<=P.w+2))return null;
 const[x0,y0,x1,y1]=box;let best=null;
 for(const land of[0,1]){const W=land?P.h:P.w,H=land?P.w:P.h,m=P.m[land],a=Math.max(m[0],m[2]),b=Math.max(m[1],m[3]),cw=W-2*a,ch=H-2*b;
  const c=Math.max(1,Math.ceil((x1-x0-EPS)/cw)),r=Math.max(1,Math.ceil((y1-y0-EPS)/ch));if(!best||c*r<best[0])best=[c*r,c,r,cw,ch]}
 const[,c,r,cw,ch]=best,ox=(x0+x1-c*cw)/2,oy=(y0+y1-r*ch)/2,out=[];
 for(let j=0;j<r;j++)for(let i=0;i<c;i++)out.push([ox+i*cw,oy+j*ch,cw,ch]);return out}
function layout(sizes,n,scale,P){
 const groups=[];for(let i=0;i<sizes.length;i+=n)groups.push(sizes.slice(i,i+n).map((_,k)=>i+k));
 const wish=groups.map(g=>{const w=g.filter(i=>sizes[i][0]>sizes[i][1]).length*2>g.length;return n==2?!w:w}),land=wish.filter(Boolean).length*2>wish.length;
 return[groups.map((g,gi)=>{const view=wish[gi];let[l,t,r,b]=P.m[land?1:0];if(view!=land)[l,t,r,b]=[t,r,b,l];
  const W=view?P.h:P.w,H=view?P.w:P.h,[cols,rows]=n==1?[1,1]:n==2?W>H?[2,1]:[1,2]:[2,2],gap=n==1?0:4,full=scale=='full'&&n==1;
  const[ax,ay,aw,ah]=full?[0,0,W,H]:[l,t,W-l-r,H-t-b],cw=(aw-gap*(cols-1))/cols,ch=(ah-gap*(rows-1))/rows;
  return{w:W,h:H,margin:[l,t,r,b],cells:g.map((i,k)=>{const[pw,ph]=sizes[i];let f=Math.min(cw/pw,ch/ph);if(n==1&&scale=='actual')f=1;
   let x=ax+(k%cols)*(cw+gap),y=ay+Math.floor(k/cols)*(ch+gap),cx=cw,cy=ch;if(n==1&&f==1){x=y=0;cx=W;cy=H}
   return{page:i,x:x+(cx-pw*f)/2,y:y+(cy-ph*f)/2,w:pw*f,h:ph*f,scale:f}})}}),land]}
const count=(s,d,c=1)=>(d?Math.floor((s+1)/2):s)*c;
/** pages 는 0 부터 · box(i) → 찍힌 자리 [x0,y0,x1,y1] · P = PC 가 알려 준 용지 {w,h,m:[세움,눕힘]} */
export function arrange(sizes,box,opt,pages,P){
 const o=clean(opt);if(!P)return{err:`이 프린터에 ${o.t} 용지가 없어요`};if(!pages.length)return{err:'뽑을 쪽이 없어요'};
 let virt=[],tile=1,scale='fit';
 if(o.fit=='real'){scale='actual';for(const i of pages){const ts=tiles(sizes[i],box(i),P);if(!ts)virt.push([i,0,0,...sizes[i]]);else{tile=Math.max(tile,ts.length);virt.push(...ts.map(t=>[i,...t]))}}if(tile>1)o.dup=0}
 else if(o.crop){const same={},key=i=>sizes[i].map(Math.round).join();
  for(const i of pages){const k=key(i),b=box(i),a=same[k];same[k]=a?[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]:b}
  for(const i of pages){const[pw,ph]=sizes[i];let[x0,y0,x1,y1]=same[key(i)];x0=Math.max(0,x0-3);y0=Math.max(0,y0-3);x1=Math.min(pw,x1+3);y1=Math.min(ph,y1+3);virt.push([i,x0,y0,x1-x0,y1-y0])}}
 else virt=pages.map(i=>[i,0,0,...sizes[i]]);
 const vs=virt.map(v=>[v[3],v[4]]);let[sides]=layout(vs,o.up,scale,P);
 if(scale=='fit'&&o.up==1&&!o.crop){const[full]=layout(vs,1,'full',P);
  if(full.every(s=>{const c=s.cells[0],b=box(virt[c.page][0]),k=c.scale,[l,t,r,d]=s.margin;return c.x+b[0]*k>=l-.3&&c.y+b[1]*k>=t-.3&&c.x+b[2]*k<=s.w-r+.3&&c.y+b[3]*k<=s.h-d+.3}))sides=full}
 const f=v=>Math.round(v*100)/100;
 return{sheets:count(sides.length,o.dup,o.copies),one:count(sides.length,o.dup),tile,dup:o.dup&&sides.length>1?1:0,scale:sides[0].cells[0].scale,
  sides:sides.map(s=>({w:s.w,h:s.h,c:s.cells.map(c=>[virt[c.page][0]+1,f(c.x),f(c.y),f(c.w),f(c.h),...virt[c.page].slice(1).map(f)])}))}}
