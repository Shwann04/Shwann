'use strict';
const $=id=>document.getElementById(id);
const words={
 hero:['把喜欢的，留在手边。','Keep your favorites close.'],desc:['抖音、小红书、快手 · 无需 API Key','Douyin, Xiaohongshu & Kuaishou · No API key'],placeholder:['粘贴分享文案，支持多个链接','Paste one or more public share links'],clear:['清空','Clear'],parse:['解析链接 ↗','Parse links ↗'],quick:['从这里开始','Start here'],tour:['新手指引','Quick tour'],intro:['粘贴链接预览作品，或用下方工具处理手机里的照片。','Paste a link to preview a post, or edit a photo from your phone.'],tools:['本机工具','On-device tools'],convert:['图片转换','Convert photo'],import:['导入素材','Import'],library:['素材库','Library'],privacy:['图片仅在本机处理。','Photos stay on this device.'],select:['选择照片','Select a photo'],format:['导出格式','Format'],width:['最长边','Longest side'],quality:['画质','Quality'],rotate:['旋转 90°','Rotate 90°'],flip:['水平翻转','Flip'],save:['放进素材库','Save to library'],export:['导出图片','Export photo'],local:['仅保存在此设备。卸载或清理网站数据前，请先导出原件。','Saved on this device only. Export originals before removing the app or clearing site data.'],search:['搜索素材名称','Search by filename'],install:['安装与使用','Install & use'],android:['下载 APK，用安卓系统安装器打开。','Download the APK and open it with Android’s installer.'],apk:['下载安卓安装包','Download APK'],apple:['用 Safari 打开手机入口，点「分享」→「添加到主屏幕」，开启「作为网页 App 打开」后添加。局域网版需保持电脑端的手机入口开启，并连接相同 Wi-Fi。','Open the mobile link in Safari. Tap Share → Add to Home Screen → Open as Web App. For a local connection, keep the PC portal running on the same Wi-Fi.'],usage:['新手指引','Quick tour'],guide:['1　复制公开分享文案，粘贴到工作台并点「解析链接」。\n2　在图片页调整尺寸、旋转和画质，导出或存入素材库。\n3　打开素材即可预览、收藏、导出和删除。手机与电脑独立存储。','1　Paste a public share link on Home and tap Parse links.\n2　Resize, rotate and export photos in Photos.\n3　Preview, favorite, export or delete items in Library. Phone and PC storage are separate.'],remove:['卸载','Remove'],uninstall:['安卓长按图标选择「卸载」。iPhone 长按主屏幕图标，选择「删除 App」或「删除书签」。','On Android, hold the icon and tap Uninstall. On iPhone, hold the icon and choose Delete App or Delete Bookmark.'],home:['工作台','Home'],image:['图片','Photos'],more:['帮助','Help'],error:['操作未完成，请检查文件和可用空间。','Could not finish. Check the file and free storage.'],invalid:['请粘贴有效的公开作品链接。','Paste a valid public post link.'],fail:['未取得公开作品。请确认链接有效、网络可用或电脑入口仍开启。','No public post found. Check the link, network and PC connection if applicable.'],down:['下载','Download'],open:['打开原链接','Original post'],pick:['请先选择一张照片。','Select an image first.'],done:['已保存','Saved'],none:['还没有匹配的素材。','No matching items yet.'],delete:['删除','Delete'],confirm:['确定从本机素材库删除？','Remove from this library?'],downloaded:['已提交保存，请查看系统下载。','Save requested. Check Downloads.'],tooBig:['每个文件最大 80 MB。','Up to 80 MB per file.'],size:['限制图片尺寸至 2560 像素以内。','Output is limited to 2560 pixels.'],favorite:['收藏','Favorite'],unfav:['取消收藏','Unfavorite'],unsupported:['当前浏览器不支持此格式，请改用 JPEG 或 PNG。','Format unavailable. Choose JPEG or PNG.'],retry:['重新连接','Reconnect'],step:['知道了','Got it'],again:['再次查看','View again']};
