'use strict';
/* 이 아이패드 안의 보관함 (IndexedDB) — 작업 · 종이 · 그림 · 설정. 밖으로 나가는 것은 없다.
   works {id, made, used, order:[종이 id], si, cover}  sheets {id, work, …}  blobs {id, buf, type, w, h, small}  kv {k, v} */
{
const need=['works','sheets','blobs','kv'];let db=null;
const wrap=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const open=()=>db||(db=new Promise((ok,no)=>{const r=indexedDB.open('hy-studio-pad',1);
  r.onupgradeneeded=()=>{for(const n of need)if(!r.result.objectStoreNames.contains(n))r.result.createObjectStore(n,{keyPath:n==='kv'?'k':'id'})};
  r.onsuccess=()=>{r.result.onclose=()=>db=null;r.result.onversionchange=()=>{r.result.close();db=null};ok(r.result)};r.onerror=()=>{db=null;no(r.error)};r.onblocked=()=>no(new Error('blocked'))}));
const at=async(n,m)=>(await open()).transaction(n,m).objectStore(n);
/* 한 묶음으로 쓰기: 다 되거나 하나도 안 되거나 */
const many=async L=>{const t=(await open()).transaction([...new Set(L.map(q=>q[0]))],'readwrite');for(const[n,op,v]of L)t.objectStore(n)[op](v);return new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error||new Error('abort'))})};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7).padEnd(5,'0');
const bitmap=async b=>{try{return await createImageBitmap(b)}catch(e){const u=URL.createObjectURL(b),i=new Image();i.src=u;try{await i.decode();return i}finally{setTimeout(()=>URL.revokeObjectURL(u),2000)}}};
const toBlob=(c,t='image/jpeg',q=.92)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('그림을 만들지 못했어요')),t,q));
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
/* 그림 하나 넣기 → {id, w, h}. 큰 그림은 화면용 작은 판을 같이 둔다 (원본은 그대로) */
async function addPic(blob){
  const im=await bitmap(blob),w=im.width,h=im.height;if(!w||!h)throw new Error('빈 그림');
  const id=uid(),L=Math.max(w,h);let small=null;
  if(L>2048||!/^image\/(png|jpeg|webp|gif)$/.test(blob.type)){const k=Math.min(1,2048/L),c=canvas(w*k,h*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);small=await(await toBlob(c)).arrayBuffer()}
  im.close&&im.close();
  await many([['blobs','put',{id,buf:await blob.arrayBuffer(),type:blob.type||'image/jpeg',w,h,small}]]);return{id,w,h}}
const get=async(n,k)=>wrap((await at(n,'readonly')).get(k)),all=async n=>wrap((await at(n,'readonly')).getAll()),keys=async n=>wrap((await at(n,'readonly')).getAllKeys());
const pic=async(id,big)=>{const r=await get('blobs',id);if(!r)return null;return new Blob([!big&&r.small||r.buf],{type:!big&&r.small?'image/jpeg':r.type})};
/* 아무 종이도 안 쓰는 그림 치우기 (켤 때 한 번) */
async function sweep(){const use=new Set();for(const s of await all('sheets')){for(const k of[s.base,...s.results.map(r=>r.k),...s.refs.map(r=>r.k)])k&&use.add(k)}
  const dead=(await keys('blobs')).filter(k=>!use.has(k)&&Date.now()-parseInt(k.slice(0,-5),36)>864e5);if(dead.length)await many(dead.map(k=>['blobs','delete',k]));return dead.length}
self.HYS={get,all,many,pic,addPic,uid,bitmap,toBlob,canvas,sweep,
  kv:async(k,d)=>{const r=await get('kv',k);return r?r.v:d},setKv:(k,v)=>many([['kv','put',{k,v}]])};
}
