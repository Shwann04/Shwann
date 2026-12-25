'use strict';
// Runs on the isolated localhost QA port, with synthetic files and a throwaway database.
(async()=>{
 const report=document.createElement('pre');document.body.prepend(report);
 const log=text=>report.textContent+=text+'\n',ok=(v,s)=>{if(!v)throw Error(s);log('PASS '+s)};
 const M=ShwannMedia,ctrl=new AbortController(),signal=ctrl.signal;
 try{
  const images=[];
  for(let i=0;i<3;i++){
   const c=M.canvas(144,256);
   M.heart(c.getContext('2d'),i*.33,i?'iris':'rose','Test');
   images.push(await M.photo(await new Promise(r=>c.toBlob(r))));
  }
  const grid=M.grid(images,'grid',4,'#ffffff');ok(grid.width===1920&&grid.height===1920,'collage');
  const canvas=M.canvas(144,256);
  const draw=p=>M.scene(canvas.getContext('2d'),images,p,'night','Test');
  const gif=await M.encodeGIF(canvas,.5,draw,signal,()=>{});
  const still=await M.photo(gif);ok(still.width===144&&gif.size>500,'animated GIF decode');
  const ac=new AudioContext(),buffer=ac.createBuffer(1,48000,48000),raw=buffer.getChannelData(0);
  for(let i=0;i<raw.length;i++)raw[i]=Math.sin(i*440*Math.PI*2/48000)*.08;
  const wave=M.wav(buffer,0,1,1,false);
  const out=await M.sound(wave,.05,.85,1,true,signal,()=>{});
  ok(Math.abs((await ac.decodeAudioData(await out.arrayBuffer())).duration-.8)<.001,'trimmed WAV decode');ac.close();
  photo=images[0];photoTools.reset();$('cropX').value=10;$('cropW').value=100;$('cropH').value=180;
  $('filterMode').value='gray';paint();ok($('preview').width===100&&$('preview').height===180,'pixel crop');
  const px=$('preview').getContext('2d').getImageData(7,7,1,1).data;
  ok(px[0]===px[1]&&px[1]===px[2],'grayscale');
  const result=await M.record({c:canvas,dur:1.25,draw,signal,progress(){}});
  ok(result.size>1000,'film '+result.type);
  const vid=document.createElement('video');vid.playsInline=true;vid.muted=true;const url=URL.createObjectURL(result);
  await M.event(vid,'loadeddata',signal,()=>{vid.src=url;vid.load()});
  ok(vid.videoWidth===144,'video frame');
  await M.seek(vid,.15,signal);
  const cut=await M.record({c:canvas,v:vid,start:.2,dur:.5,mute:true,signal,draw:()=>canvas.getContext('2d').drawImage(vid,0,0),progress(){}});
  ok(cut.size>1024,'video trim');
  URL.revokeObjectURL(url);
  const id=crypto.randomUUID().slice(0,20),pw=crypto.randomUUID();
  const guest=await storeFile(gif,'guest.gif');
  await Pocket.login(id,pw,true);
  ok((await db('getAll')).length===0,'guest isolation');
  await storeFile(gif,'private.gif');
  await Pocket.put('albums',[{name:'test',ids:[1]}]);await Pocket.log('album');
  ok((await Pocket.admin()).count===1,'local admin log');
  await Pocket.logout();ok((await db('getAll')).some(r=>r.id===guest),'guest preserved');
  let wrong=false;
  try{await Pocket.login(id,'wrong-credential',false)}catch(e){wrong=e.message==='login'}
  ok(wrong,'reject wrong password');
  await Pocket.login(id,pw,false);
  const [file]=await db('getAll');ok((await Pocket.blob(file)).size===gif.size,'vault restore');
  file.fav=true;await db('put',file);
  ok((await db('getAll'))[0].fav,'encrypted favourite');
  ok((await Pocket.get('albums',[]))[0].name==='test','encrypted album');
  await db('delete',file.id);ok((await db('getAll')).length===0,'vault delete');
  await Pocket.logout();
  await Pocket.login('b'+id.slice(1),pw,true);
  ok(!Pocket.user.owner,'second profile');
  log('DONE');
 }catch(e){log('FAIL '+e.name+' '+e.message+' '+e.stack?.match(/(?:\/[\w.-]+\.js:\d+:\d+)/g)?.slice(0,2))}
})()