let en=localStorage.getItem('shwann-mobile-lang')==='en',dark=localStorage.getItem('shwann-mobile-tone')==='night',tab='start',timer,star=false,photo=null,rotation=0,flipped=false,urls=[],currentFile;
const t=key=>words[key]?.[+en]||key;
const guard=fn=>async(...a)=>{try{await fn(...a)}catch(e){note(e?.message===t('unsupported')?e.message:t('error'))}};
function note(s){const n=$('toast');n.textContent=s;n.hidden=false;clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,3600)}
function locale(){
  document.documentElement.lang=en?'en':'zh-CN';$('language').textContent=en?'中':'EN';document.documentElement.classList.toggle('dark',dark);$('theme').textContent=dark?'☀':'☾';
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
  document.querySelectorAll('[data-ph]').forEach(el=>el.placeholder=t(el.dataset.ph));
  if(tab==='library')render();
}
$('language').onclick=()=>{en=!en;localStorage.setItem('shwann-mobile-lang',en?'en':'zh');locale()};
$('theme').onclick=()=>{dark=!dark;localStorage.setItem('shwann-mobile-tone',dark?'night':'light');locale()};
function go(key){
  if($('detail').open)$('detail').close();
  document.querySelectorAll('video,audio').forEach(el=>el.pause());
  document.querySelectorAll('main>section').forEach(el=>el.hidden=el.id!==key);
  document.querySelectorAll('footer button').forEach(el=>el.classList.toggle('on',el.dataset.tab===key));tab=key;
  if(tab==='library')render();
  window.scrollTo(0,0);
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>go(b.dataset.tab));
$('help').onclick=()=>go('more');$('getapk').hidden=!!window.Mobile || !!document.querySelector('meta[name=standalone-web]');
function node(tag,text,parent,key){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(key)el.dataset.t=key;parent.append(el);return el}
function button(key,action,container){const el=node('button',t(key),container,key);el.onclick=guard(action);return el}
function modal(){const c=$('content');c.replaceChildren();$('detail').showModal();return c}
$('dismiss').onclick=()=>$('detail').close();
$('detail').onclose=()=>{$('content').replaceChildren();if(currentFile){URL.revokeObjectURL(currentFile);currentFile=''}};
$('tips').onclick=()=>{const c=modal();node('h2',t('usage'),c);node('p',t('guide'),c);button('step',()=>$('detail').close(),c).className='primary';localStorage.setItem('seen-tips','1');$('tips').dataset.t='again';locale()};
if(localStorage.getItem('seen-tips'))$('tips').dataset.t='again';
function download(url,name,container,original=false){
  const link=node('a',t(original?'open':'down'),container,original?'open':'down');link.href=url;link.target='_blank';link.rel='noreferrer noopener';
  if(!original){
    if(url.startsWith('media/')){
      link.href=url+'?download';link.target='_self';link.download='';
    }else link.download=name;
    if(window.Mobile)link.onclick=e=>{e.preventDefault();note(t(window.Mobile.download(url,name)?'downloaded':'fail'))};
  }
  return link;
}
function card(data,url){
  const c=node('article',null,$('results'));c.className='card';node('b',data.title||data.platform,c);
  const safe=u=>typeof u==='string'&&(/^https:\/\//.test(u)||/^media\/[a-zA-Z0-9_-]+$/.test(u));
  if(safe(data.video_url)){
    const v=node('video',null,c);v.controls=true;v.preload='none';v.playsInline=true;v.src=data.video_url;if(safe(data.cover_url))v.poster=data.cover_url;
  }
  const imgs=(data.image_list||[]).filter(safe);
  if(imgs.length){
    const g=node('div',null,c);g.className='pictures';imgs.forEach((u,i)=>{
       const a=download(u,'Shwann-'+(i+1)+'.jpg',g);delete a.dataset.t;a.textContent='';const img=node('img',null,a);img.loading='lazy';img.src=u;img.alt=String(i+1);
    });
  }
  const row=node('div',null,c);row.className='row';download(url,'',row,true);
  if(safe(data.video_url))download(data.video_url,'Shwann-'+Date.now()+'.mp4',row).className='primary';
}
let batch=0;
$('links').onreset=()=>{batch++;$('results').replaceChildren();$('parse').disabled=false;$('parse').textContent=t('parse')};
$('links').onsubmit=guard(async e=>{
  e.preventDefault();const items=splitLinks($('share').value),n=++batch;
  if(!items.length)return note(t('invalid'));
  $('results').replaceChildren();$('parse').disabled=true;
  try{for(const [i,url] of items.entries()){
    if(batch!==n)return;
    $('parse').textContent=(i+1)+' / '+items.length;
    try{const result=await parseMobile(url);if(!result)throw Error();if(batch===n)card(result,url)}
    catch(_){if(batch===n){const c=node('div',null,$('results'));c.className='card';node('p',t('fail'),c,'fail');download(url,'',c,true)}}
  }}finally{if(n===batch){$('parse').disabled=false;$('parse').textContent=t('parse')}}
});
function paint(){
  if(!photo)return;
  const canvas=$('preview'),s=Math.min(1,Number($('pixels').value)/Math.max(photo.width,photo.height)),swap=rotation%180!==0;
  const w=Math.max(1,Math.round(photo.width*s)),h=Math.max(1,Math.round(photo.height*s));
  canvas.width=swap?h:w;canvas.height=swap?w:h;canvas.hidden=false;
  const ctx=canvas.getContext('2d');if($('format').value==='JPEG'){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)}
  ctx.translate(canvas.width/2,canvas.height/2);ctx.scale(flipped?-1:1,1);ctx.rotate(rotation*Math.PI/180);ctx.drawImage(photo,-w/2,-h/2,w,h);
  $('meta').textContent=canvas.width+' × '+canvas.height+' px';
}
$('source').onchange=guard(async e=>{const f=e.target.files[0];if(!f)return;const img=new Image(),url=URL.createObjectURL(f);try{img.src=url;await img.decode();photo=img;rotation=0;flipped=false;paint()}finally{URL.revokeObjectURL(url);e.target.value=''}});
$('pixels').onchange=$('format').onchange=paint;
$('quality').oninput=e=>$('qval').textContent=e.target.value+'%';
$('rotate').onclick=()=>{rotation=(rotation+90)%360;paint()};$('flip').onclick=()=>{flipped=!flipped;paint()};
function readB64(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(blob)})}
async function exportFile(blob,name){
  if(window.Mobile){
    window.Mobile.begin(name,blob.type);
    try{for(let i=0;i<blob.size;i+=196608)window.Mobile.chunk(await readB64(blob.slice(i,i+196608)));
    if(!window.Mobile.finish())throw Error();note(t('done'))}catch(err){window.Mobile.abort();throw err}
  }else{
    const f=new File([blob],name,{type:blob.type});
    if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch(e){if(e.name!=='AbortError')throw e}return}
    const link=document.createElement('a');link.href=URL.createObjectURL(blob);if(url.startsWith('media/')){
      link.href=url+'?download';link.target='_self';link.download='';
    }else link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),45000);
  }
}
async function output(keep){
  if(!photo)return note(t('pick'));
  const fmt=$('format').value.toLowerCase(),mime='image/'+fmt,blob=await new Promise(resolve=>$('preview').toBlob(resolve,mime,Number($('quality').value)/100));
  if(!blob||blob.type!==mime)throw Error(t('unsupported'));
  const name='Shwann-'+Date.now()+'.'+(fmt==='jpeg'?'jpg':fmt);
  if(keep){await storeFile(blob,name);note(t('done'))}else await exportFile(blob,name);
}
$('export').onclick=guard(()=>output(false));$('keep').onclick=guard(()=>output(true));
function database(){return new Promise((resolve,reject)=>{const r=indexedDB.open('shwann-mobile',1);r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id',autoIncrement:true});r.onsuccess=()=>resolve(r.result);r.onerror=reject})}
async function db(method,...args){
 const d=await database();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('files',method==='getAll'?'readonly':'readwrite'),r=tx.objectStore('files')[method](...args);tx.oncomplete=()=>resolve(r.result);tx.onabort=tx.onerror=reject})}finally{d.close()}
}
async function storeFile(file,name){if(file.size>80*1024**2)throw Error();return db('add',{name,blob:file,fav:false})}
$('add').onclick=$('add2').onclick=()=>$('files').click();
$('files').onchange=guard(async e=>{
 const files=[...e.target.files];e.target.value='';let count=0;
 for(const f of files){if(f.size<=80*1024**2 && /^(image|audio|video)\//.test(f.type)){await storeFile(f,f.name);count++}}
 go('library');note(t('done')+' '+count+'/'+files.length+(count!==files.length?' · '+t('tooBig'):''));
});
function preview(item,host,small=false){
 let type=item.blob.type.split('/')[0];if(small&&type==='audio'){node('i','♫',host);return}
 const el=node(type==='image'?'img':type,null,host),url=URL.createObjectURL(item.blob);el.src=url;if(type==='video'||type==='audio'){el.controls=!small;el.playsInline=true;el.preload='metadata'}
 if(small)urls.push(url);else currentFile=url;
}
async function openFile(item){
 const c=modal();node('h2',item.name,c);preview(item,c);node('p',(item.blob.size/1048576).toFixed(2)+' MB',c);
 button(item.fav?'unfav':'favorite',async()=>{item.fav=!item.fav;await db('put',item);$('detail').close();render()},c);
 button('down',()=>exportFile(item.blob,item.name),c);
 button('delete',async()=>{if(confirm(t('confirm'))){await db('delete',item.id);$('detail').close();render()}},c);
}
let gen=0;
const render=guard(async()=>{
 const n=++gen,list=(await db('getAll')).reverse().filter(f=>(!star||f.fav)&&f.name.toLowerCase().includes($('query').value.toLowerCase()));
 if(n!==gen)return;
 urls.forEach(u=>URL.revokeObjectURL(u));urls=[];$('grid').replaceChildren();if(!list.length)node('p',t('none'),$('grid'));
 list.forEach(item=>{const b=node('button',null,$('grid'));preview(item,b,true);node('span',(item.fav?'★ ':'')+item.name,b);b.onclick=()=>openFile(item)});
});
$('query').oninput=render;$('fav').onclick=()=>{star=!star;$('fav').classList.toggle('on',star);render()};
window.mobileBack=()=>{if($('detail').open){$('detail').close();return true}if(tab!=='start'){go('start');return true}return false};
locale();go('start');
if(!window.Mobile && location.protocol==='https:' && 'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
