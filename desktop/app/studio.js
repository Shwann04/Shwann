import {experience} from './experience.js';
import {collector} from './harvest.js';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
  harvest:'M4 7V4h4M16 4h4v3M4 17v3h4M16 20h4v-3M3 12h18M8 8h8M8 16h5',
  home:'M3 10l9-8 9 8v11h-6v-7H9v7H3Z',
  library:'M3 6h7l2 2h9v12H3Z M3 6V4h7l2 2h7v2',
  jobs:'M9 5h12M9 12h12M9 19h12M2 5l1 1 3-3M2 12l1 1 3-3M2 19h3',
  history:'M3 11a9 9 0 1 1 3 8M3 5v6h6M12 7v6l3 2',
  link:'M10 14a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
  image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l6-6 5 5 3-3 4 4M16 8a1 1 0 1 0 0 .1',
  video:'M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM16 10l6-4v12l-6-4',
  audio:'M3 10v4M7 6v12M12 2v20M17 7v10M21 10v4',
  collage:'M3 3h18v18H3ZM3 10h18M10 10v11M15 3v7',
  space:'M3 8h15v13H3ZM6 5h15v13M3 18l5-5 4 4 3-2 3 3',
  couple:'M12 21 3 12C-3 4 7-1 12 6c5-7 15-2 9 6Z',
  duo:'M15 20v-2a6 6 0 0 0-12 0v2M9 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8M16 4a4 4 0 0 1 0 7m1 2q5 1 5 7',
  search:'M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14M15 15l6 6',
  arrow:'M4 12h16m-6-6 6 6-6 6',close:'M6 6l12 12M6 18 18 6',plus:'M12 4v16M4 12h16',
  star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  moon:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
  sun:'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10M12 1v2M12 21v2M3 12H1M21 12h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  code:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
  upload:'M12 16V3M6 9l6-6 6 6M3 15v6h18v-6',
  download:'M12 3v13l-5-5m5 5 5-5M3 16v5h18v-5',
  cut:'M6 3a3 3 0 1 0 0 6 3 3 0 1 0 0-6M6 15a3 3 0 1 0 0 6 3 3 0 1 0 0-6M9 8l12 12M9 16 21 4',
  text:'M4 8V4h16v4M12 4v16m-4 0h8',
  scan:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M2 12h20',
  settings:'M3 6h9m4 0h5M3 12h3m4 0h11M3 18h11m4 0h3M12 4v4h4V4ZM6 10v4h4v-4ZM14 16v4h4v-4Z'
};
const icon=k=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const labels={home:'工作台',library:'素材库',jobs:'任务中心',history:'生成记录',link:'链接解析',image:'图片工具',video:'视频工具',audio:'音频工具',collage:'拼图成片',space:'相册管理',couple:'纪念卡片',duo:'双人空间',code:'代码心动'};
const types={image:'图片',video:'视频',audio:'音频'};
const modes={video:'MP4 · 压缩至 1280 宽以内',keep:'MP4 · 保留分辨率',audio:'MP3 · 192 kbps',wav:'WAV · 立体声源保留',gif:'GIF · 最长 12 秒',jpg:'JPEG · 原尺寸',fit:'JPEG · 1600 宽以内',png:'PNG · 原尺寸',webp:'WebP · 轻量'};
const statusNames={running:'处理中',queued:'等待中',failed:'失败',cancelled:'已取消',done:'已完成'};
const fileUrl=id=>'/api/albums/file?id='+id;
const mb=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
const localDate=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const match=(q,...values)=>values.join(' ').toLowerCase().includes(q.trim().toLowerCase());
const nav=(key,name=labels[key],style='sub',tool='')=>'<button class="'+style+'" data-go="'+key+'" data-tool-id="'+tool+'">'+esc(name)+'</button>';
const close='<button class="flat dismiss" aria-label="关闭">'+icon("close")+'</button>';
let messageTimer;
function toast(message){
  const modal=document.querySelector('dialog[open] section');
  if(modal){
    let hint=modal.querySelector('.status-modal');
    if(!hint){hint=document.createElement('div');hint.className='status-modal';hint.setAttribute('role','status');modal.append(hint);}
    hint.textContent=message;clearTimeout(hint.timer);hint.timer=setTimeout(()=>hint.remove(),4500);return;
  }
  $('notice').textContent=message;$('notice').hidden=false;
  clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('notice').hidden=true,4000);
}
async function api(path,body){
  const form=body instanceof FormData;
  const res=await fetch(path.startsWith('/')?path:'/api/v2/'+path,body===undefined?{}:{
    method:'POST',headers:form?{}:{'Content-Type':'application/json'},body:form?body:JSON.stringify(body)
  });
  if(res.status===401){location.reload();throw Error('请重新登录');}
  const data=await res.json();
  if(!res.ok)throw Error(data.message||'未能完成操作');
  return data;
}
function safe(fn){return async (...a)=>{try{await fn(...a);}catch(e){toast(e.message||'操作未完成');}};}
function preview(i){
  if(i.kind==='audio')return '<span class="sound-art">'+icon('audio')+'</span>';
  return '<img loading="lazy" decoding="async" alt="" src="/api/v2/thumb?id='+i.id+'">';
}
function player(kind,url){
  return kind==='image'?'<img alt="素材预览" src="'+url+'">':kind==='video'?'<video controls playsinline preload="metadata" src="'+url+'"></video>':'<audio controls preload="metadata" src="'+url+'"></audio>';
}
// Editable notes use [mm:ss.mmm] or [mm:ss.mmm~mm:ss.mmm]. Untimed notes are preserved.
function cueTime(ms,srt=false){
  ms=Math.max(0,Math.round(ms));
  const pad=(v,n=2)=>String(v).padStart(n,'0');
  return (srt?pad(Math.floor(ms/3600000))+':':'')+pad(Math.floor(ms/60000)%(srt?60:Infinity))+':'+pad(Math.floor(ms/1000)%60)+(srt?',':'.')+pad(ms%1000,3);
}
function readCues(note,duration){
  const ms=s=>{const [m,t]=s.split(':');return Math.round((Number(m)*60+Number(t))*1000);};
  const list=[];
  for(const line of note.split(/\r?\n/)){
    const parts=line.match(/^\s*\[(\d{1,5}:[0-5]\d(?:\.\d{1,3})?)(?:~(\d{1,5}:[0-5]\d(?:\.\d{1,3})?))?\]\s*(.+)$/);
    if(!parts||!parts[3].trim())continue;
    const start=ms(parts[1]),stop=parts[2]?ms(parts[2]):0;
    if(stop&&stop<=start)continue;
    list.push({start,stop,text:parts[3].trim()});
  }
  list.sort((a,b)=>a.start-b.start);
  const max=Number.isFinite(duration)&&duration>0?Math.round(duration*1000):Infinity;
  return list.map((c,i)=>({...c,stop:Math.min(max,c.stop||c.start+4000,list[i+1]?.start??Infinity)})).filter(c=>c.stop>c.start);
}
function asSRT(list){
  return list.map((c,i)=>(i+1)+'\r\n'+cueTime(c.start,true)+' --> '+cueTime(c.stop,true)+'\r\n'+c.text+'\r\n').join('\r\n');
}
function cueEditor(asset,player,note){
  const panel=$('captions'),list=$('cue-list'),info=$('cue-status'),search=$('cue-search'),mark=$('mark-cue');
  let cues=[],active=null;
  function draw(){
    cues=readCues(note.value,player.duration);
    const hits=cues.filter(c=>match(search.value,c.text));
    $('srt-save').disabled=!cues.length;
    list.innerHTML=hits.map(c=>'<button type="button" data-ms="'+c.start+'"><time>'+cueTime(c.start)+'</time><span>'+esc(c.text)+'</span></button>').join('');
    list.hidden=hits.length===0;
    $('cue-total').textContent=hits.length+' / '+cues.length+' 条';
    active=null;
  }
  function append(text){
    note.value+=(note.value&&!note.value.endsWith('\n')?'\n':'')+text;
    note.scrollTop=note.scrollHeight;
    search.value='';draw();
    info.textContent=note.value.length>6000?'超过 6000 字，请先导出，再缩短文字保存。':'点「保存信息」可将文字和时间点存入素材。';
  }
  note.addEventListener('input',draw);
  player.addEventListener('loadedmetadata',draw);
  search.oninput=draw;
  mark.onclick=()=>{
    player.pause();append('['+cueTime(player.currentTime*1000)+'] ');
    note.focus();note.setSelectionRange(note.value.length,note.value.length);
  };
  list.onclick=safe(async e=>{
    const btn=e.target.closest('[data-ms]');if(!btn)return;
    player.currentTime=Number(btn.dataset.ms)/1000;
    await player.play();
  });
  player.addEventListener('timeupdate',()=>{
    const now=player.currentTime*1000;
    const cue=cues.find(c=>c.start<=now&&now<c.stop);
    if(cue===active)return;
    active=cue;list.querySelector('.playing')?.classList.remove('playing');
    if(cue)list.querySelector('[data-ms="'+cue.start+'"]')?.classList.add('playing');
  });
  $('srt-save').onclick=()=>{
    const url=URL.createObjectURL(new Blob(['\ufeff',asSRT(cues)],{type:'application/x-subrip;charset=utf-8'}));
    const a=document.createElement('a');a.download=asset.name.replace(/\.[^.]+$/,'')+'.srt';a.href=url;
    panel.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  const listen=$('cue-voice');
  if(listen)listen.onclick=async()=>{
    listen.disabled=true;info.textContent='正在本机识别，请保留预览窗口…';
    try{
      const r=await fetch(fileUrl(asset.id));if(!r.ok)throw Error('无法读取素材');
      const f=new FormData();f.append('file',await r.blob(),asset.name);
      const data=await api('/api/dictate',f);
      if(!panel.isConnected)return;
      if(data.segments?.length){
        append(data.segments.map(c=>'['+cueTime(c.start)+'~'+cueTime(c.stop)+'] '+c.text).join('\n'));
      }else{
        append(data.text);info.textContent='已添加识别文字。系统未提供时间点，可手动标记。';
      }
    }catch(err){info.textContent=err.message;}finally{listen.disabled=false;}
  };
  draw();
}

export function createStudio(host){
  const collection=collector(host,api,toast);
  const pane=$('new-panel'), rail=$('rail'), view=$('viewer'), finder=$('finder');
  let user=null,page='',epoch=0,assets=[],jobs=[],paused=false,filter='all',query='',order='new',cursor=0,scanner=false;
  let pinned=[],pendingFiles=[],sourceAsset=null,uploading=false,jobBusy=false,processing=0,playingId=0;
  function theme(dark){
    document.body.classList.toggle('night',dark);$('tone').innerHTML=icon(dark?'sun':'moon');
    $('tone').title=dark?'浅色模式':'深色模式';
    localStorage.setItem('shwann-tone',dark?'night':'light');
  }
  theme(localStorage.getItem('shwann-tone')==='night');
  let saved=Promise.resolve(),changed=false;
  function savePrefs(){
    changed=true;
    const pref={theme:document.body.classList.contains('night')?'night':'light',pins:pinned.slice()};
    saved=saved.then(()=>api('prefs',pref)).catch(()=>toast('偏好暂未保存到账号'));
  }
  $('tone').onclick=()=>{theme(!document.body.classList.contains('night'));if(user)savePrefs();};
  $('quickfind').innerHTML=icon('search')+' 搜索工具和素材 <kbd>Ctrl K</kbd>';
  $('quickfind').onclick=()=>search();
  $('history-search').oninput=()=>host.paintHistory(host.history());
  for(const dialog of [view,finder]){
    dialog.addEventListener('close',()=>dialog.replaceChildren());
    dialog.onclick=e=>{if(e.target===dialog||e.target.closest('.dismiss'))dialog.close();};
  }
  function visible(key){
    const d=host.current().display;
    return d['show_'+(key==='duo'?'couple':key)]!==false;
  }
  const rooms=[['canvas','画布','Canvas','collage'],['memory','记忆','Memories','star'],['partner','伙伴','Companion','duo'],['film','截帧','Frame','video'],['shelf','书架','Books','library'],['create','创意','Create','image'],['saved','收藏','Saved','star'],['me','我的','Me','settings']];
  const roomButton=([k,zh,en,art])=>'<button type="button" data-room="'+k+'">'+icon(art)+'<span>'+zh+'</span></button>';
  function menu(){
    const group=(heading,keys)=>'<div class="group"><small>'+heading+'</small>'+keys.filter(visible).map(k=>
      '<button data-go="'+k+'" class="rail-link '+(k===page?'on':'')+'">'+icon(k)+labels[k]+(k==='jobs'?'<span id="job-count" hidden></span>':'')+'</button>').join('')+'</div>';
    rail.innerHTML='<button class="logo" data-go="home"><img src="/mark.svg" alt=""><b>Shwann<small>小帅子　/　2.4.7</small></b></button>'+
      '<div class="switchRooms">'+rooms.map(roomButton).join('')+'</div>'+
      group('工作区',['home',...(collection.ready?['harvest']:[]),'library','jobs','history'])+group('创作工具',['link','image','video','audio','collage','code'])+group('我的空间',['space','duo','couple'])+
      '<div class="railfoot"><i></i> 本地工作区 <span>v2.4.7</span></div>';
    counter();
  }
  function counter(){
    if($('job-count')){$('job-count').hidden=!processing;$('job-count').textContent=processing;}
  }
  const ui=experience({visible,go});
  function enter(account){
    if(user?.id===account.id)return;
    user=account;ui.enter(account);
    try{pinned=JSON.parse(localStorage.getItem('shwann-pins-'+user.id)||'[]');}catch{}
    menu();go('home');poll();
    collection.check().then(ok=>{if(ok){labels.harvest='智能采集';menu();document.dispatchEvent(new Event('shwann:harvest-ready'))}});
    safe(async()=>{
      const prefs=await api('prefs');if(changed||user!==account||!prefs.theme)return;
      theme(prefs.theme==='night');pinned=prefs.pins||[];
      if(page==='home')shortcuts();
    })();
  }
  function go(key,tool='',force=false){
    if(!visible(key)&&!force)return false;
    if(host.current().busy){toast('请等待当前操作结束，或先取消');return false;}
    if(key==='code'){location.href='/code';return true;}
    if(!labels[key])return false;
    if(view.open)view.close();if(finder.open)finder.close();
    for(const media of document.querySelectorAll('audio,video'))media.pause();
    page=key;epoch++;ui.change(key);
    const isTool=['link','video','audio','image','couple'].includes(key);
    collection.leave();
    const custom=['home','library','jobs','duo','harvest'].includes(key);
    $('app').dataset.page=page;$('page-name').textContent=labels[key];
    rail.querySelectorAll('[data-go]').forEach(el=>el.classList.toggle('on',el.dataset.go===key));
    document.querySelector('footer.note').hidden=true;
    $('space').hidden=$('collage').hidden=true;
    host.setWorkspace(isTool);
    $('history-panel').hidden=key!=='history';
    $('mode-hint').hidden=!isTool;
    pane.hidden=!custom;pane.replaceChildren();
    if(isTool){
      if(key!==host.current().kind||tool)host.showTool(key,tool);
      $('tools').querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'});
    }else if(key==='space')host.showAlbum();
    else if(key==='collage')host.showCollage();
    else if(key==='history')host.loadHistory();
    else if(key==='home')home();
    else if(key==='harvest')collection.show(pane);
    else if(key==='library')safe(library)();
    else if(key==='jobs')tasks();
    else if(key==='duo')safe(journal)();
    window.scrollTo(0,0);return true;
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-go]');
    if(el)go(el.dataset.go,el.dataset.toolId);
    const tile=e.target.closest('[data-asset]');
    if(tile)safe(()=>openAsset(Number(tile.dataset.asset)))();
  });
  document.addEventListener('keydown',e=>{
    if(!user||$('app').hidden)return;
    if(!e.defaultPrevented&&!e.isComposing&&!$('app').inert&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
      if(document.querySelector('dialog[open]:not(#finder)'))return;
      e.preventDefault();if(!view.open)search();
    }
    if(view.open&&playingId&&['ArrowLeft','ArrowRight'].includes(e.key)&&!e.target.closest('input,textarea,audio,video,select')){
      const list=filtered(),i=list.findIndex(x=>x.id===playingId);
      if(i>=0&&list.length>1)openAsset(list[(i+(e.key==='ArrowRight'?1:-1)+list.length)%list.length].id);
    }
  });
  function search(){
    if(finder.open)return;
    finder.innerHTML='<section><div class="flex">'+icon('search')+'<input id="look" placeholder="搜索工具、文件、标签、文字记录…" autocomplete="off">'+close+'</div><div id="matches"></div></section>';
    finder.showModal();
    const input=$('look');input.focus();
    const update=()=>{
      const q=input.value;
      const results=host.tools().filter(t=>match(q,t.title,labels[t.kind],t.desc,window.languageUI.translate(t.title),window.languageUI.translate(labels[t.kind]),window.languageUI.translate(t.desc))).sort((a,b)=>Number(pinned.includes(b.id))-Number(pinned.includes(a.id)));
      const hits=assets.filter(a=>match(q,a.name,a.note,a.album,a.tags)).slice(0,6);
      const sections=rooms.filter(([,zh,en])=>match(q,zh,en));
      $('matches').innerHTML=sections.map(roomButton).join('')+(q?hits.map(a=>'<button data-asset="'+a.id+'">'+icon(a.kind)+esc(a.name)+'<small>素材</small></button>').join(''):'')+
        results.map(t=>'<div class="flex"><button data-go="'+t.kind+'" data-tool-id="'+t.id+'">'+icon(t.kind)+esc(t.title)+'<small>'+labels[t.kind]+'</small></button><button title="固定或取消固定" data-pin="'+t.id+'" class="flat '+(pinned.includes(t.id)?'fav':'')+'">'+icon('star')+'</button></div>').join('');
      if(window.ShwannCollect?.open){
        const collect=document.createElement('button');collect.type='button';collect.id='find-collection';
        collect.innerHTML=icon('star')+'<span>搜索万物收藏</span>';
        collect.onclick=()=>{finder.close();window.ShwannCollect.open(q.trim())};
        const suggested=$('matches').firstElementChild;
        if(q.trim()&&suggested)suggested.after(collect);else $('matches').append(collect);
      }
      if(q.trim()){
        const more=document.createElement('button');more.type='button';more.dataset.room='find';
        more.innerHTML=icon('search')+'<span>查找书籍和作品</span>';
        $('matches').append(more)
      }
      $('matches').querySelectorAll('[data-pin]').forEach(b=>b.onclick=()=>{
        const id=b.dataset.pin;
        if(pinned.includes(id))pinned=pinned.filter(x=>x!==id);else pinned=[id,...pinned].slice(0,6);
        localStorage.setItem('shwann-pins-'+user.id,JSON.stringify(pinned));savePrefs();update();if(page==='home')shortcuts();
      });
    };
    input.oninput=update;input.onkeydown=e=>{if(e.key==='Enter')$('matches').querySelector('button')?.click();};
    update();safe(async()=>{await refreshAssets();if(finder.open)update();})();
  }
  function shortcuts(){
    const presets=[...new Set([...pinned,'img-convert','vid-trim','aud-offline','vid-audio','collage','couple-card','img-ocr','img-gif','vid-gif'])];
    const names={'img-convert':'图片转换','vid-audio':'提取音频','vid-trim':'视频裁剪','aud-offline':'本地听写','couple-card':'纪念卡片','img-ocr':'提取文字'};
    const icons={'vid-trim':'cut','vid-audio':'audio','aud-offline':'text','img-ocr':'scan'};
    const tools=presets.filter(id=>id!=='collage'||visible('collage')).map(id=>id==='collage'?{kind:id,title:labels[id],id:''}:host.tools().find(t=>t.id===id)).filter(Boolean).slice(0,6);
    $('shortcuts').innerHTML=tools.map(t=>'<button data-go="'+t.kind+'" data-tool-id="'+t.id+'"><i>'+icon(icons[t.id]||t.kind)+'</i><span>'+esc(names[t.id]||t.title)+'</span></button>').join('');
  }
  function home(){
    const h=new Date().getHours(),greet=h<6?'夜深了':h<12?'早上好':h<18?'下午好':'晚上好';
    $('page-name').textContent=greet+'，'+user.name;
    pane.innerHTML='<div class="hero wbHero"><div class="wbContent">'+
      (visible('link')?'<h2>分享链接解析</h2><p>粘贴分享文案，支持批量解析，无需 API Key。</p><form id="hero-form">'+icon('link')+'<textarea id="hero-url" rows="1" maxlength="12000" required placeholder="抖音、小红书、快手分享链接" aria-label="分享链接"></textarea><button type="button" class="wbPaste">粘贴</button><button type="button" class="wbClear" hidden>清空</button><button class="primary">解析链接 '+icon('arrow')+'</button></form><div class="wbInfo" role="status"></div>':'<h2>从本地素材开始</h2>'+nav('jobs','添加素材','primary'))+
      '</div></div><div id="wbHome"></div><div class="rowhead"><h3>常用工具</h3><button class="quiet" id="pin-tools">'+icon('settings')+' 自定义</button></div><div id="shortcuts"></div>'+
      '<div class="rowhead" id="wbAssetHead"><h3>最近素材</h3>'+nav('library','查看全部 →','quiet')+'</div><div id="recent" class="grid-v"></div>'+
      '<div class="rowhead"><h3>后台任务</h3>'+nav('jobs','批量处理 →','quiet')+'</div><div id="mini-jobs"></div>';
    shortcuts();$('pin-tools').onclick=search;
    if($('hero-form')){
      const form=$('hero-form'),input=$('hero-url'),info=pane.querySelector('.wbInfo');
      const english=()=>document.documentElement.lang==='en';
      const paint=()=>{
        const count=host.shareLinks(input.value).length;
        form.classList.toggle('hasText',!!input.value);
        form.querySelector('.wbClear').hidden=!input.value;
        info.textContent=input.value.trim()?(count?(english()?'Identified '+count+' links':'已识别 '+count+' 条链接'):(english()?'Paste a supported share link':'请粘贴支持的作品链接')):(english()?'Public posts only · Prefer original media':'仅限公开作品 · 优先选用无平台水印的原始素材')
      };
      form.querySelector('.wbPaste').onclick=async()=>{
        const before=input.value;
        try{
          const text=await navigator.clipboard.readText();
          if(!form.isConnected||before!==input.value)return;
          const next=before?before+'\n'+text:text;
          if(next.length>input.maxLength){info.textContent=english()?'Paste in smaller batches':'文案较长，请分批粘贴';return}
          input.value=next;paint()
        }catch{input.focus();info.textContent=english()?'Press Ctrl + V to paste':'请按 Ctrl + V 粘贴'}
      };
      form.querySelector('.wbClear').onclick=()=>{input.value='';paint();input.focus()};
      input.oninput=paint;input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}};
      form.onsubmit=e=>{
        e.preventDefault();const txt=input.value.trim(),count=host.shareLinks(txt).length;
        if(!count||count>10){info.textContent=english()?'Paste 1–10 public work links':'请粘贴 1–10 条公开作品链接';input.focus();return}
        if(!go('link'))return;
        $('link-text').value=txt;host.parseLink()
      };paint()
    }
    document.dispatchEvent(new CustomEvent('shwann:home',{detail:{target:$('wbHome'),visible,go,search,openAsset:safe(openAsset),collection}}));
    const n=epoch;
    safe(async()=>{await refreshAssets();if(n===epoch)renderRecent();})();
    renderJobs();
  }
  function renderRecent(){
    document.dispatchEvent(new CustomEvent('shwann:assets',{detail:assets.slice(0,12)}));
    $('recent').innerHTML=assets.length?assets.slice(0,4).map(card).join(''):'<div class="blank"><i>'+icon('library')+'</i><div><b>第一份素材，从这里开始</b><p>上传本机文件，或将处理好的成品存进相册。</p></div>'+nav('library','导入素材','primary')+'</div>';
  }
  async function refreshAssets(){assets=(await api('assets')).items;}
  function card(a){
    return '<article class="tile"><button class="tile-open" data-asset="'+a.id+'"><div class="tile-pic">'+preview(a)+'<span>'+icon(a.kind)+types[a.kind]+'</span></div><b>'+esc(a.name)+'</b><small>'+esc(a.album)+' · '+esc(a.created_at.slice(0,10))+'</small></button>'+
     '<button title="添加或移除星标" aria-label="添加或移除星标" aria-pressed="'+!!a.favorite+'" class="tile-star '+(a.favorite?'fav':'')+'" data-star="'+a.id+'">'+icon('star')+'</button></article>';
  }
  pane.addEventListener('click',safe(async e=>{
    const b=e.target.closest('[data-star]');if(!b)return;
    const a=assets.find(x=>x.id===Number(b.dataset.star));
    b.disabled=true;try{await api('meta',{id:a.id,favorite:!a.favorite});a.favorite=!a.favorite;b.classList.toggle('fav',a.favorite);b.setAttribute('aria-pressed',String(a.favorite));if(page==='library'&&filter==='fav')paintAssets();}finally{b.disabled=false;}
  }));
  function filtered(){
    const counts=new Map();
    if(filter==='dupes')for(const a of assets)if(a.digest)counts.set(a.digest,(counts.get(a.digest)||0)+1);
    const list=assets.filter(a=>(filter==='all'||a.kind===filter||(filter==='fav'&&a.favorite)||(filter==='dupes'&&counts.get(a.digest)>1)||(filter==='today'&&a.created_at.slice(5,10)===localDate().slice(5)&&a.created_at.slice(0,4)!==localDate().slice(0,4)))&&match(query,a.name,a.album,a.tags,a.note,a.created_at));
    if(filter==='dupes')list.sort((a,b)=>a.digest.localeCompare(b.digest));
    else if(order==='early')list.reverse();else if(order==='name')list.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
    return list;
  }
  function paintAssets(append=false){
    if(page!=='library')return;
    const list=filtered(),grid=$('assets');
    $('num-assets').textContent=list.length+' 项';
    if(!append){grid.replaceChildren();cursor=0;}
    grid.insertAdjacentHTML('beforeend',list.slice(cursor,cursor+40).map(card).join(''));cursor+=40;
    $('more-assets').hidden=cursor>=list.length;
    if(!list.length)grid.innerHTML='<div class="blank">'+icon('library')+(filter==='dupes'?'未发现内容完全相同的文件':filter==='today'?'往年的今天没有入库记录':'暂无匹配的素材')+'</div>';
  }
  async function library(){
    const n=epoch;
    pane.innerHTML='<div class="rowhead firstrow"><h2>我的素材 <small id="num-assets"></small></h2><div class="flex">'+nav('space','相册管理')+'<button class="primary" id="ingest">'+icon('upload')+' 导入素材</button></div></div>'+
      '<div class="tools-v"><input class="vinput" id="asset-search" type="search" placeholder="搜索文件、相册、日期、标签或文字"><select class="vinput" id="order"><option value="new">最近加入</option><option value="early">最早加入</option><option value="name">按名称</option></select></div>'+
      '<div class="tabs-v">'+Object.entries({all:'全部',...types,fav:'星标',today:'往年今日',dupes:'重复检测'}).map(([k,v])=>'<button data-filter="'+k+'" class="'+(filter===k?'selected':'')+'">'+v+'</button>').join('')+'</div><div id="assets" class="grid-v"></div><button id="more-assets" hidden class="sub">加载更多</button>';
    $('asset-search').value=query;$('order').value=order;
    $('asset-search').oninput=e=>{query=e.target.value;paintAssets();};
    $('order').onchange=e=>{order=e.target.value;paintAssets();};
    $('more-assets').onclick=()=>paintAssets(true);
    $('ingest').onclick=safe(ingest);
    pane.querySelectorAll('[data-filter]').forEach(btn=>btn.onclick=safe(async()=>{
      filter=btn.dataset.filter;
      pane.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('selected',b===btn));
      if(filter==='dupes'&&!scanner){
        scanner=true;btn.textContent='检测中…';
        try{assets=(await api('scan',{})).items;}finally{scanner=false;btn.textContent='重复检测';}
      }
      paintAssets();
    }));
    await refreshAssets();if(n===epoch)paintAssets();
  }
  function popup(html){
    view.innerHTML='<section>'+close+html+'</section>';
    if(!view.open)view.showModal();
  }
  async function ingest(){
    const albums=await host.loadAssets();playingId=0;
    popup('<h2>导入素材</h2><p>单个文件不超过 80 MB。默认存放到自己的私密相册。</p><label>保存到<select id="pick-dest" class="vinput"><option value="">我的收件箱 · 私密</option>'+albums.map(a=>'<option value="'+a.id+'">'+esc(a.name)+(a.visibility==='public'?' · 公开':' · 私密')+'</option>').join('')+'</select></label><label class="dashed">'+icon('upload')+'选择照片、视频或音频<input id="ingest-files" type="file" multiple accept="image/*,video/*,audio/*"></label><p id="ingest-status"></p><button class="primary" id="import-now">开始导入</button>');
    $('import-now').onclick=safe(async e=>{
      const files=[...$('ingest-files').files],btn=e.currentTarget,note=$('ingest-status');
      if(!files.length)return toast('请先选择文件');
      btn.disabled=true;
      try{
        let album=Number($('pick-dest').value)||albums.find(a=>a.name==='我的收件箱'&&a.visibility==='private')?.id;
        if(!album)album=(await api('/api/albums',{name:'我的收件箱',visibility:'private'})).id;
        let success=0,errors=[];
        for(const file of files){
          note.textContent='导入中 '+(success+errors.length+1)+' / '+files.length;
          try{await host.upload(album,[file]);success++;}catch(err){errors.push(file.name+' · '+err.message);}
        }
        note.textContent='已导入 '+success+' 项。'+errors.join('；');
        await refreshAssets();filter='all';query='';if(page==='library')await library();
        if(!errors.length&&btn.isConnected){view.close();toast(note.textContent);}
      }finally{btn.disabled=false;}
    });
  }
  async function openAsset(id){
    if(finder.open)finder.close();
    if(!assets.some(a=>a.id===id))await refreshAssets();
    const a=assets.find(i=>i.id===id);if(!a)return toast('素材已移除');
    playingId=id;
    popup('<div class="media-v">'+player(a.kind,fileUrl(id))+'</div><h3>'+esc(a.name)+'</h3><p>'+esc(a.album)+'　/　'+esc(a.created_at)+'　·　← → 切换</p>'+
      '<input class="vinput" id="tag-edit" maxlength="120" placeholder="标签，例如 旅行、海边"><textarea class="vinput" rows="2" maxlength="6000" id="note-edit" placeholder="备注或文字稿，保存后可搜索"></textarea>'+
      '<div class="flex"><button class="primary" id="save-meta">保存信息</button><a class="sub" download="'+esc(a.name)+'" href="'+fileUrl(id)+'">'+icon('download')+'下载</a><button class="sub" id="to-job">本机转换</button>'+(visible(a.kind)?'<button class="sub" id="to-edit">用工具打开</button>':'')+(a.kind!=='image'&&visible('audio')?'<button class="sub" id="to-voice">本地听写</button>':'')+'</div>');
    $('tag-edit').value=a.tags;$('note-edit').value=a.note;
    if(window.ShwannCollect?.add){
      const collect=document.createElement('button');
      collect.id='collect-asset';collect.type='button';collect.className='sub';collect.textContent='加入万物收藏';
      $('save-meta').after(collect);
      collect.onclick=safe(async()=>{
        if(collect.disabled)return;
        const owner=user, tags=$('tag-edit').value.split(/[,，、;；\s]+/).filter(Boolean),note=$('note-edit').value;
        collect.disabled=true;collect.textContent='正在收藏…';
        try{
          const response=await fetch(fileUrl(id));
          if(!response.ok)throw Error('文件不可用');
          if(Number(response.headers.get('content-length'))>80*1024*1024)throw Error('单条不超过 80MB');
          const blob=await response.blob();
          if(!blob.size||!blob.type.startsWith(a.kind+'/'))throw Error('文件不可用');
          if(owner!==user||owner.id!==host.current().account?.user?.id)return;
          const result=await window.ShwannCollect.add({kind:a.kind,blob,title:a.name,name:a.name,
            source:a.album,note,tags});
          if(collect.isConnected)collect.textContent=result?.restored?'已从回收站恢复':result?.duplicate?'已在万物收藏':'已加入万物收藏';
        }catch(error){
          collect.textContent='加入万物收藏';throw error;
        }finally{collect.disabled=false}
      });
    }
    if(a.kind==='video'||a.kind==='audio'){
      $('note-edit').rows=3;
      $('note-edit').placeholder='备注、听写文字或时间点，例如 [00:08.500] 出发';
      view.querySelector('section').insertAdjacentHTML('beforeend',
        '<div id="captions"><div class="flex"><b>片段与字幕</b><small id="cue-total"></small><button class="sub" id="mark-cue">标记此刻</button>'+
        (visible('audio')?'<button class="sub" id="cue-voice">听写到备注</button>':'')+
        '<button class="sub" id="srt-save">导出 SRT</button></div><p id="cue-status" role="status">标记播放位置后在备注中输入文字。点击句子可跳转。本机听写限 10 分钟。</p>'+
        '<input id="cue-search" class="vinput" type="search" placeholder="查找字幕中的文字"><div id="cue-list"></div></div>');
      cueEditor(a,view.querySelector('audio,video'),$('note-edit'));
    }
    $('save-meta').onclick=safe(async()=>{
      const tags=$('tag-edit').value,note=$('note-edit').value,btn=$('save-meta');
      if(note.length>6000)return toast('备注超过 6000 字，请先导出字幕并缩短文字。');
      await api('meta',{id,tags,note});Object.assign(a,{tags,note});btn.textContent='已保存 ✓';setTimeout(()=>{btn.textContent='保存信息';},1600);
      if(btn.isConnected&&$('cue-status'))$('cue-status').textContent='已保存到素材库，可按 Ctrl+K 搜索。';
      paintAssets();
    });
    $('to-job').onclick=()=>{sourceAsset=a;pendingFiles=[];go('jobs');};
    async function edit(voice){
      const r=await fetch(fileUrl(id));if(!r.ok)throw Error('文件不可用');
      const file=new File([await r.blob()],a.name,{type:r.headers.get('Content-Type')});
      if(!go(voice?'audio':a.kind,voice?'aud-offline':({video:'vid-trim',audio:'aud-trim',image:'img-convert'})[a.kind]))return;
      host.setFile(file);
    }
    if($('to-edit'))$('to-edit').onclick=safe(()=>edit(false));
    if($('to-voice'))$('to-voice').onclick=safe(()=>edit(true));
  }
  function tasks(){
    pane.innerHTML='<div class="rowhead firstrow"><h2>批量处理</h2><button class="quiet" id="job-refresh">刷新</button></div>'+
      '<div class="panel jobform"><label class="dashed" id="file-zone">'+icon('upload')+'<b id="file-info">拖入图片、视频、音频，或点击选择</b><small>本机 FFmpeg · 单个输入最多 200 MB，成品最多 80 MB</small><input type="file" id="jobs-file" multiple accept="image/*,video/*,audio/*" hidden></label>'+
      '<div class="job-opts"><label>输出格式<select id="preset" class="vinput">'+Object.entries(modes).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>'+
      '<label>开始（秒）<input type="number" class="vinput" step="0.1" min="0" placeholder="0" id="from-sec"></label><label>结束（秒）<input type="number" class="vinput" min="0" step="0.1" placeholder="至末尾" id="to-sec"></label><button class="primary" id="queue-add">'+icon('plus')+' 加入队列</button></div>'+
      '<p id="queue-hint">成品自动归入私密相册「工作台成品」。关闭主窗口后可在托盘继续处理。</p></div>'+
      '<div class="rowhead"><h3>任务列表 <small id="jobs-total"></small></h3><div class="flex"><button class="sub" id="job-pause"></button><button class="quiet" id="job-clear">清理记录</button></div></div><div id="job-rows"></div>';
    function update(){
      const first=sourceAsset||pendingFiles[0];
      if(!first)return;
      $('file-info').textContent=first.name+(pendingFiles.length>1?' 等 '+pendingFiles.length+' 个文件':'');
      $('preset').value=({image:'webp',audio:'audio',video:'video'})[first.kind||first.type?.split('/')[0]]||'video';
    }
    function files(f){if(!f.length||uploading)return;pendingFiles=[...f];sourceAsset=null;update();}
    update();
    $('jobs-file').onchange=e=>files(e.target.files);
    const zone=$('file-zone');zone.ondragover=e=>{e.preventDefault();zone.classList.add('hover');};
    zone.ondragleave=()=>zone.classList.remove('hover');
    zone.ondrop=e=>{e.preventDefault();zone.classList.remove('hover');files(e.dataTransfer.files);};
    $('job-refresh').onclick=()=>poll(true);
    $('job-clear').onclick=safe(async()=>{
      if(confirm(window.languageUI.translate('清除已完成、已取消和失败的记录及临时源文件？已入库成品不受影响。')))await action('clear');
    });
    $('job-pause').onclick=safe(()=>action(paused?'resume':'pause'));
    $('queue-add').onclick=safe(async e=>{
      if(uploading)return;
      const list=sourceAsset?[sourceAsset]:pendingFiles;
      if(!list.length)return toast('请先添加文件');
      if(list.length>50)return toast('单批最多 50 个文件');
      const start=Number($('from-sec').value),stop=Number($('to-sec').value),mode=$('preset').value;
      if(start<0||(stop&&stop<=start))return toast('时间范围无效');
      const fromLibrary=!!sourceAsset,btn=e.currentTarget,errors=[],retry=[];
      btn.disabled=uploading=true;
      try{
        for(const [n,item] of list.entries()){
          btn.textContent='添加 '+(n+1)+' / '+list.length;
          try{
            if(item.size>200*1024*1024)throw Error('超过 200 MB');
            const body=new FormData();body.append('mode',mode);body.append('start',start);body.append('stop',stop);
            if(fromLibrary)body.append('source_id',item.id);else body.append('file',item,item.name);
            await api('submit',body);
          }catch(err){errors.push(item.name+' · '+err.message);retry.push(item);}
        }
        if(fromLibrary)sourceAsset=retry[0]||null;else pendingFiles=retry;
        if($('file-info'))$('file-info').textContent=retry.length?'有 '+retry.length+' 项未添加，可重试':'继续添加素材';
        if($('jobs-file'))$('jobs-file').value='';
        toast(errors[0]||'已添加 '+list.length+' 项');poll(true);
      }finally{btn.disabled=uploading=false;btn.textContent='加入队列';}
    });
    renderJobs();poll(true);
  }
  async function action(action,id){
    await api('job',{action,id});await poll(true);
  }
  function renderJobs(){
    const mini=page==='home',box=$(mini?'mini-jobs':'job-rows');if(!box)return;
    if(!mini){
      $('job-pause').textContent=paused?'继续队列':'暂停后续任务';
      $('jobs-total').textContent=processing+' 项待完成'+(paused?' · 已暂停派发':'');
    }
    const html=jobs.slice(0,mini?3:150).map(j=>{
      const running=['queued','running'].includes(j.state);
      const details=[modes[j.mode]?.split(' · ')[0],mb(j.size),j.dest?'→ '+mb(j.dest):'',j.created.slice(5,16)].filter(Boolean).join('  ');
      return '<article class="task-v">'+icon(['audio','wav'].includes(j.mode)?'audio':['video','keep'].includes(j.mode)?'video':'image')+'<div><b>'+esc(j.name)+'</b><small>'+esc(details)+'</small>'+(j.error?'<small class="err">'+esc(j.error)+'</small>':'')+(j.state==='running'?'<progress value="'+Number(j.progress)+'" max="100"></progress>':'')+'</div><span class="state '+j.state+'">'+statusNames[j.state]+(j.state==='running'?' '+j.progress+'%':'')+'</span>'+
      (j.result?'<button class="sub" data-asset="'+j.result+'">查看</button>':j.state==='done'?'<small>已移除</small>':'<button class="sub" data-action="'+(running?'cancel':'retry')+'" data-id="'+j.id+'">'+(running?'取消':'重试')+'</button>')+'</article>';
    }).join('')||'<div class="blank thin">'+icon('jobs')+' 队列空闲，支持多文件转换、提取音频和裁剪。</div>';
    if(box._last===html)return;
    box._last=html;box.innerHTML=html;
    box.querySelectorAll('[data-action]').forEach(b=>b.onclick=safe(()=>action(b.dataset.action,b.dataset.id)));
  }
  async function poll(force=false){
    if(!user||jobBusy||(!force&&document.hidden))return;
    jobBusy=true;
    try{
      const data=await api('jobs'),last=jobs;
      jobs=data.jobs;paused=data.paused;processing=jobs.filter(j=>['running','queued'].includes(j.state)).length;
      counter();renderJobs();
      if(jobs.some(j=>j.result&&last.some(t=>t.id===j.id&&t.state!=='done'))){
        await refreshAssets();if(page==='home')renderRecent();if(page==='library')paintAssets();
        toast('已完成处理，成品已存入素材库');
      }
    }catch(e){if(force)toast(e.message);}finally{jobBusy=false;}
  }
  setInterval(()=>{if(processing||page==='jobs')poll();},1800);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});
  async function journal(){
    const generation=epoch;
    const [{pair,entries}]=await Promise.all([api('journal'),refreshAssets()]);
    if(generation!==epoch)return;
    pane.innerHTML='<div class="hero duo-hero"><small>SHARED　 /　 两个人的时间线</small><h2>'+(pair?.accepted?esc(user.name)+' ＆ '+esc(pair.partner):'双人空间')+'</h2><p>同一安装中的两个账号，只共享主动发布的内容。</p>'+nav('couple','制作纪念卡 →','paper')+'</div><div id="joint"></div>';
    const box=$('joint');
    async function change(route,values={}){
      await api(route,{pair:pair?.id,...values});if(page==='duo')await journal();
    }
    if(!pair){
      box.innerHTML='<form id="invite" class="panel"><h3>邀请另一半</h3><p>对方需要先在这台电脑的同一份 Shwann 中注册，并登录接受邀请。</p><div class="flex"><input required maxlength="20" class="vinput" placeholder="对方的账号名"><button class="primary">发送邀请</button></div></form>';
      $('invite').onsubmit=safe(e=>{e.preventDefault();return change('invite',{name:e.target.querySelector('input').value});});return;
    }
    box.innerHTML='<div class="rowhead"><h3>'+(pair.accepted?'共同记录':pair.sender===user.id?'等待 '+esc(pair.partner)+' 接受邀请':esc(pair.partner)+' 邀请你一起记录')+'</h3><div class="flex"><button class="quiet" id="duo-update">刷新</button><button class="sub" id="unlink">'+(pair.accepted?'解除绑定':pair.sender===user.id?'撤回邀请':'拒绝')+'</button></div></div>';
    if(!pair.accepted&&pair.receiver===user.id)box.insertAdjacentHTML('beforeend','<button id="accept" class="primary">接受邀请</button>');
    if(pair.accepted){
      box.insertAdjacentHTML('beforeend','<form class="panel" id="entry"><div class="flex"><select class="vinput" name="kind"><option value="memory">回忆</option><option value="wish">心愿</option><option value="date">纪念日</option></select><input type="date" name="day" required class="vinput" value="'+localDate()+'"><select name="asset" class="vinput"><option value="">不附素材</option>'+assets.map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('')+'</select></div><textarea required name="text" rows="2" class="vinput" maxlength="320" placeholder="记录一件小事，或一起想做的事…"></textarea><button class="primary">发布给两个人</button></form>'+
        entries.map(e=>'<article class="event-card panel"><div class="flex"><b>'+esc(e.day)+'</b><small>'+esc(e.author)+' · '+({memory:'回忆',date:'纪念日',wish:'心愿'})[e.kind]+'</small></div><p class="'+(e.done?'checked':'')+'">'+esc(e.entry)+'</p>'+(e.asset?'<div class="media-v">'+player(e.media,'/api/v2/shared?id='+e.id)+'</div>':'')+(e.kind==='wish'?'<button class="sub" data-done="'+e.id+'">'+(e.done?'重新开启':'标为完成')+'</button>':'')+(e.uid===user.id?'<button data-forget="'+e.id+'" class="quiet">删除</button>':'')+'</article>').join(''));
      $('entry').onsubmit=safe(e=>{e.preventDefault();return change('entry',Object.fromEntries(new FormData(e.target)));});
      box.querySelectorAll('[data-done]').forEach(b=>b.onclick=safe(()=>change('done',{id:b.dataset.done})));
      box.querySelectorAll('[data-forget]').forEach(b=>b.onclick=safe(()=>confirm('从双方的时间线移除这条记录？')&&change('forget',{id:b.dataset.forget})));
    }
    $('duo-update').onclick=safe(journal);
    if($('accept'))$('accept').onclick=safe(()=>change('accept'));
    $('unlink').onclick=safe(()=>confirm(pair.accepted?'解绑会删除双方时间线和心愿，原相册文件不变。确定解绑？':'取消这条邀请？')&&change('unlink'));
  }
  return {enter,go};
}


export {cueTime};
