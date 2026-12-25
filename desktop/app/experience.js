'use strict';
const by=id=>document.getElementById(id);
const say=(zh,en)=>window.languageUI.lang==='en'?en:zh;
const phoneIcon='<svg class="ico" viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="3"/><path d="M10 18h4"/></svg>';
const tourIcon='<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.8 2.8 0 1 1 4.3 2.4q-1.7 1-1.7 2.4m0 2.8v.2"/></svg>';
export function experience(host){
  const dlg=by('welcome-dialog'),mobile=by('phone-dialog');
  let step=0,account=null,guideKey='',steps=[];
  by('open-guide').innerHTML=tourIcon;
  by('open-phone').innerHTML=phoneIcon+'<span>手机端</span>';
  function done(){
    if(guideKey){
      localStorage.setItem(guideKey,'seen');
      document.cookie=guideKey+'=seen; Max-Age=31536000; SameSite=Strict; Path=/';
    }
    by('invite-tour').hidden=true;
    if(dlg.open)dlg.close();
  }
  function intro(){
    const word=say('新手指引','Quick tour');
    const phone=say('安装到手机','Install on phone');
    const library=say('收藏、整理和查找','Keep your work organized');
    const parse=say('粘贴分享文案','Paste a share link');
    const queue=say('让电脑继续处理','Keep tasks running');
    steps=[
      {target:'link',title:parse,icon:'↗',text:say('复制抖音、小红书或快手的公开作品链接，粘贴在工作台。多条链接可以一起解析，重复项会自动合并。','Paste one or more public Douyin, Xiaohongshu or Kuaishou links on Home. Repeated links are merged automatically.'),label:say('试试解析','Try links')},
      {target:'library',title:library,icon:'☆',text:say('导入素材后，点开图片或视频添加标签、收藏和时间笔记。按 Ctrl + K 搜索素材，也能把常用工具固定到首页。','Open a photo or video to add tags, favorites and timed notes. Ctrl + K searches files and pins tools to Home.'),label:say('打开素材库','Open library')},
      {target:'jobs',title:queue,icon:'⇩',text:say('拖入多个文件，选好格式后加入队列。关掉主窗口，任务会在托盘继续；右键托盘图标可以完全退出。','Drop in files, choose an output format and add them to the queue. Closing the window keeps tasks running in the tray. Right-click the tray icon to quit.'),label:say('打开任务中心','Open tasks')},
      {target:'mobile',title:phone,icon:phoneIcon,text:say('用手机扫描电脑上的二维码。安卓可下载 APK，iPhone 用 Safari 添加到主屏幕。手机素材独立保存。','Scan the PC QR code. Download the APK on Android, or add the app to your iPhone Home Screen in Safari. Each phone keeps its own files.'),label:say('手机安装','Get mobile')}
    ].filter(s=>s.target!=='link'||host.visible('link'));
    const s=steps[step]||steps[0];
    dlg.innerHTML='<div class="walk-art"><button class="walk-exit" aria-label="Close">×</button><small>'+word+'　 /　0'+(step+1)+'</small><i>'+s.icon+'</i></div>'+
      '<section><div class="dots">'+steps.map((x,i)=>'<button aria-label="'+(i+1)+'" data-step="'+i+'" class="'+(i===step?'selected':'')+'"></button>').join('')+'</div>'+
      '<h2>'+s.title+'</h2><p>'+s.text+'</p><button id="try-guide" class="sub">'+s.label+' ↗</button><div class="walk-actions"><button class="quiet" id="guide-prev">'+(step?say('上一步','Back'):say('跳过','Skip'))+'</button>'+
      '<button class="primary" id="guide-next">'+(step===steps.length-1?say('开始使用','Done'):say('下一步','Next')+' →')+'</button></div></section>';
    dlg.querySelector('.walk-exit').onclick=done;
    dlg.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{step=Number(b.dataset.step);intro()});
    by('guide-prev').onclick=()=>{if(!step)return done();step--;intro()};
    by('guide-next').onclick=()=>{if(++step===steps.length)return done();intro()};
    by('try-guide').onclick=()=>{done();if(s.target==='mobile')openMobile();else host.go(s.target)};
    if(!dlg.open)dlg.showModal();
    by('guide-next').focus();
  }
  function start(){step=0;intro()}
  by('open-guide').onclick=start;by('start-tour').onclick=start;by('skip-tour').onclick=done;
  dlg.addEventListener('cancel',done);
  by('open-phone').onclick=()=>openMobile();
  let seq=0;
  async function openMobile(body){
    const stamp=++seq;
    if(!mobile.open)mobile.showModal();
    mobile.innerHTML='<section><button class="flat dismiss" aria-label="Close">×</button><small>SHWANN　/　MOBILE</small><h2>'+say('把工作台装进口袋','Shwann on your phone')+'</h2><div id="phone-body"></div></section>';
    mobile.querySelector('.dismiss').onclick=()=>mobile.close();
    const box=by('phone-body');
    if(account?.role!=='admin'){box.textContent=say('请让本机管理员点击「手机端」，为你打开扫码入口。','Ask the administrator to enable QR access from Mobile.');return}
    box.textContent=say('正在读取…','Loading…');
    try{
      const resp=await fetch('/api/phone',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
      const info=await resp.json();
      if(stamp!==seq)return;
      if(!resp.ok)throw Error(say(info.message,'Mobile access unavailable. Check the network and port 18769.'));
      const blurb=say('只在可信的家庭 Wi-Fi 开启。持链接者可访问手机工具和公开链接解析，不可查看电脑账号或相册。局域网连接使用 HTTP。','Enable only on trusted Wi-Fi. Anyone with the link can use mobile tools and public link parsing over HTTP. Desktop accounts and albums stay private.');
      box.innerHTML='<p>'+blurb+'</p>';
      if(info.enabled){
        box.innerHTML+='<div class="pair-view"><img alt="QR" id="phoneqr"><div><b>Android</b><p>'+say('扫码后在「帮助」中下载 APK，按系统提示安装。','Scan, open Help, and download the APK to install.')+'</p><b>iPhone / iPad</b><p>'+say('用 Safari 扫码打开，点「分享」→「添加到主屏幕」。以后打开时请保持手机入口开启。','Open in Safari, tap Share → Add to Home Screen. Keep this portal on when opening the app.')+'</p></div></div>'+
          '<input id="phone-link" class="vinput" readonly><div class="walk-actions"><button class="quiet" id="revoke-phone">'+say('作废二维码','Revoke link')+'</button><button class="sub" id="copy-phone">'+say('复制地址','Copy link')+'</button><button id="stop-phone" class="primary">'+say('关闭入口','Stop access')+'</button></div>';
        by('phoneqr').src=info.qr;by('phone-link').value=info.url;
        by('copy-phone').onclick=async e=>{by('phone-link').select();try{await navigator.clipboard.writeText(info.url);e.target.textContent=say('已复制','Copied')}catch{document.execCommand('copy')}};
        by('stop-phone').onclick=()=>openMobile({enabled:false});
        by('revoke-phone').onclick=()=>{if(confirm(say('旧二维码和主屏幕入口将失效，确定作废？','Existing home-screen links will stop working. Revoke?')))openMobile({enabled:false,revoke:true})};
      }else{
        const addresses=info.addresses;
        box.innerHTML+='<div class="phone-tip">'+phoneIcon+'<div><b>'+say('安卓安装包与 iPhone 网页 App','Android APK and iPhone web app')+'</b><p>'+say('手机和电脑需在同一网络。退出电脑程序会关闭扫码入口。下次用相同地址开启，原二维码可继续使用。','Connect both devices to the same Wi-Fi. Quitting stops access. Restart on the same address to reuse the QR code.')+'</p></div></div>';
        if(!addresses.length){box.innerHTML+='<p>'+say('未检测到私有局域网地址。请先连接家庭 Wi-Fi。','Connect to your home Wi-Fi to enable QR access.')+'</p><button id="phone-reload" class="sub">'+say('刷新','Refresh')+'</button>';by('phone-reload').onclick=()=>openMobile();return}
        box.innerHTML+='<div class="walk-actions"><select aria-label="IP" class="vinput" id="phone-address"></select><button id="enable-phone" class="primary">'+say('开启并显示二维码','Enable QR code')+'</button></div>';
        for(const addr of addresses)by('phone-address').add(new Option(addr,addr));
        by('enable-phone').onclick=()=>openMobile({enabled:true,address:by('phone-address').value});
      }
      by('open-phone').classList.toggle('active-mobile',info.enabled);
    }catch(e){box.textContent=e.message}
  }
  document.addEventListener('shwann-language',()=>{if(dlg.open)intro();if(mobile.open)openMobile()});
  return {
    enter(user){
      account=user;guideKey='shwann-tour-21-'+user.id;
      by('invite-tour').hidden=!!localStorage.getItem(guideKey)||document.cookie.split(/;\s*/).includes(guideKey+'=seen');
    },
    change(key){
      const app=by('app');
      app.classList.remove('switched');
      requestAnimationFrame(()=>requestAnimationFrame(()=>app.classList.add('switched')));
    }
  };
}
