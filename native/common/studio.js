'use strict';
(()=>{
const M=ShwannMedia,P=Pocket,L=(zh,english)=>en?english:zh;
const paths={
 clip:'M4 5h16v14H4z M10 5v14M14 5v14M4 9h6m4 6h6',
 audio:'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4',
 gif:'M5 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3M10 9l5 3-5 3z',
 collage:'M4 4h16v16H4zM11 4v16m0-9h9',
 story:'M4 4h16v16H4zM8 4v16m8-16v16M4 9h4m-4 6h4m8 0h4m-4-6h4',
 album:'M3 7h7l2 2h9v10H3zM5 4h6l2 2h6',
 love:'M12 20 4 12Q0 5 7 4q3 0 5 3 2-3 5-3 7 1 3 8z',
 glow:'M12 2q0 10 10 10-10 0-10 10 0-10-10-10 10 0 10-10z',
 history:'M3 11a9 9 0 1 1 2 7M3 6v5h5m4-4v6l4 2',
 profile:'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21a8 7 0 1 1 16 0',
 edit:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M14 9h.1',
 import:'M4 14v6h16v-6M12 3v12M7 8l5-5 5 5',
 admin:'M4 19h16M6 15V9m6 6V4m6 11V7',
 studio:'M3 4h7v6H3zM14 4h7v6h-7zM3 14h7v6H3zM14 14h7v6h-7z'
};
const names={
 clip:['视频剪辑','Trim video'],audio:['音频工具','Audio'],gif:['制作 GIF','Make GIF'],collage:['拼一下','Collage'],
 story:['回忆成片','Photo film'],album:['相册','Albums'],love:['情侣空间','Together'],glow:['代码心动','Light art'],
 history:['操作记录','History'],profile:['本机账号','Account'],admin:['管理日志','Admin log'],edit:['图片处理','Photos'],import:['导入素材','Import'],
 studio:['创作工坊','Studio'],signup:['注册账号','Sign up'],signin:['登录账号','Sign in'],logout:['退出账号','Sign out'],parse:['链接解析','Link analysis'],save:['保存素材','Saved file'],delete:['删除素材','Removed file']
};
const label=k=>names[k]?.[+en]||k;
const messages={
 range:['请检查起止时间及长度。','Check the start, end and length.'],giflen:['GIF 请截取 10 秒以内。','Choose up to 10 seconds for GIF.'],
 login:['请检查本机账号和密码。','Check your local name and password.'],password:['用户名 1–24 个字符，密码 8–128 个字符。','Name 1–24 characters, password 8–128 characters.'],
 secure:['当前环境无法安全保存私人资料，请使用系统浏览器中的 HTTPS 版本。','Use the HTTPS version in a browser for private storage.'],
 taken:['本机已有同名账号。','Name already registered on this device.'],size:['单个文件上限为 80 MB，请缩短片段。','Limit 80 MB per file. Choose a shorter segment.'],
 storage:['无法读写本机存储，请检查可用空间或浏览器权限。','Check device storage and browser permissions.'],
 format:['暂时无法读取此素材，请尝试更短的片段或其他格式。','Try a shorter clip or a different file format.'],
 nofade:['当前文件不支持淡入淡出，请关闭后重试。','Turn off fades for this file.'],
 background:['导出中断，请保持页面在前台再试。','Keep this page in the foreground while exporting.'],
 codec:['此浏览器不支持该编码，请换用系统最新版浏览器或选择其他导出格式。','This encoder is unavailable. Update the browser or choose a different format.'],
 empty:['请先选择素材。','Select your media first.'],cancel:['已取消','Cancelled'],limit:['每次最多选择 9 张照片。','Choose up to 9 pictures.'],
 group:['请先选择或新建相册。','Choose or create an album.'],name:['请输入名称。','Enter a name.'],date:['请检查纪念日。','Check your date.']
};
const error=e=>messages[e?.message]?.[+en]||messages[e?.name==='QuotaExceededError'?'storage':'format'][+en];
const art=k=>'<svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
function el(host,tag,text,cl){
 const a=document.createElement(tag);if(text!=null)a.textContent=text;if(cl)a.className=cl;host.append(a);return a;
}
const box=(host,cl='panel')=>el(host,'div',null,cl),para=(h,s)=>el(h,'p',s,'hint');
function btn(host,text,fn,cl=''){
 const b=el(host,'button',text,cl);b.type='button';
 b.onclick=async()=>{if(b.disabled)return;b.disabled=true;
 try{await fn(b)}catch(e){if(e.message!=='cancel')note(error(e))}
 finally{b.disabled=false}};return b;
}
function field(host,name,type='text',value=''){
 const l=el(host,'label',null,'field');el(l,'span',name);
 const inp=el(l,'input');inp.type=type;inp.value=value;if(type==='text')inp.maxLength=60;return inp;
}
function select(h,name,opts){
 const l=el(h,'label',null,'field');el(l,'span',name);
 const s=el(l,'select');for(const [value,text] of opts)el(s,'option',text).value=value;return s;
}
function num(h,name,d,min,max,step){
 const f=field(h,name,'number',d);Object.assign(f,{min,max,step,inputMode:'decimal'});return f;
}
function val(f){const n=f.valueAsNumber;if(!Number.isFinite(n)||n<Number(f.min)||n>Number(f.max))throw Error('range');return n}
function fileInput(h,accept,multi,on){
 const i=el(h,'input');i.type='file';i.hidden=true;i.accept=accept;i.multiple=multi;
 i.onchange=async()=>{const arr=Array.from(i.files);i.value='';if(arr.length)try{await on(arr)}catch(e){note(error(e))}};
 return i;
}
function open(k){const route=k==='studio'||k==='profile'||k==='edit'||k==='library'?k:'studio-'+k;
 if(k==='import'){$('files').click();return}
 if(location.hash==='#'+route)go(route);else location.hash=route;
}
function tiles(h,keys){
 const row=box(h,'studio-tiles');
 for(const k of keys){
  const b=btn(row,'',()=>open(k),'tool tool-'+k);el(b,'i').innerHTML=art(k);el(b,'span',label(k));
 }
}
let dispose=()=>{},version=0,current='';let active=false;
function setup(){
 const h=$('quickStudio');h.replaceChildren();
 tiles(h,['clip','audio','gif','collage','story','edit','album','import']);
 const all=btn(h,L('创作工坊','All tools'),()=>open('studio'),'all-tools');
 all.setAttribute('aria-label',L('创作工坊 · 剪辑、拼图、GIF','Studio · Video, collage and GIF'));
 all.insertAdjacentHTML('beforeend','<span aria-hidden="true">→</span>');
 $('studioNav').innerHTML=art('studio');$('profileNav').innerHTML=art('profile');
 $('studioLabel').textContent=L('创作','Create');$('profileLabel').textContent=L('我的','Me');
 $('heroCaption').textContent=L('创作、收藏，记录每一刻。','Make, collect and remember.');
 $('tips').onclick=()=>{
  const c=modal();el(c,'h2',L('第一次用小帅子？','Welcome to Shwann'));
  for(const [title,body] of [
   [L('选择素材','Choose media'),L('在工作台解析公开分享链接，或从手机导入图片、音频和视频。','Open public share links or import photos, audio and video.')],
   [L('开始创作','Make something'),L('打开「创作工坊」，从设备或素材库选取内容。导出视频时请保持前台。','Open the studio and choose from your device or library. Keep videos in the foreground during export.')],
   [L('保存与隐私','Save and protect'),L('导出可保存到系统，加入素材库只保存在本机。先在「我的」注册，再导入私人照片。卸载前请导出原件。','Export to your device or keep work in the local library. Create a profile before importing private photos. Export files before uninstalling.')]
  ]){el(c,'b',title);para(c,body)}
  btn(c,L('去创作','Start creating'),()=>open('studio'),'primary');
 };
}
function section(h,title,keys){el(h,'h2',title);tiles(h,keys)}
function catalogue(h){
 const hero=box(h,'feature');el(hero,'small','SHWANN   /   STUDIO');
 el(hero,'h2',L('把照片剪成一段回忆','Your photos in motion'));
 para(hero,L('选照片，排顺序，配上一句话。','Arrange your photos and add a line.'));
 btn(hero,L('制作短片','Make a film'),()=>open('story'));
 section(h,L('影像与声音','Video and audio'),['clip','audio','gif','story']);
 section(h,L('照片与整理','Pictures and library'),['edit','collage','album','import']);
 section(h,L('生活与记录','Personal'),['love','glow','history','profile']);
 const extras=el(h,'details',null,'panel extra-tools');
 el(extras,'summary',L('更多在线工具 · CleverUtils','Online tools · CleverUtils'));
 para(extras,L('将前往第三方网站，自行选择文件后才会提交给对方。请勿选择私人或敏感资料。','Opens a third-party site. Only files you choose there are submitted to it. Avoid sensitive material.'));
 const web=box(extras,'external-tools');
 for(const [path,zh,english] of [
  ['image-to-text','识别文字','Image OCR'],['remove-background','智能抠图','Cutout'],['enhance-photo','增强画质','Enhance'],
  ['upscale-image','放大清晰','Upscale'],['colorize-photo','黑白上色','Colorize'],['restore-old-photo','老照片修复','Restore photos'],
  ['noise-reduction','音频降噪','Denoise'],['vocal-remover','人声分离','Separate vocals'],['speech-to-text','语音转文字','Transcribe'],
  ['audio-converters','音频转码','Audio formats'],['video-converters','视频转码','Video formats'],['merge-videos','合并视频','Merge videos']
 ]){
  const a=el(web,'a',L(zh,english));a.href='https://cleverutils.com/'+path;a.rel='noopener noreferrer';if(!window.Mobile)a.target='_blank';
 }

}
// The book, card and saved screens sit above the studio. Keep an active edit
// mounted when returning via the tab bar or browser history.
let editing=()=>false;
function route(key){
 showLibrary(null);
 if(editing()&&!pending&&(key===current||(!key&&['#books','#create','#gallery','#ai','#saved','#me'].includes(location.hash))))return;
 editing=()=>false;
 dispose();dispose=()=>{};const ver=++version;current=key;active=false;
 const h=$('deskBody');h.replaceChildren();
 if(!key)return;
 const root=key==='studio';
 $('deskBack').hidden=root;
 $('deskBack').textContent=L('全部工具','All tools');$('deskBack').onclick=()=>open('studio');
 $('deskName').textContent=label(key);
 const onLeave=fn=>{const old=dispose;dispose=()=>{old();fn()}};
 const ctx={h,ver,key,onLeave,live:()=>ver===version};
 const screens={studio:()=>catalogue(h),profile:account,admin:journal,history:journal,love:love,album:albums};
 Promise.resolve().then(()=>{if(ctx.live())return (screens[key]||editor)(ctx)}).catch(e=>{if(ctx.live())para(h,error(e))});
}
function title(h,text){return el(h,'h2',text)}
function localNotice(h){
 para(h,P.user?L('已登录 · ','Signed in · ')+P.user.name:L('游客素材在本机可见。私密内容请先登录本机账号。','Guest media is public on this device. Sign in before adding private items.'));
}
function account({h}){
 const panel=box(h),u=P.user;
 title(panel,u?u.name:L('本机独立账号','Local profile'));
 if(u){
  para(panel,u.owner?L('本机管理员 · 只管理此设备','Local administrator · this device only'):L('本机用户','Local user'));
  para(panel,L('私人素材与相册使用密码加密。退出后需要重新登录，忘记密码无法找回。','Private media and albums are encrypted. Sign in again after exiting. Passwords cannot be recovered.'));
  tiles(h,u.owner?['album','history','love','admin']:['album','history','love']);
  btn(h,L('退出并锁定','Sign out and lock'),async()=>{await P.logout();location.reload()},'all-tools');
 }else{
  para(panel,L('与电脑账号和好友邀请码分开使用。本机首个注册账号为本机管理员。','Separate from desktop accounts and invitations. First registration becomes local administrator.'));
  const name=field(panel,L('账号名','Username'));name.autocomplete='username';name.maxLength=24;
  const pw=field(panel,L('密码 · 至少 8 个字符','Password · 8+ characters'),'password');pw.autocomplete='current-password';pw.maxLength=128;
  const row=box(panel,'flex-tools'),err=para(panel,'');err.setAttribute('role','status');
  const submit=async create=>{
   if(active)return;
   active=true;err.textContent=L('正在验证…','Working…');
   try{
    await P.login(name.value,pw.value,create);
    pw.value='';photo=null;pending=null;currentAlbum='';dedication='';$('preview').width=1;$('preview').hidden=true;$('meta').textContent='';
    clearFilters();$('results').replaceChildren();$('share').value='';$('links').reset();route('profile');
   }catch(e){err.textContent=error(e)}
   finally{active=false}
  };
  btn(row,L('登录','Sign in'),()=>submit(false),'primary');btn(row,L('注册新账号','Register'),()=>submit(true));
  pw.onkeydown=e=>{if(e.key==='Enter')submit(false)};
  para(panel,L('密码无法找回。注册前导入的文件仍在游客素材库。卸载、迁移或清理数据前先导出原件。','No password reset. Previous imports stay in the guest library. Export before removing the app or clearing data.'));
  tiles(h,['history','album','love','glow']);
 }
 if($('accessLabel')&&location.protocol!=='file:'){
  const p=box(h);title(p,L('云端与下载','Cloud and downloads'));
  para(p,L('站主凭据只用于管理云端，和本机账号分开。','Site owner access is separate from local profiles.'));
  el(p,'a',L('站主安全中心','Site owner console'),'owner-link').href='/admin';
 }
}
async function journal({h,key,live}){
 const admin=key==='admin',info=admin?await P.admin():{rows:await P.get('history',[])};
 if(!live())return;
 const card=box(h);
 if(admin){
  title(card,L('本机账号 ','Local profiles · ')+info.count);
  para(card,L('最近 200 条本机操作，仅记录类型、时间和结果。','Last 200 device actions. Only type, time and result are logged.'));
 }else{
  localNotice(card);
  btn(card,L('清空我的记录','Clear my history'),async()=>{if(confirm(L('清空当前记录？','Clear this history?'))){await P.put('history',[]);route(key)}});
 }
 const rows=box(h,'panel logrows');
 if(!info.rows.length)para(rows,L('还没有操作记录。','Nothing recorded yet.'));
 for(const item of info.rows){
  const row=box(rows,'logitem');el(row,'b',label(item.kind)+(item.success?'':L(' · 未完成',' · failed')));
  el(row,'time',new Date(item.time).toLocaleString(en?'en':'zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}));
 }
}
async function love({h,live}){
 const data=await P.get('dates',{});if(!live())return;
 const panel=box(h,'feature date-banner'),days=title(panel,''),next=para(panel,'');
 const c=box(h),pair=box(c,'flex-tools'),a=field(pair,L('我的名字','Me'),'text',data.a),b=field(pair,L('对方的名字','Partner'),'text',data.b);
 const date=field(c,L('在一起的日子','Together since'),'date',data.date);
 const group=box(c,'flex-tools'),x=field(group,L('我的生日','My birthday'),'date',data.x),y=field(group,L('对方生日','Their birthday'),'date',data.y);
 const message=field(c,L('想说的话','Message'),'text',data.message);
 const today=new Date(),year=today.getFullYear(),utc=Date.UTC(year,today.getMonth(),today.getDate());
 const until=input=>{
  const [,mm,dd]=input.value.split('-').map(Number);
  const day=yr=>Date.UTC(yr,mm-1,Math.min(dd,new Date(yr,mm,0).getDate()));
  return ((day(year)<utc?day(year+1):day(year))-utc)/86400000;
 };
 function paint(){
  const n=(utc-date.valueAsNumber)/86400000;
  days.textContent=Number.isFinite(n)&&n>=0?(n+1)+L(' 天',' days'):L('记住重要的日子','A date to remember');
  next.textContent=[[date,L('纪念日','Anniversary')],[x,a.value||L('我的生日','My birthday')],[y,b.value||L('对方生日','Their birthday')]].filter(([i])=>i.value).map(([i,v])=>v+' · '+until(i)+L(' 天后',' days left')).join('   /   ');
 }
 c.oninput=paint;paint();
 const actions=box(c,'flex-tools');
 btn(actions,L('保存纪念日','Save dates'),async()=>{
  if(!date.value||date.valueAsNumber>utc)throw Error('date');
  await P.put('dates',{a:a.value,b:b.value,date:date.value,x:x.value,y:y.value,message:message.value});P.log('love');note(t('done'));
 },'primary');
 btn(actions,L('做心动卡片','Make a card'),()=>{dedication=message.value||[a.value,b.value].filter(Boolean).join('  ♡  ');open('glow')});
 localNotice(c);
}
let dedication='',currentAlbum='';
async function albums({h,live}){
 const [groups,items]=await Promise.all([P.get('albums',[]),db('getAll')]);if(!live())return;
 const c=box(h);localNotice(c);
 const row=box(c,'flex-tools'),input=field(row,L('新建相册','New album'));input.maxLength=28;
 btn(row,L('创建','Create'),async()=>{
  const name=input.value.trim();if(!name)throw Error('name');
  if(groups.some(x=>x.name===name))throw Error('taken');
  const entry={name,ids:[]};await P.put('albums',[entry,...groups]);currentAlbum=name;P.log('album');route('album');
 },'primary');
 if(!groups.length){para(c,L('创建相册后，从素材库勾选文件。','Create an album, then select files from your library.'));return}
 const g=groups.find(g=>g.name===currentAlbum)||groups[0];
 const selectBox=select(c,L('当前相册','Album'),groups.map((a,i)=>[String(i),a.name+' · '+items.filter(x=>a.ids.includes(x.id)).length]));
 selectBox.value=String(groups.indexOf(g));selectBox.onchange=()=>{currentAlbum=groups[Number(selectBox.value)].name;route('album')};
 const actions=box(c,'flex-tools');
 const picker=box(h,'panel');
 const rows=box(h,'panel');
 const chosen=new Set(g.ids);
 title(picker,L('相册内容','Contents'));
 for(const item of items.filter(x=>chosen.has(x.id))){
  btn(picker,item.name,async()=>{await openFile(item)},'listfile');
 }
 if(!picker.querySelector('button'))para(picker,L('在下方选择素材并保存。','Select files below and save.'));
 title(rows,L('编辑相册','Edit album'));
 if(!items.length)btn(rows,L('导入素材','Import media'),()=>open('import'));
 for(const item of items){
  const f=field(rows,item.name,'checkbox');f.checked=chosen.has(item.id);
  f.onchange=()=>f.checked?chosen.add(item.id):chosen.delete(item.id);
 }
 btn(rows,L('保存选择','Save selection'),async()=>{
  g.ids=items.map(x=>x.id).filter(id=>chosen.has(id));await P.put('albums',groups);currentAlbum=g.name;P.log('album');route('album');
 },'primary');
 for(const k of ['collage','story'])btn(actions,label(k),()=>{
  const selected=items.filter(x=>chosen.has(x.id)&&x.blob.type.startsWith('image/'));
  if(!selected.length)throw Error('empty');
  if(selected.length>9)throw Error('limit');
  pending={key:k,selected};open(k);
 });
 btn(rows,L('删除相册','Remove album'),async()=>{
  if(!confirm(L('仅删除相册，素材仍然保留。继续吗？','Remove the album and keep the files?')))return;
  await P.put('albums',groups.filter(x=>x!==g));route('album');
 },'plain');
}
let pending=null;
function editItem(key,blob,name){
 if(key==='clip'||key==='audio'){
  const file=blob.name?blob:new File([blob],name,{type:blob.type});
  pending={key,selected:[{blob:file}]}
 }
 open(key)
}
const frameBlob=(c,mime='image/jpeg')=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('format')),mime,.93));
function transform(h,job){
 const area=box(h,'panel output-box');area.hidden=true;
 const msg=el(area,'p','');msg.setAttribute('aria-live','polite');
 const progress=el(area,'progress');progress.max=1;
 const cancel=btn(area,L('取消','Cancel'),()=>job.controller?.abort());
 const result=box(area,'finished');
 let url;
 job.onLeave(()=>{job.controller?.abort();if(url)URL.revokeObjectURL(url)});
 return async function run(render){
  if(job.controller||!job.live())return;
  const ctrl=new AbortController();job.controller=ctrl;
  const controls=[...h.querySelectorAll('button,input,select')].filter(b=>!area.contains(b)&&!b.disabled);
  controls.forEach(b=>b.disabled=true);
  let percent=-1,interrupted=false,held=null;
  const update=p=>{
   const n=Math.round(Math.max(0,Math.min(1,p))*100);
   if(n===percent)return;
   percent=n;progress.value=n/100;
   msg.textContent=L('正在处理，请保持前台 · ','Keep this page open · ')+n+'%'
  };
  // Mobile browsers may suspend animation frames on hide. Never save a partial recording.
  const interrupt=()=>{
   if(!ctrl.signal.aborted){interrupted=true;ctrl.abort()}
  };
  const visibility=()=>{if(document.hidden)interrupt()};
  const release=lock=>{if(lock&&!lock.released)lock.release().catch(()=>{})};
  const keepAwake=async()=>{
   try{
    const lock=await navigator.wakeLock?.request('screen');
    if(job.controller!==ctrl||ctrl.signal.aborted)release(lock);
    else if(lock)held=lock
   }catch{/* Wake lock is optional. The foreground requirement still applies. */}
  };
  const longTask=['clip','story','audio','gif','glow'].includes(job.key);
  if(longTask){
   document.addEventListener('visibilitychange',visibility);
   window.addEventListener('pagehide',interrupt);
   if(document.hidden)interrupt();else keepAwake()
  }
  area.dataset.state='running';
  progress.setAttribute('aria-label',L('导出进度','Export progress'));
  if(url)URL.revokeObjectURL(url);
  result.replaceChildren();progress.hidden=cancel.hidden=area.hidden=false;update(0);
  area.scrollIntoView({block:'nearest',behavior:'auto'});
  try{
   M.check(ctrl.signal);const blob=await render(ctrl.signal,update);M.check(ctrl.signal);if(!job.live())return;
   if(!blob?.size)throw Error('format');
   if(blob.size>80*1024*1024)throw Error('size');
   const [type,sub]=blob.type.split('/');
   const ext=sub==='jpeg'?'jpg':sub==='mp4'&&type==='audio'?'m4a':sub;
   const name='Shwann-'+job.key+'-'+Date.now()+'.'+ext;
   area.dataset.state='ready';
   msg.textContent=L('已生成 · ','Ready · ')+ext.toUpperCase()+' · '+(blob.size/1048576).toFixed(2)+' MB';
   const out=el(result,type==='image'?'img':type);url=URL.createObjectURL(blob);out.controls=true;out.playsInline=true;out.src=url;
   const row=box(result,'flex-tools');
   const response=el(result,'small',null,'exportNotice');
   response.setAttribute('role','status');
   btn(row,L('保存到设备','Export'),async()=>{
    try{
     const saved=await exportFile(blob,name);
     response.textContent=saved===false?L('已取消，成片仍在这里。','Cancelled. Your file is still here.'):L('请在设备上确认已保存。','Check that the file was saved.')
    }catch{response.textContent=L('保存失败，请检查可用空间或放入素材库。','Check storage or save to the library.')}
   },'primary');
   btn(row,L('放入素材库','Keep in library'),async button=>{await storeFile(blob,name);button.textContent=t('done');button.onclick=null});
   P.log(job.key);
   area.scrollIntoView({block:'nearest'})
  }catch(e){
   if(!job.live())return;
   const blocked=interrupted||e.message==='background';
   const cancelled=ctrl.signal.aborted&&!blocked;
   area.dataset.state=cancelled?'cancelled':'error';
   msg.textContent=blocked?L('切到后台后导出中断。选段和设置已保留，请在前台重新导出。','Export interrupted. Your settings are intact. Retry in the foreground.'):cancelled?L('已停止，编辑内容已保留。','Stopped. Edits preserved.'):error(e);
   if(blocked||cancelled)btn(result,L('重新导出','Retry export'),()=>run(render),'primary retryExport');
   if(!cancelled)P.log(job.key,false)
  }finally{
   document.removeEventListener('visibilitychange',visibility);
   window.removeEventListener('pagehide',interrupt);
   job.controller=null;release(held);
   controls.forEach(b=>b.disabled=false);progress.hidden=cancel.hidden=true
  }
 };
}
async function editor(job){
 const {key,h,onLeave,live}=job,clip=key==='clip',gif=key==='gif',audio=key==='audio',artwork=key==='glow',grid=key==='collage',story=key==='story';
 const multi=story||grid;
 const accept=multi?'image/*':audio?'video/*,audio/*':'video/*';
 const ok=f=>accept.split(',').some(a=>f.type.startsWith(a.slice(0,-1)));
 const pick=box(h),stage=box(h,'panel');stage.hidden=true;
 const deck=box(pick,'flex-tools'),hint=para(pick,multi?L('最多 9 张。点击缩略图调整顺序。','Up to 9 photos. Tap a thumbnail to reorder.'):L('单个文件最多 80 MB。','Up to 80 MB per file.'));
 const pad=box(pick,'photo-order');
 const arrange=box(pick,'arrange-actions');arrange.hidden=true;
 hint.setAttribute('aria-live','polite');
 let source=[],media,link,pictures=[],rev=0,previewFrame=0,mode=0;
 const settingsCache={};
 editing=()=>live()&&(source.length>0||artwork);
 function rememberControl(field,key){
  if(key in settingsCache)field.value=settingsCache[key];
  const remember=()=>{if(field.checkValidity()&&(field.type!=='number'||field.value!==''))settingsCache[key]=field.value};
  field.addEventListener('input',remember);field.addEventListener('change',remember)
 }
 const run=transform(h,job);
 const cleanup=()=>{
  if(media){media.pause();media.removeAttribute('src');media.load();media=null}
  if(link)URL.revokeObjectURL(link);link=null;
  cancelAnimationFrame(previewFrame);
 };
 onLeave(()=>{cleanup();pictures.length=source.length=0});
 function hideResult(){
  const output=h.querySelector('.output-box');
  output.querySelectorAll('video,audio').forEach(m=>m.pause());output.hidden=true
 }
 async function load(files,append=false){
  if(!files.length||!files.every(ok))throw Error('format');
  if(files.some(f=>f.size>80*1024*1024))throw Error('size');
  if(!multi)files=files.slice(0,1);
  if(files.length+(append?pictures.length:0)>9)throw Error('limit');
  const ticket=++rev;
  if(multi){
   const add=[];
   for(const f of files){add.push(await M.photo(f));if(!live()||ticket!==rev)return}
   pictures=append?pictures.concat(add):add;
   source=append?source.concat(files):files;photos();
  }else{
   await video(files[0],ticket);
  }
 }
 const pickerIntro=box(pick,'pickIntro');
 pick.prepend(pickerIntro);pick.classList.add('sourcePicker');
 const graphic=el(pickerIntro,'div',null,'pickArt');
 graphic.innerHTML=art(key);
 const brief=box(pickerIntro,'pickBrief');
 const heading=el(brief,'strong',multi?L('选择照片，排出你的故事','Arrange your photos'):audio?L('选择音频或视频','Choose audio or video'):L('从一段视频开始','Start with a video'));
 const desc=el(brief,'p',({
  clip:L('拖动起止点，调速或添加字幕。','Trim, adjust speed or add captions.'),
  gif:L('从视频中截取最多 10 秒。','Select up to 10 seconds for your GIF.'),
  audio:L('截取片段，调整音量和淡入淡出。','Trim, adjust volume and add fades.'),
  story:L('设置每张照片的时长，导出短片或动图。','Set photo timing and export a film or GIF.'),
  collage:L('选择网格、横排或竖排，自定义间距。','Pick a layout and adjust spacing.')
 })[key]);
 const dropLabel=el(brief,'small',L('可拖入文件 · 在本机处理','Drop files here · On-device processing'));
 const pickError=para(pick,'');pickError.className='pickError';pickError.hidden=true;pickError.setAttribute('role','alert');
 function summarize(){
  if(!live())return;
  const has=!!source.length;
  pick.classList.toggle('hasSource',has);
  if(has){
   heading.textContent=multi?L('已选择 '+source.length+' 张照片',source.length+' photos selected'):source[0].name||label(key);
   desc.textContent=(source.reduce((total,file)=>total+file.size,0)/1048576).toFixed(2)+' MB'
  }else{
   heading.textContent=L('选择照片，排出你的故事','Arrange your photos');desc.textContent=L('最多 9 张照片','Up to 9 photos')
  }
 }
 async function acceptFiles(files,append){
  if(job.controller||!files.length||!live())return;
  pickError.hidden=true;
  if(!multi&&files.length>1){pickError.textContent=L('请一次选择一个文件。','Choose one file at a time.');pickError.hidden=false;return}
  try{await load(files,append);summarize()}
  catch(e){pickError.textContent=error(e);pickError.hidden=false}
 }
 pick.ondragover=e=>{
  if(e.dataTransfer.types.includes('Files')){e.preventDefault();pick.classList.add('dropActive')}
 };
 pick.ondragleave=e=>{if(!pick.contains(e.relatedTarget))pick.classList.remove('dropActive')};
 pick.ondrop=e=>{
  if(!e.dataTransfer.types.includes('Files'))return;
  e.preventDefault();pick.classList.remove('dropActive');acceptFiles(Array.from(e.dataTransfer.files),multi)
 };
 const inp=fileInput(pick,accept,multi,files=>acceptFiles(files,multi));
 pickerIntro.tabIndex=0;
 pickerIntro.setAttribute('role','button');
 pickerIntro.setAttribute('aria-label',multi?L('添加照片','Add photos'):L('选择或更换素材','Choose or replace media'));
 pickerIntro.onclick=()=>{if(!inp.disabled)inp.click()};
 pickerIntro.onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)pickerIntro.click()}
 };
 btn(deck,multi?L('选照片','Add photos'):audio?L('选音频或视频','Audio or video'):L('选择视频','Choose video'),()=>inp.click(),'primary');
 btn(deck,L('从素材库选','From library'),async()=>{
  const list=(await db('getAll')).filter(r=>ok(r.blob));if(!live())return;
  const d=modal(),marked=new Set();title(d,label(key));
  if(!list.length)para(d,L('请先向素材库导入合适的文件。','Import matching files into your library first.'));
  for(const item of list){
   if(!multi)btn(d,item.name,async()=>{const f=await P.blob(item);$('detail').close();await acceptFiles([f])},'listfile');
   else{
    const ck=field(d,item.name,'checkbox');
    ck.onchange=()=>ck.checked?marked.add(item):marked.delete(item);
   }
  }
  if(list.length&&multi)btn(d,L('加入所选','Add selection'),async()=>{
   if(!marked.size)return;
   if(marked.size+pictures.length>9)throw Error('limit');
   const a=[];for(const item of marked)a.push(await P.blob(item));
   $('detail').close();await acceptFiles(a,true);
  },'primary');
 });
 const showCanvas=(w,h)=>{const c=M.canvas(w,h);stage.append(c);return c};
 function photos(){
  cancelAnimationFrame(previewFrame);stage.replaceChildren();pad.replaceChildren();hideResult();
  summarize();
  let cursor=-1,drag=-1;
  const idle=L('点选照片调整顺序，也可以拖动互换。','Select a photo to reorder or drag to swap.');
  hint.textContent=pictures.length?idle:L('最多选择 9 张照片。','Select up to 9 photos.');
  arrange.hidden=true;arrange.replaceChildren();
  function change(from,to){
   if(job.controller||from<0||from>=pictures.length||to>=pictures.length||from===to)return;
   for(const list of [pictures,source]){
    if(to<0)list.splice(from,1);
    else [list[to],list[from]]=[list[from],list[to]]
   }
   photos();
   const next=to<0?Math.min(from,pictures.length-1):to;
   pad.children[next]?.focus({preventScroll:true});
   pad.children[next]?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  const left=btn(arrange,L('← 前移','← Move'),()=>cursor>0&&change(cursor,cursor-1));
  const right=btn(arrange,L('后移 →','Move →'),()=>change(cursor,cursor+1));
  btn(arrange,L('移除','Remove'),()=>change(cursor,-1),'remove-shot');
  pictures.forEach((im,i)=>{
   const b=btn(pad,'',()=>{
    if(cursor>=0&&cursor!==i){change(cursor,i);return}
    cursor=cursor===i?-1:i;
    b.classList.toggle('picked',cursor>=0);b.setAttribute('aria-pressed',String(cursor>=0));
    arrange.hidden=cursor<0;left.disabled=i===0;right.disabled=i===pictures.length-1;
    hint.textContent=cursor<0?idle:L('点另一张互换位置，再点本张取消。','Select another to swap or tap again to cancel.')
   });
   b.draggable=true;
   b.ondragstart=e=>{drag=i;e.dataTransfer.setData('text/plain',String(i+1));e.dataTransfer.effectAllowed='move'};
   b.ondragover=e=>{if(drag>=0){e.preventDefault();b.classList.add('over')}};
   b.ondragleave=()=>b.classList.remove('over');
   b.ondragend=()=>{drag=-1;for(const item of pad.children)item.classList.remove('over')};
   b.ondrop=e=>{if(drag<0)return;e.preventDefault();b.classList.remove('over');change(drag,i);drag=-1};
   b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',L('调整第 ','Arrange ')+(i+1));b.append(im);el(b,'span',String(i+1));
  });
  if(!pictures.length){stage.hidden=true;return}
  if(story){film();return}
  stage.hidden=false;
  const layout=select(stage,L('拼图布局','Layout'),[['grid',L('智能网格','Grid')],['row',L('横向','Horizontal')],['strip',L('竖向','Vertical')]]);
  layout.value=['grid','row','strip'][mode];
  const settings=box(stage,'flex-tools'),gap=num(settings,L('间距','Gap'),8,0,36,1),color=field(settings,L('底色','Color'),'color','#ffffff');
  rememberControl(gap,'gap');rememberControl(color,'color');
   const holder=box(stage,'montage');let image;
  const draw=()=>{
   hideResult();if(!gap.checkValidity()||!gap.value){image=null;holder.replaceChildren();return}
   mode=layout.selectedIndex;image=M.grid(pictures,layout.value,val(gap),color.value);holder.replaceChildren(image);hideResult();
  };
  settings.onchange=layout.onchange=draw;draw();
  btn(stage,L('生成拼图','Create collage'),()=>{if(!image)throw Error('range');return run(()=>frameBlob(image))},'primary');
 }
 function film(){
  stage.hidden=false;stage.replaceChildren();
  const c=showCanvas(540,960);
  const text=field(stage,L('写一句话','Caption'),'text',artwork?dedication||L('与你，朝朝暮暮','You and me'):L('记忆里的光','Golden hour'));
  dedication='';
  const row=box(stage,'flex-tools');
  const style=select(row,L('风格','Style'),artwork?[['rose',L('玫瑰星尘','Rose')],['iris',L('星河','Galaxy')]]:[['night',L('夜色胶片','Midnight')],['pink',L('粉色来信','Blush')]]);
  const seconds=num(row,artwork?L('秒数','Seconds'):L('每张秒数','Seconds/photo'),artwork?4:2,1,8,.5);
  rememberControl(text,'caption');rememberControl(style,'style');rememberControl(seconds,'seconds');
  const paint=(c,t)=>artwork?M.heart(c.getContext('2d'),t,style.value,text.value):M.scene(c.getContext('2d'),pictures,t,style.value,text.value);
  const dur=()=>val(seconds)*(artwork?1:pictures.length);
  paint(c,artwork ? .13 : 0);
  stage.oninput=()=>{cancelAnimationFrame(previewFrame);paint(c,0);hideResult()};
  const row2=box(stage,'flex-tools');
  btn(row2,L('预览','Preview'),()=>{
   cancelAnimationFrame(previewFrame);const end=dur(),begin=performance.now();
   const step=now=>{const x=Math.min(1,(now-begin)/1000/end);paint(c,x);if(x<1&&live())previewFrame=requestAnimationFrame(step)};
   previewFrame=requestAnimationFrame(step);
  });
  btn(row2,L('静态图','Still image'),()=>run(()=>frameBlob(c)));
  const files=box(stage,'flex-tools');
  btn(files,L('生成短片','Create video'),()=>run(async(signal,progress)=>{
   cancelAnimationFrame(previewFrame);return M.record({c,dur:dur(),signal,progress,draw:p=>paint(c,p)});
  }),'primary');
  btn(files,'GIF',()=>run((signal,progress)=>{
   cancelAnimationFrame(previewFrame);const frame=M.canvas(270,480);
   return M.encodeGIF(frame,Math.min(10,dur()),x=>paint(frame,x),signal,progress);
  }));
  para(stage,L('竖屏无声短片 · GIF 最长 10 秒，长片会加快播放。','Silent vertical film. GIFs over 10 seconds are sped up.'));
 }
 let probe;
 onLeave(()=>probe?.abort());
 async function video(file,ticket){
  probe?.abort();
  const wait=probe=new AbortController(),candidate=URL.createObjectURL(file);
  const v=document.createElement(file.type.startsWith('audio/')?'audio':'video');
  v.playsInline=true;v.controls=true;v.preload='metadata';v.src=candidate;
  pick.setAttribute('aria-busy','true');
  try{
   await M.event(v,'loadedmetadata',wait.signal,()=>v.load());
   if(ticket!==rev||!live())return;
   if(!Number.isFinite(v.duration)||v.duration<.02||(!audio&&!v.videoWidth))throw Error('format');
   cleanup();hideResult();stage.replaceChildren(v);stage.hidden=false;
   source=[file];media=v;link=candidate;v.preload='auto';
   const msg=para(stage,'');
   const max=gif?10:audio?300:180;
   msg.textContent=v.duration.toFixed(2)+' s  ·  '+L('每段最长 ','Max clip ')+max+' s';
   const range=box(stage,'flex-tools'),start=num(range,L('开始（秒）','Start (s)'),0,0,v.duration,.01),end=num(range,L('结束（秒）','End (s)'),Math.floor(Math.min(max,v.duration)*100)/100,0,v.duration,.01);
   const timeline=box(stage,'trimTrack');range.before(timeline);
   const duration=Math.floor(v.duration*100)/100;
   const info=el(timeline,'output','','trimInfo');
   const track=box(timeline,'trimRail');
   const selected=box(track,'selection');
   const handles=[start,end].map((field,i)=>{
    const thumb=el(track,'input');
    thumb.type='range';thumb.step='.01';thumb.min=0;thumb.max=duration;
    thumb.setAttribute('aria-label',i?L('拖动终点','Trim end'):L('拖动起点','Trim start'));
    thumb.oninput=()=>{
     const t=i?Math.max(+thumb.value,+start.value+.02):Math.min(+thumb.value,+end.value-.02);
     field.value=Math.max(0,Math.min(duration,t)).toFixed(2);
     refreshCut()
    };
    thumb.onchange=()=>seekField(field);
    return thumb
   });
   function seekField(field){
    if(!Number.isFinite(field.valueAsNumber))return;
    v.pause();stop=false;
    v.currentTime=Math.min(v.duration,Math.max(0,field.valueAsNumber))
   }
   function refreshCut(){
    if(v!==media||!live())return;
    const length=end.valueAsNumber-start.valueAsNumber;
    const limit=reverse?.checked?8:max;
    const valid=Number.isFinite(length)&&length>.01&&length<=limit+.001&&start.valueAsNumber>=0&&end.valueAsNumber<=v.duration;
    const rate=Number(speed?.value||1);
    info.textContent=valid?L('选段 ','Selection ')+length.toFixed(2)+' s'+(rate===1?'':L('  ·  成片 ','  ·  Output ')+(length/rate).toFixed(2)+' s'):L('请调整起止时间，最长 '+limit+' 秒','Adjust the range. Maximum '+limit+' s');
    timeline.classList.toggle('invalid',!valid);
    for(const [i,f] of [start,end].entries()){
     f.setAttribute('aria-invalid',String(!valid));
     handles[i].value=f.value||0;
     handles[i].setAttribute('aria-valuetext',handles[i].value+' s')
    }
    const pct=handle=>100*handle.value/Math.max(.01,duration);
    selected.style.left=pct(handles[0])+'%';selected.style.right=(100-pct(handles[1]))+'%';
    handles[0].style.zIndex=pct(handles[1])>97?'3':'1';
    for(const control of stage.querySelectorAll('[data-needs-range]'))control.disabled=!valid;
    captions();hideResult()
   }
   const cues=box(stage,'flex-tools');
   for(const f of [start,end]){
    f.onchange=()=>seekField(f);
    btn(cues,f===start?L('设为起点','Set start'):L('设为终点','Set end'),()=>{
     f.value=(Math.floor(v.currentTime*100)/100).toFixed(2);refreshCut()
    })
   }
   const span=()=>{
    const d=val(end)-val(start);if(d<=.01||d>max+.001)throw Error('range');return d;
   };
   let stop=false;
   v.ontimeupdate=()=>{if(stop&&v.currentTime>=+end.value){v.pause();stop=false}};
   const play=btn(stage,L('试听 / 预览片段','Play selection'),async()=>{
    span();v.currentTime=val(start);stop=true;v.playbackRate=Number(speed?.value||1);
    v.muted=!!mute?.checked;await v.play()
   });
   play.dataset.needsRange='';
   const volume=audio?num(stage,L('音量（%）','Volume (%)'),100,0,200,1):null;
   const fade=audio?field(stage,L('淡入淡出','Fade in and out'),'checkbox'):null;
   const mute=clip?field(stage,L('移除原声','Mute original audio'),'checkbox'):null;
   const speed=clip?select(stage,L('播放速度','Speed'),[['1','1×'],['0.5','0.5×'],['1.5','1.5×'],['2','2×']]):null;
   const text=audio?null:field(stage,L('全程字幕（可选）','Caption (optional)'));
   const maxSide=clip?select(stage,L('最长边 · 压缩','Video resolution'),[['1280','1280 px'],['960','960 px'],['720','720 px'],['480','480 px']]):null;
   const reverse=clip?field(stage,L('无声倒放 · 最长 8 秒','Reverse without audio · up to 8 s'),'checkbox'):null;
   let wasMuted=false;
   if(reverse)reverse.onchange=()=>{
    if(reverse.checked)wasMuted=mute.checked;
    mute.disabled=reverse.checked;mute.checked=reverse.checked||wasMuted
   };
   const subs=el(stage,'details',null,'subtitles');el(subs,'summary',L('分段字幕','Timed captions'));
   para(subs,L('播放到相应位置暂停，添加字幕。每段持续到下一条，视频与 GIF 会嵌入字幕。','Pause at each cue. Each line runs until the next. Captions are burned into videos and GIFs.'));
   const line=field(subs,L('字幕内容','Line'));let cuesList=[];
   const rows=box(subs,'captions'),stamp=s=>new Date(Math.round(s*1000)).toISOString().slice(11,23).replace('.',',');
   const transcript=el(subs,'textarea');transcript.readOnly=true;transcript.rows=4;transcript.setAttribute('aria-label','SRT');
   function captions(rebuild=false){
    const from=+start.value,to=+end.value,rate=Number(speed?.value||1);
    const entries=[];
    for(let i=0;i<cuesList.length;i++){
     const x=cuesList[i],a=Math.max(from,x.time),b=Math.min(to,cuesList[i+1]?.time??to);
     if(!(a<b))continue;
     const [begin,finish]=reverse?.checked?[to-b,to-a]:[a-from,b-from];
     entries.push({begin:begin/rate,finish:finish/rate,line:x.line})
    }
    if(reverse?.checked)entries.reverse();
    transcript.value=entries.map((x,index)=>(index+1)+'\n'+stamp(x.begin)+' --> '+stamp(x.finish)+'\n'+x.line+'\n').join('\n');
    if(!rebuild)return;
    rows.replaceChildren();
    for(const x of cuesList){
     const row=box(rows,'logitem');el(row,'span',stamp(x.time)+' '+x.line);
     btn(row,L('移除','Remove'),()=>{cuesList=cuesList.filter(c=>c!==x);captions(true);hideResult()});
    }
   }
   btn(subs,L('在当前帧添加','Add at playhead'),()=>{
    if(!line.value.trim())throw Error('name');
    const time=Math.round(v.currentTime*1000)/1000;
    cuesList=cuesList.filter(x=>x.time!==time);
    cuesList.push({time,line:line.value.trim()});line.value='';cuesList.sort((a,b)=>a.time-b.time);captions(true);hideResult();
   });
   btn(subs,L('复制 SRT','Copy SRT'),async()=>{
    captions();if(!transcript.value)return note(L('当前选段内还没有字幕','No captions in this selection'));
    try{await navigator.clipboard.writeText(transcript.value);note(L('已复制','Copied'))}
    catch{transcript.select();note(L('请长按复制','Press and hold to copy'))}
   });
   stage.oninput=stage.onchange=e=>{
    if(e.target===line||handles.includes(e.target)||e.target===v)return;
    refreshCut()
   };
   const captionAt=time=>{let t=text?.value||'';for(const x of cuesList){if(x.time>time)break;t=x.line}return t};

   const dimensions=size=>{
    const scale=Math.min(1,size/Math.max(v.videoWidth,v.videoHeight));
    return M.canvas(Math.max(2,Math.round(v.videoWidth*scale/2)*2),Math.max(2,Math.round(v.videoHeight*scale/2)*2));
   };
   function draw(c,src){
    const g=c.getContext('2d');g.drawImage(src,0,0,c.width,c.height);
    M.caption(g,captionAt(src.currentTime),c.width,c.height*.87,c.width*.052);
   }
   if(clip)btn(stage,L('保存当前帧','Capture current frame'),()=>run(()=>{
    const c=dimensions(1920);draw(c,v);return frameBlob(c);
   }));
   const processButton=btn(stage,audio?L('提取音频','Extract audio'):gif?L('生成动图','Create GIF'):L('导出片段','Export clip'),()=>run(async(signal,progress)=>{
    const d=span();stop=false;v.pause();
    if(audio)return M.sound(file,val(start),val(end),val(volume)/100,fade.checked,signal,progress);
    const c=dimensions(gif||reverse.checked?420:Number(maxSide.value));
    if(gif)return M.encodeGIF(c,d,async p=>{await M.seek(v,val(start)+p*d,signal);draw(c,v)},signal,progress);
    if(reverse.checked){
     if(d>8)throw Error('range');
     const n=Math.max(2,Math.ceil(d*12)),frames=[];
     try{
      for(let i=0;i<n;i++){
       await M.seek(v,val(start)+i/n*d,signal);const still=M.canvas(c.width,c.height);
       draw(still,v);frames.push(still);progress(.5*(i+1)/n);
      }
      const ctx=c.getContext('2d');
      return await M.record({c,dur:d/Number(speed.value),signal,progress:x=>progress(.5+x*.5),
       draw:p=>ctx.drawImage(frames[n-1-Math.min(n-1,Math.floor(n*p))],0,0)});
     }finally{for(const f of frames)f.width=f.height=1}
    }
    const ac=mute.checked?null:M.audioContext();
    const src=document.createElement('video');src.playsInline=true;src.preload='auto';
    try{
     await M.event(src,'loadeddata',signal,()=>{src.src=link;src.load()});
     return await M.record({c,v:src,ac,draw:()=>draw(c,src),signal,progress,start:val(start),dur:d,mute:mute.checked,rate:Number(speed.value)});
    }finally{src.pause();src.removeAttribute('src');src.load();if(ac)ac.close().catch(()=>{})}
   }),'primary');
   processButton.dataset.needsRange='';refreshCut();
   para(stage,audio?L('支持的文件优先导出 WAV，其他格式尝试实时录制。','WAV when decodable, otherwise real-time audio recording.'):L('编码格式根据设备选择。请保持页面在前台。','Encoding depends on your device. Keep this page open.'));
  }catch(e){if(live()&&ticket===rev)throw e}
  finally{
   if(v!==media){v.removeAttribute('src');v.load();URL.revokeObjectURL(candidate)}
   if(ticket===rev)pick.removeAttribute('aria-busy')
  }
 }
 if(artwork){pick.hidden=true;film()}
 if(pending?.key===key){
  const rows=pending.selected;pending=null;
  const files=[];for(const item of rows)files.push(await P.blob(item));
  if(live())await acceptFiles(files);
 }
}
// The library is populated once per visit. Filtering never reopens the file database.
let mediaKind='all',libraryRows=null;
function clearFilters(){
 mediaKind='all';star=false;$('query').value=''
}
function paintLibrary(){
 if(tab!=='library'||!libraryRows)return;
 const grid=$('grid'),search=$('query'),favorite=$('fav');
 const query=search.value.trim().toLowerCase();
 const matches=libraryRows.filter(row=>(!star||row.fav)&&row.name.toLowerCase().includes(query));
 const list=matches.filter(row=>mediaKind==='all'||row.blob.type.startsWith(mediaKind+'/'));
 favorite.classList.toggle('on',star);favorite.textContent=star?'★':'☆';
 favorite.setAttribute('aria-pressed',String(star));
 favorite.setAttribute('aria-label',L('仅看星标','Favorites only'));
 search.setAttribute('aria-label',search.placeholder);
 let filters=$('libraryChips');
 if(!filters){
  filters=box($('library'),'mediaChips');filters.id='libraryChips';grid.before(filters)
 }
 const focused=document.activeElement?.dataset?.kind;
 filters.replaceChildren();
 for(const [kind,zh,eng] of [['all','全部','All'],['image','图片','Photos'],['video','视频','Video'],['audio','音频','Audio']]){
  const n=kind==='all'?matches.length:matches.filter(row=>row.blob.type.startsWith(kind+'/')).length;
  const pill=el(filters,'button',L(zh,eng)+' '+n);
  pill.type='button';pill.dataset.kind=kind; pill.setAttribute('aria-pressed',String(mediaKind===kind));
  pill.onclick=()=>{mediaKind=kind;paintLibrary()};
  if(focused===kind)pill.focus({preventScroll:true})
 }
 filters.hidden=!libraryRows.length;
 previewObserver?.disconnect();urls.forEach(u=>URL.revokeObjectURL(u));urls=[];grid.replaceChildren();
 if(!list.length){
  const empty=box(grid,'libraryBlank'),isEmpty=!libraryRows.length;
  el(empty,'div',null,'smallArt').innerHTML=art(isEmpty?'album':'studio');
  el(empty,'strong',isEmpty?L('从第一份素材开始','Start a collection'):L('没有符合条件的素材','No matching media'));
  para(empty,isEmpty?L('导入照片、视频或音频，在这里预览和标星。','Add photos, videos or audio to preview and favorite.'):L('可以清除关键词、类型和星标筛选。','Try clearing the search and filters.'));
  btn(empty,isEmpty?L('选择文件','Choose files'):L('清除筛选','Clear filters'),()=>{
   if(isEmpty)$('files').click();else{clearFilters();paintLibrary();search.focus()}
  },'primary');
  return
 }
 for(const item of list){
  const b=btn(grid,'',async()=>openFile(item),'mediaItem');
  b.title=item.name;
  const type=item.blob.type.split('/')[0];
  if(item.disk||item.vault)el(b,'i').innerHTML=art(type==='image'?'edit':type==='video'?'clip':'audio');
  else preview(item,b,true);
  el(b,'span',(item.fav?'★ ':'')+item.name);
  const size=item.blob.size;
  el(b,'small',({video:L('视频','Video'),audio:L('音频','Audio'),image:L('图片','Photo')})[type]+' · '+(size<1048576?Math.ceil(size/1024)+' KB':(size/1048576).toFixed(1)+' MB'))
 }
}
function showLibrary(rows){
 if(!rows)previewObserver?.disconnect();
 libraryRows=rows;
 if(rows)paintLibrary()
}
function filterLibrary(){if(libraryRows)paintLibrary();else render()}
window.shwannLog=Pocket.log;
window.shwannDesk={lang:en,editItem,showLibrary,filterLibrary,clearFilters,route,setup,label,open,get current(){return current},get editing(){return editing()},allowed:k=>['clip','gif','audio','collage','story','album','glow','love','history','admin','profile','studio'].includes(k)};
setup();
})();
