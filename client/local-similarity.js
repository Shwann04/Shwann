// Local-only visual comparison. No images, descriptors or filenames leave this page.
(()=>{
 'use strict';
 const N=12;
 const memo=new WeakMap();
 const signature=async item=>{
  const src=item.thumb||item.thumbnail;
  if(!src)return null;
  const cached=memo.get(item);
  if(cached?.src===src)return cached.value;
  const blob=src instanceof Blob;
  if(blob&&(!/^image\/(?:jpeg|png|webp|gif|avif|bmp)$/i.test(src.type)||src.size>32*1024*1024))return null;
  if(!blob&&(typeof src!=='string'||!/^data:image\/(?:jpeg|png|webp|gif|avif);base64,/i.test(src)&&!/^\/api\/v2\/thumb\?id=\d+$/.test(src)))return null;
  const image=new Image();
  const url=blob?URL.createObjectURL(src):src;
  try{
   image.decoding='async';image.src=url;
   await image.decode();
   const canvas=document.createElement('canvas');canvas.width=N;canvas.height=N;
   const g=canvas.getContext('2d',{willReadFrequently:true});
   g.imageSmoothingQuality='high';g.fillStyle='#fff';g.fillRect(0,0,N,N);g.drawImage(image,0,0,N,N);
   const data=g.getImageData(0,0,N,N).data;
   const gray=[],tone=[];
   let sum=0;
   for(let i=0;i<data.length;i+=4){
    const r=data[i],green=data[i+1],b=data[i+2],y=.299*r+.587*green+.114*b;
    sum+=y;gray.push(y);tone.push((r-y)/255,(b-y)/255);
   }
   const avg=sum/gray.length;
   const sd=Math.sqrt(gray.reduce((s,y)=>s+(y-avg)**2,0)/gray.length);
   const value={gray:gray.map(x=>(x-avg)/Math.max(sd,16)),tone,avg,sd};
   memo.set(item,{src,value});return value
  }catch{return null}finally{if(blob)URL.revokeObjectURL(url);image.removeAttribute('src')}
 };
 function distance(a,b){
  let spatial=0,color=0;
  for(let i=0;i<a.gray.length;i++)spatial+=Math.abs(a.gray[i]-b.gray[i]);
  for(let i=0;i<a.tone.length;i++)color+=Math.abs(a.tone[i]-b.tone[i]);
  return spatial/a.gray.length+.75*(Math.abs(a.avg-b.avg)+Math.abs(a.sd-b.sd))/255+2.1*color/a.tone.length;
 }
 async function rank(seed,items){
  const owner=window.ShwannCollectBridge?.scope?.();
  const base=await signature(seed);
  if(!base)throw Error('No preview');
  const found=[];
  for(let i=0;i<items.length;i++){
   if(owner!==window.ShwannCollectBridge?.scope?.())return [];
   const x=items[i];
   if(x===seed||x.id!=null&&x.id===seed.id||!(x.thumb||x.thumbnail))continue;
   const cmp=await signature(x);if(!cmp)continue;
   const score=distance(base,cmp);
   if(score<=.57)found.push({x,score});
   if(i%10===9)await new Promise(r=>setTimeout(r,0));
  }
  return found.sort((a,b)=>a.score-b.score).map(m=>m.x);
 }
 window.ShwannSimilarity={rank};
})();
