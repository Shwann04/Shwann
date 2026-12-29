'use strict';
(()=>{
/* READ ACCESS */
Object.assign(words,{
 androidFallback:['打开安卓下载页','Open Android downloads'],
 retryAccess:['连接较慢，正在重试…','Retrying the connection…'],
 accessTimeout:['连接超时。请切换 Wi-Fi 或移动数据，再点“重新检查”。','The connection timed out. Change networks and check again.'],
 accessWait:['请求过于频繁，请稍后再试。','Too many requests. Please try again later.'],
 accessBusy:['云端服务暂时不可用，请稍后重试。','The service is temporarily unavailable. Please try again soon.'],
 accessUnexpected:['收到的页面不是验证结果。请检查网络登录页，或在系统浏览器中重新打开官网。','The response was not an access check. Check for a network sign-in page or reopen the site in your browser.'],
 accessRefused:['浏览器未能访问验证服务，请在系统浏览器中直接打开官网。','Access to the service was denied. Reopen the site in your system browser.'],
 accessNetwork:['未能连接验证服务。请切换网络后重试，仍可使用创作工坊和素材库。','Cannot reach the service. Change networks and try again. Local tools remain available.'],
 gateTitle:['输入好友邀请码','Enter your invitation code'],
 gateIntro:['验证后可用在线 AI、解析公开链接、下载安装包。同一浏览器记住 30 天。','Verify once to use online AI, parse public links and download installers. This browser remembers access for 30 days.'],
 reveal:['显示','Show'],mask:['隐藏','Hide'],unlock:['验证并使用','Continue'],
 accessTitle:['访问与安全','Access and security'],control:['站主管理','Owner console'],
 policy:['隐私政策','Privacy'],terms:['使用协议','Terms'],verify:['校验安装包','Verify installer'],
 inviteStatus:['仅限受邀访问','Invitation required'],permitted:['已验证 · 云端服务可用','Verified · Cloud services available'],
 publicStatus:['云端服务可用','Cloud services available'],checking:['正在确认访问状态…','Checking access…'],
 pausedStatus:['站主已暂停云端服务','Cloud services paused'],offlineStatus:['暂时无法连接云端','Cloud unavailable'],
 localOnly:['解析和安装包下载暂不可用。仍可使用创作工坊和素材库。','Parsing and downloads are unavailable. You can still use the studio and your local library.'],
 forget:['退出此设备','Forget this device'],recheck:['重新检查','Check again'],
 wrongCode:['邀请码无效或已更换，请向分享人确认。','Invalid or replaced code. Contact the person who invited you.'],
 networkFail:['无法验证，请稍后重试。','Could not verify. Please try again.'],
 cookieBlocked:['请允许此站点保存 Cookie 后重试。','Please allow cookies for this site and try again.'],
 saveTip:['选择已下载的文件，在本机比对 SHA-256。文件不会上传。','Select the downloaded file to compare its SHA-256 locally. Nothing is uploaded.'],
 chooseInstaller:['选择文件校验','Choose file to verify'],matching:['文件与本次发布版本一致。','File matches this release.'],
 differs:['文件与本次发布版本不符。请勿运行，请从本站重新下载。','File does not match this release. Do not run it. Download a fresh copy here.'],
 checkFail:['此设备无法完成校验，请使用系统工具比对 SHA-256。','Verification failed. Compare SHA-256 with your system tools.'],
 reading:['正在本机校验…','Checking locally…'],again:['已过期，请重新验证。','Access expired. Verify again.'],
 toGet:['验证后将下载','After verification, download'],cancelGet:['取消下载','Cancel download'],
 helpGate:['邀请码保护在线 AI 入口、云端解析和安装包下载。已安装的独立版仍可自行运行。本机素材不会自动同步。','Access controls apply to online AI, cloud parsing and package downloads. Installed apps work independently. Local libraries do not sync automatically.']
});
const legal={
 privacy:[
 ['手机创作与本机账号','Studio and profiles'],
 ['离线工具在设备上运行。本机账户名以明文保存，密码用于加密私人素材、相册及个人记录，无法找回。本机首个注册者可查看最近 200 条操作的时间、类别和结果。游客数据不加密。主动打开 CleverUtils 后，文件由你在第三方网站另行选择。','Offline tools run locally. Profile names are stored in plain text. Passwords protect private files, albums and history and cannot be recovered. The first local account can see up to 200 action times, types and outcomes. Guest data is unencrypted. Files for CleverUtils are selected separately on that external site.'],
 ['访问与授权','Access'],
 ['验证时向本站提交邀请码。服务端只保存校验摘要，浏览器使用安全 Cookie 记住授权 30 天。可在帮助页退出。本站按网络地址生成每日变化的限流标识，应用统计不保存原始 IP、邀请码、作品链接或文案。托管和网络服务商可能依据各自政策处理访问数据。','Verification sends your code to this site. Only a verifier is stored. A secure cookie remembers access for 30 days. Sign out from Help. A rotating network identifier is used to limit traffic. App statistics exclude raw IP addresses, codes, post links and pasted text. Hosting and network providers may process traffic under their own policies.'],
 ['在线 AI 创作','Online AI Studio'],
 ['每次确认后，设备直连 Hugging Face Spaces，向确认页所列的模型运营方发送提示词及参数，或去除原始元数据的缩小图片及描述指令。对方可见网络地址，可能保存请求或生成文件。持有文件链接的人可能访问结果。不要提交隐私信息。本站不转存输入或结果。本地仅保留最近 30 条结果和相关提示词，导出备份会包含这些记录。','After confirmation your device contacts the named Hugging Face Space directly. The operator receives your IP and prompt with parameters or a resized image and instruction. Requests and output files may be retained and accessible by link. Avoid sensitive material. Shwann does not relay the content. The last 30 results and prompts are saved on this device and included in backups.'],
 ['链接与文件','Links and files'],
 ['点击解析后，本站会收到从文案提取的完整链接及查询参数，并请求原平台。预览和下载可能直接连接媒体平台。抖音和快手的媒体地址在服务内存中最多复用 90 秒。请勿提交私密链接或含登录凭据的内容。','Parsing sends extracted links and query parameters to the server and requests source pages. Previews and downloads may contact the platform directly. Douyin and Kuaishou media URLs can be reused for up to 90 seconds in memory. Do not submit private links or login credentials.'],
 ['保存与清理','Storage and deletion'],
 ['网页版素材、图片编辑和安装包校验在设备上处理。清理站点数据可能丢失素材，请先导出。访问量、失败和限流次数按小时汇总，保留近 7 天。限流窗口最长 10 分钟。授权和过期记录在后续访问时清理。联系给你发送邀请的站主可反馈隐私问题。','Web imports, edits and installer verification run locally. Export your files before clearing site data. Hourly traffic and error totals are kept for up to seven days. Rate windows last up to ten minutes. Expired records are removed on subsequent activity. Contact the site owner for privacy questions.']
 ],
 terms:[
 ['受邀使用','Invitations'],
 ['邀请码供获邀者使用，请勿公开传播、转售或自动化批量请求。站主可以限制访问、更新邀请码或暂停服务。独立版下载到设备后不受站点开关控制。','Keep invitations private. No resale or automated bulk requests. The owner may restrict access, replace invitations or pause service. Installed standalone apps operate separately.'],
 ['作品与权限','Content and permissions'],
 ['仅处理本人拥有或获得授权的公开作品。请遵守原平台规则并尊重版权和隐私，不得规避访问限制或传播他人私密内容。原平台可以变更或限制访问，解析结果无法保证。','Use only public material you own or are authorized to save. Respect copyright, privacy and platform rules. Do not circumvent restrictions or share private content. Availability depends on the source platform.'],
 ['下载前请核对','Before installing'],
 ['仅从本站下载并比对摘要。校验只能发现文件差异。Windows 包没有发布者签名，Mac 测试版未经 Apple 公证。不要关闭系统保护。独立版和网页版分开存放素材，升级、卸载和清理之前请先备份。','Verify installers from this site. A matching checksum only confirms file integrity. The Windows installer lacks a publisher signature and the Mac test build is not notarized. Keep system protections enabled. Back up files before upgrading, removing apps or clearing data.']
 ]
};
let expanded=false,preparing=false;
// Links can be staged on the device before access. Only submit requests cloud authorization.
window.prepareShare=()=>{preparing=true;paintGate()};
window.dismissShare=()=>{preparing=false;paintGate()};
let state='checking',pending='',seq=0,reasonKey='accessNetwork';
const titleKey=()=>({checking:'checking',paused:'pausedStatus',offline:'offlineStatus',locked:'inviteStatus',member:'permitted',open:'publicStatus'})[state];
const enabled=()=>state==='member'||state==='open';
function paintGate(){
 $('accessLine').dataset.mode=state;
 $('accessLabel').textContent=t(titleKey());
 const locked=state==='locked';
 const visible=locked&&(expanded||!!pending);
 $('join').hidden=!visible;
 $('localFirst').hidden=!locked;
 $('openInvite').setAttribute('aria-expanded',String(visible));
 $('openInvite').textContent=visible?(en?'Collapse':'收起'):(en?'Unlock cloud':'解锁云端解析');
 $('localHint').textContent=en?'Offline tools and reading need no code.':'剪辑和阅读可直接使用';
 $('accessLabel').textContent=locked?(en?'Invite required for cloud tools':'云端功能需要邀请码'):t(titleKey());
 $('links').hidden=!enabled()&&!preparing;
 $('cloudOff').hidden=$('recheck').hidden=!['paused','offline'].includes(state);
 $('getAndroid').hidden=state!=='offline'||(os!=='android'&&os!=='');
 $('getAndroid').href=en?'/android?lang=en':'/android';
 $('reason').textContent=t(state==='offline'?reasonKey:'localOnly');$('recheck').textContent=t('recheck');
 $('securityInfo').textContent=t(titleKey())+'\n'+t('helpGate');$('forget').hidden=state!=='member';
 $('cancelGet').hidden=!pending;
 $('inviteCode').ariaLabel=t('gateTitle');$('reveal').textContent=t($('inviteCode').type==='password'?'reveal':'mask');
 $('join').querySelector('[data-t="gateIntro"]').textContent=t('gateIntro')+(pending?' '+t('toGet')+' '+format[pending]:'');
 if(!enabled()&&state!=='checking'&&$('results').childElementCount){
  const staged=$('share').value;
  $('links').reset();
  if(state==='offline'){$('share').value=staged;preparing=!!staged;$('links').hidden=!preparing}
 }
 shareForm.paint();
}
async function requestGate(route,data){
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),9000);
 try{
  const resp=await fetch('/api/'+route,{credentials:'same-origin',cache:'no-store',signal:ctrl.signal,redirect:'error',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  const result=await resp.json();
  if(!resp.ok)throw Error(result.error);
  return result;
 }finally{clearTimeout(timeout)}
}
async function refresh(){
 const ticket=++seq;
 if(state==='offline')$('accessLabel').textContent=t('checking');
 try{
  const current=await readAccess(()=>ticket===seq,()=>{$('accessLabel').textContent=t('retryAccess')});
  if(ticket!==seq)return enabled();
  state=current.paused?'paused':!current.allowed?'locked':current.locked?'member':'open';
 }catch(e){
  if(ticket!==seq)return enabled();
  state='offline';
  reasonKey=({timeout:'accessTimeout',wait:'accessWait',refused:'accessRefused',unexpected:'accessUnexpected',unavailable:'accessBusy'})[e.message]||'accessNetwork';
 }
 paintGate();return enabled();
}
window.refreshAccess=refresh;
window.permitMedia=async direct=>{
 if(!direct)return window.allowCloud();
 try{await requestGate('permit',{});return true}
 catch(e){if(e.message==='wait')note(t('waiting'));else if(!await refresh())showGate();else note(t('networkFail'));return false}
};
window.localizeGate=paintGate;
let returnToAI=false;
window.allowStudioAI=async()=>{
 if(await refresh())return 'ok';
 if(state!=='locked')return state;
 pending='';returnToAI=true;location.hash='start';showGate();return 'invite'
};
window.allowCloud=async()=>{if(await refresh())return true;showGate();return false};
$('openInvite').onclick=()=>{
 expanded=$('join').hidden;
 if(!expanded)pending='';
 paintGate();if(expanded)$('inviteCode').focus({preventScroll:true})
};
function showGate(){
 expanded=true;paintGate();
 if($('detail').open)$('detail').close();
 if(tab!=='start')location.hash='start';
 requestAnimationFrame(()=>{$('workarea').scrollIntoView({block:'center'});if(state==='locked')$('inviteCode').focus({preventScroll:true})});
}
document.addEventListener('click',async event=>{
 const a=event.target.closest('a[data-installer]');
 if(!a)return;
 const k=a.dataset.installer;
 if(inApp){event.preventDefault();location.assign('/#phone');return}
 if(k==='android')return; // Native link works even while the status check is offline.
 event.preventDefault();
 if(!Object.prototype.hasOwnProperty.call(packages,k))return;
 if(await refresh()){location.assign('/download/'+k);return}
 pending=state==='locked'?k:'';paintGate();showGate();
});
$('join').onsubmit=async e=>{
 e.preventDefault();
 if($('unlock').disabled)return;
 $('unlock').disabled=true;$('gateError').hidden=true;
 try{
  await requestGate('invite',{code:$('inviteCode').value});
  $('inviteCode').value='';$('inviteCode').type='password';
  if(!await refresh()){if(state==='locked')throw Error('cookie');return}
  if(!$('share').value)note(t('permitted'));
  const k=pending;pending='';expanded=false;if(k)location.assign('/download/'+k);
  else if(returnToAI&&location.hash==='#start')location.hash='ai';
  returnToAI=false;
 }catch(e){
  if(e.message==='paused')await refresh();
  $('gateError').textContent=t(({wait:'waiting',incorrect:'wrongCode',cookie:'cookieBlocked'})[e.message]||'networkFail');$('gateError').hidden=false;
 }finally{$('unlock').disabled=false}
};
$('reveal').onclick=()=>{$('inviteCode').type=$('inviteCode').type==='password'?'text':'password';paintGate()};
$('cancelGet').onclick=()=>{pending='';expanded=false;paintGate()};
$('recheck').onclick=refresh;
$('forget').onclick=guard(async()=>{await requestGate('forget',{});pending='';$('links').reset();await refresh();note(t('inviteStatus'))});
document.querySelectorAll('[data-policy]').forEach(b=>b.onclick=()=>{
 const key=b.dataset.policy,c=modal();node('h2',t(key==='privacy'?'policy':'terms'),c);
 node('small','Shwann 2.4.5  /  2026-12-24',c);
 legal[key].forEach((s,i)=>node(i%2?'p':'h3',s[+en],c));
});
function checkPackage(block,key){
 const label=node('label',t('chooseInstaller'),block);label.className='check-file';
 const field=node('input',null,label);field.type='file';field.accept='.'+format[key].toLowerCase();
 const result=node('p',null,block);result.setAttribute('role','status');
 field.onchange=async()=>{
  const f=field.files[0];if(!f)return;
  const spec=packages[key];result.dataset.ok='no';field.disabled=true;
  try{
   if(f.size!==spec.size){result.textContent=t('differs');return}
   result.textContent=t('reading');
   const sum=await crypto.subtle.digest('SHA-256',await f.arrayBuffer());
   const ok=Array.from(new Uint8Array(sum),b=>b.toString(16).padStart(2,'0')).join('')===spec.sha256;
   result.textContent=t(ok?'matching':'differs');result.dataset.ok=ok?'yes':'no';
  }catch{result.textContent=t('checkFail')}
  finally{field.disabled=false;field.value=''}
 };
}
window.checkPackage=checkPackage;
$('verifyFiles').onclick=()=>{
 const c=node('div',null,modal());
 c.dataset.checksums='';
 c.refreshRelease=()=>{
  c.replaceChildren();
  node('h2',t('verify')+' · v'+installerCatalog.version,c);
  node('p',t('saveTip'),c);
  for(const key of Object.keys(packages)){
   const tile=node('div',null,c);tile.className='checksum';
   node('b',packages[key].name,tile);
   node('code',packages[key].sha256,tile);
   checkPackage(tile,key);
  }
 };
 c.refreshRelease();
};
// Open the same local verifier from the download centre and the workspace.
function openFileCheck(){
 if(location.hash==='#verifyFiles')$('verifyFiles').click();
}
document.addEventListener('DOMContentLoaded',openFileCheck);
window.addEventListener('hashchange',openFileCheck);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
window.addEventListener('online',refresh);
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();
})();
