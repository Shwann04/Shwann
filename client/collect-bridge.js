// Injected inside hub.js. The collection requests metadata only when opened.
// File bodies are resolved by the active workspace after an explicit user action.
function installCollection(){
 const by=id=>document.getElementById(id);
 const current=()=>desk&&(by('app')?.hidden||!by('who')?.textContent?.trim())?'':scope();
 const forSession=(account,fn)=>async(...args)=>{
  if(!account||account!==current())throw Error('session');
  const out=await fn(...args);
  if(account!==current())throw Error('session');
  return out
 };
 const nativeAsset=async id=>{
  const r=await fetch('/api/albums/file?id='+id,{cache:'no-store',redirect:'error'});
  if(!r.ok||Number(r.headers.get('content-length'))>80*1024**2)throw Error('media');
  const file=await r.blob();
  if(!/^(image|video|audio)\//.test(file.type))throw Error('media');
  return file
 };
 async function sources(){
  const account=current(),rows=[];
  if(!account)return rows;
  const wrap=fn=>forSession(account,fn);
  await hydrate(true);
  if(account!==current())return [];
  if(loaded&&lastScope===account){
   for(const b of books){
    const visit=async i=>{
     await go('shelf');
     if(current()!==account||bookBy(b.id)!==b||view!=='shelf')return;
     if(i!=null)b.pos=i;
     read(b)
    };
    rows.push({id:'book:'+b.id,kind:'book',title:b.name,note:b.author,source:L('我的书架','Bookshelf'),open:wrap(()=>visit())});
    for(const i of b.marks){
     const ch=b.chapters[i];if(!ch)continue;
     rows.push({id:'mark:'+b.id+':'+i,kind:'book',title:ch.title,note:ch.body.slice(0,1200),tags:[L('书签','Bookmark')],source:b.name,open:wrap(()=>visit(i))})
    }
   }
   for(const i of savedSites){
    const entry=sites[i];if(!entry)continue;
    rows.push({id:'publisher:'+i,kind:'link',title:entry.name,note:entry.author,url:entry.url,source:entry.site,open:wrap(async()=>{await go('saved');if(current()===account&&view==='saved')root.querySelector('[data-site="'+i+'"]')?.click()})})
   }
   for(const a of works)rows.push({id:'work:'+a.id,kind:'note',title:a.line||L('创意卡片','Creative card'),note:a.by,source:L('创意卡片','Creative card'),updated:a.time,thumbnail:a.photo,open:wrap(()=>replaceDraft(a,a.id))});
   for(const p of muse.homeProjects(61))rows.push({id:'board:'+p.id,kind:'canvas',title:p.title,note:p.words,updated:p.time,source:L('灵感画布','Canvas'),thumbnail:p.photo,open:wrap(p.open)});
   for(const a of aiCenter.homeProjects(30))rows.push({id:'ai:'+a.id,kind:'ai',title:a.title,note:a.content,updated:a.time,thumbnail:a.img,source:L('AI 创作','AI Studio'),open:wrap(a.run)});
  }
  try{
   if(desk){
    const res=await fetch('/api/v2/assets',{cache:'no-store',redirect:'error'});
    if(!res.ok)throw Error('assets');
    for(const file of (await res.json()).items){
     const id=Number(file.id);if(!Number.isSafeInteger(id))continue;
     rows.push({id:'asset:'+id,kind:file.kind,title:file.name,note:file.note,source:file.album,
      tags:String(file.tags||'').split(/[，,、\s]+/).filter(Boolean),updated:Date.parse(file.created_at)||0,
      thumbnail:file.kind==='image'?'/api/v2/thumb?id='+id:null,blob:wrap(()=>nativeAsset(id)),
      open:wrap(async()=>{await go('media',false);if(current()===account)await workbench.openAsset(id)})});
    }
   }else if(typeof db==='function'){
    for(const file of (await db('getAll')).reverse()){
     const kind=(file.type||file.blob?.type||'').split('/')[0]||'file';
     const source=L('素材库','Media library');
     const body=wrap(()=>Pocket.blob(file));
     rows.push({id:'media:'+file.id,title:file.name,kind,source,tags:file.fav?[L('喜欢','Favorite')]:[],
       blob:body,thumbnail:kind==='image'&&file.blob instanceof Blob?file.blob:null,
       open:wrap(async()=>{
        const blob=await body();
        if(view!=='media')await go('media',false);
        if(current()===account)await openFile({...file,blob})
       })})
    }
   }
  }catch{/* Saved notes and books are still usable with an unavailable media library. */}
  return current()===account?rows:[]
 }
 async function canvas(blob,title){
  const account=current();if(!account)throw Error('session');
  const img=await resized(blob);
  if(account!==current())throw Error('session');
  await go('canvas');
  if(account!==current()||!loaded||view!=='canvas')throw Error('canvas');
  if(!await muse.collectPhoto(img,title||L('收藏图片','Saved image')))throw Error('layers');
  return true
 }
 window.ShwannCollectBridge={scope:current,sources,canvas};
 let owner=current();
 function checkAccount(){
  if(current()===owner)return;
  owner=current();window.ShwannCollect?.close();workbench.refresh()
 }
 if(desk){
  const obs=new MutationObserver(checkAccount);
  obs.observe(by('who'),{childList:true,characterData:true,subtree:true});
  obs.observe(by('app'),{attributes:true,attributeFilter:['hidden']})
 }else{
  const back=window.mobileBack;
  window.mobileBack=()=>window.ShwannCollect?.back?.()||back?.()||false;
  window.addEventListener('shwann:account',checkAccount);
  if(!offlineCopy){
   const btn=document.createElement('button');btn.type='button';btn.id='transferTasks';
   btn.innerHTML=symbol('M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4')+'<span hidden></span>';
   const label=()=>{btn.title=L('下载任务','Downloads');btn.setAttribute('aria-label',btn.title+(btn.dataset.count?' · '+btn.dataset.count:''))};
   label();btn.onclick=()=>window.shwannTransfers?.open();
   by('findTools').after(btn);
   window.addEventListener('shwann:transfers',({detail})=>{
    const total=detail.active+detail.failed+detail.ready;
    btn.dataset.count=total?String(total):'';
    btn.lastChild.hidden=!total;btn.lastChild.textContent=total>9?'9+':String(total);
    btn.classList.toggle('attention',!!detail.failed);label()
   });
   new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
  }
 }
 window.addEventListener('shwann:collection',()=>workbench.refresh());
}
