'use strict';
const $=id=>document.getElementById(id);
const words={harmonyGuide:['请在华为浏览器打开工作台，在菜单中将网页添加到桌面。APK 仅适用于兼容安卓应用的设备。','Open the workspace in Huawei Browser and add it to the home screen from the menu. APK requires Android compatibility.'],productHome:['产品首页','Product home'],
 clear:['清空','Clear'],tour:['新手指引','Quick tour'],convert:['图片转换','Convert photo'],import:['导入素材','Import'],library:['素材库','Library'],privacy:['图片仅在本机处理。','Photos stay on this device.'],select:['选择照片','Select a photo'],format:['导出格式','Format'],width:['最长边','Longest side'],quality:['画质','Quality'],rotate:['旋转 90°','Rotate 90°'],flip:['水平翻转','Flip'],save:['放进素材库','Save to library'],export:['导出图片','Export photo'],local:['仅保存在此设备。卸载或清理网站数据前，请先导出原件。','Saved on this device only. Export originals before removing the app or clearing site data.'],search:['搜索素材名称','Search by filename'],install:['安装与使用','Install & use'],usage:['新手指引','Quick tour'],remove:['卸载','Remove'],home:['工作台','Home'],image:['图片','Photos'],more:['帮助','Help'],error:['操作未完成，请检查文件和可用空间。','Could not finish. Check the file and free storage.'],invalid:['请粘贴有效的公开作品链接。','Paste a valid public post link.'],down:['下载','Download'],open:['打开原链接','Original post'],pick:['请先选择一张照片。','Select an image first.'],done:['已保存','Saved'],none:['还没有匹配的素材。','No matching items yet.'],delete:['删除','Delete'],confirm:['确定从本机素材库删除？','Remove from this library?'],tooBig:['每个文件最大 80 MB。','Up to 80 MB per file.'],favorite:['收藏','Favorite'],unfav:['取消收藏','Unfavorite'],unsupported:['当前浏览器不支持此格式，请改用 JPEG 或 PNG。','Format unavailable. Choose JPEG or PNG.'],step:['知道了','Got it'],};

