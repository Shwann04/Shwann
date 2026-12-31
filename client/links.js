// TRANSFERS_MODULE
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
