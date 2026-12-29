/* LIVE CATALOG */
let installerCatalog=readCatalog(/* RELEASES */{});
function nativePackages(data){
 const available={};
 for(const key of ['windows','android','mac'])if(data.files[key])available[key]=data.files[key];
 return available;
}
let packages=nativePackages(installerCatalog);
function setInstallerVersion(){
 const label='SHWANN　/　'+installerCatalog.version;
 words.appType=[label,label];
}

Object.assign(words,{
 get:['下载应用','Get app'],installTitle:['下载与安装','Download and install'],
 installHere:['安装网页版','Install web app'],webChoice:['使用网页版','Use web app'],
 chooseBuild:['其他平台','Other devices'],chooseAll:['选择设备','Choose a device'],installIOS:['添加到主屏幕','Add to Home Screen'],
 otherBuild:['全部版本','All versions'],directDownload:['下载','Download'],
 windowsGuide:['Windows 10 / 11 · x64。运行 EXE 选择安装位置。升级前请退出旧版并备份资料，再选择原目录。安装包未签名，系统可能提示未知发布者。','Windows 10 / 11 · x64. Run the EXE and choose a folder. Before upgrading, quit the app and back up your files, then select the same folder. Windows may warn about an unknown publisher.'],
 androidGuide:['安卓 10 及以上。下载后打开 APK，按系统提示安装。请先备份资料，再按系统提示更新。','Android 10 or later. Open the APK and follow the system prompts. Back up your files before updating.'],
 macGuide:['macOS 11 及以上，支持 Apple 芯片和 Intel。打开 DMG，把 Shwann 拖到“应用程序”。测试版未经 Apple 开发者身份签名和公证，若系统阻止打开，请使用网页版。','macOS 11 or newer, Apple silicon and Intel. Open the DMG and drag Shwann to Applications. This test build has no Developer ID signature or Apple notarization. If macOS blocks it, use the web app.'],
 macNote:['Mac 测试版 · 未经 Apple 公证','Mac test build · Not notarized'],winNote:['Windows 10 / 11 · x64','Windows 10 / 11 · x64'],androidNote:['安卓 10 及以上','Android 10 or later'],
 webInstall:['网页版与独立版各自保存本机素材，不会自动同步。','The web and desktop or mobile apps keep separate local libraries. They do not sync automatically.'],
 uninstall:['先导出重要素材。Windows 在「设置」的「应用」中卸载，安卓长按图标卸载，Mac 将应用移到废纸篓。网页版可从主屏幕或浏览器的应用管理中移除。','Export your files first. On Windows use Settings → Apps. On Android press and hold the icon. On Mac move the app to the Trash. Remove web apps from your home screen or browser.']
});
setInstallerVersion();
const format={windows:'EXE',mac:'DMG',android:'APK'};
function fileSize(file){
 const n=file.size;
 return n<1048576?Math.ceil(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
}
function installerLink(a,key){
 const f=packages[key];
 if(key==='android')a.href=en?'/android?lang=en':'/android';
 else{a.href='/download/'+key;a.download=f.name}
 a.dataset.installer=key;
 a.textContent=t('directDownload')+' '+devices[key]+' · '+format[key];
 a.insertAdjacentHTML('afterbegin',icon('install'));
 a.title=f.name+' · '+fileSize(f);
}
function deviceOffer(){
 const f=packages[os],a=$('package'),menu=$('switchOS'),info=$('compat');
 if(!a||!menu||!info)return;
 a.hidden=info.hidden=!f;
 if(!f&&a.removeAttribute){a.removeAttribute('href');a.removeAttribute('download')}
 if(f){
  installerLink(a,os);
  info.textContent='v'+installerCatalog.version+' · '+t(os==='mac'?'macNote':os==='windows'?'winNote':'androidNote')+'  ·  '+fileSize(f);
 }
 menu.textContent=os==='harmony'?(en?'Add to home screen':'添加到桌面'):t(f?'chooseBuild':os==='ios'&&!standalone()?'installIOS':'chooseAll');
 menu.onclick=install;
 $('install').querySelector('span').textContent=t(os==='ios'?'installIOS':'get');
}
function guideFor(key,panel){
 const f=packages[key];
 if(!f){
  if(format[key])node('p',en?'This installer is currently unavailable.':'当前版本暂未提供此安装包。',panel);
  return panel;
 }
 const block=node('div',null,panel);block.className='download-box';
 const a=node('a',null,block);installerLink(a,key);a.className='primary';
 node('small',installerCatalog.version+' · '+fileSize(f),block);
 node('p',t(key+'Guide'),block);
 const check=node('details',null,block);node('summary','SHA-256',check);
 node('code',f.name+'\n'+f.sha256,check);
 if(window.checkPackage)window.checkPackage(block,key);
 const alt=node('details',null,panel);alt.className='browser-guide';node('summary',t('webChoice'),alt);
 return alt;
}
watchCatalog(installerCatalog,data=>{
 const change=JSON.stringify(data.files)!==JSON.stringify(installerCatalog.files)||data.version!==installerCatalog.version;
 installerCatalog=data;
 if(!change)return;
 packages=nativePackages(data);
 setInstallerVersion();
 deviceOffer();
 document.querySelector('.install-guide')?.refreshRelease?.();
 document.querySelector('[data-checksums]')?.refreshRelease?.();
});