Object.assign(words,{
 hero:['把喜欢的，留在手边。','Keep what inspires you.'],desc:['从一条分享链接开始，收藏你的灵感。','Turn shared links into your own collection.'],
 placeholder:['粘贴抖音、小红书或快手分享文案，支持多条链接','Paste one or more Douyin, Xiaohongshu or Kuaishou links'],link:['链接解析','Share links'],paste:['粘贴','Paste'],parse:['解析链接','Parse links'],
 dy:['抖音','Douyin'],red:['小红书','Xiaohongshu'],ks:['快手','Kuaishou'],get:['安装应用','Install'],send:['分享应用','Share'],tools:['常用工具','Tools'],
 resize:['修改尺寸和格式','Resize and convert'],addSub:['照片、视频和音频','Photos, video and audio'],libSub:['查看收藏和本地文件','Saved files and favorites'],
 pair:['电脑和手机共用一个网址','One link for every device'],pairText:['扫码打开，或把安装链接分享给朋友。','Scan the code or share the install link with friends.'],
 notice:['仅处理有权保存的公开作品。本机导入的素材不会上传。','Only save content you have permission to use. Imported files stay on this device.'],
 privacyTitle:['数据与网络','Data and network'],details:['仅在解析或下载时把作品链接发送至云端，由云端访问原平台。抖音和快手的下载地址会在服务器内存中短暂复用，最长 90 秒。预览和下载可直接连接原平台，连接失败时可由云端中转下载。无需 API Key。素材库仅保存在当前浏览器或应用内，建议先安装再导入。\n\n链接失效、平台验证或地区限制可能导致解析失败。小于 80 MB 的支持格式可尝试在线保存，其他文件请用原平台允许的方式保存。','Only share links are sent to the cloud for lookup and download. Douyin and Kuaishou media addresses may be reused in server memory for up to 90 seconds. Previews and downloads can load directly from the source, with cloud fallback for failed connections. No API key is needed. Install before importing files. The library is specific to this browser or app.\n\nPlatform restrictions, verification or expired links may affect results. Online saves support compatible files up to 80 MB.'],
 installTitle:['安装 Shwann','Install Shwann'],thisDevice:['当前设备','This device'],chooseDevice:['选择你的设备','Choose your device'],viewing:['安装指引','Setup guide'],
 appType:['云端版 2.4.2','Cloud 2.4.2'],webInstall:['浏览器会安装网页应用，无需另下安装包。','Your browser installs the web app. No separate installer is needed.'],
 installHere:['在本机安装','Install here'],deviceGuide:['选择平台查看安装步骤','Select a platform for instructions'],
 winEdge:['用 Edge 打开网址，点地址栏的安装图标。也可在菜单中选择「更多工具」「应用」「将此站点安装为应用」。','Open in Edge and select the install icon in the address bar. Or open More tools, then Apps, then Install this site as an app.'],
 desktopChrome:['用 Chrome 打开网址，在菜单中选择「投放、保存和分享」，再选「将网页安装为应用」。','In Chrome, open Cast, save, and share in the menu and choose Install page as app.'],
 macSafari:['在 macOS 14 或更高版本中，用 Safari 打开网址，选择「文件」里的「添加到程序坞」，点「添加」。','On macOS 14 or later, open in Safari. Choose File, then Add to Dock, then Add.'],
 androidChrome:['用 Chrome 打开网址，点右上角菜单，选择「安装应用」或「添加到主屏幕」，按提示确认。','Open the link in Chrome. In the menu, choose Install app or Add to Home screen and confirm.'],
 iosSafari:['用 Safari 打开网址，点「分享」，选择「添加到主屏幕」。如有「作为网页 App 打开」选项，请开启后点「添加」。','Open in Safari. Tap Share, then Add to Home Screen. Enable Open as Web App if available, then tap Add.'],
 guide:['1　粘贴一条或多条公开作品链接，点「解析链接」。\n2　视频点「下载」，图集点所需照片。预览打开后也可用系统分享菜单保存。\n3　在「图片」里旋转或转换格式，导出或存入本机素材库。','1  Paste public links and select Parse links.\n2  Tap Download for a video or choose an image in a gallery. Use the system share menu to save previews.\n3  Rotate and convert photos, then export or save them locally.'],
 uninstall:['卸载前请导出重要素材。手机上可长按主屏幕图标移除。在 Edge 或 Chrome 中通过应用管理卸载。在 Mac 上可将 Safari 添加的网页 App 从「应用程序」移到废纸篓。清理网站数据也可能清空素材库。','Export important files first. On mobile, hold the Home Screen icon to remove the app. For Edge and Chrome, use the browser’s app manager. On Mac, move a Safari web app from Applications to the Trash. Clearing site data may erase your library.'],
 fail:['暂未取得公开作品。请检查网络、作品权限或重新复制完整链接。','Could not load the post. Check your connection and copy a fresh, public link.'],
 copied:['安装链接已复制','Link copied'],copy:['复制链接','Copy link'],ready:['已在应用模式中运行','Running as an app'],waiting:['请求较多，请稍后重试。','Too many requests. Try again shortly.'],failedPaste:['请长按输入框粘贴，或使用 Ctrl + V。','Press and hold to paste, or use Ctrl + V.'],
 outside:['请先用系统浏览器打开此页。','Open this page in your system browser first.'],offline:['当前离线，可继续处理图片和本机素材。','Offline. Photos and saved files remain available.'],
 direct:['打开媒体','View media'],manual:['无法直接保存，请使用原平台提供的保存功能。','Cannot save this file directly. Use the original platform’s save controls.'],limit:['每次最多提交 10 条链接。','Paste up to 10 links at a time.'],
 limited:['平台限制了此链接的访问。请在原平台查看作品。','This link is restricted. Open it on the original platform.'],missing:['分享页未提供可下载的文件。可以打开原作品，按平台提示保存，再导入素材库。','No downloadable file was available. Open the original, save it if permitted, then import it here.'],
 redBlocked:['小红书暂时没有向云端提供这条笔记。请打开原链接，按平台提示保存，再导入素材库。','Xiaohongshu did not make this note available to the cloud service. Open the original post and import the file after saving it.'],
 timeout:['响应时间过长，请重试或打开原链接。','The request timed out. Try again or open the original post.'],retry:['重试下载','Retry download'],
 processing:['正在准备文件…','Preparing file…'],installed:['安装完成，可从主屏幕打开。','Installed. Open from your home screen.'],saveNow:['保存到手机','Save file'],
 chooseFile:['文件已就绪，请选择保存位置。','Your file is ready. Choose where to save it.'],useBrowser:['在微信或其他应用内打开时，请通过菜单选择「在浏览器打开」。','In an in-app browser, choose Open in browser from its menu.']
});
Object.assign(words,{advanced:['裁剪、调色与增强','Crop and adjust'],cropWidth:['裁剪宽度','Crop width'],cropHeight:['裁剪高度','Crop height'],filters:['效果','Effect'],natural:['原色','Original'],gray:['灰度','Grayscale'],pop:['鲜明','Vivid'],solid:['去除左上角同色背景 · PNG','Remove top-left color · PNG'],light:['亮度','Brightness'],contrast:['对比度','Contrast'],vflip:['垂直翻转','Flip vertically'],scaleUp:['允许放大至 2 倍（受最长边限制）','Allow 2× scale within size limit'],resetPhoto:['重置编辑','Reset edits']});
const icons={
 moon:'M21 14a9 9 0 1 1-11-11 7.5 7.5 0 0 0 11 11z',sun:'M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
 clipboard:'M16 5h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m0-2h8v4H8zm1 9h6m-6 4h4',
 image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM4 17l5-5 4 4 3-3 5 5M14 8a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
 folder:'M2 7V6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Zm0 3h20',
 help:'M2.5 12a9.5 9.5 0 1 0 19 0 9.5 9.5 0 1 0-19 0m7-3a2.5 2.5 0 1 1 4.5 1.5c-.7 1-2 1.3-2 3m0 3v.2',
 share:'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm2.5-4.5 7-4m-7 7 7 4',
 import:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM8 12h8m-4-4v8',
 link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
 install:'M9 3H6Q4 3 4 5V19Q4 21 6 21H15Q17 21 17 19V16M9 18H12M17 4V12M13 8H21',
 ks:'M4 10h16v11H4zM5 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0m8 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0M9 13h6v5H9Z'
};
function icon(key){return '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)));
const prefs=(()=>{try{const p=window.localStorage;p.getItem('shwann');return p}catch{return {getItem:()=>null,setItem:()=>{}}}})();
let en=prefs.getItem('shwann-mobile-lang')==='en',dark=prefs.getItem('shwann-mobile-tone')==='night',tab='start',timer,star=false,photo=null,rotation=0,flipped=false,urls=[],currentFile;
const t=key=>words[key]?.[+en]||key;
const guard=fn=>async(...a)=>{try{await fn(...a)}catch(e){note(e?.message===t('unsupported')?e.message:t('error'))}};
function note(s){const n=$('toast');n.textContent=s;n.hidden=false;clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,3700)}
function locale(){
 document.documentElement.lang=en?'en':'zh-CN';$('language').textContent=en?'中':'EN';document.documentElement.classList.toggle('dark',dark);$('theme').innerHTML=icon(dark?'sun':'moon');
 $('theme').ariaLabel=en?'Change theme':'切换主题';$('dismiss').ariaLabel=en?'Close':'关闭';$('share').ariaLabel=t('link');
 document.querySelector('meta[name="theme-color"]').content=dark?'#171625':'#f6f6fc';
 document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));document.querySelectorAll('[data-ph]').forEach(el=>el.placeholder=t(el.dataset.ph));
 updateInstallHelp();window.localizeGate?.();
 if(tab==='library')render();
 if(window.shwannDesk){
  const d=window.shwannDesk;
  if(d.lang!==en){d.setup();d.lang=en;if(d.current)d.route(d.current)}
 }
}
$('language').onclick=()=>{en=!en;locale();prefs.setItem('shwann-mobile-lang',en?'en':'zh')};
$('theme').onclick=()=>{dark=!dark;locale();prefs.setItem('shwann-mobile-tone',dark?'night':'light')};
function go(key){
 const tool=key.replace(/^studio-/,'');
 const studio=window.shwannDesk?.allowed(tool);
 if(studio)key=tool==='profile'?'profile':'studio';
 else if(!['start','library','edit','more'].includes(key))key='start';
 if($('detail').open)$('detail').close();
 document.querySelectorAll('video,audio').forEach(el=>el.pause());
 document.querySelectorAll('main>section').forEach(el=>el.hidden=el.id!==(studio?'studio':key));
 document.querySelectorAll('footer button').forEach(el=>{el.classList.toggle('on',el.dataset.tab===key);el.setAttribute('aria-current',el.dataset.tab===key?'page':'false')});tab=key;
 window.shwannDesk?.route(studio?tool:'');
 if(tab==='library')render();else{urls.forEach(u=>URL.revokeObjectURL(u));urls=[];$('grid').replaceChildren()}
 window.scrollTo(0,0);
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(b.dataset.tab===tab)go(tab);else location.hash=b.dataset.tab});
window.addEventListener('hashchange',()=>go(location.hash.slice(1)));
function node(tag,text,parent,key){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(key)el.dataset.t=key;parent.append(el);return el}
function button(key,action,container){const el=node('button',t(key),container,key);el.onclick=guard(action);return el}
function modal(){const c=$('content');c.replaceChildren();$('detail').showModal();return c}
$('dismiss').onclick=()=>$('detail').close();
$('detail').onclose=()=>{$('content').replaceChildren();if(currentFile){URL.revokeObjectURL(currentFile);currentFile=''}};
$('tips').onclick=()=>{const c=modal();node('h2',t('usage'),c);node('p',t('guide'),c);node('p',t('notice'),c);button('step',()=>$('detail').close(),c).className='primary'};
const appUrl=location.origin+'/';
function detectPlatform(nav){
 // Safari on iPad can report a desktop Mac platform.
 const ua=nav.userAgent||'',device=(nav.userAgentData&&nav.userAgentData.platform)||nav.platform||'';
 if(/OpenHarmony|HarmonyOS(?:\s*Next|\s*[\/; ]?\s*(?:[5-9]|\d\d)\b)|\bEMA-AL00U\b/i.test(ua+' '+device)||(/HarmonyOS/i.test(ua+' '+device)&&!/Android/i.test(ua)))return 'harmony';
 if(/iPhone|iPad|iPod/i.test(ua)||/iOS|iPadOS/i.test(device))return 'ios';
 if(/Android/i.test(ua+' '+device))return 'android';
 if(/Mac/i.test(device+' '+ua)&&nav.maxTouchPoints>1)return 'ios';
 if(/Windows|Win32|Win64/i.test(ua+' '+device))return 'windows';
 if(/Macintosh|Mac OS X|MacIntel|macOS/i.test(ua+' '+device))return 'mac';
 return '';
}
const os=detectPlatform(navigator);
const devices={windows:'Windows',mac:'Mac',android:'Android',ios:'iPhone / iPad',harmony:'HarmonyOS'};
function instructions(key,ua){
 const edge=['Edge','winEdge'],chrome=['Chrome','desktopChrome'];
 if(key==='windows')return /Chrome\//.test(ua)&&!/Edg\//.test(ua)?[chrome,edge]:[edge,chrome];
 if(key==='mac')return /Chrome\//.test(ua)?[chrome,['Safari','macSafari']]:[['Safari','macSafari'],chrome];
 if(key==='android')return [['Chrome','androidChrome']];
 if(key==='harmony')return [['HarmonyOS','harmonyGuide']];
 if(key==='ios')return [['Safari','iosSafari']];
 return [];
}
const standalone=()=>navigator.standalone||matchMedia('(display-mode: standalone)').matches;
const inApp=/MicroMessenger|\bQQ\/|QQTheme|QQConnect|Weibo|FBAN|Instagram/i.test(navigator.userAgent);
/* DOWNLOAD UI */
function updateInstallHelp(){
 deviceOffer();
 const name=$('deviceName'),help=$('deviceText');
 if(!name||!help)return;
 name.textContent=os?t('thisDevice')+' · '+devices[os]:t('chooseDevice');
 help.textContent=inApp?t('useBrowser'):packages[os]?t(os+'Guide'):standalone()?t('ready'):os?t(instructions(os,navigator.userAgent)[0][1]):t('deviceGuide');
 $('helpInstall').textContent=t('otherBuild');
}
let promptInstall;
function syncInstall(){
 const b=$('installHere');
 if(b)b.hidden=!promptInstall||standalone()||inApp||Boolean(os&&b.dataset.platform!==os);
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptInstall=e;syncInstall()});
window.addEventListener('appinstalled',()=>{
 promptInstall=null;document.body.classList.add('standalone');
 if($('installHere')&&$('detail').open)$('detail').close();
 updateInstallHelp();note(t('installed'));
});
async function requestInstall(){
 const pending=promptInstall;
 if(!pending||standalone())return;
 promptInstall=null;syncInstall();
 try{
  await pending.prompt();
  const choice=await pending.userChoice;
  if(choice.outcome==='accepted'&&$('installHere')&&$('detail').open)$('detail').close();
 }catch{/* The platform instructions stay available if the native prompt expires. */}
}
function install(){
 const c=modal();
 const box=node('section',null,c);box.className='install-guide';
 const tag=node('small',t('appType'),box);tag.className='version';
 node('h2',t('installTitle'),box);
 const caption=node('p',null,box);
 caption.className='detected';
 const choose=node('div',null,box);choose.className='device-options';choose.setAttribute('role','group');choose.setAttribute('aria-label',t('deviceGuide'));
 const panel=node('div',null,box);panel.className='device-steps';panel.setAttribute('aria-live','polite');
 const warning=node('p',t('useBrowser'),box);warning.className='in-app';
 const actions=node('div',null,box);actions.className='row';
 const start=button('installHere',requestInstall,actions);start.id='installHere';start.className='primary';
 const cp=button('copy',async()=>{try{await navigator.clipboard.writeText(appUrl);cp.textContent=t('copied')}catch{expose(box)}},actions);
 cp.className='copy-install';
 function show(key){
  caption.textContent=key?(key===os?t('thisDevice'):t('viewing'))+' · '+devices[key]:t('chooseDevice');
  start.dataset.platform=key;syncInstall();
  warning.hidden=!inApp||(key!==os&&Boolean(os));
  for(const b of choose.children)b.setAttribute('aria-pressed',String(b.dataset.platform===key));
  panel.replaceChildren();
  if(!key){node('p',t('deviceGuide'),panel);return}
  const guide=guideFor(key,panel);
  for(const [browser,word] of instructions(key,key===os?navigator.userAgent:'')){
   const row=node('div',null,guide);
   node('b',browser,row);node('p',t(word),row);
  }
 }
 for(const [key,label] of Object.entries(devices)){
  const b=node('button',label,choose);b.type='button';b.dataset.platform=key;
  b.onclick=()=>show(key);
 }
 show(os);
 node('p',t('webInstall'),box).className='install-note';
}
function expose(c){let a=$('copyarea');if(!a){a=node('input',null,c);a.id='copyarea';a.readOnly=true;a.value=appUrl}a.select()}
$('install').onclick=$('helpInstall').onclick=install;
$('send').onclick=guard(async()=>{
 try{if(navigator.share){await navigator.share({title:'Shwann 小帅子 2.4.2',url:appUrl});return}}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(appUrl);note(t('copied'))}catch{const c=modal();node('h2',t('send'),c);expose(c)}
});
$('paste').onclick=async()=>{try{const value=await navigator.clipboard.readText();if(!value)throw Error();$('share').value=value.slice(0,12000);$('clear').hidden=false;$('share').focus()}catch{$('share').focus();note(t('failedPaste'))}};
$('share').oninput=()=>$('clear').hidden=!$('share').value;
function downloadBlob(blob,name){
 const anchor=document.createElement('a');anchor.href=URL.createObjectURL(blob);anchor.download=name;document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(anchor.href),60000)
}
async function action(path,data,signal){
 const resp=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal,cache:'no-store',credentials:'same-origin'});
 if(!resp.ok){
   const code=(await resp.json().catch(()=>({}))).error;
   if(code==='invite'||code==='paused'){window.refreshAccess?.();throw Error(code)}
   if(resp.status===429||code==='platform_429')throw Error('wait');
   if(code==='platform_restricted')throw Error('redBlocked');
   if(['network','platform_502','platform_503','platform_504'].includes(code))throw Error('timeout');
   if(['restricted','platform_401','platform_403'].includes(code))throw Error('private');
   if(['missing','no_data','short_page','format'].includes(code))throw Error('absent');
   throw Error('unavailable');
 }return resp;
}
function directMedia(raw){
 try{
   const u=new URL(raw);
   return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&(u.hostname==='v5-dy-ov-experiment.zjcdn.com'||/\.(?:douyinvod|douyinpic|kwimgs|yximgs)\.com$/i.test(u.hostname));
 }catch{return false}
}
async function fetchResult(path,data,parent,mediaUrl){
 const ctrl=new AbortController(),cancel=()=>ctrl.abort();
 if(parent?.aborted)cancel();
 parent?.addEventListener('abort',cancel,{once:true});
 let timer;
 const reset=ms=>{clearTimeout(timer);timer=setTimeout(cancel,ms)};
 try{
   reset(mediaUrl?4800:path==='download'?41000:25500);
   const response=mediaUrl?await fetch(mediaUrl,{mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:ctrl.signal}):await action(path,data,ctrl.signal);
   if(mediaUrl){
     if(response.status===429)throw Error('wait');
     if([401,403].includes(response.status))throw Error('private');
     const mime=response.headers.get('Content-Type')?.toLowerCase().split(';')[0];
     if(response.status!==200||!mime?.startsWith(data.index<0?'video/':'image/')||!(/^(?:video\/(?:mp4|webm|quicktime)|image\/(?:jpeg|png|webp|avif|gif|heic))$/).test(mime)){
       ctrl.abort();throw Error('timeout');
     }
   }
   if(path==='parse')return await response.json();
   const max=80*1024**2,expected=Number(response.headers.get('Content-Length'));
   if(expected>max)throw Error('size');
   reset(23000);
   if(!response.body?.getReader)return await response.blob();
   const reader=response.body.getReader(),parts=[];
   let bytes=0;
   try{
     for(;;){
       const {done,value}=await reader.read();
       if(done)break;
       bytes+=value.byteLength;
       if(bytes>max)throw Error('size');
       parts.push(value);
       reset(23000);
     }
   }finally{reader.cancel().catch(()=>{})}
   if(!bytes||(expected&&bytes!==expected))throw Error('timeout');
   return new Blob(parts,{type:response.headers.get('Content-Type')||'application/octet-stream'});
 }catch(e){
   if(ctrl.signal.aborted||e.name==='TypeError')throw Error('timeout');
   throw e;
 }finally{clearTimeout(timer);parent?.removeEventListener('abort',cancel)}
}
function external(host,url,key){
 const a=node('a',t(key),host,key);a.href=url;a.rel='noopener noreferrer';a.target='_blank';return a;
}
async function getFile(url,index,raw,signal){
 if(directMedia(raw)){
   try{return await fetchResult('download',{url,index},signal,raw)}
   catch(e){if(signal?.aborted||e.message!=='timeout')throw e}
 }
 return fetchResult('download',{url,index},signal);
}
function saveButton(host,url,index,raw,preferred=raw){
 const btn=button('down',async()=>{
   if(!navigator.onLine)return note(t('offline'));
   if(window.permitMedia&&!await window.permitMedia(directMedia(preferred)))return;
   btn.disabled=true;btn.setAttribute('aria-busy','true');note(t('processing'));
   try{
     const active=batch;
     const blob=await getFile(url,index,preferred,cancel?.signal);
     if(active!==batch||!btn.isConnected)return;
     if(!blob.size||blob.size>80*1024**2)throw Error();
     const filename='Shwann-'+Date.now()+'.'+(blob.type.split('/')[1]?.replace('jpeg','jpg')||'bin');
     $('toast').hidden=true;
     if(navigator.maxTouchPoints>0){
       const c=modal();node('h2',t('saveNow'),c);node('p',t('chooseFile'),c);
       button('saveNow',()=>exportFile(blob,filename),c).className='primary';
     }else downloadBlob(blob,filename);
   }catch(e){
     if(!btn.isConnected)return;
     $('toast').hidden=true;const c=modal();
     node('p',t(({wait:'waiting',timeout:'timeout',redBlocked:'redBlocked',private:'limited'})[e.message]||'manual'),c);
     if(e.message==='timeout')button('retry',()=>{$('detail').close();btn.click()},c).className='primary';
     const row=node('div',null,c);row.className='row';external(row,url,'open');external(row,raw,'direct');
   }finally{btn.disabled=false;btn.removeAttribute('aria-busy')}
 },host);
 if(index>=0){delete btn.dataset.t;btn.textContent='';btn.ariaLabel=t('down')+' '+(index+1);const img=node('img',null,btn);img.loading='lazy';img.alt=String(index+1);img.src=raw;btn.insertAdjacentHTML('beforeend',icon('install'))}
 return btn;
}
function card(data,url){
 const marked=/\/playwm(?:\/|\?|$)|[?&](?:watermark|wm)=1(?:&|$)/i.test(data.video_url||'');
 window.shwannLog?.('parse',!!(data.video_url||data.image_list?.length));
 const c=node('article',null,$('results'));c.className='card';node('b',data.title||data.platform,c);
 if(marked)node('p',document.documentElement.lang==='en'?'Only a potentially watermarked version is available. Check before saving.':'平台仅提供可能含标识的版本，请预览后决定是否保存。',c);
 if(data.video_url){const v=node('video',null,c);v.controls=true;v.playsInline=true;v.preload='none';v.src=data.direct_video||data.video_url;if(data.cover_url)v.poster=data.cover_url}
 if(data.image_list?.length){const g=node('div',null,c);g.className='pictures';data.image_list.forEach((u,i)=>saveButton(g,url,i,u,data.direct_images?.[i]||u))}
 const row=node('div',null,c);row.className='row';external(row,url,'open');
 if(data.video_url)saveButton(row,url,-1,data.video_url,data.direct_video||data.video_url).className='primary';
}
let batch=0,cancel;
$('links').onreset=()=>{batch++;cancel?.abort();$('results').replaceChildren();$('clear').hidden=true;$('parse').disabled=false;$('parse').textContent=t('parse')};
$('links').onsubmit=guard(async e=>{
 e.preventDefault();if(window.allowCloud&&!await window.allowCloud())return;if(!navigator.onLine)return note(t('offline'));const items=splitLinks($('share').value);
 if(!items.length)return note(t('invalid'));if(items.length>10)return note(t('limit'));
 const n=++batch;cancel?.abort();cancel=new AbortController();
 $('results').replaceChildren();$('parse').disabled=true;
 try{for(const [i,url] of items.entries()){
  if(batch!==n)return;
  $('parse').textContent=(i+1)+' / '+items.length;
  try{const result=await fetchResult('parse',{url},cancel.signal);if(batch===n)card(result,url)}
  catch(e){
   if(batch!==n||['invite','paused'].includes(e.message))return;
   window.shwannLog?.('parse',false);const c=node('div',null,$('results'));c.className='card';
   const host=new URL(url).hostname;
   const source=/(?:^|\.)(?:ies)?douyin\.com$/.test(host)?'dy':/(?:^|\.)(?:xiaohongshu|xhslink|rednote)\.com$/.test(host)?'red':'ks';
   node('b',t(source),c,source);
   const message=source==='red'&&['absent','private','redBlocked'].includes(e.message)?'redBlocked':({wait:'waiting',private:'limited',absent:'missing',timeout:'timeout'})[e.message]||'fail';
   node('p',t(message),c,message);
   const row=node('div',null,c);row.className='row';
   external(row,url,'open').className='primary';button('import',()=>$('files').click(),row);
  }
 }}finally{if(n===batch){$('parse').disabled=false;$('parse').textContent=t('parse')}}
});
window.addEventListener('offline',()=>note(t('offline')));
document.addEventListener('DOMContentLoaded',()=>{
 document.body.classList.toggle('standalone',!!standalone());locale();go(location.hash.slice(1));
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});
});
