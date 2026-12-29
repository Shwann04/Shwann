(()=>{
'use strict';
/* PLATFORM */
/* READ ACCESS */
/* LIVE CATALOG */
let currentRelease=readCatalog(/* RELEASES */{}),files=currentRelease.files;
const $=id=>document.getElementById(id);
const userAgent=navigator.userAgent||'';
const external=/MicroMessenger|\bQQ\/|QQTheme|QQConnect|Weibo|Instagram|FBAN/i.test(userAgent);
const device=detectPlatform(navigator);
const oldRoute=/^#(start|edit|library|more|studio|profile|books|saved|me|create)$/.test(location.hash);
if(oldRoute||((navigator.standalone||matchMedia('(display-mode: standalone)').matches)&&!location.hash)){
 location.replace('/app'+(oldRoute?location.hash:''));return;
}
// The primary cover is embedded. Fall back to the original folder for older browsers.
const artwork=$('heroArt');
function legacyCover(){
 if($('heroWebp'))$('heroWebp').remove();
 $('heroPicture').classList.add('legacy');
}
if(artwork){
 artwork.addEventListener('error',legacyCover,{once:true});
 if(artwork.complete&&artwork.naturalWidth===0)legacyCover();
}
let en=false;
try{en=localStorage.getItem('shwann-mobile-lang')==='en'}catch{}
const t=(zh,english)=>en?english:zh;
const names={windows:'Windows',android:'Android',mac:'Mac',ios:'iPhone / iPad'};
const ext={windows:'EXE',mac:'DMG',android:'APK'};
const isFile=k=>Object.prototype.hasOwnProperty.call(files,k);
const panel=$('panel');
const url=location.origin+'/';
$('address').value=url;
const labels=Array.from(document.querySelectorAll('[data-en]'),el=>[el,el.textContent]);
const getName=k=>k==='harmony'?t('打开鸿蒙工作台','Open web studio'):k==='ios'?t('添加到主屏幕','Add to Home Screen'):isFile(k)?t('下载 '+names[k]+' 版','Download for '+names[k]):t('选择设备','Choose device');
function sizeText(file){return file.size>=1048576?(file.size/1048576).toFixed(1)+' MB':Math.ceil(file.size/1024)+' KB'}
function translate(){
 document.documentElement.lang=t('zh-CN','en');
 if(artwork)artwork.alt=t('紫色文件夹里装着一本书、日落视频、海浪照片和一支创作笔','A book, sunset video, beach print and stylus inside a lilac folder');
 const version=currentRelease.version;
 document.title=t('Shwann 小帅子 '+version+' · 影视、阅读与 AI 创作','Shwann '+version+' · Media, books and AI Studio');
 $('heroVersion').textContent='Shwann '+version;
 const from=currentRelease.source==='github'?t('GitHub 正式版','GitHub release'):currentRelease.source==='cached'?t('上次同步版本','Last synced release'):t('内置备用版本','Bundled fallback');
 $('releaseLabel').textContent=from+' · v'+version;
 for(const meta of document.querySelectorAll('meta[property="og:title"],meta[property="og:image:alt"]')){
  meta.content=meta.content.replace(/\d+\.\d+(?:\.\d+){0,2}/,version);
 }
 for(const key of ['windows','android','mac','offline']){
  const a=$('gh-'+key),f=files[key];
  if(a&&catalogMeta?.content){
   a.hidden=!f;
   if(f){a.href=f.url;a.title=f.name+' · '+sizeText(f)}
   else a.removeAttribute('href');
  }
  const info=$('size-'+key);
  if(info)info.textContent=f?sizeText(f):t('暂不可用','Unavailable');
 }
 for(const b of document.querySelectorAll('[data-device]')){
  if(!ext[b.dataset.device])continue;
  b.disabled=!files[b.dataset.device];
  b.setAttribute('aria-disabled',String(b.disabled));
 }
 for(const [el,zh] of labels)el.textContent=t(zh,el.dataset.en);
 const androidLink=t('/android','/android?lang=en');
 for(const a of document.querySelectorAll('[data-device="android"]'))a.href=files.android?androidLink:'#downloads';
 if(device==='android')$('get').href=files.android?androidLink:'#downloads';
 if(device==='harmony')$('get').href='/app#studio';
 $('ctaText').textContent=external?t('在浏览器打开','Open in browser'):getName(device);
 $('auto').textContent=external?t('微信 / QQ 等内置浏览器','In-app browser'):device==='harmony'?t('HarmonyOS · 在浏览器菜单中添加到桌面','HarmonyOS · Add this page to your home screen'):isFile(device)?'v'+version+'  ·  '+ext[device]+'  ·  '+sizeText(files[device]):device==='ios'?'Safari  ·  '+t('网页应用','Web app'):t('适用于手机和电脑','Mobile and desktop');
}
$('lang').onclick=()=>{en=!en;translate();try{localStorage.setItem('shwann-mobile-lang',t('zh','en'))}catch{}};
translate();
watchCatalog(currentRelease,data=>{currentRelease=data;files=data.files;translate()});
$('inapp').hidden=!external;
const nav=$('nav'),menu=$('menu');
function toggle(open){
 menu.setAttribute('aria-expanded',String(open));nav.classList.toggle('expanded',open);
}
menu.onclick=()=>toggle(menu.getAttribute('aria-expanded')!=='true');
document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('expanded')){toggle(false);menu.focus()}});
const anchors=Array.from(nav.querySelectorAll('a'));
function active(){
 const current=anchors.filter(a=>$(a.hash.slice(1)).getBoundingClientRect().top<=window.innerHeight*.33).pop()||anchors[0];
 for(const a of anchors)if(a===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
}
window.addEventListener('scroll',active,{passive:true});active();
let hideTimer;
function toast(text){
 clearTimeout(hideTimer);$('toast').hidden=false;$('toast').textContent=text;hideTimer=setTimeout(()=>$('toast').hidden=true,2600);
}
let seq=0,controller,current;
function cancel(){
 seq++;if(controller)controller.abort();controller=null;$('verify').disabled=false;$('code').value='';
}
function exit(){cancel();if(panel.close)panel.close();else panel.removeAttribute('open')}
$('close').onclick=exit;
panel.addEventListener('cancel',cancel);
panel.onclick=e=>{if(e.target!==panel)return;const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)exit()};
function pane(title,desc,withQR=false){
 cancel();$('status').textContent='';$('join').hidden=$('retry').hidden=true;$('qr').hidden=!withQR;
 $('title').textContent=title;$('guide').textContent=desc;
 if(!panel.open){if(panel.showModal)panel.showModal();else panel.setAttribute('open','')}
}
function qr(openBrowser){
 const browser=device==='ios'?'Safari':t('手机系统浏览器','your system browser');
 const heading=openBrowser?t('用系统浏览器打开','Open in your browser'):t('手机扫码安装','Scan to install');
 const details=openBrowser?t('请点右上角菜单，选择「在浏览器打开」，或复制下方网址，粘贴到 '+browser+' 的地址栏。','Use the top-right menu to open in '+browser+', or copy the URL below into its address bar.'):t('用手机系统相机扫码。安卓请在浏览器下载安装包，iPhone 请在 Safari 内添加到主屏幕。','Use the phone camera. Download the APK on Android or use Add to Home Screen in Safari on iPhone.');
 pane(heading,details,true);
}
document.querySelectorAll('[data-copy]').forEach(button=>button.onclick=async()=>{
 try{
  await navigator.clipboard.writeText(url);
  const msg=t('网址已复制，请粘贴到系统浏览器','URL copied. Paste it in your browser.');
  if(panel.open)$('status').textContent=msg;else toast(msg);
 }catch{
  if(!panel.open)qr(true);
  $('address').focus();$('address').select();$('address').setSelectionRange(0,url.length);
  $('status').textContent=t('长按上方网址，选择复制。','Select and copy the URL above.');
 }
});
$('scan').onclick=()=>qr(false);
function guide(k){
 if(k==='android')return t('支持 Android 10 及以上版本。下载完成后，在浏览器「下载」中打开 APK，按系统提示安装。','Android 10 or later. Open the APK in Downloads and follow the system installer.');
 if(k==='mac')return t('适用于 macOS 11 及以上。打开 DMG，将 Shwann 拖入「应用程序」。测试版未经 Apple 公证，如被拦截请使用网页版。','macOS 11 or later. Open the DMG and drag Shwann to Applications. This beta is not notarized. Use the web app if blocked.');
 return t('适用于 Windows 10 / 11 x64。打开 EXE 可选择安装位置。安装包未签名，请核对来源并在工作台校验文件。','Windows 10 / 11 x64. Run the EXE to choose an install folder. This installer is unsigned. Verify the source and file first.');
}
function ios(){
 pane(t('添加到 iPhone 或 iPad','Add to iPhone or iPad'),t('在 Safari 打开本站，轻点「分享」，选择「添加到主屏幕」。若出现「作为网页 App 打开」，请开启后点「添加」。从新图标启动，再输入好友邀请码。无需电脑或额外应用。','Open this site in Safari. Tap Share, then Add to Home Screen. If offered, turn on Open as Web App and tap Add. Launch from the new icon and enter your invitation there. No computer needed.'),device!=='ios'||!/Safari/i.test(userAgent)||/CriOS|FxiOS|EdgiOS/.test(userAgent));
}
async function request(action,code){
 const abort=new AbortController();controller=abort;
 const stop=setTimeout(()=>abort.abort(),10000);
 try{
  const res=await fetch('/api/'+action,{cache:'no-store',credentials:'same-origin',redirect:'error',signal:abort.signal,...(code?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})}:{})});
  const data=await res.json();
  if(!res.ok)throw Error(data.error);
  if(data.paused)throw Error('paused');
  return data;
 }finally{clearTimeout(stop);if(controller===abort)controller=null}
}
async function download(k,code){
 if(!isFile(k)||external)return;
 const ticket=++seq;
 $('verify').disabled=true;$('retry').hidden=true;
 $('status').textContent=code?t('正在验证…','Verifying…'):t('正在检查下载权限…','Checking access…');
 try{
  if(code){await request('invite',code);if(seq!==ticket)return;$('code').value=''}
  const auth=await readAccess(()=>seq===ticket,()=>{$('status').textContent=t('连接较慢，正在重试…','Retrying the connection…')});
  if(seq!==ticket)return;
  if(auth.paused)throw Error('paused');
  if(!auth.allowed){
   if(code)throw Error('cookie');
   $('status').textContent='';$('join').hidden=false;$('code').focus();return;
  }
  $('join').hidden=true;
  $('status').textContent=t('已发起下载，请查看浏览器下载列表。','Download requested. Check your downloads.');
  $('retry').hidden=false;
  location.assign('/download/'+k);
 }catch(e){
  if(seq!==ticket)return;
  const msg={timeout:t('连接超时，请切换网络后重试。','Connection timed out. Change networks and retry.'),unexpected:t('验证服务返回了其他页面，请检查网络或换系统浏览器。','Unexpected response. Check your network or try a different browser.'),refused:t('无法访问验证服务，请用系统浏览器打开。','Access denied. Use your system browser.'),unavailable:t('云端服务暂时不可用，请稍后重试。','Service unavailable. Please try again later.'),incorrect:t('邀请码不正确，请核对后重试。','Check your invitation and retry.'),cookie:t('浏览器未保留验证信息。请在允许本站 Cookie 的浏览器打开。','Use a browser that allows site cookies.'),paused:t('云端服务已暂停，请稍后再试。','Downloads are paused.'),wait:t('请求过于频繁，请稍后再试。','Too many requests. Please wait and retry.')};
  $('status').textContent=msg[e.message]||t('暂时无法连接服务，请检查网络后重试。','Cannot connect. Check your connection and retry.');
  $('retry').hidden=!$('join').hidden;
  if(e.message==='incorrect')$('code').select();
  if(e.message==='paused'){$('join').hidden=true;$('retry').hidden=false}
 }finally{if(seq===ticket)$('verify').disabled=false}
}
function choose(k){
 if(external){qr(true);return}
 if(k==='android'){location.assign(t('/android','/android?lang=en'));return}
 if(k==='harmony'){location.assign('/app#studio');return}
 if(k==='ios'){ios();return}
 if(!isFile(k)){location.hash='downloads';return}
 current=k;pane(getName(k),guide(k));download(k);
}
$('join').onsubmit=e=>{e.preventDefault();if(!$('verify').disabled&&$('code').value.trim())download(current,$('code').value.trim())};
$('retry').onclick=()=>choose(current);
if(!['android','harmony'].includes(device)||external)$('get').onclick=e=>{e.preventDefault();choose(device)};
for(const btn of document.querySelectorAll('[data-device]')){
 if(btn.dataset.device===device)btn.classList.add('matched');
 if(btn.dataset.device!=='android'||external)btn.onclick=e=>{e.preventDefault();choose(btn.dataset.device)};
}
if(location.hash==='#phone')qr(external);
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});
})();

if('serviceWorker' in navigator){
 const refresh=()=>navigator.serviceWorker.getRegistration().then(r=>r?.update()).catch(()=>{});
 window.addEventListener('pageshow',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
}
