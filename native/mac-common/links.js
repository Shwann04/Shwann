'use strict';
// A task belongs to this page session, never to a result card. Keep CDN URLs,
// titles and prepared blobs out of storage, logs, badges and analytics.
window.shwannTransfers=(()=>{
 const L=(zh,eng)=>document.documentElement.lang==='en'?eng:zh;
 const profile=()=>typeof Pocket!=='undefined'?Pocket.user?.keyname||'':'';
 const jobs=[],finished=['submitted','shared','saved','collected','cancelled'];
 const web=()=>typeof phoneSave!=='undefined';
 let nextId=0,owner='',panel,viewer,activity,busy=false,pollTimer,language,exporting=false;
 const text=(tag,host,value,cls)=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(value)el.textContent=value;
  host.append(el);return el;
 };
 function action(host,title,run,cls){
  const b=text('button',host,title,cls);b.type='button';b.onclick=run;return b
 }
 function present(container){
  const previous=document.activeElement;
  document.body.append(container);
  container.addEventListener('close',()=>{
   container.remove();
   container.replaceChildren();
   if(container===panel)panel=null;
   if(previous?.isConnected)previous.focus?.({preventScroll:true})
  },{once:true});
  container.showModal()
 }
 function closeTop(){
  for(const dlg of [viewer,panel]){
   if(dlg?.open){dlg.close();return true}
  }
  return false
 }
 function summary(){
  const count=(...states)=>jobs.filter(j=>states.includes(j.state)).length;
  return {total:jobs.length,active:count('pending','running','tracking'),failed:count('failed'),ready:count('ready')}
 }
 function stateLabel(j){
  const p=j.progress||'';
  switch(j.state){
   case 'pending':return L('队列中','Queued');
   case 'running':return L('准备中','Preparing')+p;
   case 'tracking':return j.paused?L('系统已暂停','System paused'):L('系统下载中','System transfer')+p;
   case 'ready':return L('待保存','Ready to save');
   case 'saved':return L('已保存','Saved');
   case 'collected':return L('已放入收藏','In collection');
   case 'submitted':return L('已提交系统','Sent to system');
   case 'shared':return L('已交给分享应用','Sent to share target');
   case 'cancelled':return L('已取消','Cancelled');
   default:return ({
    permit:L('未通过下载验证','Authorization unavailable'),
    invite:L('请重新验证邀请码','Verify your invite again'),
    paused:L('云端已暂停','Cloud service paused'),
    offline:t('offline'),timeout:t('timeout'),wait:t('waiting'),redBlocked:t('redBlocked'),
    size:t('tooBig'),private:t('limited')
   })[j.error]||L('未能保存，请重试或查看原帖','Failed. Retry or open the post.')
  }
 }
 function compact({active,failed,ready,total}){
  const parts=[];
  if(active)parts.push(L('进行中 ','Active ')+active);
  if(ready)parts.push(L('待保存 ','Ready ')+ready);
  if(failed)parts.push(L('失败 ','Failed ')+failed);
  return parts.join(' · ')||L('本次任务 ','Session tasks ')+total
 }
 function changed(){
  const counts=summary();
  if(!activity&&jobs.length){
   activity=document.createElement('button');activity.type='button';activity.id='sxActivity';
   activity.onclick=open;
   $('results').before(activity)
  }
  if(activity){
   activity.hidden=!counts.total;
   activity.textContent=compact(counts)+'  ·  '+L('查看任务','View tasks')
  }
  window.dispatchEvent(new CustomEvent('shwann:transfers',{detail:counts}));
  if(panel?.open)paintPanel()
 }
 function refresh(){
  const access=document.querySelector('#accessLine')?.dataset.mode;
  if(profile()!==owner||(jobs.length&&['locked','paused'].includes(access))){
   owner=profile();
   for(const j of jobs)j.controller?.abort();
   jobs.length=0;viewer?.close();panel?.close();
   if(document.querySelector('#content .sxFileAction'))$('detail').close();
   if(activity)changed()
  }
  const current=document.documentElement.lang;
  if(language!==current){
   language=current;
   document.querySelectorAll('#results .sxCollect,#results .sxTools,#results .sxExpand').forEach(b=>b.sxLabel?.());
   if(activity)changed()
  }
 }
 window.addEventListener('shwann:account',refresh);
 function readyBytes(){return jobs.reduce((n,j)=>n+(j.blob?.size||0),0)}
 // Stop prefetched batches here until the user exports a chunk. The next file
 // may add up to the existing 80 MB/file limit. Never cache a whole album.
 const full=()=>readyBytes()>=32*1024*1024;
 const readyBatch=()=>jobs.filter(j=>j.state==='ready'&&j.index>=0);
 function trim(extra){
  while(jobs.length+extra>120){
   const index=jobs.findIndex(j=>finished.includes(j.state));
   if(index<0)break;
   jobs.splice(index,1)
  }
 }
 function retry(list){
  for(const j of list){
   if(j.controller||(j.state!=='failed'&&j.state!=='cancelled'))continue;
   Object.assign(j,{state:'pending',error:null,progress:'',paused:false,anchor:null});
  }
  changed();pump()
 }
 function start(items,anchor){
  refresh();trim(items.length);
  const batch=items.length>1;
  const add=[];
  for(const item of items){
   const duplicate=jobs.find(j=>j.url===item.url&&j.index===item.index&&!finished.includes(j.state));
   if(duplicate){
    if(duplicate.state==='failed'){
     Object.assign(duplicate,item,{state:'pending',progress:'',error:null,paused:false,anchor:batch?null:anchor,batch})
    }
    continue
   }
   add.push({...item,key:++nextId,anchor:batch?null:anchor,batch,state:'pending'})
  }
  if(jobs.length+add.length>120)return note(L('任务较多，请先保存或清理已完成的文件。','Save pending files or clear completed tasks first.'));
  jobs.push(...add);
  if(batch||!add.length||full())open();
  else note(t('processing'));
  changed();pump()
 }
 function updateNative(){
  pollTimer=null;
  const native=jobs.filter(j=>j.state==='tracking');
  if(!native.length)return;
  let states={};
  try{states=JSON.parse(window.Mobile.downloadUpdates())}catch{}
  for(const j of native){
   const v=states?.[j.id]||'';
   if(v==='saved'||v==='failed')j.state=v;
   else if(v==='unknown'||(!v&&Date.now()-j.started>30000))j.state='submitted';
   else{
    j.paused=v==='paused';
    j.progress=/^running:\d+$/.test(v)?' '+v.split(':')[1]+'%':''
   }
  }
  changed();
  if(jobs.some(j=>j.state==='tracking'))pollTimer=setTimeout(updateNative,2400)
 }
 async function pump(){
  if(busy||full())return;
  const j=jobs.find(i=>i.state==='pending');
  if(!j)return;
  busy=true;
  const ctrl=j.controller=new AbortController();
  const anchor=j.anchor;j.anchor=null;j.state='running';
  changed();
  const progress=(loaded,total)=>{
   const value=total?' '+Math.min(99,Math.floor(loaded*100/total))+'%':' '+(loaded/1048576).toFixed(1)+' MB';
   if(j.progress===value)return;
   j.progress=value;
   const row=panel?.querySelector('[data-state-id="'+j.key+'"]');
   if(row)row.textContent=stateLabel(j)
  };
  try{
   const result=await submitTransfer({...j,signal:ctrl.signal,progress});
   if(!jobs.includes(j)||ctrl.signal.aborted)return;
   Object.assign(j,result,{started:Date.now()});
   if(j.state==='tracking'&&!pollTimer)pollTimer=setTimeout(updateNative,1100);
   if(anchor&&!panel?.open){
    if(j.state==='ready'&&anchor.isConnected&&tab==='start'&&!document.documentElement.classList.contains('hubOpen')&&!document.querySelector('dialog[open]')&&document.activeElement!==$('share'))single(j);
    else note(stateLabel(j))
   }
  }catch(err){
   if(!jobs.includes(j))return;
   j.state=ctrl.signal.aborted?'cancelled':'failed';
   j.error=err.message;
   if(anchor&&!panel?.open)note(stateLabel(j))
  }finally{
   j.controller=null;busy=false;
   if(ctrl.signal.aborted)j.state='cancelled';
   changed();pump()
  }
 }
 function mark(list,state){
  for(const job of list){job.state=state;delete job.blob}
  changed();pump()
 }
 async function collectFiles(items){
  if(exporting)return;
  exporting=true;changed();
  let failed=false;
  try{
   for(const j of items){
    if(!jobs.includes(j)||!j.blob||owner!==profile())break;
    try{
     const title=((j.index>=0?L('图 ','Image ')+(j.index+1)+' · ':'')+j.title).slice(0,600);
     await window.ShwannCollect.add({title,url:j.url,name:j.name,blob:j.blob,source:new URL(j.url).hostname});
     if(jobs.includes(j))mark([j],'collected')
    }catch{failed=true}
   }
  }finally{
   exporting=false;changed();
   if(failed&&items.some(j=>jobs.includes(j))){
    if(!panel?.open)open();
    text('p',panel.querySelector('.sxOverview'),L('部分文件未加入收藏，仍可在任务列表保存。','Some files could not be added. Save them from Downloads.'),'sxError')
   }
  }
 }
 // The file chooser must run in a user gesture on mobile browsers.
 function single(job){
  const {name,blob}=job;
  if(!blob)return;
  if(panel?.open)panel.close();
  const host=modal();
  text('h2',host,t('saveNow'));text('p',host,t('chooseFile'));
  const share=shareableFile(blob,name);
  const direct=()=>{downloadBlob(blob,name);mark([job],'submitted')};
  const primary=action(host,t('saveNow'),async()=>{
   if(!share)return direct();
   primary.disabled=true;
   try{
    await navigator.share({files:[new File([blob],name,{type:blob.type})]});
    mark([job],'shared')
   }catch(e){
    if(e.name!=='AbortError')text('p',host,L('分享未完成，可直接下载文件。','Sharing failed. Try a direct download.'))
   }finally{primary.disabled=false}
  },'primary sxFileAction');
  if(share)action(host,L('直接下载文件','Download file'),direct).id='directSave'
  if(window.ShwannCollect?.add)action(host,L('放入收藏','Add to collection'),()=>{
   $('detail').close();open();
   if(jobs.includes(job)){
    // Retain the displayed file if the user shared it before choosing Collect.
    Object.assign(job,{blob,state:'ready'});collectFiles([job])
   }
  })
 }
 // ZIP STORE: already-compressed images need no recompression. Use only
 // internally generated ASCII names. Build one CRC at a time without uploads.
 async function archive(batch){
  const table=Uint32Array.from({length:256},(_,n)=>{
   for(let k=0;k<8;k++)n=(n>>>1)^((n&1)?0xedb88320:0);
   return n
  });
  const files=[],directory=[];
  let offset=0,dirSize=0;
  for(const job of batch){
   const name=new TextEncoder().encode(job.key+'-'+job.name),blob=job.blob;
   let crc=0xffffffff;
   for(let i=0;i<blob.size;i+=524288){
    const bytes=new Uint8Array(await blob.slice(i,i+524288).arrayBuffer());
    for(const byte of bytes)crc=table[(crc^byte)&255]^(crc>>>8)
   }
   const h=new DataView(new ArrayBuffer(30));
   h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(12,33,true);
   h.setUint32(14,~crc,true);h.setUint32(18,blob.size,true);h.setUint32(22,blob.size,true);
   h.setUint16(26,name.length,true);
   files.push(h.buffer,name,blob);
   const d=new DataView(new ArrayBuffer(46));d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);
   new Uint8Array(d.buffer).set(new Uint8Array(h.buffer,4),6);
   d.setUint32(42,offset,true);directory.push(d.buffer,name);
   offset+=30+name.length+blob.size;dirSize+=46+name.length
  }
  const end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);
  end.setUint16(8,batch.length,true);end.setUint16(10,batch.length,true);
  end.setUint32(12,dirSize,true);end.setUint32(16,offset,true);
  return new Blob([...files,...directory,end.buffer],{type:'application/zip'})
 }
 async function exportBatch(list,files){
  if(exporting)return;
  exporting=true;
  try{
   if(files)await navigator.share({files});
   else{
    const zip=await archive(list);
    if(list.some(x=>!jobs.includes(x)))return;
    downloadBlob(zip,'Shwann-'+Date.now()+'.zip')
   }
   mark(list,files?'shared':'submitted')
  }catch(err){
   if(err.name!=='AbortError')note(L('请分批或逐张保存。','Save smaller groups or individual images.'))
  }finally{exporting=false;changed()}
 }
 function open(){
  refresh();
  if(panel?.open)return;
  panel=document.createElement('dialog');panel.className='sxPanel';panel.id='sxTasks';
  panel.setAttribute('aria-label',L('下载任务','Downloads'));
  panel.onclick=e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close()};
  paintPanel();present(panel)
 }
 function paintPanel(){
  const current=panel.contains(document.activeElement)?document.activeElement.dataset?.sxFocus:null;
  const scroll=panel.scrollTop;
  panel.replaceChildren();
  const head=text('div',panel,null,'sxLine');
  text('h2',head,L('下载任务','Downloads'));
  action(head,L('关闭','Close'),()=>panel.close(),'sxQuiet').dataset.sxFocus='close';
  const counts=summary();
  const overview=text('div',panel,counts.total?compact(counts):L('本次还没有下载任务','No downloads in this session'),'sxOverview');
  overview.setAttribute('role','status');
  if(!jobs.length)return;
  const bar=text('div',panel,null,'sxActions');
  const allImages=readyBatch();
  if(allImages.length>1){
   let files;
   try{
    const list=allImages.map(j=>new File([j.blob],j.name,{type:j.blob.type}));
    if(navigator.share&&navigator.canShare?.({files:list}))files=list
   }catch{}
   if(files)action(bar,L('分享 ','Share ')+files.length+L(' 张',' images'),()=>exportBatch(allImages,files),'primary').disabled=exporting;
   action(bar,L('打包下载 ','Download ZIP · ')+allImages.length+L(' 张',''),()=>exportBatch(allImages),files?'':'primary').disabled=exporting
  }
  if(counts.ready&&window.ShwannCollect?.add){
   const files=jobs.filter(j=>j.state==='ready');
   action(bar,L('放入收藏 ','Collect ')+files.length+L(' 项',' items'),()=>collectFiles(files),'sxKeep').disabled=exporting
  }
  if(counts.failed)action(bar,L('仅重试失败项','Retry failed'),()=>retry(jobs.filter(j=>j.state==='failed'))).dataset.sxFocus='retry';
  if(jobs.some(j=>finished.includes(j.state)))action(bar,L('清理完成记录','Clear finished'),()=>{
   for(let i=jobs.length-1;i>=0;i--)if(finished.includes(jobs[i].state))jobs.splice(i,1);
   changed()
  },'sxQuiet');
  if(full()&&jobs.some(j=>j.state==='pending')){
   text('p',panel,L('为减少内存占用，先保存就绪文件，队列会自动继续。','Save ready files to free memory and resume the queue.'))
  }else if(web()){
   text('p',panel,L('当前页面内有效。关闭前请保存就绪文件，下载位置以浏览器或系统为准。','Session only. Save ready files before closing. Check browser or device downloads.'))
  }else if(window.Mobile){
   text('p',panel,L('保存位置为系统「下载」。此列表仅记录本次打开后的任务。','Look in Downloads. Only this session is shown.'))
  }
  for(const j of jobs){
   const item=text('div',panel,null,'sxTask');
   const col=text('div',item);
   const name=(j.index>=0?L('图 ','Image ')+(j.index+1):L('视频','Video'))+' · '+j.title;
   text('b',col,name);
   const label=text('small',col,stateLabel(j),j.state==='failed'?'sxError':'');label.dataset.stateId=j.key;
   if(j.state==='failed'){
    const post=external(col,j.url,'open');post.className='sxLink'
   }
   function operation(name,fn){const b=action(item,name,fn);b.dataset.sxFocus=String(j.key);return b}
   if(j.state==='failed'||j.state==='cancelled')operation(L('重试','Retry'),()=>retry([j]));
   if(j.state==='ready'){
    operation(L('保存','Save'),()=>single(j)).disabled=exporting;
    action(col,L('丢弃临时文件','Discard copy'),()=>mark([j],'cancelled'),'sxLink').disabled=exporting
   }
   if(j.state==='pending'||(j.state==='running'&&web()))operation(L('取消','Cancel'),()=>{
    j.controller?.abort();j.state='cancelled';changed();pump()
   })
  }
  if(current)panel.querySelector('[data-sx-focus="'+current+'"]')?.focus({preventScroll:true});
  panel.scrollTop=scroll
 }
 function transferButton(host,item){
  const btn=action(host,t('down'),()=>start([item],btn),'sxDownload');
  if(item.index<0)btn.dataset.t='down';
  else{
   btn.innerHTML='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>';
   btn.setAttribute('aria-label',t('down')+' '+(item.index+1))
  }
  return btn
 }
 function gallery(card,url,data,title){
  const items=data.image_list.map((raw,index)=>({raw,index,url,title,preferred:data.direct_images?.[index]||raw}));
  const chosen=new Set();
  const tools=text('div',card,null,'sxTools');
  const count=text('span',tools);count.setAttribute('aria-live','polite');
  const toggle=action(tools,'',()=>{
   if(chosen.size===items.length)chosen.clear();else items.forEach(({index})=>chosen.add(index));
   draw()
  },'sxQuiet');
  const grid=text('div',card,null,'pictures sxGrid');
  const batch=action(card,'',()=>start(items.filter(o=>!chosen.size||chosen.has(o.index)),batch),'sxBatch');
  function change(i){if(chosen.has(i))chosen.delete(i);else chosen.add(i);draw()}
  const tiles=items.map(item=>{
   const {raw,index:i}=item;
   const tile=text('div',grid,null,'sxTile');
   const thumb=text('a',tile,null,'sxThumb');
   thumb.href='#';thumb.setAttribute('role','button');
   thumb.onclick=e=>{
    e.preventDefault();
    showViewer({items,index:i,chosen,change,title})
   };
   thumb.onkeydown=e=>{if(e.key===' '){e.preventDefault();thumb.click()}};
   const img=text('img',thumb);img.alt='';img.loading='lazy';img.src=raw;img.draggable=false;
   img.onerror=()=>{img.hidden=true;thumb.textContent=L('预览失败','No preview')};
   const down=transferButton(tile,item);
   const box=text('label',tile,null,'sxTick');
   const check=text('input',box);check.type='checkbox';check.onchange=()=>change(i);
   return {tile,check,thumb,down}
  });
  function draw(){
   const n=chosen.size,total=items.length;
   count.textContent=n?L('已选 '+n+' / '+total+' 张',n+' / '+total+' selected'):L(total+' 张图片 · 点图预览',total+' · Tap to preview');
   toggle.textContent=n===total?L('取消全选','Deselect all'):L('全选','Select all');
   batch.textContent=n?L('保存所选 '+n+' 张','Save selected ('+n+')'):L('保存全部 '+total+' 张','Save all ('+total+')');
   tiles.forEach(({tile,check,thumb,down},i)=>{
    tile.classList.toggle('sxSelected',chosen.has(i));check.checked=chosen.has(i);
    check.setAttribute('aria-label',L('选择图片 ','Select image ')+(i+1));
    down.setAttribute('aria-label',t('down')+' '+(i+1));
    thumb.setAttribute('aria-label',L('预览图片 ','Preview image ')+(i+1))
   })
  }
  tools.sxLabel=draw;draw()
 }
 function showViewer({items,index,chosen,change,title}){
  viewer=document.createElement('dialog');
  const dlg=viewer;dlg.className='sxViewer';dlg.id='sxViewer';
  dlg.setAttribute('aria-label',L('图集预览','Gallery'));
  const bar=text('div',dlg,null,'sxLine');
  const heading=text('b',bar,title);
  action(bar,L('关闭','Close'),()=>dlg.close(),'sxQuiet');
  const stage=text('div',dlg,null,'sxStage');
  const img=text('img',stage);img.draggable=false;
  const hint=text('span',stage);hint.setAttribute('role','status');
  const controls=text('div',dlg,null,'sxViewNav');
  const prev=action(controls,'‹',()=>move(-1));prev.setAttribute('aria-label',L('上一张','Previous'));
  const number=text('span',controls);number.setAttribute('aria-live','polite');
  const next=action(controls,'›',()=>move(1));next.setAttribute('aria-label',L('下一张','Next'));
  const zoom=action(controls,'',()=>magnify(scale>1?1:2));
  const options=text('div',dlg,null,'sxActions');
  const choose=action(options,'',()=>{change(index);check()});
  action(options,L('保存这张','Save image'),()=>{dlg.close();start([items[index]],$('results'))},'primary');
  let scale=1,x=0,y=0,gesture,lastTap=0;
  const pointers=new Map();
  function check(){
   choose.setAttribute('aria-pressed',String(chosen.has(index)));
   choose.textContent=chosen.has(index)?L('取消选中','Deselect'):L('选中这张','Select')
  }
  function transform(){
   const w=stage.clientWidth,h=stage.clientHeight;
   const r=img.naturalWidth/(img.naturalHeight||1)||1;
   const maxX=Math.max(0,(Math.min(w,r*h)*scale-w)/2),maxY=Math.max(0,(Math.min(h,w/r)*scale-h)/2);
   x=Math.min(maxX,Math.max(-maxX,x));y=Math.min(maxY,Math.max(-maxY,y));
   img.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
   stage.classList.toggle('sxPanning',scale>1);
   zoom.textContent=scale>1?L('还原','Fit'):L('放大','Zoom')
  }
  function magnify(value){scale=Math.max(1,Math.min(4,value));transform()}
  function move(delta){
   index=(items.length+index+delta)%items.length;
   number.textContent=(index+1)+' / '+items.length;
   heading.textContent=title;
   img.alt=L('图片 ','Image ')+(index+1);img.hidden=false;
   hint.textContent=L('加载中…','Loading…');
   img.onload=()=>{hint.textContent='';transform()};
   img.onerror=()=>{img.hidden=true;hint.textContent=L('预览不可用，可返回查看原帖。','Preview unavailable. Check the post.')};
   img.src=items[index].raw;
   prev.disabled=next.disabled=items.length<2;
   scale=1;x=y=0;transform();check()
  }
  dlg.onkeydown=e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}
   if(e.key==='+'||e.key==='-')magnify(scale+(e.key==='+'?.5:-.5))
  };
  const span=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
  stage.onpointerdown=e=>{
   stage.setPointerCapture(e.pointerId);
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pointers.size===1)gesture={left:e.clientX,top:e.clientY,x,y};
   else if(pointers.size===2)gesture={span:Math.max(1,span()),scale}
  };
  stage.onpointermove=e=>{
   if(!gesture||!pointers.has(e.pointerId))return;
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pointers.size===2&&gesture.span)magnify(gesture.scale*span()/gesture.span);
   else if(pointers.size===1&&scale>1&&!gesture.span){
    x=gesture.x+e.clientX-gesture.left;y=gesture.y+e.clientY-gesture.top;transform()
   }
  };
  stage.onpointerup=e=>{
   pointers.delete(e.pointerId);
   if(gesture&&!gesture.span&&!pointers.size){
    const dx=e.clientX-gesture.left,dy=e.clientY-gesture.top;
    if(scale===1&&Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy))move(dx<0?1:-1);
    else if(scale===1&&dy>90&&dy>Math.abs(dx))dlg.close();
    else if(Math.abs(dx)+Math.abs(dy)<10){
     if(lastTap&&Date.now()-lastTap<320){magnify(scale>1?1:2);lastTap=0}
     else lastTap=Date.now()
    }
   }
   if(!pointers.size)gesture=null
  };
  stage.onpointercancel=()=>{pointers.clear();gesture=null};
  dlg.addEventListener('close',()=>{if(viewer===dlg)viewer=null;window.removeEventListener('resize',transform)},{once:true});
  window.addEventListener('resize',transform);
  present(dlg);move(0)
 }
 return {open,refresh,back:closeTop,gallery,button:transferButton};
})();

