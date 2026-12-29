// Android uses ordinary HTML navigation. Never store invitation or device data in URLs.
async function androidPage(req,env){
 const page=new URL(req.url),en=page.searchParams.get('lang')==='en';
 const t=(zh,english)=>en?english:zh;
 const action=en?'/android?lang=en':'/android';
 const headers={...sec,'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'self'; script-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
  'X-Robots-Tag':'noindex, nofollow'};
 const post=req.method==='POST';
 if(!post&&!['GET','HEAD'].includes(req.method))return json({error:'method'},405);
 let problem='',allowed=false,status=200;
 try{
  const result=await secureEndpoint(req,env,post?'/android':'/api/access');
  const data=await result.json();
  if(!result.ok){
   status=result.status;
   problem=data.error||'unavailable';
   if(result.headers.has('Retry-After'))headers['Retry-After']=result.headers.get('Retry-After');
  }else if(data.paused){problem='paused';status=503}
  else if(post){
   const cookie=result.headers.get('Set-Cookie');
   if(!cookie||data.allowed!==true)throw Error('verification failed');
   return new Response(null,{status:303,headers:{...headers,'Set-Cookie':cookie,Location:action+(en?'&':'?')+'verified=1'}});
  }else{
   allowed=data.allowed===true;
   if(!allowed&&page.searchParams.get('verified')==='1')problem='cookie';
  }
 }catch{status=503;problem='unavailable'}
 const errors={
  cookie:t('浏览器没有保留验证信息。请在同一浏览器允许本站使用 Cookie，或换用系统浏览器重试。','This browser did not keep your session. Allow cookies for this site or try your system browser.'),
  paused:t('站主已暂停下载，请稍后再试。','Downloads are paused by the owner.'),
  origin:t('请直接在系统浏览器重新打开本页后验证。','Reopen this page directly in your system browser before verifying.'),
  incorrect:t('邀请码不正确或已更换，请核对后再试。','Check the invitation code with your host.'),
  invalid:t('请重新输入好友邀请码。','Please re-enter your invitation code.'),
  wait:t('验证次数过多，请稍后再试。','Too many attempts. Try again later.'),
  unavailable:t('下载服务暂时不可用，请检查网络并刷新此页。','The download service is unavailable. Check your network and reload.')
 };
 const warning=problem?'<p class="alert" role="alert">'+(errors[problem]||errors.unavailable)+'</p>':'';
 const inChat=/MicroMessenger|\bQQ\/|QQTheme|QQConnect|Weibo|Instagram|FBAN/i.test(req.headers.get('User-Agent')||'');
 const catalog=await getCatalog(env),spec=catalog.files.android;
 const source=catalog.source==='github'?'GitHub':catalog.source==='cached'?t('上次同步','Last synced'):t('内置备用','Bundled fallback');
 const verify='<form method="post" action="'+action+'" autocomplete="off"><label for="invite">'+t('好友邀请码','Invitation code')+'</label><input type="password" name="code" id="invite" autocapitalize="none" spellcheck="false" maxlength="40" required placeholder="6–32 · A–Z / 0–9" autocomplete="off"><button type="submit">'+t('验证邀请码','Verify invitation')+'</button></form><p>'+t('请向邀请人索取。验证后，在此浏览器点击「下载 APK」。','Ask your host for a code, then tap Download APK in this browser.')+'</p>';
 const get=spec&&'<p class="ok">'+t('已获得下载权限','Download available')+'</p><a class="primary" href="/download/android" download="'+spec.name+'">'+t('下载 APK','Download APK')+' · '+installerSize(spec.size)+'</a><p>'+t('如浏览器询问是否下载，请核对文件名。下载完成后，在浏览器下载列表中打开 APK。','Check the filename if prompted. Open the APK from your browser’s downloads.')+'</p>';
 const retry='<a class="primary" href="'+action+'">'+t('重新检查','Check again')+'</a>';
 const chat='<p class="alert">'+t('当前是应用内置浏览器。请从右上角菜单选择“在浏览器打开”，或复制下方网址到系统浏览器。','Open this link in your system browser or copy the address below.')+'</p><code>'+page.origin+'/android</code>';
 const hm=/OpenHarmony|HarmonyOS|EMA-AL00U/i.test(req.headers.get('User-Agent')||'');
 const how='<details'+(hm?' open':'')+'><summary>'+t('使用华为鸿蒙手机？','Using HarmonyOS?')+'</summary><p>'+t('优先用华为浏览器打开工作台，从菜单添加到桌面。此 APK 是安卓应用，能否安装取决于系统兼容支持。','Use Huawei Browser to open the studio and add it to your home screen. APK installation requires Android compatibility.')+'</p><a href="/app#studio">'+t('打开鸿蒙工作台','Open web studio')+'</a></details>';
 const main=inChat?chat:!spec?'<p class="alert">'+t('该正式版暂未提供 APK，请稍后刷新。','APK unavailable for this release. Check again later.')+'</p>'+retry:allowed?get:(!problem||['incorrect','invalid','cookie'].includes(problem))?verify:retry;
 const details=spec?'<details><summary>'+t('文件信息与校验','File details')+'</summary><p>'+spec.name+'</p><code>SHA-256<br>'+spec.sha256+'</code><a href="/app#verifyFiles">'+t('校验安装包','Verify installer')+'</a></details>':'';
 const body='<!doctype html><html lang="'+t('zh-CN','en')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Shwann '+catalog.version+' · '+t('安卓下载','Android download')+'</title><link rel="icon" href="/mark.svg"><link rel="stylesheet" href="/android.css"></head><body><main><header><a href="/#top"><img src="/mark.svg" width="38" height="38" alt=""> Shwann</a><a href="'+(en?'/android':'/android?lang=en')+'">'+t('EN','中文')+'</a></header><h1>'+t('下载安卓版','Get Shwann for Android')+'</h1><p class="meta">Shwann 小帅子 '+catalog.version+' · Android 10+ · '+source+'</p>'+warning+(hm&&!inChat?how:'')+main+(!hm&&!inChat?how:'')+details+'<footer><a href="/app">'+t('打开工作台','Web app')+'</a><a href="/#downloads">'+t('其他平台','Other platforms')+'</a></footer></main></body></html>';
 return new Response(req.method==='HEAD'?null:body,{status,headers});
}
