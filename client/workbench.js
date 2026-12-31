// Mounted beside the application's own form. The host owns sessions, parsing,
// download permissions and media storage. The board never copies share text.
const workbench=(()=>{
 const by=id=>document.getElementById(id);
 const sheet='data:image/webp;base64,WORKBENCH_ART';
 const icons={
  collect:'M4 7.5h16a1 1 0 0 1 1 1V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8.5a1 1 0 0 1 1-1ZM6 4h12M9 12h6m-3-3v6',
  layers:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
  scan:'M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M2 12h20',
  folder:'M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18',
  sort:'M7 20V4L3 8m4-4 4 4M17 4v16l-4-4m4 4 4-4',list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  add:'M12 5v14M5 12h14',home:'M3 11 12 3l9 8v8a2 2 0 0 1-2 2h-5v-7h-4v7H5a2 2 0 0 1-2-2Z',
  star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z'
 };
 const svg=k=>icons[k]?symbol(icons[k]):icon(k);
 const marks='<svg viewBox="0 0 38 36" width="35" height="34" aria-hidden="true"><path fill="#fff2af" d="M15 3Q16 15 26 16Q16 18 15 30Q13 18 3 16Q13 15 15 3Z"/><path fill="white" d="M29 0Q30 6 35 7Q30 8 29 14Q28 8 23 7Q28 6 29 0Z"/></svg>';
 let session=null,fold='all',reverse=false,list=false,ticket=0,refs=[],pictures;
 const labels=()=>({all:L('全部','All'),collected:L('收藏','Saved'),canvas:L('画布','Canvas'),video:L('影视','Video'),book:L('书籍','Books'),ai:L('AI 创作','AI'),image:L('图片','Photo'),template:L('模板','Presets'),card:L('创意','Design'),audio:L('音频','Audio')});
 // Pins are device preferences for built-in art only. Never cache user content here.
 const pins=new Set();
 try{for(const n of JSON.parse(localStorage.getItem('shwann:coverPins')||'[]'))if(Number.isInteger(n)&&n>=0&&n<6)pins.add(n)}catch{}
 const artNames=()=>[L('夏日来信','Summer letter'),L('龙隐青川','Jade valley'),L('星环之外','Beyond the rings'),L('山居手记','Mountain journal'),L('花间浮光','In bloom'),L('雨巷未眠','Rain at midnight')];
 const safe=fn=>async()=>{try{await fn()}catch{notify(L('暂时无法打开，请稍后重试','Cannot open right now. Try again.'))}};
 function reset(){
  ticket++;
  for(const url of refs)URL.revokeObjectURL(url);
  refs=[];
 }
 async function template(index){
  const who=scope();
  if(!pictures){pictures=new Image();pictures.src=sheet}
  await pictures.decode();await hydrate();
  if(scope()!==who||lastScope!==who||!loaded||!onHome())return;
  const c=document.createElement('canvas');c.width=636;c.height=404;
  c.getContext('2d').drawImage(pictures,640*(index%3)+2,index<3?2:412,636,404,0,0,636,404);
  await muse.openTemplate(artNames()[index],c.toDataURL('image/jpeg',.95))
 }
 function button(key,title,run,extra=''){
  const b=document.createElement('button');b.type='button';b.className=extra;
  b.innerHTML=svg(key)+'<span>'+esc(title)+'</span>';b.title=title;b.setAttribute('aria-label',title);b.onclick=safe(run);
  return b
 }
 function quick(){
  const bar=by('wbQuick');if(!bar||!session)return;
  const s=session,items=[['collect',L('万物收藏','Saved'),()=>window.ShwannCollect.open()]];
  if(desk&&s.collection.ready&&s.visible('harvest'))items.push(['scan',L('智能采集','Collect'),()=>s.go('harvest')]);
  else items.push(['folder',L('素材库','Library'),()=>original('library')]);
  if(!desk||s.visible('image'))items.push(['pic',L('图片工具','Photo'),()=>desk?s.go('image'):window.shwannDesk.open('edit')]);
  items.push(['cut',L('视频截帧','Frame'),()=>by('muFilmInput').click()],['layers',L('灵感画布','Canvas'),()=>go('canvas')],['create',L('AI 创作','AI Studio'),()=>go('ai')],['grid',L('全部工具','All tools'),()=>desk?s.search():window.shwannDesk.open('studio')]);
  bar.replaceChildren(...items.map(([k,t,run])=>button(k,t,run,'wbTool wb-'+k)));
 }
 function onHome(){return by('wbHome')?.isConnected&&view==='media'&&(desk?!host.hidden&&by('app').dataset.page==='home':!by('start').hidden)}
 async function populate(){
  reset();if(!onHome()||!session)return;
  const now=ticket,account=scope(),s=session;
  const valid=()=>now===ticket&&s===session&&account===scope()&&onHome();
  const projects=[];
  try{
   const collection=await window.ShwannCollect.recent(6);
   if(!valid())return;
   for(const item of collection)projects.push({kind:'collected',title:item.title||item.name,source:item.source||item.tags?.[0],time:item.updated,img:item.thumb,run:()=>window.ShwannCollect.show(item.id)})
  }catch{/* A locked collection must not disable the dashboard. */}
  if(desk){
   for(const a of s.assets||[])projects.push({kind:a.kind,title:a.name,source:a.album,time:Date.parse(a.created_at)||0,img:a.kind==='audio'?'':'/api/v2/thumb?id='+a.id,run:()=>s.openAsset(a.id)})
  }else if(typeof db==='function'){
   try{
    const rows=await db('getAll');if(!valid())return;
    for(const file of [...rows].reverse().slice(0,12)){
     const kind=(file.type||file.blob?.type||'').split('/')[0];
     let img='';
     if(kind==='image'&&file.blob instanceof Blob){img=URL.createObjectURL(file.blob);refs.push(img)}
     projects.push({kind,title:file.name||L('素材','File'),time:file.savedAt||0,img,run:()=>openFile(file)})
    }
   }catch{/* The vault may be locked. Leave the other tools usable. */}
  }
  try{
   await hydrate(true);if(!valid())return;
   for(const a of muse.homeProjects())projects.push({kind:'canvas',title:a.title,time:a.time,img:a.photo,run:a.open});
   projects.push(...aiCenter.homeProjects());
   for(const w of works.slice(0,6))projects.push({kind:'card',title:w.line||L('创意卡片','Creative card'),time:w.time||w.id,img:w.photo,run:()=>replaceDraft(w,w.id)});
   for(const b of books.filter(b=>b.key!=='original-bridge'||b.read).slice(0,8))projects.push({kind:'book',title:b.name,source:b.author,art:3,run:async()=>{await go('shelf');if(view==='shelf'&&bookBy(b.id)===b)read(b)}})
  }catch{/* No site storage. Parsing and local media still work. */}
  if(!valid())return;
  projects.sort((a,b)=>(Number(b.time)||0)-(Number(a.time)||0));
  if(!valid())return;
  render(projects,valid)
 }
 function render(items,valid){
  const grid=by('wbProjects');if(!grid||!valid())return;
  const empty={
   canvas:[L('新建灵感画布','Start a canvas'),()=>go('canvas')],
   video:[L('从视频截取画面','Choose a video to capture a frame'),()=>by('muFilmInput').click()],
   book:[L('打开书架','Open bookshelf'),()=>go('shelf')],
   ai:[L('开始 AI 创作','Open AI Studio'),()=>go('ai')],
   image:[L('打开图片工具','Open photo tools'),()=>desk?session.go('image'):window.shwannDesk.open('edit')]
  };
  if(desk&&!session.visible('image'))delete empty.image;
  const templates=artNames().map((title,art)=>({title,art,kind:'template',run:()=>template(art)}));
  const names=labels(),keys=Object.keys(names).filter(k=>k==='all'||items.some(a=>a.kind===k));
  if(!keys.includes(fold))fold='all';
  function draw(){
   if(!valid())return;
   grid.innerHTML='<div class="wbHeading"><h2>'+(items.length?L('最近项目','Recent projects'):L('灵感模板','Templates'))+'</h2><div class="wbFilters"></div><div class="wbModes"></div></div><div class="wbGrid"></div>';
   const filters=grid.querySelector('.wbFilters'),modes=grid.querySelector('.wbModes'),cards=grid.querySelector('.wbGrid');
   if(keys.length<3)filters.remove();
   for(const k of keys.length>=3?keys:[]){
    const b=document.createElement('button');b.type='button';b.textContent=names[k];b.setAttribute('aria-pressed',String(k===fold));
    b.onclick=()=>{const x=filters.scrollLeft;fold=k;draw();grid.querySelector('.wbFilters').scrollLeft=x;grid.querySelector('.wbFilters [aria-pressed=true]').focus({preventScroll:true})};filters.append(b)
   }
   for(const [key,name,active] of [['sort',L('反向排序','Reverse'),reverse],['grid',L('网格视图','Grid'),!list],['list',L('列表视图','List'),list]]){
    if(key==='sort'&&items.length<2)continue;
    const b=button(key,name,()=>{if(key==='sort')reverse=!reverse;else list=key==='list';try{localStorage.setItem('shwann:view',list?'list':'grid')}catch{}draw();grid.querySelector('.wbModes .wb-'+key)?.focus({preventScroll:true})},'wb-'+key);
    b.setAttribute('aria-pressed',String(active));modes.append(b)
   }
   cards.classList.toggle('wbList',list);
   const show=items.filter(a=>fold==='all'||a.kind===fold);if(reverse)show.reverse();
   const pinned=a=>a.kind==='template'&&pins.has(a.art);
   templates.sort((a,b)=>Number(pinned(b))-Number(pinned(a))||a.art-b.art);
   if(!show.length&&empty[fold]){
    const [label,action]=empty[fold];
    cards.append(button('add',label,()=>valid()&&action(),'wbEmpty'))
   }
   let target=cards;
   for(const it of [...show.slice(0,fold==='all'?8:16),...templates]){
    if(it===templates[0]&&items.length){
     const cap=document.createElement('h2');cap.className='wbTemplates';cap.textContent=L('灵感模板','Templates');
     target=document.createElement('div');target.className=cards.className;grid.append(cap,target)
    }
    const b=document.createElement('button');b.type='button';b.className='wbProject';
    const kind=names[it.kind]||L('素材','File');
    const k=({collected:'saved',canvas:'layers',image:'pic',video:'media',book:'shelf',audio:'music',card:'create',ai:'create',template:'layers'})[it.kind]||'grid';
    b.innerHTML='<span class="wbPicture">'+(it.img||it.art!=null?'':svg(k))+'</span><span class="wbMeta"><b>'+esc(it.title)+'</b><small>'+svg(k)+esc(kind)+(it.source?' · '+esc(clip(it.source,16)):it.kind==='template'?L(' · 开始创作',' · Create'):'')+'</small></span>';
    if(it.img||it.art!=null){
     const img=new Image();img.alt='';img.loading='lazy';img.decoding='async';img.src=it.img||sheet;
     if(!it.img)img.className='wbCrop crop'+it.art;
     img.onerror=()=>img.remove();b.firstElementChild.append(img)
    }
    b.title=it.title;b.onclick=safe(()=>{if(valid())return it.run()});
    const tile=document.createElement('div');tile.className='wbTile';tile.append(b);target.append(tile);
    if(it.kind==='template'){
     const label=(pinned(it)?L('取消置顶','Unpin'):L('置顶模板','Pin preset'))+' · '+it.title;
     const pin=button('star',label,()=>{
      if(!valid())return;
      if(pinned(it))pins.delete(it.art);else pins.add(it.art);
      try{localStorage.setItem('shwann:coverPins',JSON.stringify([...pins]))}catch{}
      draw();grid.querySelector('[data-pin="'+it.art+'"]')?.focus({preventScroll:true})
     },'wbPin');
     pin.setAttribute('aria-pressed',String(pinned(it)));pin.dataset.pin=it.art;tile.append(pin)
    }
   }
  }
  draw()
 }
 function attach(s){
  session=s;fold='all';const panel=s.target;
  panel.innerHTML='<div id="wbQuick"></div><section id="wbProjects"></section>';
  quick();populate()
 }
 function mobile(){
  const start=by('start'),hero=start?.querySelector('.hero');
  if(!hero||!by('quickStudio'))return;
  by('logo').setAttribute('aria-label','Shwann');
  const panel=document.createElement('div');panel.id='wbHome';by('results').after(panel);
  const wrap=document.createElement('div');wrap.className='wbContent';
  const title=hero.querySelector('h1'),caption=by('heroCaption'),row=hero.querySelector('.startNow');
  hero.classList.add('wbHero');hero.prepend(wrap);wrap.append(title,caption);
  title.removeAttribute('data-t');
  const form=by('links');
  if(!offlineCopy&&form){
   wrap.append(form);
   const box=document.createElement('div');box.className='wbBox';
   box.innerHTML=icon('link');form.prepend(box);
   box.append(by('share'),by('paste'),by('clear'),by('stopBatch'),by('parse'));
   by('share').rows=1;
   const hint=document.createElement('div');hint.className='wbInfo';form.append(hint);
   const bookmark=document.createElement('button');bookmark.type='button';bookmark.id='wbSaveText';
   const paintBookmark=()=>{
    const text=by('share').value.trim();
    bookmark.hidden=!text||form.getAttribute('aria-busy')==='true'||splitLinks(text).length>0;
    bookmark.textContent=L('存为链接或笔记','Save link or note')
   };
   bookmark.onclick=()=>{
    const text=by('share').value.trim();
    const url=text.match(/https?:\/\/[^\s<>"“”]+/i)?.[0]?.replace(/[，。！？)）]+$/,'')||'';
    window.ShwannCollect.edit({url,note:url===text?'':text,kind:url?'link':'note'})
   };
   form.append(bookmark);paintBookmark();
   by('share').addEventListener('input',paintBookmark);
   new MutationObserver(paintBookmark).observe(by('shareInfo'),{childList:true});
   if(by('accessLine')?.dataset.mode==='locked')window.prepareShare?.()
  }
  function copy(){
   const enabled=!offlineCopy;
   title.innerHTML=(enabled?L('分享链接解析','Share links'):L('本机创作','Local studio'))+marks;
   caption.textContent=enabled?L('批量解析 · 图集多选 · 免 API Key','Batch links · No API key'):L('素材留在设备上，完成后记得导出。','Work on this device and export when ready.');
   const tip=hero.querySelector('.wbInfo');
   if(tip)tip.textContent=L('仅限公开作品 · 优先选用无平台水印的原始素材','Public posts · Original media preferred');
   const h=new Date().getHours(),text=h<6?L('夜深了','Good evening'):h<12?L('早上好','Good morning'):h<18?L('下午好','Good afternoon'):L('晚上好','Good evening');
   const textNode=document.querySelector('body>header .mediaTitle');
   if(textNode)textNode.innerHTML=esc(text)+(lang()?'':'，小帅子')+(h>=18||h<6?moon:sun);
   quick()
  }
  if(row)by('quickStudio').after(row);
  const film=by('museFilm');
  if(film)by('quickStudio').after(film);
  attach({target:panel});copy();
  new MutationObserver(()=>{copy();populate()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const events=()=>{if(!start.hidden)populate()};
  window.addEventListener('hashchange',events);by('detail')?.addEventListener('close',events);
  by('logo').addEventListener('click',events);
  const access=by('accessLine');if(access&&!offlineCopy)new MutationObserver(()=>{
   if(by('links').hidden&&access.dataset.mode==='locked')window.prepareShare?.()
  }).observe(access,{attributes:true,attributeFilter:['data-mode']})
 }
 function install(){
  try{list=localStorage.getItem('shwann:view')==='list'}catch{}
  document.documentElement.classList.add('wb');
  if(!desk){mobile();return}
  document.addEventListener('shwann:home',e=>{
   const hero=by('new-panel').querySelector('.wbHero h2');if(hero)hero.insertAdjacentHTML('beforeend',marks);
   attach(e.detail)
  });
  document.addEventListener('shwann:assets',e=>{if(session){session.assets=e.detail;populate()}});
  document.addEventListener('shwann:harvest-ready',quick);
  document.addEventListener('shwann-language',()=>{quick();populate()});
  new MutationObserver(()=>{if(by('app').hidden){session=null;reset()}}).observe(by('app'),{attributes:true,attributeFilter:['hidden']})
 }
 return {install,refresh:()=>{if(session)populate()},icons:svg,openAsset:id=>session?.openAsset?.(id)}
})();