function splitLinks(text){
  const clean=text.replace(/\\([:./?&=_#%+~-])/g,'$1').replace(/&amp;/gi,'&').replace(/[\u200b\ufeff]/g,'');
  const pattern=/(?:^|[^a-z0-9_./@-])((?:https?:\/\/)?(?:[a-z0-9-]+\.)*(?:douyin|iesdouyin|kuaishou|gifshow|chenzhongtech|xiaohongshu|xhslink|rednote)\.com\/[a-z0-9_./?=&%+#~!$*:@-]+)/gi;
  const arr=Array.from(clean.matchAll(pattern),m=>m[1]);
  return [...new Set(arr.map(u=>'https://'+u.replace(/^https?:\/\//i,'').replace(/[.!]+$/,'')))];
}

// The form owns the batch. Web and native supply separate authorization and parsing adapters.
function bindShareForm({authorize,parse}){
 const form=$('links'),input=$('share'),results=$('results'),submit=$('parse'),paste=$('paste');
 const info=$('shareInfo'),stop=$('stopBatch');
 const L=(zh,english)=>en?english:zh;
 let generation=0,pasteTicket=0,running=false,reading=false,task;
 let summary=null,notice=null;
 const platform=url=>{
  const host=new URL(url).hostname;
  return /(?:^|\.)(?:ies)?douyin\.com$/.test(host)?'dy':/(?:^|\.)(?:xiaohongshu|xhslink|rednote)\.com$/.test(host)?'red':'ks'
 };
 function paint(){
  const text=input.value||'',items=splitLinks(text);
  const count=items.length,invalid=!!text.trim()&&(!count||count>10);
  const platforms=[...new Set(items.map(platform))].map(t).join(' · ');
  const stage=authorize&&$('accessLine')?.dataset.mode;
  const locked=stage==='locked';
  input.placeholder=L(window.innerWidth<370?'粘贴分享链接':'抖音、小红书、快手链接','Paste a share link');
  form.classList.toggle('hasText',!!text);
  const msg=invalid?t(count?'limit':'invalid'):count?L('已识别 '+count+' 条','Found '+count)+' · '+platforms:'';
  form.setAttribute('aria-busy',String(running));
  input.setAttribute('aria-invalid',String(invalid));
  submit.disabled=running||reading;
  paste.disabled=running||reading;
  submit.textContent=running?(summary||L('确认中…','Checking…')):locked?L('先验证','Unlock'):t('parse');
  const label=document.querySelector('#paste span');
  if(label)label.textContent=text.trim()?L('再粘贴','Add link'):t('paste');
  $('clear').hidden=!text||running;
  stop.hidden=!running;stop.textContent=L('停止','Stop');
  info.textContent=notice?notice():msg;
  info.dataset.error=invalid?'yes':'no';
  window.shwannTransfers?.refresh();
  const hero=document.querySelector('#quickPaste');
  if(hero){
   hero.disabled=running||reading;
   const label=document.querySelector('#quickPaste span');if(label)label.textContent=text.trim()?L('查看链接','View links'):L('粘贴链接','Paste link')
  }
 }
 function invalidate(clear){
  generation++;pasteTicket++;reading=false;running=false;
  task?.abort();task=null;summary=null;notice=null;
  if(clear)results.replaceChildren();
 }
 function change(){
  // Draft changes may cancel a pending parse. Only a reset or the next successful
  // authorization replaces the results. Active transfers belong to the task list.
  invalidate(false);paint()
 }
 form.onreset=()=>{
  input.value='';invalidate(true);paint();
  window.dismissShare?.()
 };
 input.oninput=change;
 input.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&(e.ctrlKey||e.metaKey||!matchMedia('(pointer:coarse)').matches)){
   e.preventDefault();if(!submit.disabled)submit.click()
  }
 };
 stop.onclick=()=>{
  invalidate(false);
  notice=()=>L('已停止，已完成的结果仍可使用。','Stopped. Completed results are still available.');paint()
 };
 const reveal=()=>{
  if(tab==='start')form.scrollIntoView({block:'nearest'})
 };
 async function pasteText(quick=false){
  if(reading||running)return;
  window.prepareShare?.();
  if(quick&&input.value.trim()){reveal();input.focus({preventScroll:true});return}
  const ticket=++pasteTicket;
  reading=true;paint();reveal();
  try{
   const value=(await navigator.clipboard.readText()).trim();
   if(ticket!==pasteTicket||tab!=='start'||form.hidden||document.documentElement.classList.contains('hubOpen'))return;
   if(!value)throw Error();
   const old=input.value.trim(),added=splitLinks(value),existing=new Set(splitLinks(old));
   if(!added.length){notice=()=>L('剪贴板没有支持的链接，请手动粘贴。','No supported links. Paste a share link manually.');input.focus();return}
   if(old&&added.every(url=>existing.has(url))){
    notice=()=>L('这些链接已经在输入框中。','These links are already listed.');return
   }
   const text=old?old+'\n'+value:value;
   if(text.length>input.maxLength){notice=()=>L('文案较长，请分批粘贴。','Paste in smaller batches.');return}
   input.value=text;change();input.scrollTop=0;reveal()
  }catch{
   if(ticket!==pasteTicket||tab!=='start'||form.hidden||document.documentElement.classList.contains('hubOpen'))return;
   notice=()=>t('failedPaste');input.focus();reveal()
  }finally{if(ticket===pasteTicket){reading=false;paint()}}
 }
 paste.onclick=()=>pasteText();
 function card(data,url){
  const marked=/\/playwm(?:\/|\?|$)|[?&](?:watermark|wm)=1(?:&|$)/i.test(data.video_url||'');
  window.shwannLog?.('parse',!!(data.video_url||data.image_list?.length));
  const c=node('article',null,$('results'));c.className='card';
  const title=String(data.title||data.platform||t(platform(url))).slice(0,600);
  const caption=node('b',title,c);
  if(title.length>40){
   caption.className='sxCaption';
   const expand=node('button',null,c);
   expand.type='button';expand.className='sxExpand';
   expand.sxLabel=()=>{
    const visible=expand.getAttribute('aria-expanded')==='true';
    caption.classList.toggle('sxBrief',!visible);
    expand.textContent=visible?L('收起','Collapse'):L('展开文案','Show caption')
   };
   expand.setAttribute('aria-expanded','false');expand.sxLabel();
   expand.onclick=()=>{expand.setAttribute('aria-expanded',String(expand.getAttribute('aria-expanded')!=='true'));expand.sxLabel()};
  }
  if(marked)node('p',document.documentElement.lang==='en'?'Only a potentially watermarked version is available. Check before saving.':'平台仅提供可能含标识的版本，请预览后决定是否保存。',c);
  if(data.video_url){const v=node('video',null,c);v.controls=true;v.playsInline=true;v.preload='none';v.src=data.direct_video||data.video_url;if(data.cover_url)v.poster=data.cover_url}
  if(data.image_list?.length)window.shwannTransfers.gallery(c,url,data,title);
  const row=node('div',null,c);row.className='row';external(row,url,'open');
  if(window.ShwannCollect?.add){
   let saved;
   const collect=node('button',null,row);
   collect.className='sxCollect';collect.type='button';
   const paintLabel=()=>collect.textContent=saved?L('查看收藏','View saved'):L('收藏原帖','Save link');
   collect.sxLabel=paintLabel;paintLabel();
   collect.onclick=guard(async()=>{
    if(saved)return window.ShwannCollect.show(saved.id);
    collect.disabled=true;
    try{
     saved=await window.ShwannCollect.add({title,url,kind:'link',source:t(platform(url)),tags:[t(platform(url))]});
     note(saved.restored?L('已从回收站恢复收藏','Restored from trash'):saved.duplicate?L('这条原帖已经收藏','Already saved'):L('已收藏原帖链接','Original link saved'));
    }catch{note(L('未能保存链接，请检查本机存储','Could not save the link. Check device storage.'))}
    finally{collect.disabled=false;paintLabel()}
   })
  }
  if(data.video_url)saveButton(row,url,-1,data.video_url,data.direct_video||data.video_url,title).className='primary';
 }
 function failure(e,url){
  window.shwannLog?.('parse',false);
  const c=node('div',null,results);c.className='card';
  const key=platform(url);
  node('b',t(key),c,key);
  const why=key==='red'&&['absent','private','redBlocked'].includes(e.message)?'redBlocked':({wait:'waiting',private:'limited',absent:'missing',timeout:'timeout'})[e.message]||'fail';
  node('p',t(why),c,why);
  const row=node('div',null,c);row.className='row';
  if(['timeout','fail'].includes(why)){
   const again=button('retryLink',()=>run([url],c),row);again.className='primary'
  }
  external(row,url,'open');button('import',()=>$('files').click(),row)
 }
 async function run(items,replace){
  if(running||reading||form.hidden||form.dataset.offline)return;
  if(!items.length||items.length>10){notice=()=>t(items.length?'limit':'invalid');paint();input.focus();return}
  if(!navigator.onLine){notice=()=>t('offline');paint();return}
  const id=++generation,controller=task=new AbortController();
  running=true;summary=null;notice=null;input.blur?.();paint();
  let ok=0;
  try{
   if(authorize&&!await authorize())return;
   if(id!==generation||form.hidden)return;
   if(!replace){
    results.replaceChildren()
   }
   for(const [i,url] of items.entries()){
    if(id!==generation)return;
    summary=(i+1)+' / '+items.length;paint();
    try{
     const result=await parse(url,controller.signal);
     if(id!==generation)return;
     card(result,url);ok++
    }catch(e){
     if(id!==generation||['invite','paused'].includes(e.message))return;
     failure(e,url)
    }
    if(replace?.isConnected)replace.replaceWith(results.lastElementChild)
   }
   notice=()=>L('完成 '+ok+' / '+items.length,ok+' / '+items.length+' ready')+(ok<items.length?L('，请查看下方提示。','. See details below.'):'')
  }catch{if(id===generation)notice=()=>t('fail')}
  finally{
   if(id===generation){task=null;running=false;summary=null;paint()}
  }
 }
 form.onsubmit=e=>{e.preventDefault();return run(splitLinks(input.value))};
 return {paint,quick:()=>pasteText(true)}
}
