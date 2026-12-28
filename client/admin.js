'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 let secret='',stats=null,last=0,active=false,serial=0,timer;
 const busy=()=>active;
 const alerts={bad_owner:'管理验证失败',bad_invite:'邀请码验证失败',denied:'未授权的请求',download_error:'安装包请求失败',limited_owner:'管理验证受限',limited_invite:'邀请码尝试受限',limited_denied:'重复访问被限制',limited_all:'触发总限流',limited_parse:'解析请求受限',limited_media:'媒体下载受限',limited_range:'分段下载受限',limited_package:'安装包下载受限'};
 const events={...alerts,admin_pause:'暂停服务',admin_resume:'恢复服务',admin_open:'关闭邀请码',admin_lock:'开启邀请码',admin_rotate:'更换邀请码'};
 const pad=v=>String(v).padStart(2,'0');
 const date=ms=>{const d=new Date(ms);return (d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
 function node(tag,s,parent){const n=document.createElement(tag);n.textContent=s;parent.appendChild(n);return n}
 function msg(s){clearTimeout(timer);$('message').textContent=s;$('message').hidden=!s;if(s)timer=setTimeout(()=>{$('message').hidden=true},8000)}
 function blank(){serial++;secret='';stats=null;active=false;$('secret').value='';$('board').hidden=$('exit').hidden=$('newCode').hidden=true;$('login').hidden=false;$('invite').textContent='';for(const id of ['events','totals','chart','platforms','warning','devices'])$(id).replaceChildren();lock(false)}
 function lock(value){document.querySelectorAll('#board button,#signin button').forEach(el=>el.disabled=value)}
 function update(){
  const data=stats;if(!data)return;
  const now=data.now,period=+$('period').value,hour=Math.floor(now/3600000);
  const selected=data.rows.filter(r=>r.hour>hour-period);
  const sum=k=>selected.reduce((n,r)=>n+(k===r.event?r.hits:0),0);
  const packages=sum('windows')+sum('android')+sum('mac');
  $('board').hidden=$('exit').hidden=false;$('login').hidden=true;
  $('at').textContent='更新于 '+date(now)+' · 按当前设备时区显示';
  $('live').textContent=data.paused?'已暂停':'运行中';$('live').classList.toggle('warn',data.paused);
  $('mode').textContent=data.locked?'仅受邀':'公开';$('mode').classList.toggle('warn',!data.locked);
  $('devices').textContent='有效授权 '+data.devices+' 个，单次有效期 30 天。更换邀请码或切换访问方式会清除旧授权。';
  $('pause').textContent=data.paused?'恢复云端服务':'暂停云端服务';
  $('modeButton').textContent=data.locked?'改为公开':'恢复邀请码';
  const recent=data.rows.filter(r=>r.last_seen>now-3600000&&alerts[r.event]);
  $('warning').hidden=!recent.length;
  $('warning').textContent='异常提醒 · '+[...new Set(recent.map(r=>alerts[r.event]))].join('、')+'。请查看下方记录。';
  $('totals').replaceChildren();
  for(const [label,n] of [['首页访问',sum('views')],['成功解析',sum('parse')],['安装包请求',packages],['触发限流',selected.filter(r=>r.event.startsWith('limited_')).reduce((n,r)=>n+r.hits,0)]]){
    const tile=node('article','',$('totals'));node('span',label,tile);node('b',n,tile);
  }
  $('platforms').replaceChildren();
  for(const [label,key] of [['Windows','windows'],['Android','android'],['macOS','mac']]){
   const line=node('div','',$('platforms'));line.className='line';node('span',label,line);node('b',sum(key),line);
  }
  $('chart').replaceChildren();$('axis').replaceChildren();
  const unit=period===24?1:24;
  const points=Array.from({length:period/unit},(_,i)=>{const start=hour-period+1+i*unit;return {time:date(start*3600000),n:selected.filter(r=>r.event==='views'&&r.hour>=start&&r.hour<start+unit).reduce((n,r)=>n+r.hits,0)}});
  const high=Math.max(1,...points.map(r=>r.n));
  for(const r of points){const bar=node('i','',$('chart'));bar.style.height=100*r.n/high+'%';bar.title=r.time+' 起 · '+r.n+' 次';bar.setAttribute('aria-label',bar.title)}
  node('span',points[0].time,$('axis'));node('span',unit===1?'每小时':'每 24 小时',$('axis'));node('span','现在',$('axis'));
  $('events').replaceChildren();
  for(const r of selected.filter(r=>events[r.event]).slice(0,60)){
   const line=node('div','',$('events'));line.className='line';node('time',date(r.last_seen),line);node('span',events[r.event],line);node('b',r.hits+' 次',line);
  }
  if(!$('events').childElementCount)node('p','当前时段没有异常或管理操作。',$('events'));
 }
 async function run(action,code){
  if(busy()||!secret)return;
  active=true;lock(true);
  const id=serial,ctrl=new AbortController(),abort=setTimeout(()=>ctrl.abort(),13000);
  try{
   const res=await fetch('/api/control',{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json','X-Shwann-Owner':secret},body:JSON.stringify({action,revision:stats?.revision,code}),signal:ctrl.signal});
   const data=await res.json();
   if(id!==serial)return;
   if(!res.ok){
    if(res.status===403||res.status===429)blank();
    msg(({denied:'管理密钥不正确。',wait:'尝试过多，请稍后重试。',stale:'设置已在其他页面更改，请刷新后重试。'})[data.error]||'操作未确认，请刷新后检查。');
    return;
   }
   stats=data;update();msg(action==='status'?'':'设置已更新');
   if(action==='rotate'){$('newCode').hidden=false;$('invite').textContent=code;msg('请立即保存新邀请码')}
   if(action==='cleanup')msg('已清理过期记录');
  }catch{
   if(id!==serial)return;
   if(code){$('newCode').hidden=false;$('invite').textContent=code}
   msg('未能确认操作结果，请刷新核对。');
  }finally{clearTimeout(abort);if(id===serial){active=false;lock(false);if(!stats)secret=''}}
 }
 function change(op,label){if(stats&&confirm(label))run(op)}
 $('signin').onsubmit=e=>{e.preventDefault();if(busy())return;last=Date.now();secret=$('secret').value.trim();$('secret').value='';if(secret)run('status')};
 $('exit').onclick=()=>{blank();msg('已退出管理')};
 $('period').onchange=update;
 $('refresh').onclick=()=>run('status');
 $('clean').onclick=()=>run('cleanup');
 $('pause').onclick=()=>stats.paused?run('resume'):change('pause','立即暂停云端解析、媒体和安装包下载？管理员仍可在这里恢复。');
 $('modeButton').onclick=()=>stats.locked?change('open','允许任何人解析和下载？当前设备授权将失效。'):change('lock','恢复邀请码限制？朋友需再次验证。');
 $('rotate').onclick=()=>{
  if(!confirm('立即更换邀请码并开启受邀访问？所有旧授权会失效，请保存稍后显示的新码。'))return;
  const random=Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
  run('rotate',random.match(/.{4}/g).join('-'));
 };
 $('hide').onclick=()=>{$('newCode').hidden=true;$('invite').textContent=''};
 $('copy').onclick=async()=>{try{await navigator.clipboard.writeText('Shwann 2.4.3\n'+location.origin+'/\n邀请码 '+$('invite').textContent);msg('邀请已复制')}catch{msg('请手动复制上方邀请码')}};
 const expire=()=>{if(secret&&Date.now()-last>=900000){blank();msg('已自动退出，请重新验证')}};
 for(const event of ['pointerdown','keydown','wheel'])window.addEventListener(event,()=>{expire();last=Date.now()},{passive:true,capture:true});
 window.addEventListener('pagehide',blank);
 document.addEventListener('visibilitychange',expire);
 setInterval(expire,5000);
 setInterval(()=>{if(stats&&!document.hidden)run('status')},45000);
})();
