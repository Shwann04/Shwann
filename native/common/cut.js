'use strict';
// Local codecs. Files and generated frames never leave this browser.
const ShwannMedia=(()=>{
 const pause=ms=>new Promise(done=>setTimeout(done,ms));
 const check=s=>{if(s.aborted)throw Error('cancel')};
 function canvas(width,height){
  const el=document.createElement('canvas');el.width=width;el.height=height;return el;
 }
 function fill(ctx,im,x,y,w,h,zoom=1){
  const iw=im.videoWidth||im.width,ih=im.videoHeight||im.height;
  if(!(iw&&ih))throw Error('format');
  const s=Math.max(w/iw,h/ih)*zoom,sw=w/s,sh=h/s;
  ctx.drawImage(im,(iw-sw)/2,(ih-sh)/2,sw,sh,x,y,w,h);
 }
 async function photo(file){
  const src=URL.createObjectURL(file),img=new Image();
  try{
   img.src=src;await img.decode();
   const scale=Math.min(1,1600/Math.max(img.width,img.height));
   const c=canvas(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c;
  }finally{URL.revokeObjectURL(src);img.removeAttribute('src')}
 }
 function grid(images,layout,gap,color){
  const n=images.length,cols=layout==='strip'?1:layout==='row'?n:Math.ceil(Math.sqrt(n));
  const rows=Math.ceil(n/cols),side=Math.floor(Math.min(960,3000/Math.max(cols,rows)));
  const c=canvas(cols*side,rows*side),g=c.getContext('2d');
  g.fillStyle=color;g.fillRect(0,0,c.width,c.height);
  images.forEach((im,i)=>{
   const row=Math.floor(i/cols),count=Math.min(cols,n-row*cols),w=c.width/count;
   fill(g,im,i%cols*w+gap,row*side+gap,w-2*gap,side-2*gap);
  });
  return c;
 }
 function caption(g,text,w,y,size){
  if(!text)return;
  g.save();g.font='600 '+size+'px system-ui,sans-serif';g.fillStyle='#fff';g.textAlign='center';
  g.shadowColor='#170c29cc';g.shadowBlur=size*.35;g.fillText(text,w/2,y,w*.87);g.restore();
 }
 function scene(g,imgs,progress,style,text){
  const {width:w,height:h}=g.canvas;
  const pos=Math.min(.999999,progress)*imgs.length,i=Math.floor(pos),p=pos-i;
  fill(g,imgs[i],0,0,w,h,1+.1*p);
  if(p>.75&&imgs.length>1&&i+1<imgs.length){
   g.globalAlpha=(p-.75)*4;fill(g,imgs[i+1],0,0,w,h);g.globalAlpha=1;
  }
  const fade=g.createLinearGradient(0,0,0,h);
  fade.addColorStop(0,style==='pink'?'#f774a22e':'#0d103211');fade.addColorStop(.58,'#19132800');
  fade.addColorStop(1,style==='pink'?'#7a153dd9':'#10112ae6');
  g.fillStyle=fade;g.fillRect(0,0,w,h);
  caption(g,text,w,h*.86,w*.055);
  if(imgs.length>1){g.fillStyle='#ffffffa8';g.fillRect(w*.18,h*.91,w*.64*progress,Math.max(1,h*.003))}
 }
 function heart(g,t,style,text){
  const w=g.canvas.width,h=g.canvas.height,a=t*Math.PI*2;
  const grad=g.createRadialGradient(w*.6,h*.43,0,w*.45,h*.5,w*.85);
  const warm=style==='rose';
  grad.addColorStop(0,warm?'#802656':'#39227f');grad.addColorStop(1,'#0a0e28');
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  for(let k=0;k<88;k++){
   g.fillStyle='rgba(255,245,230,'+(.4+.35*Math.sin(k*6.2+a))+')';
   g.beginPath();g.arc(((k*197)%97)/97*w,(k*71%113)/113*h+Math.sin(k+a)*8,w*(.0009+.00065*(k%4)),0,7);g.fill();
  }
  g.save();g.translate(w/2,h*.438);
  for(let i=0;i<1550;i++){
   const b=i*2.39996, f=(.5+.48*Math.sqrt((i*37%101)/101)+.04*Math.sin(i*5+a))*(1+.047*Math.sin(a*2));
   const x=16*Math.sin(b)**3,y=13*Math.cos(b)-5*Math.cos(2*b)-2*Math.cos(3*b)-Math.cos(4*b);
   g.fillStyle=i%7===0?'#fff6cb':i%3===0?'#fcb7dc':warm?'#ff598e':'#b6a6ff';
   g.globalAlpha=.66+.32*Math.cos(i*7+a*2);g.beginPath();g.arc(x*w*.019*f,-y*w*.019*f,w*(.001+.001*(i%4)),0,7);g.fill();
  }
  g.restore();caption(g,text,w,h*.83,w*.054);
 }
 // A fixed RGB332 palette and GIF LZW dictionary keep memory bounded per frame.
 function gif(w,h,fps){
  const chunks=[],header=[];
  const le=n=>[n&255,n>>8];
  header.push(71,73,70,56,57,97,...le(w),...le(h),247,0,0);
  for(let i=0;i<256;i++)header.push(Math.round(255*(i>>5)/7),Math.round(255*((i>>2)&7)/7),85*(i&3));
  header.push(33,255,11,...Array.from('NETSCAPE2.0',v=>v.charCodeAt(0)),3,1,0,0,0);
  chunks.push(Uint8Array.from(header));
  function add(pixels){
   const data=[33,249,4,4,...le(Math.round(100/fps)),0,0,44,0,0,0,0,...le(w),...le(h),0,8];
   let code=258,width=9,bits=0,n=0,dict=new Map(),pos=-1;
   const bytes=[];
   function write(k){
    bits|=k<<n;n+=width;
    while(n>=8){bytes.push(bits&255);n-=8;bits>>>=8}
   }
   write(256);
   for(let j=0;j<pixels.length;j+=4){
    const p=(pixels[j]&224)|((pixels[j+1]>>3)&28)|(pixels[j+2]>>6);
    if(pos<0){pos=p;continue}
    const pair=pos*256+p;
    if(dict.has(pair)){pos=dict.get(pair);continue}
    write(pos);
    if(code===(1<<width)&&width<12)width++;
    if(code<4096)dict.set(pair,code++);
    else{write(256);width=9;code=258;dict.clear()}
    pos=p;
   }
   write(pos);if(code===(1<<width)&&width<12)width++;write(257);if(n)bytes.push(bits&255);
   for(let j=0;j<bytes.length;j+=255){const a=bytes.slice(j,j+255);data.push(a.length,...a)}
   data.push(0);chunks.push(Uint8Array.from(data));
  }
  return {add,blob:()=>new Blob([...chunks,Uint8Array.of(59)],{type:'image/gif'})};
 }
 function wav(buf,start,end,volume,fade){
  const rate=buf.sampleRate,ch=Math.min(buf.numberOfChannels,2);
  const from=Math.max(0,Math.floor(start*rate)),length=Math.min(buf.length,Math.round(end*rate))-from;
  if(!Number.isSafeInteger(length)||length<1||length*ch*2>80000000)throw Error('range');
  const data=new ArrayBuffer(44+length*ch*2),view=new DataView(data);
  const lab=(i,s)=>{for(let j=0;j<s.length;j++)view.setUint8(i+j,s.charCodeAt(j))};
  const s=(i,v)=>view.setUint16(i,v,true),l=(i,v)=>view.setUint32(i,v,true);
  lab(0,'RIFF');l(4,data.byteLength-8);lab(8,'WAVEfmt ');l(16,16);s(20,1);s(22,ch);l(24,rate);l(28,rate*ch*2);s(32,ch*2);s(34,16);lab(36,'data');l(40,data.byteLength-44);
  for(let c=0;c<ch;c++){
   const src=buf.getChannelData(c);
   for(let i=0;i<length;i++){
    const v=src[from+i]*volume*(fade?Math.min(1,i/(rate*.4),(length-i-1)/(rate*.4)):1);
    view.setInt16(44+2*(i*ch+c),Math.round(Math.min(1,Math.max(-1,v))*32767),true);
   }
  }
  return new Blob([data],{type:'audio/wav'});
 }
 function event(el,key,signal,fn){
  return new Promise((resolve,reject)=>{
   const finish=e=>{el.removeEventListener(key,finish);el.removeEventListener('error',fail);signal.removeEventListener('abort',fail);clearTimeout(id);e?resolve():reject(Error(signal.aborted?'cancel':'format'))};
   const fail=()=>finish(null),id=setTimeout(fail,12000);
   el.addEventListener(key,finish);el.addEventListener('error',fail);signal.addEventListener('abort',fail);
   try{fn()}catch{fail()}
  });
 }
 async function seek(v,t,s){
  check(s);if(Math.abs(v.currentTime-t)<.001&&v.readyState>=2)return;
  await event(v,'seeked',s,()=>v.currentTime=t);
 }
 async function encodeGIF(c,dur,draw,signal,progress){
  if(dur<=0||dur>10.001)throw Error('giflen');
  const g=c.getContext('2d',{willReadFrequently:true}),fps=8,n=Math.ceil(dur*fps);
  const file=gif(c.width,c.height,fps);
  for(let i=0;i<n;i++){
   check(signal);await draw(i/n);check(signal);file.add(g.getImageData(0,0,c.width,c.height).data);
   progress((i+1)/n);await pause(4);
  }
  return file.blob();
 }
 function audioContext(){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('codec');
  const ac=new AC();ac.resume().catch(()=>{});return ac;
 }
 function recorder(stream,isSound){
  if(!window.MediaRecorder)throw Error('codec');
  const types=isSound?['audio/mp4','audio/webm;codecs=opus','audio/webm']:['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm'];
  for(const type of types){
   try{if(MediaRecorder.isTypeSupported(type))return new MediaRecorder(stream,{mimeType:type,...(isSound?{}:{videoBitsPerSecond:2800000})})}catch{}
  }
  throw Error('codec');
 }
 // Video and audio rendering is local and real time. Suspend instead of exporting a truncated file.
 async function record({c,v,ac,draw,signal,progress,start=0,dur,mute=false,rate=1,sound=false,gain=1}){
  let stream,rec,timeout,frame,failed,watchdog,onAbort;
  const chunks=[];let bytes=0;
  try{
   if(sound)stream=new MediaStream();
   else {if(!c.captureStream)throw Error('codec');stream=c.captureStream(25)}
   if(v&&!mute){
    if(!ac)throw Error('codec');
    if(sound&&v.audioTracks&&v.audioTracks.length===0)throw Error('format');
    const dst=ac.createMediaStreamDestination(),src=ac.createMediaElementSource(v),vol=ac.createGain();
    vol.gain.value=gain;src.connect(vol);vol.connect(dst);
    for(const track of dst.stream.getAudioTracks())stream.addTrack(track);
    if(ac.state!=='running')await Promise.race([ac.resume(),pause(3000)]);
    if(ac.state!=='running')throw Error('codec');
   }
   rec=recorder(stream,sound);
   const completed=new Promise(resolve=>{rec.onstop=resolve});
   rec.onerror=()=>failed='codec';
   rec.ondataavailable=e=>{if(e.data.size){bytes+=e.data.size;if(bytes>80*1024*1024)failed='size';else chunks.push(e.data)}};
   if(v){v.playbackRate=rate;v.muted=mute;await seek(v,start,signal)}
   check(signal);
   if(draw)draw(0);
   rec.start(1000);
   if(v)await Promise.race([v.play(),new Promise((_,reject)=>timeout=setTimeout(()=>reject(Error('format')),6000))]);
   const begin=performance.now();
   await new Promise((resolve,reject)=>{
    function step(){
     try{
      check(signal);if(document.hidden)throw Error('background');
      if(failed)throw Error(failed);
      const p=v?(v.currentTime-start)/dur:(performance.now()-begin)/(dur*1000);
      if(draw)draw(Math.min(1,Math.max(0,p)));progress(Math.min(1,Math.max(0,p)));
      if(p>=.99999||(v&&v.ended)){if(p<.92)throw Error('format');resolve()}
      else frame=requestAnimationFrame(step);
     }catch(e){reject(e)}
    }
    onAbort=()=>reject(Error('cancel'));
    signal.addEventListener('abort',onAbort,{once:true});
    watchdog=setTimeout(()=>reject(Error('format')),dur/rate*1000+12000);
    step();
   });
   rec.stop();await Promise.race([completed,pause(4500).then(()=>{throw Error('format')})]);
   if(failed||bytes<100)throw Error(failed||'codec');
   const mime=(chunks[0].type||rec.mimeType).split(';')[0];
   return new Blob(chunks,{type:mime});
  }finally{
   if(onAbort)signal.removeEventListener('abort',onAbort);
   if(frame)cancelAnimationFrame(frame);clearTimeout(timeout);clearTimeout(watchdog);
   if(rec&&rec.state!=='inactive')rec.stop();
   if(v)v.pause();if(stream)stream.getTracks().forEach(t=>t.stop());
  }
 }
 async function sound(file,start,end,gain,fade,signal,progress){
  const ac=audioContext();
  try{
   let buf;
   try{if(file.size<=40000000)buf=await ac.decodeAudioData(await file.arrayBuffer())}catch{}
   check(signal);
   if(buf){progress(1);return wav(buf,start,end,gain,fade)}
   if(fade)throw Error('nofade');
   const v=document.createElement(file.type.startsWith('audio/')?'audio':'video'),url=URL.createObjectURL(file);
   v.playsInline=true;
   try{
    await event(v,'loadedmetadata',signal,()=>{v.src=url;v.load()});
    return await record({v,ac,signal,progress,start,dur:end-start,sound:true,gain});
   }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
  }finally{ac.close().catch(()=>{})}
 }
 return {photo,grid,scene,heart,canvas,fill,caption,gif,wav,event,seek,encodeGIF,record,audioContext,sound,check};
})();
