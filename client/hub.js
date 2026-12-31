// Shared, local-first workspace. Keep host application controls outside this shadow tree.
(()=>{
'use strict';
const lan=!!document.getElementById('getapk');
const desk=!!document.querySelector('body.shell2 #app');
const host=document.createElement('div');host.id='shwann24';
const ui=host.attachShadow({mode:'open'});
const css=document.createElement('link');css.rel='stylesheet';
const src=document.currentScript.src;
css.href=src?src.replace(/hub\.js(?:\?.*)?$/,'hub.css'):'hub.css';
ui.innerHTML='<section id="area" hidden><main class="wrap" id="root"></main></section><nav id="nav" aria-label="Shwann"></nav><dialog id="modal"></dialog><div id="toast" role="status" hidden></div>';
if(!src && document.getElementById('hubContents')?.content.firstElementChild)ui.append(document.getElementById('hubContents')?.content.firstElementChild.cloneNode(true));else ui.prepend(css);
const $=id=>ui.getElementById(id), root=$('root'), modal=$('modal');
let books=[],recent,view='media',filter='all',query='',dark=false,size=21,interval,toastTimer,inReader=false;
const lang=()=>document.documentElement.lang.startsWith('en');
const L=(zh,en)=>lang()?en:zh;
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clip=(v,n=17)=>Array.from(v).slice(0,n).join('')+(Array.from(v).length>n?'…':'');
const colors=[['#27345e','#6763aa','#ffc698','#211d49'],['#293b44','#49868b','#e1c583','#173a44'],['#81384c','#dc795d','#f6ce88','#642742'],['#27335c','#32779b','#c3ded9','#112646'],['#583266','#9667a2','#f5b796','#402042']];
let uid=0;
function landscape(k=0,wide=false){
 const [a,b,c,d]=colors[k%5],id='grad'+(++uid),x=wide?805:500,y=wide?160:254;
 return '<svg class="land" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 1000 480"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+a+'"/><stop offset=".56" stop-color="'+b+'"/><stop offset=".83" stop-color="'+c+'"/><stop offset="1" stop-color="'+d+'"/></linearGradient></defs><rect width="1000" height="480" fill="url(#'+id+')"/><g fill="ivory">'+Array.from({length:35},(_,i)=>'<circle opacity="'+(.3+i%5/9)+'" r="'+(1+i%3/2)+'" cx="'+((i*151+85)%1000)+'" cy="'+(i*77%260)+'"/>').join('')+'</g><ellipse cx="'+x+'" cy="'+y+'" rx="'+(wide?40:116)+'" ry="'+(wide?68:39)+'" fill="#ffe1b1" opacity=".88"/><path d="M0 345 Q90 203 171 259 T378 248 T599 312 Q681 240 763 299 L900 210 L1000 246 V480 H0Z" fill="'+d+'" opacity=".33"/><path d="M0 317 L135 268 L243 344 L400 306 L527 370 L663 283 L771 332 L902 279 L1000 302 V480 H0Z" opacity=".55" fill="'+d+'"/><path d="M0 365 Q135 297 330 373 T712 365 Q840 393 1000 321 V480 H0Z" fill="'+d+'" opacity=".82"/><path d="M0 400 Q100 353 350 400 T720 412 T1000 380 V480 H0Z" fill="'+d+'"/><path d="M610 187 q13 -4 21 8 q6 -11 18 -14 M666 166 q9 -5 16 4 q5 -10 14 -12" stroke="#fff" fill="none" stroke-width="2.4" opacity=".8"/></svg>'
}
function novel(id,name,author,tone,chapters,pos=0){return {id,name,author,tone,chapters:chapters.map(([title,body])=>({title,body})),pos,marks:new Set(),scroll:{},read:pos>0,done:false,local:false}}
const imported=novel(4,'第七座桥','迟夏',4,[['一 · 过河','小城有六座桥。每逢下雨，水上就会多出一座。'],['二 · 桥中央','我在桥中央停下脚步。一位撑伞的老人递来一把钥匙，说他等了我一个雨季。'],['三 · 钥匙','钥匙放进锁孔的那一刻，雨声忽然停了。\n门的另一侧，故乡的那条小河正穿过客厅。'],['四 · 归途','待我回过神，河水已退到门外。窗台上搁着两把伞，一把旧的，一把崭新。'],['五 · 放晴','太阳升起来，小城又只有六座桥了。\n我站在第六座桥头，替迟来的旅人留了一把伞。']]);
function notify(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2700)}
function percent(b){return b.done?100:Math.round((b.pos+(b.scroll[b.pos]||0))/b.chapters.length*100)}
function count(b){return b.chapters.filter(ch=>ch.body).length}
function cover(b){return '<span class="cover">'+landscape(b.tone)+'<span class="bookname">'+esc(clip(b.name,9))+'</span><span class="by">'+esc(b.author)+'</span></span>'}
function bookBy(id){return books.find(b=>b.id===Number(id))}
function shelf(){
 const b=recent;
 root.innerHTML='<div class="row between title"><div><h1>我的书架</h1><p>共 '+books.length+' 本 · 本机自动续读</p></div><button class="primary" id="import">＋ 导入书籍</button></div>'+
 (b?'<section class="hero">'+landscape(b.tone,true)+cover(b)+'<div class="info"><div class="eyebrow">'+(b?.read?L('继续阅读','Resume'):L('本机藏书','On device'))+'　·　'+percent(b)+'%</div><h2>'+esc(clip(b.name))+'</h2><p>'+esc(clip(b.chapters[b.pos].title,25))+'</p><div class="progress"><i id="bar24"></i></div><div class="actions"><button class="white" data-read="'+b.id+'">'+(b.done?'重新阅读':b.read?'继续阅读':L('开始阅读','Start reading'))+'</button><button class="clear" data-list="'+b.id+'">目录</button></div></div><div class="heroMark">SHWANN　/　READ</div></section>':'')+
 '<div class="collection"><h2>藏书</h2><div class="tabs">'+[['all','全部'],['reading','在读'],['new','未读'],['pending','待补齐'],['done','读完']].map(([v,t])=>'<button class="'+(filter===v?'on':'')+'" data-filter="'+v+'">'+t+'</button>').join('')+'</div><input id="search" type="search" aria-label="搜索书名或作者" placeholder="搜索书名或作者"></div><div id="books" class="books"></div><p class="mute space">支持 TXT、EPUB 和已适配的书籍链接。书籍保存在此设备，清除网站数据或卸载前请备份。</p>';
 ui.querySelector('.collection').insertAdjacentHTML('beforebegin','<div class="quick"><b>正版书籍入口</b>'+hotLinks()+'</div>');
 if($('bar24'))$('bar24').style.width=percent(b)+'%';
 $('search').value=query;$('search').oninput=e=>{query=e.target.value;renderBooks()};$('import').onclick=importPanel;renderBooks()
}
function renderBooks(){
 const list=books.filter(b=>(b.name+' '+b.author).toLowerCase().includes(query.toLowerCase().trim())&&({all:true,new:!b.read,reading:b.read&&!b.done,pending:count(b)<b.chapters.length,done:b.done})[filter]);
 if(!list.length&&(filter!=='all'||query.trim())){
  $('books').innerHTML='<div class="emptyState">'+searchIcon+'<b>'+L('没有符合条件的书','No books found')+'</b><button class="light" id="resetShelf">'+L('查看全部藏书','Show all books')+'</button></div>';
  $('resetShelf').onclick=()=>{query='';$('search').value='';root.querySelector('[data-filter="all"]').click()};return
 }
 $('books').innerHTML=list.map(b=>'<div class="book"><button data-read="'+b.id+'" class="open" aria-label="阅读 '+esc(b.name)+'">'+cover(b)+'<span class="name">'+esc(b.name)+'</span></button><div class="meta"><span>'+(count(b)<b.chapters.length?'待补 '+(b.chapters.length-count(b))+' 章':b.done?'已读完':b.read?'已读 '+percent(b)+'%':b.chapters.length+' 章 · 未读')+'</span><button aria-label="管理 '+esc(b.name)+'" data-manage="'+b.id+'">•••</button></div></div>').join('')+'<button class="add" data-add="1"><span class="plus">＋</span>'+(list.length||!query?'添加书籍':'暂无匹配 · 添加书籍')+'</button>'
}
let speechId=0,speaking=false;
function stop(){
 clearInterval(interval);speechId++;
 if(speaking)window.speechSynthesis?.cancel();
 speaking=false
}
function listen(text,button){
 if(speaking){stop();button.textContent=L('朗读','Listen');return}
 const speech=window.speechSynthesis,cn=/[\u3400-\u9fff]/.test(text);
 const voice=speech?.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith(cn?'zh':'en'));
 if(!voice){button.textContent=L('无本机语音，点此重试','No local voice. Retry');return}
 stop();const id=speechId;let at=0;speaking=true;
 button.textContent=L('停止','Stop');
 const next=()=>{
  if(id!==speechId)return;
  if(at>=text.length){stop();button.textContent=L('朗读','Listen');return}
  let end=Math.min(text.length,at+160);
  if(end<text.length){const part=text.slice(at,end),cut=Math.max(...['。','！','？','\n','. '].map(x=>part.lastIndexOf(x)));if(cut>28)end=at+cut+1}
  const line=new SpeechSynthesisUtterance(text.slice(at,end));at=end;line.rate=muse.rate();line.voice=voice;line.lang=voice.lang;
  line.onend=next;line.onerror=()=>{if(id===speechId){stop();button.textContent=L('重试朗读','Retry')}};speech.speak(line)
 };next()
}
function openPanel(title,html){
 inReader=false;stop();modal.className='';modal.innerHTML='<div class="inside"><div class="row between dialogtop"><h2>'+esc(title)+'</h2><button class="icon" aria-label="关闭" data-close>×</button></div>'+html+'</div>';
 if(!modal.open)modal.showModal();modal.scrollTop=0
}
modal.addEventListener('keydown',e=>{
 if(!inReader||e.target.closest('input,textarea,select')||e.altKey||e.metaKey||e.ctrlKey)return;
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  const btn=$(e.key==='ArrowLeft'?'prev':'next');
  if(btn&&!btn.disabled&&!e.repeat&&!(btn.id==='next'&&btn.dataset.last)){e.preventDefault();btn.click()}
 }
});
modal.addEventListener('close',()=>{
 if(modal.open)return;
 modal.classList.remove('promptDialog');
 stop();inReader=false;
 if(view==='shelf')shelf();else if(view==='saved')savedPage();else if(view==='me')profile();
 enhancePage();persist()
});
modal.addEventListener('click',e=>{if(e.target.closest('[data-close]'))modal.close()});
$('nav').onclick=e=>{let el=e.target.closest('[data-view]');if(el)go(el.dataset.view)};
root.onclick=e=>{
 const btn=e.target.closest('button');if(!btn)return;const d=btn.dataset;
 if(d.read!==undefined){const b=bookBy(d.read);if(b.done){b.pos=0;b.done=false;b.scroll={}}read(b)}
 if(d.list!==undefined)read(bookBy(d.list),true);
 if(d.filter){
  filter=d.filter;
  root.querySelectorAll('[data-filter]').forEach(el=>{
   const on=el.dataset.filter===filter;el.classList.toggle('on',on);el.setAttribute('aria-pressed',String(on))
  });
  renderBooks()
 }
 if(d.manage!==undefined)manage(bookBy(d.manage));
 if(d.add)importPanel();if(d.target)go(d.target);

};
function chapterBrowser(b){
 const list=modal.querySelector('.chapterlist');
 const head=document.createElement('div');head.className='tocHead';
 const searchLabel=L('查找章节标题或正文','Search titles or chapter text');
 head.innerHTML='<div class="tocRow"><h2>'+L('目录','Contents')+'</h2><button id="onlyMarks" aria-pressed="false">'+L('只看书签','Bookmarked')+' · '+b.marks.size+'</button></div>'+
  '<input type="search" id="chapterQuery" class="full" aria-label="'+searchLabel+'" placeholder="'+searchLabel+'">'+
  '<div class="tocRow"><span id="chapterCount" role="status"></span><button id="locate">'+L('定位当前章','Current chapter')+'</button></div>';
 list.before(head);
 const input=$('chapterQuery'),toggle=$('onlyMarks'),total=$('chapterCount');
 let marked=false,job=0,timer,openFirst=false;
 function paint(locate=false){
  if(!input.isConnected||!modal.open)return;
  clearTimeout(timer);
  const text=input.value.trim().toLowerCase(),id=++job;
  toggle.setAttribute('aria-pressed',String(marked));
  let pos=0,n=0;
  const results=document.createDocumentFragment();
  function scan(){
   if(id!==job||!input.isConnected||!modal.open)return;
   const start=performance.now();
   while(pos<b.chapters.length){
    const i=pos++,c=b.chapters[i];
    if(marked&&!b.marks.has(i))continue;
    const match=text?c.body.toLowerCase().indexOf(text):-1;
    if(!text||match!==-1||c.title.toLowerCase().includes(text)){
     const row=document.createElement('button');row.type='button';row.dataset.jump=i;
     row.disabled=!c.body;
     if(i===b.pos){row.className='now';row.setAttribute('aria-current','true')}
     const num=document.createElement('span');num.textContent=b.marks.has(i)?'◆':String(i+1).padStart(2,'0');
     const title=document.createElement('span');title.textContent=c.title+(c.body?'':L(' · 待补齐',' · Missing'));
     if(match>=0){
      const snippet=document.createElement('small');
      snippet.textContent=(match>15?'…':'')+c.body.slice(Math.max(0,match-15),match+text.length+24).trim()+(match+text.length+24<c.body.length?'…':'');
      title.append(snippet)
     }
     row.append(num,title);results.append(row);n++
    }
    if(performance.now()-start>10&&pos<b.chapters.length){
     total.textContent=L('正在查找…','Searching…');timer=setTimeout(scan,0);return
    }
   }
   total.textContent=L(n+' / '+b.chapters.length+' 章',n+' / '+b.chapters.length+' chapters');
   list.replaceChildren(results);list.scrollTop=0;list.inert=false;list.removeAttribute('aria-busy');
   if(!n){
    const empty=document.createElement('p');empty.className='tocEmpty';
    empty.textContent=marked&&!b.marks.size?L('还没有书签。阅读时点「书签」即可添加。','Tap Bookmark while reading to add a chapter.'):L('没有匹配的章节，换个词试试。','No matching chapters. Try a different word.');
    list.append(empty)
   }
   if(openFirst){openFirst=false;list.querySelector('[data-jump]:not(:disabled)')?.click();return}
   if(locate)list.querySelector('.now')?.scrollIntoView({block:'nearest'})
  }
  list.setAttribute('aria-busy','true');list.inert=true;
  scan();

 }
 input.oninput=()=>{openFirst=false;job++;clearTimeout(timer);list.inert=true;timer=setTimeout(()=>paint(),85)};
 input.onkeydown=e=>{
  if(e.key!=='Enter'||e.isComposing)return;
  e.preventDefault();if(list.inert){openFirst=true;paint();return}
  if(!list.inert)list.querySelector('[data-jump]:not(:disabled)')?.click()
 };
 toggle.onclick=()=>{marked=!marked;paint()};
 $('locate').onclick=()=>{input.value='';marked=false;paint(true)};
 list.onclick=e=>{
  const target=e.target.closest('[data-jump]');
  if(!target||target.disabled||list.inert)return;
  b.pos=Number(target.dataset.jump);b.done=false;
  read(b,false,input.value.trim())
 };
 paint(true)
}
function focusPassage(article,term){
 if(!term)return;
 const query=term.toLowerCase();
 for(const para of article.querySelectorAll('p')){
  const text=para.textContent,index=text.toLowerCase().indexOf(query);
  if(index<0)continue;
  const mark=document.createElement('mark');mark.textContent=text.slice(index,index+term.length);
  para.replaceChildren(text.slice(0,index),mark,text.slice(index+term.length));
  mark.scrollIntoView({block:'center'});return
 }
 article.scrollTop=0
}
function read(b,toc=false,term=''){
 stop();inReader=true;if(!toc){recent=b;b.read=true;persist()}modal.className='reader'+(dark?' dark':'');modal.style.setProperty('--size',size+'px');
 const ch=b.chapters[b.pos];
 const bar='<div class="bar"><button id="back">'+backArrow+L(view==='saved'?'收藏':'书架',view==='saved'?'Saved':'Books')+'</button><b class="short">'+esc(clip(b.name,13))+'</b><div><button aria-label="减小字号" id="minus">A−</button><button aria-label="放大字号" id="plus">A+</button><button id="theme">'+(dark?'日间':'夜读')+'</button></div></div>';
 const catalog='<div class="chapterlist"></div>';
 const body=toc?'':'<article id="article" tabindex="-1"><div class="end">'+(window.speechSynthesis?'<button id="listen">'+L('朗读','Listen')+'</button>':'')+'<button id="quickMark">'+(b.marks.has(b.pos)?'◆':'◇')+' '+L('书签','Bookmark')+'</button></div><h2>'+esc(ch.title)+'</h2>'+ch.body.split(/\n+/).filter(line=>line.trim()).map(x=>'<p>'+esc(x)+'</p>').join('')+'<div class="end"><button id="mark">'+(b.marks.has(b.pos)?'◆ 已加书签':'◇ 加书签')+'</button></div></article>';
 const next=b.chapters[b.pos+1];
 modal.innerHTML='<div class="reading">'+bar+(toc?catalog:body)+'<div class="bar bottom"><button id="toc">'+(toc?'回到正文':'目录')+'</button><span>'+(b.pos+1)+' / '+b.chapters.length+'</span><div><button id="prev" '+(b.pos===0||!b.chapters[b.pos-1]?.body?'disabled':'')+'>上一章</button><button id="next">'+(next?(next.body?'下一章':'待补齐'):count(b)===b.chapters.length?'读完':'查看缺章')+'</button></div></div></div>';
 if(!modal.open)modal.showModal();
 $('back').onclick=()=>modal.close();$('toc').onclick=()=>read(b,!toc);
 $('theme').onclick=()=>{dark=!dark;modal.classList.toggle('dark',dark);$('theme').textContent=dark?L('日间','Day'):L('夜读','Night');later()};
 for(const [id,n] of [['minus',-2],['plus',2]])$(id).onclick=()=>{
  const a=$('article'),ratio=a?a.scrollTop/Math.max(1,a.scrollHeight-a.clientHeight):0;
  size=Math.max(15,Math.min(33,size+n));modal.style.setProperty('--size',size+'px');
  if(a)a.scrollTop=ratio*(a.scrollHeight-a.clientHeight);later()
 };
 const jump=i=>{if(b.chapters[i]?.body){b.pos=i;b.done=false;read(b)}};

 if(!next||!next.body)$('next').dataset.last='true';
 $('prev').onclick=()=>jump(b.pos-1);$('next').onclick=()=>{if(next&&next.body)jump(b.pos+1);else if(count(b)<b.chapters.length)manage(b);else{b.done=true;persist();modal.close();notify('已记录为读完')}};
 if(toc)chapterBrowser(b);
 if(!toc){
  muse.reader(b,ch);
  const gap=document.createElement('button');gap.id='leading';
  const layout=()=>{
   $('article').style.lineHeight=String(spacing);
   gap.textContent=L('行距 ','Spacing ')+spacing.toFixed(1)
  };
  gap.onclick=()=>{const a=$('article'),r=a.scrollTop/Math.max(1,a.scrollHeight-a.clientHeight);spacing=spacing===2?2.4:spacing===2.4?1.6:2;layout();a.scrollTop=r*(a.scrollHeight-a.clientHeight);later()};
  $('quickMark').before(gap);layout();
  if($('listen'))$('listen').onclick=()=>listen(ch.body,$('listen'));
  $('quickMark').onclick=()=>$('mark').click();
  $('mark').onclick=()=>{if(b.marks.has(b.pos))b.marks.delete(b.pos);else b.marks.add(b.pos);persist().then(ok=>{if(!ok&&$('mark'))$('mark').textContent=L('未保存，请重试','Not saved. Retry')});$('quickMark').textContent=(b.marks.has(b.pos)?'◆':'◇')+' '+L('书签','Bookmark');$('mark').textContent=b.marks.has(b.pos)?'◆ 已加书签':'◇ 加书签'};
 const a=$('article');
 const quote=document.createElement('button');quote.id='quoteAction';
 const selectionBar=document.createElement('div');selectionBar.id='selectionBar';selectionBar.hidden=true;
 const keep=document.createElement('button');keep.id='keepQuote';keep.textContent=L('收藏原句','Save excerpt');
 selectionBar.append(quote);if(window.ShwannCollect)selectionBar.append(keep);
 const updateQuote=()=>{
  if(!a.isConnected)return;
  const choice=ui.getSelection?.()||document.getSelection();
  const text=choice?.toString().trim()||'';
  const inside=choice?.anchorNode&&(a.contains(choice.anchorNode)||choice.anchorNode===host);
  selectionBar.hidden=!inside||!text;quote.textContent=L('摘录成卡','Create quote')+(text.length>54?L(' · 前 54 字',' · First 54'):'');
  keep.onclick=()=>{
   if(!text||!inside)return;
   window.ShwannCollect.edit({kind:'note',title:ch.title,note:text,source:b.name+' · '+ch.title,tags:[L('书摘','Excerpt')]})
  };
  quote.onclick=()=>{
   if(!text)return;
   const excerpt=text.slice(0,54).replace(/[\uD800-\uDBFF]$/,'');
   choice.removeAllRanges();modal.close();sendBook(b,b.pos,excerpt)
  }
 };
 quote.onpointerdown=keep.onpointerdown=e=>e.preventDefault();
 a.after(selectionBar);
 for(const name of ['keyup','pointerup','touchend','selectstart'])a.addEventListener(name,()=>setTimeout(updateQuote,25));
 a.addEventListener('click',updateQuote);
 const meter=document.createElement('progress');meter.max=1;meter.className='pageMeter';meter.setAttribute('aria-label',L('章节进度','Chapter progress'));
 a.before(meter);meter.value=b.scroll[b.pos]||0;
 let touch;
 a.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
 a.addEventListener('touchend',e=>{
  if(!touch||e.touches.length||!e.changedTouches.length||window.getSelection()?.toString())return;
  const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
  if(Math.abs(dx)>85&&Math.abs(dx)>Math.abs(dy)*2.5)jump(b.pos+(dx<0?1:-1));touch=null
 },{passive:true});
 a.scrollTop=(b.scroll[b.pos]||0)*(a.scrollHeight-a.clientHeight);const which=b.pos;a.onscroll=()=>{if(!a.isConnected||!modal.open)return;b.scroll[which]=Math.min(1,Math.max(0,a.scrollTop/Math.max(1,a.scrollHeight-a.clientHeight)));meter.value=b.scroll[which];later()};
 a.focus({preventScroll:true});
 focusPassage(a,term)
 }
}

const glyphs={
 media:'M3 8h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8ZM3 8 2 5l18-3 1 4-18 2Zm5-4 2 3m4-4 2 3m-6 5 5 3-5 3Z',
 shelf:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14',
 create:'m10 3 2.5 6.5L19 12l-6.5 2.5L10 21l-2.5-6.5L1 12l6.5-2.5L10 3Zm9-2v6m-3-3h6m-3 13v4m-2-2h4',
 saved:'M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-5-7 5Z',
 me:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2c0-7 16-7 16 0v2',
 pic:'M3 4h18v16H3ZM3 17l6-6 4 4 3-3 5 5M15 8h.5',
 link:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
 clip:'M2 7h14v11H2Zm14 4 6-4v11l-6-4Z',
 music:'M9 18V6l12-3v12M9 18c0 4-7 4-7 1s7-4 7-1Zm12-3c0 4-7 4-7 1s7-4 7-1ZM9 10l12-3',
 grid:'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
 cut:'M7 8 20 20M7 16 20 4M8 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm0 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'
};
const icon=k=>'<svg width="23" height="23" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"><path d="'+glyphs[k]+'"/></svg>';
const navItems=[['media','影视'],['shelf','书籍'],['create','创意'],['saved','收藏'],['me','我的']];
$('nav').innerHTML=navItems.map(([k,n])=>'<button data-view="'+k+'" class="'+(k==='create'?'center':'')+'">'+icon(k)+n+'</button>').join('');
const sites=[
 {name:'剑来',author:'烽火戏诸侯',site:'纵横中文网',url:'https://www.zongheng.com/detail/672340?tabsName=catalogue', hosts:['www.zongheng.com','book.zongheng.com','m.zongheng.com','zongheng.com'],path:/^\/(?:detail\/672340|showchapter\/672340\.html|book\/672340(?:\.html)?)\/?$/},
 {name:'斗破苍穹',author:'天蚕土豆',site:'起点中文网',url:'https://www.qidian.com/book/1209977/',hosts:['www.qidian.com','book.qidian.com','m.qidian.com','qidian.com'],path:/^\/(?:book|info|list)\/1209977\/?$/}
];
const savedSites=new Set();
function siteIndex(input){
 const s=input.trim().replace(/^《(.+)》$/,'$1');const idx=sites.findIndex(o=>o.name===s);
 if(idx!==-1)return idx;
 try{const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password||u.port)return -1;
 return sites.findIndex(o=>o.hosts.includes(u.hostname)&&o.path.test(u.pathname))}catch{return -1}
}
function hotLinks(){return sites.map((o,i)=>'<button class="light" data-site="'+i+'">'+(savedSites.has(i)?'◆ ':'')+'《'+o.name+'》</button>').join('')}
function official(i){
 const b=sites[i];
 openPanel('《'+b.name+'》','<p>'+b.author+'　·　'+b.site+'</p><div class="notice"><b>暂未确认可免费获取全本</b><br>可以收藏正版入口。试读、付费和限免以书站当前页面为准，书架仅保留链接。</div><div class="stack"><a href="'+b.url+'" target="_blank" rel="noopener noreferrer">打开'+b.site+'查看作品</a><button class="primary" id="pin">'+(savedSites.has(i)?'取消收藏入口':'收藏正版入口')+'</button><button class="light" id="fromfile">导入本地 TXT 或 EPUB</button></div>');
 $('pin').onclick=()=>{if(savedSites.has(i))savedSites.delete(i);else savedSites.add(i);modal.close();notify(savedSites.has(i)?'已加入「收藏」的书籍入口':'已取消收藏')};
 $('fromfile').onclick=()=>{importPanel();$('txtFile').click()}
}
ui.addEventListener('click',e=>{const t=e.target.closest('[data-site]');if(t)official(+t.dataset.site)});
function splitText(s){
 const text=s.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').trim();
 if(!text||text.includes('\0'))throw Error('请选用非空的纯文本文件。');
 const pattern=/^[ \t　]*(?:第[零〇一二两三四五六七八九十百千万亿0-9０-９]+[章回节卷部]|chapter[ \t]+\d+)[^\n]{0,64}$/gmi;
 const list=[];let last=0,title='前言',n=0;
 for(const m of text.matchAll(pattern)){
  if(++n>2500)throw Error('章节超过 2500 个，请拆分文件。');
  const body=text.slice(last,m.index).trim();if(body)list.push([title,body]);
  title=m[0].trim();last=m.index+m[0].length
 }
 const end=text.slice(last).trim();if(end)list.push([last?title:'正文',end]);
 if(!list.length)list.push(['正文',text]);return list
}
let draft={line:'',by:'',tone:0,stamp:''},artId=0,activeArt=null,works=[];
const ratios={'4:5':[900,1125],'1:1':[1080,1080],'9:16':[900,1600],'16:9':[1600,900]};
function equalArt(a,b){
 return !!a&&!!b&&a.line===b.line&&a.by===b.by&&a.photo===b.photo&&a.tone===b.tone&&(a.ratio||'4:5')===(b.ratio||'4:5')
}
const hasArt=a=>!!(a?.line?.trim()||a?.by?.trim()||a?.photo);
function replaceDraft(next,id=null,resume=-1){
 const keep=hasArt(draft)&&!works.some(w=>equalArt(w,draft))&&!equalArt(next,draft);
 if(resume>=0)drafts=drafts.filter((_,i)=>i!==resume);
 if(keep&&!drafts.some(w=>equalArt(w,draft)))drafts=[{...draft},...drafts];
 draft={...next};activeArt=id;bgImage=null;
 // Save the old draft and the replacement as one revision, even when a debounce is pending.
 const saving=persist(keep||resume>=0);
 rooms.delete('create');return go('create',true,false).then(async()=>{
  if(await saving&&keep)notify(L('上一份已存入草稿箱','Previous edit moved to Drafts'))
 })
}
function draftList(){
 openPanel(L('草稿箱','Drafts'),'<p>'+L('切换作品时自动保留未完成的编辑。','Unfinished edits stay here when you switch cards.')+'</p>'+
 (drafts.map((a,i)=>'<div class="row rule"><button class="choice txt" data-draft="'+i+'">'+esc(clip(a.line||a.by||L('照片草稿','Photo draft'),32))+'</button><button class="error" data-drop="'+i+'">'+L('移除','Remove')+'</button></div>').join('')||'<div class="notice">'+L('暂无其他草稿','No other drafts')+'</div>'));
 modal.querySelectorAll('[data-draft]').forEach(t=>t.onclick=()=>{const i=+t.dataset.draft;modal.close();replaceDraft(drafts[i],null,i)});
 modal.querySelectorAll('[data-drop]').forEach(t=>t.onclick=async()=>{
  const i=+t.dataset.drop;trash=[{...drafts[i],wasDraft:true},...trash];drafts=drafts.filter((_,n)=>n!==i);
  if(await persist(true))notify(L('已移至收藏回收站','Moved to Saved → Trash'));modal.close();creative();enhancePage()
 })
}
function sendBook(b,i,line=''){
 replaceDraft({line,by:clip('读《'+b.name+'》 · '+b.chapters[i].title,22),tone:b.tone,stamp:''}).then(()=>$('line')?.focus({preventScroll:true}))
}

function drawCard(c,d,photo=bgImage,thumbnail=0){
 const [width,height]=ratios[d.ratio]||ratios['4:5'];
 const factor=thumbnail?thumbnail/Math.max(width,height):1;
 c.width=Math.round(width*factor);c.height=Math.round(height*factor);const ctx=c.getContext('2d'),p=colors[d.tone];
 ctx.scale(factor,factor);ctx.save();ctx.scale(width/900,height/1125);
 const g=ctx.createLinearGradient(0,0,0,1125);[0,.54,.8,1].forEach((n,i)=>g.addColorStop(n,p[i]));ctx.fillStyle=g;ctx.fillRect(0,0,900,1125);
 ctx.fillStyle='#fff9';for(let n=1;n<=80;n++){ctx.beginPath();ctx.arc((n*997)%900,(n*n*689)%810,1+n%3/2,0,Math.PI*2);ctx.fill()}
 ctx.fillStyle='#ffe5b5';ctx.beginPath();ctx.ellipse(707,705,68,68*(width/900)/(height/1125),0,0,Math.PI*2);ctx.fill();
 for(let i=0;i<3;i++){ctx.globalAlpha=.38+i*.3;ctx.fillStyle=p[3];ctx.beginPath();ctx.moveTo(-1,1130);for(let x=-1;x<950;x+=17)ctx.lineTo(x,785+100*i+64*Math.sin(x*.0068+i*2.23)+14*Math.sin(x*.017+i));ctx.lineTo(950,1130);ctx.fill()}ctx.globalAlpha=1;
 ctx.restore();
 if(d.photo && photo && photo.src===d.photo){
  const k=Math.max(width/photo.width,height/photo.height),w=k*photo.width,h=k*photo.height;
  ctx.drawImage(photo,(width-w)/2,(height-h)/2,w,h);ctx.fillStyle='#12102888';ctx.fillRect(0,0,width,height)
 }
 const scale=Math.min(width/900,height/1125);
 ctx.scale(scale,scale);
 const pageWidth=width/scale,pageHeight=height/scale;
 const left=Math.round(pageWidth*.08),limit=Math.round(pageWidth*.84);
 const top=pageHeight*.245;
 ctx.fillStyle='#fff3de';ctx.fillRect(left,pageHeight*.12,64,3);
 // Respect intentional line breaks. Reflow even very tall notes before drawing the signature.
 const text=d.line.trim().replace(/\r\n?/g,'\n');
 const paragraphs=text.split('\n').map(s=>Array.from(s));
 let rows,leading,pt=width>height?66:49;
 do{
  ctx.font='bold '+pt+'px "Songti SC", SimSun, serif';
  rows=[];
  for(const paragraph of paragraphs){
   let row='';
   for(const ch of paragraph){
    if(row&&ctx.measureText(row+ch).width>limit){rows.push(row);row=''}
    row+=ch
   }
   rows.push(row)
  }
  leading=pt*1.62;pt-=2
 }while(top+(rows.length-1)*leading>pageHeight*.78&&pt>=11);
 ctx.fillStyle='#fff';
 rows.forEach((row,i)=>ctx.fillText(row,left,top+i*leading,limit));
 const last=top+(rows.length-1)*leading;
 ctx.font=(width>height?'34':'27')+'px sans-serif';ctx.fillStyle='#fff9e7';
 ctx.fillText(d.by,left,Math.max(pageHeight*.525,last+70),limit);
 if(d.stamp){ctx.textAlign='right';ctx.fillText(d.stamp,pageWidth-left,pageHeight*.945);ctx.textAlign='left'}
}
// GALLERY_MODULE
// AI_MODULE
// MUSE_MODULE
const editSessions=new WeakMap();
function creative(){
 root.innerHTML='<div class="row between title"><div><h1>'+L('AI 创作中心','AI Studio')+'</h1><p>'+L('从一句话、一张照片，开始创作。','Start with a thought or a photo.')+'</p></div><button class="light" id="drafts">'+L("草稿箱","Drafts")+' · '+drafts.length+'</button></div><div class="cols"><section class="panel"><div class="row between"><h2>灵感卡片</h2><button id="clearDraft" class="plain">新建空白</button></div><p>可以从空白开始，也能为照片配上自己的文字。</p><div class="actions"><button id="bgPick" class="light">选择照片</button><button id="undoPic">移除照片</button><input hidden type="file" id="bg" accept="image/*"></div><div class="stack space"><label><b>我的文字</b><textarea id="line" rows="3" maxlength="54" placeholder="读到这里，你想到了什么？"></textarea></label><label><b>落款</b><input type="text" id="by" class="full" maxlength="22" placeholder="写下署名或来源"></label><div><b>画面色调</b><div class="palette">'+['暮色','山林','落日','海风','紫夜'].map((t,i)=>'<button data-color="'+i+'" class="t'+i+'">'+t+'</button>').join('')+'</div></div></div><div class="actions"><button class="primary" id="pinArt"></button><button class="light" id="export">导出 PNG</button></div><p id="errArt" role="status"></p><button id="retrySave" hidden class="light">'+L('重试保存','Retry save')+'</button></section><section class="panel"><div class="artwrap" id="art"><canvas id="card" aria-label="实时卡片预览"></canvas></div><div class="sizePick"><p class="centered" id="sizeLabel"></p><div role="group" aria-label="画幅 Ratio" class="formats">'+Object.keys(ratios).map(k=>'<button data-format="'+k+'">'+k+'</button>').join('')+'</div></div></section></div>';
 gallery.entry();aiCenter.entry();muse.entry('create');
 $('line').value=draft.line;$('by').value=draft.by;
 const card=$('card'),editor=$('line'),owner=draft;
 if(!editSessions.has(owner))editSessions.set(owner,{undo:[],redo:[]});
 const {undo,redo}=editSessions.get(owner);
 const copy=document.createElement('button');copy.className='light';copy.id='copyCard';copy.textContent=L('另存副本','Save a copy');
 $('pinArt').after(copy);
 const art=$('art');
 art.setAttribute('role','button');art.tabIndex=0;
 art.setAttribute('aria-label',L('放大预览，或拖入照片','Enlarge preview or drop a photo'));
 art.insertAdjacentHTML('beforeend','<span class="zoomArt">'+symbol('M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5')+'</span>');
 const toolbar=document.createElement('div');toolbar.className='edits';
 const rewind=symbol('m8 5-5 5 5 5M4 10h10a6 6 0 0 1 6 6v3');
 toolbar.innerHTML='<button type="button" id="earlier" aria-label="'+L('撤销','Undo')+'">'+rewind+'</button><button type="button" id="again" aria-label="'+L('重做','Redo')+'">'+rewind+'</button><span id="letterCount"></span>';
 editor.closest('label').after(toolbar);
 const updateEdits=()=>{
  $('earlier').disabled=!undo.length;$('again').disabled=!redo.length;
  $('letterCount').textContent=editor.value.length+' / '+editor.maxLength
 };
 function zoom(){
  if(!card.isConnected)return;
  openPanel(L('作品预览','Card preview'),'<canvas id="largeCard"></canvas><div class="end space"><button class="light" data-close>'+L('继续编辑','Edit')+'</button><button class="primary" id="savePNG">'+L('导出 PNG','Export PNG')+'</button></div>');
  const large=$('largeCard');large.width=card.width;large.height=card.height;
  large.getContext('2d').drawImage(card,0,0);
  $('savePNG').disabled=$('export').disabled;$('savePNG').onclick=()=>{modal.close();exportCard()};
  if(!desk&&!lan&&typeof downloadBlob==='function'&&navigator.share&&navigator.canShare){
   const share=document.createElement('button');share.className='light';
   share.textContent=L('分享','Share');share.disabled=$('export').disabled;
   share.onclick=()=>{modal.close();exportCard(true)};$('savePNG').before(share)
  }
 }
 art.onclick=zoom;
 art.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();zoom()}};
 let lastEdit='',lastTime=0,request=0;
 const live=()=>owner===draft&&card.isConnected&&view==='create';
 function remember(k=''){
  const now=Date.now();
  if(!k||k!==lastEdit||now-lastTime>600){undo.push({...draft});if(undo.length>32)undo.shift()}
  lastEdit=k;lastTime=now;redo.length=0
 }
 function replay(from,to){
  if(!from.length||!live())return;
  request++;lastEdit='';to.push({...draft});
  const item=from.pop();
  for(const key of Object.keys(draft))if(!(key in item))delete draft[key];
  Object.assign(draft,item);
  editor.value=draft.line;$('by').value=draft.by;
  redraw();
  if(draft.photo&&bgImage?.src!==draft.photo)loadBG().then(()=>{if(live())redraw(false)}).catch(readError)
 }
 $('earlier').onclick=()=>replay(undo,redo);$('again').onclick=()=>replay(redo,undo);
 const zone=card.closest('.cols');
 zone.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.isComposing)return;
  const k=e.key.toLowerCase();if(k!=='z'&&k!=='y')return;
  e.preventDefault();$(e.shiftKey||k==='y'?'again':'earlier').click()
 });
 async function chooseImage(file){
  if(!file)return;
  const n=++request;
  try{
   const data=await resized(file),img=new Image();img.src=data;await img.decode();
   if(request!==n||!live())return;
   remember();draft.photo=data;bgImage=img;redraw()
  }catch{if(live())notify(L('请使用能打开的图片文件，最大 32 MB','Choose a supported image up to 32 MB'))}
 }
 $('bgPick').onclick=()=>$('bg').click();
 $('bg').onchange=e=>{chooseImage(e.target.files[0]);e.target.value=''};
 $('undoPic').onclick=()=>{request++;remember();delete draft.photo;bgImage=null;redraw()};
 zone.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();art.classList.add('dragIn')}});
 zone.addEventListener('dragleave',e=>{if(!zone.contains(e.relatedTarget))art.classList.remove('dragIn')});
 zone.addEventListener('drop',e=>{e.preventDefault();art.classList.remove('dragIn');chooseImage(e.dataTransfer.files[0])});
 if(draft.photo)loadBG().then(()=>{if(live())redraw(false)}).catch(()=>notify(L('照片读取失败','Photo unavailable')));

 function redraw(changed=true){
  if(!live())return;
  updateEdits();
  $('undoPic').hidden=!draft.photo;if(changed)later();
  const ratio=draft.ratio||'4:5';
  $('sizeLabel').textContent=ratios[ratio].join(' × ')+' px';
  root.querySelectorAll('[data-format]').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.format===ratio)));
  $('pinArt').textContent=activeArt===null?L('存入收藏','Save card'):L('更新作品','Update card');
  root.querySelectorAll('[data-color]').forEach(t=>{t.classList.toggle('selected',+t.dataset.color===draft.tone);t.setAttribute('aria-pressed',String(+t.dataset.color===draft.tone))});
  $('errArt').textContent=hasArt(draft)||status==='error'?stateText():L('写下文字即可保存或导出。','Add text to save or export.');
  $('pinArt').disabled=$('export').disabled=!draft.line.trim()||!!(draft.photo&&bgImage?.src!==draft.photo);
  copy.hidden=activeArt===null||equalArt(works.find(a=>a.id===activeArt),draft);
  copy.disabled=$('pinArt').disabled;
  drawCard($('card'),draft)
 }
 root.querySelectorAll('[data-color]').forEach(t=>t.onclick=()=>{if(draft.tone!==+t.dataset.color){remember();draft.tone=+t.dataset.color;redraw()}});
 for(const k of ['line','by'])$(k).oninput=()=>{remember(k);draft[k]=$(k).value;redraw()};
 $('clearDraft').onclick=()=>replaceDraft({line:'',by:'',tone:0,stamp:''}).then(()=>$('line')?.focus());
 $('drafts').onclick=draftList;
 $('retrySave').hidden=status!=='error';$('retrySave').onclick=()=>persist();
 root.querySelectorAll('[data-format]').forEach(t=>t.onclick=()=>{if((draft.ratio||'4:5')!==t.dataset.format){remember();draft.ratio=t.dataset.format;redraw()}});
 let saving=false;
 async function saveCard(duplicate){
  if(saving||!live()||$('pinArt').disabled)return;
  saving=true;
  const button=$('pinArt');
  if(duplicate)activeArt=null;
  rooms.delete('category');rooms.delete('savedFilter');rooms.delete('saved');
  if(activeArt===null)activeArt=++artId;
  works=[{...draft,id:activeArt},...works.filter(o=>o.id!==activeArt)];
  redraw(false);button.disabled=true;
  const ok=await persist(true);saving=false;
  if(button.isConnected){redraw(false);if(ok)notify(duplicate?L('已另存副本，原作保留','Saved a copy. Original kept.'):L('作品已保存到收藏','Saved to collection'))}
 }
 $('pinArt').onclick=()=>saveCard(false);
 copy.onclick=()=>saveCard(true);
 async function exportCard(share=false){
  if(!live()||$('export').disabled)return;
  try{
   const blob=await new Promise(resolve=>card.toBlob(resolve,'image/png'));
   if(!blob)throw Error('PNG');
   const file='Shwann-'+Date.now()+'.png';
   if(!share&&!desk&&!lan&&typeof downloadBlob==='function')downloadBlob(blob,file);
   else if(typeof exportFile==='function')await exportFile(blob,file);
   else{
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),45000)
   }
  }catch{notify(L('导出取消或失败','Export cancelled or failed'))}
 }
 $('export').onclick=()=>exportCard();
 redraw(false)
}


function marks(){return books.flatMap(b=>Array.from(b.marks,i=>[b,i]))}

let bgImage=null, mediaItems=[], lastScope='', delta, loaded=false, queued=Promise.resolve();
const service='https://shwann.neighborlyhatch10.chatgpt.site';
const ghBook='https://www.gutenberg.org/ebooks/24264';
const pubText='https://www.gutenberg.org/cache/epub/24264/pg24264.txt';
const readError=()=>notify(L('未能读写本机存储，请检查可用空间和权限。','Device storage unavailable. Check free space and permissions.'));
const pocket=()=>typeof Pocket!=='undefined'&&Pocket.user?Pocket:null;
function scope(){
 if(desk)return 'windows/'+(document.getElementById('who')?.textContent||'');
 return pocket()?'pocket/'+pocket().user.keyname:'local'
}
async function storage(key,value,light=false){
 if(key.startsWith('pocket/')){
  const p=pocket();if(!p||scope()!==key)throw Error('session');
  const id=light?'hub241edits':'hub24';return value===undefined?p.get(id,null):p.put(id,value)
 }
 const writing=value!==undefined;
 if(location.protocol==='file:'&&window.webkit?.messageHandlers?.shwann){
  const data=await sendMessage('file',{key:light?'shwann241edits':'shwann24books',...(writing?{value:JSON.stringify(value)}:{})});
  return writing?null:JSON.parse(data||'null')
 }
 return new Promise((ok,fail)=>{
  const r=indexedDB.open('ShwannWorkspace24',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('workspaces');
  r.onerror=r.onblocked=()=>fail(Error('storage'));
  r.onsuccess=()=>{const d=r.result;
   try{const tx=d.transaction('workspaces',writing?'readwrite':'readonly'),store=tx.objectStore('workspaces');
    const id=light?[key,'edits241']:key;
    const q=writing?store.put(value,id):store.get(id);
    tx.oncomplete=()=>{d.close();ok(q.result)};tx.onabort=()=>{d.close();fail(Error('storage'))}
   }catch(e){d.close();fail(e)}
  }
 })
}
// v2.4 data stays readable. Store lightweight edits separately from chapter text
// and the image library. A new full snapshot invalidates previous edits on disk.
let revision='', drafts=[], trash=[], spacing=2, lastBackup=0, dirtyBase=false, saveTicket=0;
let status='idle';
const stateText=()=>({
 idle:L('本机自动保留草稿。','Drafts are saved on this device.'),
 busy:L('正在保存…','Saving…'),ok:L('已保存到本机','Saved on this device'),
 error:L('未保存，请检查空间或导出备份。','Not saved. Check storage or export a backup.')
})[status];
function showSave(next){
 status=next;
 muse.saveStatus();if($('errArt'))$('errArt').textContent=stateText();
 if($('saveState'))$('saveState').textContent=stateText();
 if($('retrySave'))$('retrySave').hidden=status!=='error';
}
function edits(){
 return {recent:recent?.id,sites:[...savedSites],draft:{...draft},activeArt,size,dark,spacing,lastBackup,
  progress:books.map(b=>({id:b.id,pos:b.pos,read:b.read,done:b.done,scroll:{...b.scroll},marks:[...b.marks]}))}
}
function snapshot(){
 const {progress,...rest}=edits();
 return {...rest,muse:muse.snapshot(),ai:aiCenter.snapshot(),gallery:gallery.snapshot(),books:books.map((b,i)=>({...b,...progress[i]})),works:[...works],drafts:[...drafts],trash:[...trash],artId}
}
function later(){
 clearTimeout(delta);showSave('busy');
 delta=setTimeout(()=>persist(),550)
}
function persist(full=false){
 clearTimeout(delta);delta=null;
 if(!loaded||lastScope!==scope())return Promise.resolve(false);
 if(full)dirtyBase=true;
 const key=lastScope, ticket=++saveTicket, writeBase=dirtyBase, data=writeBase?snapshot():edits();
 showSave('busy');
 queued=queued.then(async()=>{
  if(key!==scope())return false;
  try{
   if(writeBase){
    const rev=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    await storage(key,{...data,rev});
    revision=rev;
   }else await storage(key,{...data,rev:revision},true);
   if(ticket===saveTicket&&key===scope()){
    if(writeBase)dirtyBase=false;
    showSave('ok')
   }
   return true
  }catch{
   if(key===scope()){showSave('error');readError()}
   return false
  }
 });
 return queued
}
function applyData(data){
 if(!data)rooms.clear();
 muse.load(data?.muse);gallery.load(data?.gallery);aiCenter.load(data?.ai);
 books=(data?.books||[]).map(b=>({...b,marks:new Set(b.marks)}));
 recent=bookBy(data?.recent)||books[0];savedSites.clear();for(const i of data?.sites||[])if(sites[i])savedSites.add(i);
 works=data?.works||[];draft=data?.draft||{line:'',by:'',tone:0,stamp:''};artId=data?.artId||0;activeArt=data?.activeArt??null;
 drafts=data?.drafts||[];trash=data?.trash||[];spacing=data?.spacing||2;lastBackup=data?.lastBackup||0;
 size=data?.size||21;dark=!!data?.dark;query='';filter='all';bgImage=null;mediaItems=[]
}
let loading=null;
async function hydrate(preview=false){
 const key=scope();if(key===lastScope&&loaded)return;
 if(loading?.key===key){
  await loading.promise;
  if(!preview&&!loaded&&scope()===key)return hydrate();
  return
 }
 const task={key,promise:loadScope(key,preview)};
 loading=task;
 try{await task.promise}finally{if(loading===task)loading=null}
}
async function loadScope(key,preview){
 loaded=false;lastScope=key;applyData();await queued;
 let data=await storage(key);
 // A read-only home preview must not cache a made-up empty workspace.
 if(preview&&!data)return;
 const changes=await storage(key,undefined,true);
 if(key!==scope()||lastScope!==key)return;
 if(!data)data={books:[{...imported,scroll:{},marks:[],key:'original-bridge'}]};
 revision=data.rev||'';dirtyBase=false;
 if(changes&&changes.rev===revision){
  const map=new Map(changes.progress.map(p=>[p.id,p]));
  data={...data,...changes,books:data.books.map(b=>({...b,...map.get(b.id)}))}
 }
 applyData(data);loaded=true;showSave('idle')
}

window.addEventListener('pagehide',()=>{if(delta)persist()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)persist()});
function loadBG(){const img=new Image(),photo=draft.photo;img.src=photo;return img.decode().then(()=>{if(draft.photo===photo)bgImage=img})}
async function resized(blob){
 if(!blob||!blob.type.startsWith('image/')||blob.size>32*1024**2)throw Error();
 const url=URL.createObjectURL(blob);try{
  const img=new Image();img.src=url;await img.decode();
  const c=document.createElement('canvas'),k=Math.min(1,1500/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(k*img.width));c.height=Math.max(1,Math.round(k*img.height));
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.88)
 }finally{URL.revokeObjectURL(url)}
}
function manage(b){
 openPanel(clip(b.name),'<p class="mute">'+esc(b.author)+' · '+b.chapters.length+L(' 章',' chapters')+' · '+b.marks.size+L(' 个书签',' bookmarks')+'</p><div class="stack space"><button id="toc" class="light">目录和书签</button><button class="light" id="review">写感想</button><button class="error" id="remove">从书架移除</button></div>');
 $('toc').onclick=()=>read(b,true);
 $('review').onclick=()=>{modal.close();sendBook(b,b.pos)};
 $('remove').onclick=()=>{
  openPanel(L('确认移除？','Remove book?'),'<p>'+L('原文件将保留。此设备的阅读进度与书签将一并移除。','Keeps the original file. Removes progress and bookmarks on this device.')+'</p><div class="end space"><button data-close>取消</button><button class="primary" id="yes">确认移除</button></div>');
  $('yes').onclick=()=>{books=books.filter(x=>x!==b);if(recent===b)recent=books[0];persist(true);modal.close()}
 }
}
// EPUB is parsed only as data. Read the OPF spine and extract text, never inject book markup.
async function epub(bytes){
 const v=new DataView(bytes),n=v.byteLength,u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
 const utf=new TextDecoder(),zip=new Map();
 let end=n-22;for(;end>=Math.max(0,n-65557)&&u32(end)!==0x06054b50;end--){}
 if(end<0||u32(end)!==0x06054b50||u16(end+10)>8000)throw Error('zip');
 let cursor=u32(end+16),budget=32*1024**2;
 for(let i=0;i<u16(end+10);i++){
  if(u32(cursor)!==0x02014b50)throw Error('zip');
  const l=u16(cursor+28),key=utf.decode(bytes.slice(cursor+46,cursor+46+l));
  if(zip.has(key))throw Error('duplicate');
  zip.set(key,cursor);cursor+=46+l+u16(cursor+30)+u16(cursor+32)
 }
 async function extract(key){
  const off=zip.get(key);if(off===undefined||u16(off+8)&1)throw Error('encrypted');
  const method=u16(off+10),size=u32(off+24),z=u32(off+20),at=u32(off+42),start=at+30+u16(at+26)+u16(at+28);
  if(size>5*1024**2||(budget-=size)<0||start+z>n||u32(at)!==0x04034b50||![0,8].includes(method))throw Error('size');
  const raw=bytes.slice(start,start+z);if(!method){if(z!==size)throw Error();return utf.decode(raw)}
  const r=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),out=new Uint8Array(size);
  let pos=0;try{for(;;){const x=await r.read();if(x.done)break;out.set(x.value,pos);pos+=x.value.length}}finally{r.cancel().catch(()=>{})}
  if(pos!==size)throw Error('truncated');return utf.decode(out)
 }
 async function xml(path){
  const s=await extract(path);if(/<!ENTITY/i.test(s))throw Error('unsupported');
  const doc=new DOMParser().parseFromString(s.replace(/<!DOCTYPE[^>]*>/ig,'').replace(/&nbsp;/g,' '),'application/xml');
  if(doc.querySelector('parsererror'))throw Error('invalid xml');return doc
 }
 const path=(await xml('META-INF/container.xml')).getElementsByTagNameNS('*','rootfile')[0].getAttribute('full-path');
 const opf=await xml(path),tags=(doc,k)=>Array.from(doc.getElementsByTagNameNS('*',k)),get=k=>tags(opf,k)[0]?.textContent.trim();
 const files=new Map(tags(opf,'item').map(el=>[el.getAttribute('id'),el]));
 const chapters=[];
 for(const link of tags(opf,'itemref')){
  const row=files.get(link.getAttribute('idref'));if(!row)throw Error('incomplete');
  if(!/html/.test(row.getAttribute('media-type')))continue;
  const ref=new URL(row.getAttribute('href'),'https://epub.invalid/'+path);
  if(ref.origin!=='https://epub.invalid')throw Error('external');
  const d=await xml(decodeURIComponent(ref.pathname.slice(1))),body=tags(d,'body')[0];if(!body)throw Error('empty');
  for(const el of Array.from(body.getElementsByTagName('*'))){
   if(/^(style|script|iframe|object|svg|noscript)$/i.test(el.localName))el.remove();
   else if(/^(p|div|li|br|h[1-6])$/i.test(el.localName))el.append('\n')
  }
  const title=(tags(body,'h1')[0]||tags(body,'h2')[0]||tags(d,'title')[0])?.textContent.trim();
  const text=body.textContent.trim();if(text)chapters.push([clip(title||L('章节 ','Section ')+(chapters.length+1),100),text]);
  if(chapters.length>2500)throw Error('many')
 }
 if(!chapters.length)throw Error('empty');
 return {name:get('title'),author:get('creator'),chapters}
}
function confirmImport(b){
 const old=books.find(a=>a.key===b.key);
 const extend=!old&&books.find(a=>a.name===b.name&&a.author===b.author&&a.chapters.length<b.chapters.length&&a.chapters.every((c,i)=>c.title===b.chapters[i].title&&c.body===b.chapters[i].body));
 openPanel(L('确认导入','Review import'),'<h3 class="txt">'+esc(clip(b.name,54))+'</h3><p class="mute">'+esc(clip(b.author,60))+'</p><div class="catalog">'+b.chapters.slice(0,50).map(c=>'<div class="entry">'+esc(c.title)+'</div>').join('')+'</div><b>'+b.chapters.length+L(' 个章节或分段',' sections')+'</b><p class="mute">'+(old?L('已在书架中，将保留进度和书签。','Already in your shelf. Progress retained.'):L('目录根据当前版本生成。核对内容后再加入书架。','Check the detected contents before saving.'))+'</p><div class="end space"><button id="another">返回</button><button id="confirm" class="primary">'+(old?L('打开已有书籍','Open existing book'):extend?L('追加 '+(b.chapters.length-extend.chapters.length)+' 章','Append new chapters'):L('加入书架','Add to shelf'))+'</button></div>');
 $('another').onclick=importPanel;
 $('confirm').onclick=async()=>{
  if(old){modal.close();await go('shelf');read(old);return}
  if(extend){
   const prev=snapshot(),idx=books.indexOf(extend);
   books[idx]={...extend,key:b.key,chapters:b.chapters,done:false};recent=books[idx];
   if(!await persist(true)){applyData(prev);return}modal.close();go('shelf');return
  }
  $('confirm').disabled=true;const previous=recent;books.unshift(b);recent=b;filter='all';query='';
  if(!await persist(true)){books=books.filter(x=>x!==b);recent=previous;openPanel(L('保存失败','Could not save'),L('存储空间不足或无权限，请先备份并检查可用空间。','Check available storage or permissions.'));return}
  modal.close();go('shelf')
 }
}
function importPanel(){
 openPanel(L('导入书籍','Import book'),'<div class="stack"><button class="primary full" id="choose">选择 TXT 或 EPUB</button><input hidden type="file" id="txtFile" accept=".txt,.epub,text/plain,application/epub+zip"><small>'+L('本机处理 · 20 MB 以内 · EPUB 仅导入未加密的正文','Local only · Up to 20 MB · Unencrypted EPUB text only')+'</small><div class="rule"><b>书名或正版链接</b></div><input type="text" aria-label="URL" id="bookURL" placeholder="https://…"><div class="actions">'+hotLinks()+'</div><button class="light" id="identify">识别书籍</button><p role="alert" id="msg" class="error" hidden></p></div><button class="choice" id="publicBook">'+icon('shelf')+'<div>紅樓夢 · 曹雪芹<small>Project Gutenberg #24264 · '+L('在线导入公开版本','Import public edition online')+'</small></div></button><button class="choice" id="own">'+icon('create')+'<div>第七座桥 · 迟夏<small>'+L('随附原创短篇 · 5 章 · 离线可读','Included short story · 5 chapters · Offline')+'</small></div></button>');
 const msg=$('msg'),input=$('txtFile'),warn=m=>{msg.hidden=false;msg.textContent=m};
 $('choose').onclick=()=>input.click();
 input.onchange=async()=>{
  const f=input.files[0];if(!f)return;
  input.value='';if(!/\.(txt|epub)$/i.test(f.name)||f.size>20*1024**2)return warn(L('请选择 20 MB 以内的 TXT 或 EPUB 文件。','Select TXT or EPUB up to 20 MB.'));
  try{
   msg.hidden=false;msg.textContent=L('正在整理目录…','Indexing…');
   const bytes=await f.arrayBuffer(),isEP=/\.epub$/i.test(f.name);
   let data;
   if(isEP)data=await epub(bytes);
   else{
    let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{text=new TextDecoder('gb18030',{fatal:true}).decode(bytes)}
    data={chapters:splitText(text)}
   }
   const b=novel(Date.now(),data.name||f.name.replace(/\.[^.]+$/,''),data.author||(isEP?'EPUB':'TXT'),books.length%5,data.chapters);
   b.key=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('-'):JSON.stringify([f.name,f.size,f.lastModified]);
   if(input.isConnected&&modal.open)confirmImport(b)
  }catch{warn(L('无法导入。请检查文件编码、加密状态和格式，或改用 UTF-8 TXT。','Cannot import. Check format, encoding and protection or use UTF-8 TXT.'))}
 };
 $('own').onclick=()=>confirmImport({...imported,key:'original-bridge',marks:new Set(),scroll:{}});
 const fetchBook=async()=>{
  if($('publicBook').disabled)return;
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),30000);

  modal.addEventListener('close',()=>ctl.abort(),{once:true});
  msg.hidden=false;msg.textContent=L('正在读取公开版本…','Loading the public edition…');
  const btn=$('publicBook');btn.disabled=true;
  try{
   const base=location.protocol==='file:'||desk||lan||window.Mobile?service:'';
   const response=await fetch(base+'/books/24264.txt',{credentials:'omit',signal:ctl.signal});
   if(!response.ok)throw Error();
   const s=await response.text();if(!s.includes('END OF THE PROJECT GUTENBERG')||s.length<600000)throw Error();
   // This edition includes running text that starts with a chapter reference
   // and a repeated heading for chapter 45. Keep all text in reading order.
   const starts=[];let previous='';
   for(const m of s.matchAll(/^[ \t　]*(第[〇零一二三四五六七八九十百千]+回)(?=[ \t　\r\n]|$)[^\r\n]*/gm)){
    if(m[1]!==previous)starts.push([m.index,m[0].trim()]);previous=m[1]
   }
   if(starts.length!==120)throw Error('edition changed');
   const list=starts.map(([at,name],i)=>[name,s.slice(i?at:0,starts[i+1]?.[0]??s.length).trim()]);
   const b=novel(Date.now(),'紅樓夢','曹雪芹 · Project Gutenberg #24264',2,list);b.key='pg24264';
   if(msg.isConnected&&modal.open)confirmImport(b)
  }catch{warn(L('书源暂不可用，请重试或从原站下载 TXT 后导入。','Source unavailable. Retry or import the TXT file from the publisher.'));const a=document.createElement('a');a.href=ghBook;a.textContent=' Project Gutenberg';a.rel='noopener noreferrer';a.target='_blank';msg.append(a)}
  finally{clearTimeout(timer);btn.disabled=false}
 };
 $('publicBook').onclick=fetchBook;
 $('identify').onclick=()=>{
  const s=$('bookURL').value.trim(),i=siteIndex(s);
  if(i>=0)official(i);
  else if([ghBook,ghBook+'/',pubText,'红楼梦','紅樓夢'].includes(s))fetchBook();
  else if(s==='第七座桥')$('own').click();
  else warn(L('当前支持《红楼梦》公开版本及上方两个正版入口，其他作品请导入本地文件。','Supported links include Gutenberg #24264 and the two publisher pages above. Use a local file for other titles.'))
 };
 $('bookURL').onkeydown=e=>{if(e.key==='Enter')$('identify').click()}
}


function markList(){return marks().map(([b,i])=>'<div class="rule"><h3 class="txt">'+esc(clip(b.name,35))+'</h3><p class="txt">'+esc(b.chapters[i].title)+'</p><div class="actions"><button class="light" data-bookmark="'+b.id+'-'+i+'">回到正文</button><button class="plain" data-note="'+b.id+'-'+i+'">写感想</button></div></div>').join('')}
function openTrash(){
 openPanel(L('回收站','Trash'),'<p>'+L('本机暂存，备份不包含已移除的内容。','Local only. Removed items are excluded from backups.')+'</p>'+
 trash.map((a,i)=>'<div class="row rule"><span class="txt">'+esc(clip(a.line||a.by||L('图片','Photo'),26))+'</span><button class="light" data-revive="'+i+'">'+L('恢复','Restore')+'</button></div>').join('')+
 (trash.length?'<button class="error space" id="emptyTrash">'+L('清空回收站','Empty Trash')+'</button>':'<p>'+L('暂无已移除的作品','Nothing in Trash')+'</p>'));
 modal.querySelectorAll('[data-revive]').forEach(t=>t.onclick=async()=>{
  const i=+t.dataset.revive,{wasDraft,...a}=trash[i];
  if(wasDraft)drafts=[a,...drafts];else works=[{...a,id:++artId},...works];
  trash=trash.filter((_,n)=>n!==i);
  await persist(true);modal.close()
 });
 if($('emptyTrash'))$('emptyTrash').onclick=()=>{
  openPanel(L('永久删除所有已移除的作品和草稿？','Permanently delete all removed items?'),'<div class="end"><button data-close>'+L('取消','Cancel')+'</button><button class="error" id="erase">'+L('永久删除','Delete forever')+'</button></div>');
  $('erase').onclick=async()=>{trash=[];await persist(true);modal.close()}
 }
}
function toolsSaved(){
 const title=root.querySelector('.title');
 title.insertAdjacentHTML('beforeend','<button class="light" id="trash">'+L('回收站','Trash')+' · '+trash.length+'</button>');
 title.insertAdjacentHTML('afterend','<input id="findSaved" class="full" type="search" placeholder="'+L('查找作品、提示词、书签或素材','Search cards, prompts, bookmarks and media')+'">'+
  '<div class="savedChips">'+[['all','全部','All'],['cards','作品','Cards'],['marks','书签','Marks'],['prompts','提示词','Prompts'],['media','素材','Media'],['links','书籍入口','Links']].map(([k,zh,en])=>'<button data-show="'+k+'">'+L(zh,en)+'</button>').join('')+'</div>'+
  '<p id="matchTotal" role="status"></p><div class="emptyState" id="emptySaved" hidden>'+searchIcon+'<b>'+L('没有找到相关收藏','No matches')+'</b><p>'+L('换个关键词，或查看其他分类。','Try a different keyword or category.')+'</p><button id="resetSaved" class="light">'+L('查看所有收藏','Show all saved items')+'</button></div>');
 if(status==='error'){
  const warn=document.createElement('button');warn.className='light';warn.textContent=L('尚未写入本机，点此重试','Not saved. Retry');
  warn.onclick=async()=>{if(await persist())warn.remove()};title.after(warn)
 }
 $('trash').onclick=openTrash;
 const input=$('findSaved'),listing=root.querySelector('.cols');
 input.setAttribute('aria-label',input.placeholder);
 input.value=rooms.get('savedFilter')||'';
 const chips=root.querySelectorAll('[data-show]');
 for(const chip of chips)chip.onclick=()=>{rooms.set('category',chip.dataset.show);input.oninput()};
 $('resetSaved').onclick=()=>{rooms.delete('category');input.value='';input.oninput();input.focus()};
 input.oninput=()=>{
  rooms.set('savedFilter',input.value);
  const q=input.value.trim().toLowerCase(),selected=rooms.get('category')||'all';
  let total=0;
  const workMap=new Map(works.map(a=>[a.id,a]));
  for(const chip of chips)chip.setAttribute('aria-pressed',String(chip.dataset.show===selected));
  for(const section of listing.querySelectorAll('[data-group]')){
   let count=0;
   for(const target of section.querySelectorAll('[data-work],[data-bookmark],[data-fav],[data-site],[data-saved-prompt]')){
    const row=target.closest('.rule,.row')||target;
    const a=workMap.get(Number(target.dataset.work));
    const text=a?a.line+' '+a.by:target.dataset.name||row.textContent;
    row.hidden=!!q&&!text.toLowerCase().includes(q);
    if(!row.hidden)count++
   }
   section.hidden=(selected!=='all'&&selected!==section.dataset.group)||!!q&&!count;
   if(!section.hidden)total+=count
  }
  for(const stack of listing.children)stack.hidden=![...stack.children].some(section=>!section.hidden);
  listing.classList.toggle('single',[...listing.children].some(stack=>stack.hidden));
  $('matchTotal').textContent=q&&total?L('找到 '+total+' 项',total+' results'):'';
  $('emptySaved').hidden=!(listing.hidden=!!q&&!total)
 };
 input.oninput()
}

let thumbnailObserver;
function previewWorks(){
 const map=new Map(works.map(a=>[a.id,a]));
 const draw=canvas=>{
  const work=map.get(Number(canvas.parentElement.dataset.work));
  if(!work)return;
  drawCard(canvas,work,null,180);
  if(!work.photo)return;
  const photo=new Image();photo.src=work.photo;
  photo.decode().then(()=>{if(canvas.isConnected)drawCard(canvas,work,photo,180)}).catch(()=>{})
 };
 thumbnailObserver?.disconnect();
 const watcher=thumbnailObserver=window.IntersectionObserver?new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting&&entry.target.isConnected){
   watcher.unobserve(entry.target);draw(entry.target)
  }
 },{root:$('area'),rootMargin:'110px'}):null;
 for(const canvas of root.querySelectorAll('[data-work] canvas')){
  if(watcher)watcher.observe(canvas);else draw(canvas)
 }
}

function refreshBackupDate(){
 if(!$('backupDate'))return;
 $('backupDate').textContent=lastBackup?L('上次发起导出　','Last export request　')+new Date(lastBackup).toLocaleDateString():L('尚未导出备份，换设备前请先导出。','No export yet. Back up before switching devices.');
}
function deviceInfo(){
 const box=$('backup').closest('section');
 box.querySelector('h2').insertAdjacentHTML('afterend','<div class="deviceInfo"><b id="saveState"></b><div id="capacity"></div><span id="backupDate"></span><button class="light" id="retrySave">'+L('重试保存','Retry save')+'</button></div>');
 $('retrySave').onclick=()=>persist();
 showSave(status);
 refreshBackupDate();
 const line=$('capacity');
 line.textContent=L('其他草稿 ','Other drafts ')+drafts.length+L(' 份 · 回收站 ',' · Trash ')+trash.length;
 navigator.storage?.estimate?.().then(({quota,usage})=>{
  if(line.isConnected&&quota&&Number.isFinite(usage)){
   line.textContent+=L(' · 站点占用 ',' · Site used ')+(usage/1048576).toFixed(1)+' MB';
  }
 }).catch(()=>{})
}


function savedPage(){
 root.innerHTML='<div class="row between title"><div><h1>收藏</h1><p>'+L('回到喜欢的章节和作品。','Revisit your chapters and creations.')+'</p></div></div>'+
 '<div class="cols savedList"><div class="stack"><section class="panel" data-group="cards"><h2>我的作品</h2>'+
 (works.length?works.map(w=>'<div class="row workRow"><button class="choice" data-work="'+w.id+'"><canvas aria-hidden="true"></canvas><div>'+esc(clip(w.line,34))+'<small>'+esc(clip(w.by||L('继续编辑','Edit'),20))+' · '+esc(w.ratio||'4:5')+'</small></div></button><button data-remove="'+w.id+'" class="error" aria-label="'+L('移至回收站','Move to trash')+'">'+symbol('M4 6h16m-13 0 1 14h8l1-14M9 6V3h6v3m-5 4v6m4-6v6')+'</button></div>').join(''):'<p>'+L('在自由创意中保存的卡片会出现在这里。','Save a card in Create to see it here.')+'</p>')+
 '<button data-target="create" class="light space">'+L('去 AI 创作中心','AI Studio')+'</button></section><section class="panel" data-group="media"><h2>影视素材</h2><div id="mediaFav"></div><button class="light space" id="library">打开素材库</button></section></div>'+
 '<div class="stack"><section class="panel" data-group="marks"><h2>阅读书签</h2>'+(markList()||'<p>'+L('阅读时点「书签」即可在这里找回章节。','Bookmark a chapter to return here or write a reflection.')+'</p><button data-target="shelf" class="light space">去书籍</button>')+
 '</section><section class="panel" data-group="links"><h2>正版书籍入口</h2>'+(savedSites.size?Array.from(savedSites,i=>'<button class="choice" data-site="'+i+'">'+icon('shelf')+'<div>《'+sites[i].name+'》<small>'+sites[i].site+'</small></div></button>').join(''):'<p>'+L('从书架收藏书籍入口。','Save publisher links from Books.')+'</p>')+'</section></div></div>';
 $('library').onclick=()=>original('library');
 gallery.saved();toolsSaved();previewWorks();const dest=$('mediaFav');
 if(window.ShwannCollect){
  const bar=document.createElement('div');bar.className='collectLaunch';
  bar.innerHTML='<button type="button" id="collectionOpen">'+icon('saved')+'<span><b>'+L('万物收藏','Collections')+'</b><small>'+L('搜索链接、书摘、画布和本机素材','Search links, excerpts, canvases and files')+'</small></span>'+searchIcon+'</button><button type="button" id="collectionNew" class="primary">'+L('新建收藏','Add item')+'</button>';
  root.querySelector('.title').after(bar);
  $('collectionOpen').onclick=()=>window.ShwannCollect.open();
  $('collectionNew').onclick=()=>window.ShwannCollect.edit()
 }
 if(!desk&&typeof db==='function')db('getAll').then(rows=>{
  if(!dest.isConnected)return;
  const list=rows.filter(o=>o.fav);
  dest.innerHTML=list.map((o,i)=>'<div class="row"><button class="choice" data-fav="'+i+'" data-name="'+esc(o.name)+'">'+icon('media')+'<div>'+esc(clip(o.name,26))+'</div></button>'+((o.type||o.blob?.type||'').startsWith('image/')?'<button class="light" data-use="'+i+'">做卡片</button>':'')+'</div>').join('')||'<p>'+L('从素材库打开文件后点星标。','Open a file in Library and mark as favorite.')+'</p>';
  $('findSaved').oninput();
  dest.querySelectorAll('[data-fav]').forEach(t=>t.onclick=async()=>{try{const f=list[t.dataset.fav];if(f.disk&&!f.vault){f.blob=await readLocalBlob(f);f.disk=false}await openFile(f)}catch{readError()}});
  dest.querySelectorAll('[data-use]').forEach(t=>t.onclick=async()=>{try{const f=list[t.dataset.use],file=f.vault?await Pocket.blob(f):f.disk?await readLocalBlob(f):f.blob;replaceDraft({line:'',by:'',tone:0,stamp:'',photo:await resized(file)})}catch{readError()}})
 }).catch(readError);
 else dest.innerHTML='<p>'+L('本机相册中的素材仍按原有账户权限管理。','Your albums keep their existing access settings.')+'</p>';
 root.querySelectorAll('[data-bookmark],[data-note]').forEach(t=>t.onclick=()=>{
  const [id,i]=(t.dataset.bookmark||t.dataset.note).split('-').map(Number),b=bookBy(id);
  if(t.dataset.note)sendBook(b,i);else{b.pos=i;b.done=false;read(b)}
 });
 root.querySelectorAll('[data-work]').forEach(t=>t.onclick=()=>{const a=works.find(x=>x.id===+t.dataset.work);if(a)replaceDraft(a,a.id)});
 root.querySelectorAll('[data-remove]').forEach(t=>t.onclick=()=>{
  openPanel(L('移至回收站？','Move this card to Trash?'),'<div class="end"><button data-close>取消</button><button class="error" id="deleteCard">'+L('移入回收站','Move to Trash')+'</button></div>');
  $('deleteCard').onclick=()=>{const gone=works.find(w=>w.id===+t.dataset.remove);
   trash=[gone,...trash];works=works.filter(w=>w!==gone);
   if(activeArt===gone.id){activeArt=null;if(equalArt(draft,gone))draft={line:'',by:'',tone:0,stamp:''}}
   persist(true);modal.close()}
 })
}
function profile(){
 const user=desk?document.getElementById('who').textContent:pocket()?.user?.name||L('本机空间','On this device');
 root.innerHTML='<div class="row between title"><h1>我的</h1><span class="badge">Shwann 2.4.7</span></div><div class="cols"><section class="panel"><h2 class="txt">'+esc(user)+'</h2><div class="stat">'+[[books.length,'书架藏书'],[marks().length,'阅读书签'],[works.length,'灵感作品']].map(([n,l],i)=>'<button data-stat="'+['shelf','marks','cards'][i]+'"><strong>'+n+'</strong><small>'+l+'</small></button>').join('')+'</div>'+
 '<button class="choice" id="profile">'+icon('me')+'<div>账号与设置<small>'+L('管理此设备的账号和登录状态','Workspace account and preferences')+'</small></div></button><button class="choice" id="language">'+icon('grid')+'<div>'+L('切换为 English','切换为中文')+'</div></button><button class="choice" id="prefs">'+icon('shelf')+'<div>阅读偏好<small>'+size+' px · '+(dark?L('夜读','Night'):L('日间','Day'))+'</small></div></button><button class="choice" id="help">'+icon('link')+'<div>使用帮助</div></button></section>'+
 '<section class="panel"><h2>数据与备份</h2><p>'+L('卸载或换机前请备份本机资料。这里的备份不含万物收藏和素材库。请到「万物收藏 → 收藏管理」单独导出收藏，素材原件也请另存。','Back up before uninstalling or switching devices. This backup excludes collections and media. Export separately from Collections → Manage collection and keep the original media files.')+'</p>'+
 '<div class="notice">'+L('明文备份包含画布、藏书、作品、提示词和 AI 历史。视频保留静帧，请另存原片。','This plain-text backup includes canvases, books, art, prompts and AI history. Keep source videos separately.')+'</div><div class="actions"><button class="primary" id="backup">导出备份</button><button class="light" id="restore">合并备份</button><input hidden type="file" accept=".json,application/json" id="json"></div><p id="exportStatus" role="status"></p><div class="rule"><h3>快速开始</h3><p>'+L('书籍中导入一本书，读到喜欢的章节加书签。在收藏里点「写感想」，配上照片，再导出一张图文卡。','Import a book, bookmark a chapter and write a reflection from Saved. Add a photo and export a card.')+'</p><button data-target="shelf" class="plain">打开书架</button></div></section></div>';
 root.querySelectorAll('[data-stat]').forEach(button=>button.onclick=()=>{
  const dest=button.dataset.stat;
  if(dest==='shelf'){filter='all';query='';rooms.delete('shelf');go('shelf');return}
  rooms.delete('savedFilter');rooms.delete('saved');rooms.set('category',dest);go('saved')
 });
 $('profile').onclick=()=>original('profile');$('help').onclick=()=>original('more');
 $('language').onclick=()=>{document.getElementById(desk?(lang()?'lang-zh':'lang-en'):'language')?.click();setTimeout(()=>{if(view==='me')go('me')},100)};
 $('prefs').onclick=()=>{
  openPanel(L('阅读偏好','Reading preferences'),'<div class="row between"><button id="sm" class="light">A−</button><span id="sz"></span><button class="light" id="lg">A+</button><button id="night"></button></div><div class="notice" id="sample">'+L('远处的灯塔亮了一下，船上那封信也跟着亮了起来。','The lighthouse flickered. A letter aboard the boat shimmered too.')+'</div><button data-close class="primary full">完成</button>');
  function update(){$('sz').textContent=size+' px';$('night').textContent=dark?L('切换日间','Day'):L('切换夜读','Night');Object.assign($('sample').style,{background:dark?'#211f29':'#fff9ed',color:dark?'#e8dfcc':'#3a3020',fontSize:size+'px'})}
  $('sm').onclick=()=>{size=Math.max(15,size-2);update()};$('lg').onclick=()=>{size=Math.min(33,size+2);update()};$('night').onclick=()=>{dark=!dark;update()};update()
 };
 deviceInfo();
 $('backup').onclick=async e=>{
  const action=e.currentTarget,info=$('exportStatus'),key=scope();
  action.disabled=true;
  try{
   const backup=snapshot();delete backup.trash;
   const data=new Blob([JSON.stringify({shwann:24,...backup})],{type:'application/json'});
   const limit=window.Mobile||window.webkit?.messageHandlers?.shwann?80:256;
   if(data.size>limit*1024**2){
    info.textContent=L('备份超过本端 '+limit+' MB 的上限，请先单独导出大文件。','Backup exceeds this device’s '+limit+' MB limit. Export large files separately.');return
   }
   info.textContent=L('正在导出备份…','Exporting backup…');
   if(typeof exportFile==='function'){
    if(await exportFile(data,'Shwann-Backup.json')===false){
     info.textContent=L('已取消导出，备份记录未变。','Export cancelled. Backup history is unchanged.');return
    }
   }else{
    const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download='Shwann-Backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   }
   if(scope()!==key||lastScope!==key)return;
   lastBackup=Date.now();refreshBackupDate();
   info.textContent=L('已发起导出，请确认已保存备份文件。','Export requested. Check that the backup was saved.');
   await persist()
  }catch{
   info.textContent=L('未能导出，请检查可用空间后重试。','Export failed. Check free space and try again.')
  }finally{action.disabled=false}
 };
 $('restore').onclick=()=>$('json').click();
 $('json').onchange=async e=>{
  try{
   const f=e.target.files[0];if(!f||f.size>256*1024**2)throw Error();
   const pkg=JSON.parse(await f.text());if(pkg.shwann!==24||!Array.isArray(pkg.books)||!Array.isArray(pkg.works))throw Error();
   const previous=snapshot(),next=books.map(b=>({...b,marks:new Set(b.marks)}));
   const byKey=new Map(next.map(b=>[b.key,b]));
   let id=Math.max(Date.now(),...books.map(b=>b.id)),added=0,addedMarks=0,conflicts=0;
   for(const b of pkg.books){
    if(typeof b.key!=='string'||!Array.isArray(b.marks)||!Array.isArray(b.chapters)||!b.chapters.length||b.chapters.length>2500||!b.chapters.every(c=>typeof c.title==='string'&&typeof c.body==='string'))throw Error();
    let x=byKey.get(b.key);
    if(x){
     if(x.chapters.length!==b.chapters.length||x.chapters.some((ch,i)=>ch.title!==b.chapters[i].title||ch.body!==b.chapters[i].body)){conflicts++;continue}
    }else{
     x=novel(++id,String(b.name),String(b.author),added%5,b.chapters.map(c=>[c.title,c.body]),Number.isInteger(b.pos)&&b.chapters[b.pos]?b.pos:0);
     x.key=b.key;x.read=!!b.read;x.done=!!b.done;
     for(const [i,ratio] of Object.entries(b.scroll||{}))if(/^\d+$/.test(i)&&Number.isFinite(ratio)&&ratio>=0&&ratio<=1)x.scroll[i]=ratio;
     byKey.set(b.key,x);next.unshift(x);added++
    }
    for(const i of b.marks)if(Number.isInteger(i)&&i>=0&&i<x.chapters.length&&!x.marks.has(i)){x.marks.add(i);addedMarks++}
   }
   const restoreCard=w=>{
    const a={line:clip(String(w.line||''),54),by:clip(String(w.by||''),22),tone:Number.isInteger(w.tone)&&colors[w.tone]?w.tone:0,stamp:'',ratio:Object.prototype.hasOwnProperty.call(ratios,w.ratio)?w.ratio:'4:5'};
    if(typeof w.photo==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(w.photo))a.photo=w.photo;return a
   };
   const cards=pkg.works.map(restoreCard),pending=[...(pkg.drafts||[]),pkg.draft].filter(hasArt).map(restoreCard);
   books=next;recent=bookBy(previous.recent)||books[0];
   for(const a of cards)if(!works.some(w=>equalArt(w,a)))works.push({...a,id:++artId});
   for(const a of pending)if(![draft,...works,...drafts].some(w=>equalArt(w,a)))drafts.push(a);
   for(const i of [0,1])if(Array.isArray(pkg.sites)&&pkg.sites.includes(i))savedSites.add(i);
   const newPrompts=gallery.merge(pkg.gallery);
   const newCreations=aiCenter.merge(pkg.ai);
    let newBoards=0;
    try{newBoards=muse.merge(pkg.muse)}catch{applyData(previous);throw Error('canvas')}

   if(!await persist(true)){applyData(previous);return}
   if(newBoards){profile();enhancePage();notify(L('已合并备份，新增 '+newBoards+' 份画布','Merged '+newBoards+' new projects'));return}
    if(newCreations){profile();enhancePage();notify(L('备份已合并，新增 '+newCreations+' 条 AI 创作记录','Backup merged · '+newCreations+' new AI creations'));return}
   if(newPrompts){profile();enhancePage();notify(L('已合并备份，新增 '+newPrompts+' 条提示词','Backup merged · '+newPrompts+' new prompts'));return}
   profile();enhancePage();notify(L('新增 '+added+' 本书、'+addedMarks+' 个书签，跳过 '+conflicts+' 个版本冲突',added+' books · '+addedMarks+' bookmarks · '+conflicts+' edition conflicts skipped'))


  }catch{notify(L('请选择有效的 Shwann 2.4 备份（256 MB 以内）','Choose a valid Shwann 2.4 backup up to 256 MB'))}
 }
}


const labels={
 '影视':'Media','书籍':'Books','创意':'Create','收藏':'Saved','我的':'Me','我的书架':'Books','＋ 导入书籍':'Import','正版书籍入口':'Publisher links','藏书':'Shelf','全部':'All','在读':'Reading','未读':'New','待补齐':'Incomplete','读完':'Finished','添加书籍':'Add book','暂无匹配 · 添加书籍':'Add a book','继续阅读':'Resume','重新阅读':'Read again','目录':'Contents','夜读':'Night','日间':'Day','上一章':'Previous','下一章':'Next','回到正文':'Read','‹ 书架':'‹ Books','◇ 加书签':'◇ Bookmark','◆ 已加书签':'◆ Bookmarked','书签章节标记为 ◆':'◆ indicates bookmarked chapters','目录和书签':'Contents and bookmarks','从书架移除':'Remove from shelf','写感想':'Reflect','取消':'Cancel','返回':'Back','完成':'Done','确认移除':'Remove','选择 TXT 或 EPUB':'Choose TXT or EPUB','书名或正版链接':'Title or publisher link','识别书籍':'Identify book','收藏正版入口':'Save link','取消收藏入口':'Unsave link','暂未确认可免费获取全本':'Full free access unconfirmed','导入本地 TXT 或 EPUB':'Import TXT or EPUB','自由创意':'Create','灵感卡片':'Photo card','新建空白':'New card','选择照片':'Choose photo','移除照片':'Remove photo','我的文字':'Your text','落款':'Credit','画面色调':'Palette','暮色':'Dusk','山林':'Forest','落日':'Sunset','海风':'Ocean','紫夜':'Night','存入收藏':'Save card','更新作品':'Update','导出 PNG':'Export PNG','先写一段文字再保存。':'Write something to save a card.','本机自动保留草稿。':'Draft saved locally.','用照片和文字做一张卡片。':'Create something from a thought and a picture.','可以从空白开始，也能为照片配上自己的文字。':'Start fresh or add text to a photo.','我的作品':'My cards','继续编辑':'Edit','删除':'Delete','确认删除':'Delete','去自由创意':'Create a card','影视素材':'Media','做卡片':'Create','打开素材库':'Open library','阅读书签':'Bookmarks','去书籍':'Books','书架藏书':'Books','灵感作品':'Cards','账号与设置':'Account and settings','阅读偏好':'Reader settings','使用帮助':'Help','数据与备份':'Data and backup','导出备份':'Export backup','合并备份':'Merge backup','快速开始':'Getting started','打开书架':'Open books','支持 TXT、EPUB 和已适配的书籍链接。书籍保存在此设备，清除网站数据或卸载前请备份。':'TXT, EPUB and supported links. Back up before clearing storage or uninstalling.'
};
function localize(){
 if(!lang())return;
 const walker=document.createTreeWalker(ui,NodeFilter.SHOW_TEXT);let el;
 while((el=walker.nextNode())){
  if(el.parentElement?.closest('.mu,article p,.tocHead,.bookname,.name,.entry,.chapterlist button,.txt,textarea,#saveState,.hit,[data-work],[data-fav]'))continue;
  const x=el.data.trim();
  const next=labels[x]||x.replace(/^共 (\d+) 本 · 本机自动续读$/,'$1 books · Saved locally').replace(/^(\d+) 章 · 未读$/,'$1 sections · New').replace(/^已读 /,'Read ').replace(/^继续阅读　·　/,'Resume · ').replace(/^目录 · (.+) 章$/,'Contents · $1').replace(/^已读完$/,'Finished');
  if(x!==next)el.data=next
 }
}
new MutationObserver(localize).observe(ui,{subtree:true,childList:true});
let switching=0;
const routes={canvas:'canvas',memory:'memory',partner:'partner',shelf:'books',create:'create',gallery:'gallery',ai:'ai',saved:'saved',me:'me',media:'start'};
const panelByHash=hash=>Object.keys(routes).find(k=>routes[k]===hash.slice(1))||'media';
const symbol=(path)=>'<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
const searchIcon=symbol('M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2.2 5.3L21 21');
const moon=symbol('M20 15.4A9 9 0 0 1 8.6 4 8.5 8.5 0 1 0 20 15.4Z');
const sun=symbol('M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5');
const backArrow=symbol('m14 6-6 6 6 6');
const nextArrow=symbol('m10 6 6 6-6 6');
const rooms=new Map();
const themeButton=()=>document.getElementById(desk?'tone':'theme');
const nightUI=()=>document.documentElement.classList.contains('dark')||document.body.classList.contains('dark')||document.body.classList.contains('night')||document.documentElement.dataset.theme==='dark';
function syncTone(){
 host.toggleAttribute('night',nightUI());
 const btn=$('toneToggle');
 if(btn)btn.innerHTML=(nightUI()?sun:moon)+L(nightUI()?'浅色模式':'深色模式',nightUI()?'Light mode':'Dark mode')
}
function drawNav(){
 const selected=({gallery:'create',ai:'create',canvas:'create',memory:'saved',partner:'me'})[view]||view;
 const label=L('快速查找','Quick find');
 const logo=document.querySelector('#logo img,header img[src*="mark.svg"]');
 const brand=logo?'<img width="37" height="37" alt="" src="'+esc(logo.src)+'">':icon('create');
 $('nav').innerHTML='<button type="button" class="railBrand railOnly" id="homeBrand">'+brand+'<strong>Shwann</strong></button>'+
 '<button id="quickFind" class="railOnly" aria-label="'+label+'">'+searchIcon+'<span>'+label+'</span><kbd>Ctrl K</kbd></button>'+
 '<button class="railOnly" id="goCanvas">'+icon('create')+L('灵感画布','Canvas')+'</button>'+
  '<small class="railOnly railLabel">'+L('工作台','WORKSPACE')+'</small>'+
 navItems.map(([k,n])=>'<button data-view="'+k+'" class="'+(k==='create'?'center ':'')+(k===selected?'on':'')+'" aria-current="'+(k===selected?'page':'false')+'">'+(k==='media'?workbench.icons('home'):k==='create'?workbench.icons('add'):icon(k))+'<span>'+(k==='media'?L('首页','Home'):L(n,labels[n]))+'</span></button>').join('')+
 '<div class="railOnly railEnd"><button id="railHelp">'+icon('grid')+L('快捷操作','Shortcuts')+'</button>'+(themeButton()?'<button id="toneToggle"></button>':'')+'</div>';
 $('homeBrand').onclick=()=>go('media',true,false);
 $('quickFind').onclick=()=>commands();$('goCanvas').onclick=()=>go('canvas');
 $('railHelp').onclick=()=>shortcuts();
 if($('toneToggle'))$('toneToggle').onclick=()=>themeButton().click();
 if(upgrade)ui.querySelector('[data-view=me]')?.classList.add('hasUpdate');
 syncTone()
}
const finder=document.createElement('dialog');
finder.className='finder';finder.setAttribute('aria-label','快速查找 / Quick find');ui.append(finder);
function shortcuts(){
 finder.innerHTML='<div class="inside"><div class="row between dialogtop"><h2>'+L('快捷操作','Shortcuts')+'</h2><button class="icon" data-dismiss aria-label="'+L('关闭','Close')+'">×</button></div>'+
 [['Ctrl / ⌘ K',L('查找工具与作品','Find tools and cards')],['Alt 1–5',L('切换五个模块','Switch sections')],['Ctrl / ⌘ S',L('保存创意卡片','Save card')],['←  →',L('阅读时切换章节','Change chapter')],['Esc',L('关闭当前弹窗','Dismiss dialog')]].map(([key,text])=>'<div class="rule row between"><span>'+text+'</span><kbd>'+key+'</kbd></div>').join('')+'</div>';
 finder.showModal()
}
finder.addEventListener('click',e=>{
 if(e.target.closest('[data-dismiss]'))finder.close();
 else if(e.target===finder){
  const box=finder.getBoundingClientRect();
  if(e.clientY<box.top||e.clientY>box.bottom||e.clientX<box.left||e.clientX>box.right)finder.close()
 }
});
function commands(query=''){
 if(finder.open||modal.open||document.querySelector('dialog[open]')||host.hidden)return;
 const options=[];
 const add=(glyph,zh,en,run,keywords='')=>options.push({glyph,name:L(zh,en),run,search:(zh+' '+en+' '+keywords).toLowerCase()});
 if(!desk&&!lan&&window.shwannDesk){
  for(const [key,glyph,zh,en] of [['clip','clip','视频剪辑','Trim video'],['gif','media','制作 GIF','Make GIF'],['collage','grid','拼图','Collage'],['audio','music','音频工具','Audio tools'],['story','media','回忆成片','Photo movie'],['edit','pic','图片处理','Image tools']]){
   add(glyph,zh,en,()=>original(key==='edit'?key:'studio-'+key))
  }
 }
 add('shelf','导入书籍','Import book',async()=>{await go('shelf');if($('import'))importPanel()},'txt epub');
 add('create','灵感画布','Canvas',()=>go('canvas'),'海报 一帧一句 截帧 图层');
  add('saved','记忆星球','Memories',()=>go('memory'),'作品 时间线');
  add('create','AI 伙伴','AI companion',()=>go('partner'),'推荐');
  add('create','编辑灵感卡片','Edit a card',()=>go('create'),'创意 海报');
 add('create','AI 创作中心','AI Studio',()=>go('ai'),'生图 反推 优化 prompt 历史 image');
  add('create','提示词画廊','Prompt gallery',()=>go('gallery'),'灵感 AI prompt 水仙 图片风格 提示词库');
 add('saved','我的收藏','Saved items',()=>go('saved'));
 if(window.ShwannCollect)add('saved','万物收藏','Collections',()=>window.ShwannCollect.open(),'收集箱 智能搜索 搜素材 截图 链接 收藏夹');
 add('grid','素材库','Media library',()=>original('library'),'相册');
 add('me','本机备份与设置','Backup & settings',()=>go('me'));
 add('media','影视工作台','Media workspace',()=>go('media',true,false),'链接 解析');
 add('shelf','我的书架','Books',()=>go('shelf'));
 add('grid','快捷键','Shortcuts',shortcuts);
 function addPersonal(){
  for(const b of books)add('shelf',b.name,b.name,async()=>{await go('shelf');if(view==='shelf'&&bookBy(b.id)===b)read(b)},b.author);
  for(const a of works)add('create',a.line,a.line,()=>replaceDraft(a,a.id),a.by)
 }
 const ready=loaded&&scope()===lastScope;
 if(ready)addPersonal();
 finder.innerHTML='<div class="findTop">'+searchIcon+'<input type="search" autocomplete="off" id="needle" aria-controls="hits" aria-label="'+L('快速查找','Find')+'" placeholder="'+L('查找工具、书籍、作品…','Search tools, books and cards…')+'"><button data-dismiss class="icon" aria-label="'+L('关闭','Close')+'">×</button></div><div id="hits"></div>';
 const input=$('needle'),hits=$('hits');
 let choices=[],at=0;
 function choose(i){
  if(!choices[i])return;
  finder.close();choices[i].run()
 }
 const draw=(keepSelection=false)=>{
  const previous=keepSelection&&choices[at],scroll=hits.scrollTop;
  const q=input.value.trim().toLowerCase();at=0;
  choices=options.filter(o=>o.search.includes(q)).slice(0,40);
  if(q&&window.ShwannCollect)choices.splice(Math.min(choices.length,3),0,{glyph:'saved',name:L('在全部收藏与素材中搜索「','Search collections for “')+clip(input.value.trim(),28)+L('」','”'),run:()=>window.ShwannCollect.open(input.value.trim())});
  if(previous)at=Math.max(0,choices.indexOf(previous));
  hits.innerHTML=choices.map((o,i)=>'<button data-run="'+i+'" class="hit'+(i===at?' current':'')+'">'+icon(o.glyph)+'<span>'+esc(clip(o.name,48))+'</span>'+nextArrow+'</button>').join('')||'<p class="empty">'+L('没有匹配项，试试其他关键词','No results. Try another search.')+'</p>';
  hits.scrollTop=keepSelection?scroll:0
 };
 hits.onclick=e=>{const item=e.target.closest('[data-run]');if(item)choose(+item.dataset.run)};
 input.oninput=()=>draw();
 input.onkeydown=e=>{
  if(e.isComposing||!choices.length)return;
  if(e.key==='Enter'){e.preventDefault();choose(at);return}
  if(!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();hits.children[at].classList.remove('current');
  at=(at+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length;
  hits.children[at].classList.add('current');hits.children[at].scrollIntoView({block:'nearest'})
 };
 if(typeof query==='string')input.value=query;
 draw();finder.showModal();input.focus();
 if(!ready)hydrate().then(()=>{
  if(finder.open&&input.isConnected&&loaded&&scope()===lastScope){addPersonal();draw(true)}
 }).catch(readError)
}
function hotkeys(e){
 if(e.defaultPrevented||e.isComposing||host.hidden)return;
 const key=e.key.toLowerCase();
 if((e.ctrlKey||e.metaKey)&&key==='k'){
  if(desk&&view==='media'&&!finder.open&&document.getElementById('quickfind'))return;
  e.preventDefault();if(finder.open)finder.close();else commands();return
 }
 if(finder.open||modal.open||document.querySelector('dialog[open]'))return;
 if(view==='canvas'&&(e.metaKey||e.ctrlKey)){
   const typing=e.composedPath()[0]?.matches?.('textarea,input');
   if(key==='s'){e.preventDefault();muse.save();return}
   if(!typing&&['z','y'].includes(key)){e.preventDefault();(key==='y'||e.shiftKey?muse.redo:muse.undo)();return}
  }
  if((e.ctrlKey||e.metaKey)&&key==='s'&&view==='create'){
  e.preventDefault();$('pinArt')?.click();return
 }
 if(e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[1-5]$/.test(key)){
  e.preventDefault();go(navItems[Number(key)-1][0]);return
 }
 if(key==='escape'&&!e.composedPath()[0].closest?.('input,textarea,[contenteditable]')){
  if(['canvas','memory','partner'].includes(view))go(({canvas:'create',memory:'saved',partner:'me'})[view]);else if(['gallery','ai'].includes(view))go('create');else if(view!=='media')go('media')
 }
}


function original(where){
 go('media',false);
 if(desk){
  if(where==='library'){
   const library=document.querySelector('#rail [data-go="library"]');
   if(library){library.click();return}
  }
  const id=where==='library'?'open-space':where==='profile'?'session':'app';
  document.getElementById(id)?.scrollIntoView({block:'start'});
  if(where==='library')document.getElementById(id)?.click();
  if(where==='more')document.querySelector('#open-guide,[data-guide],#guide,#tour')?.click();
  return
 }
 if(lan){document.querySelector('footer [data-tab="'+(where==='profile'?'more':where)+'"]')?.click();return}
 if(location.hash==='#'+where)document.querySelector('footer [data-tab="'+where+'"]')?.click();
 else location.hash=where
}
async function go(next,home=true,resume=true){
 if(view==='saved'){thumbnailObserver?.disconnect();thumbnailObserver=null}
 const project=window.shwannDesk;
 const backToStudio=home&&resume&&next==='media'&&project?.editing&&!desk&&!lan;
 if(home&&resume&&view===next&&next==='create'&&$('card')&&scope()===lastScope){
  $('area').scrollTo({top:0});return
 }
 if(!Object.prototype.hasOwnProperty.call(routes,next))return;
 if(view!=='media'&&!(view==='create'&&!resume))rooms.set(view,$('area').scrollTop);
 if(home&&!desk&&!lan&&next!=='media'&&location.hash!=='#'+routes[next]){
  try{history.pushState(null,'','#'+routes[next])}catch{location.hash=routes[next]}
 }
 if(view==='canvas')muse.leave();
 const seq=++switching;if(delta)persist();
 if(modal.open)modal.close();
 if(!desk&&document.getElementById('detail')?.open)document.getElementById('detail').close();
 clearTimeout(toastTimer);$('toast').hidden=true;view=next;pageFocus();drawNav();
 $('area').hidden=next==='media';$('area').scrollTop=0;
 if(view==='media'){
  root.replaceChildren();
  if(home&&lan)document.querySelector('footer [data-tab="start"]')?.click();
  if(backToStudio){
   const hash='#studio-'+project.current;
   if(location.hash!==hash)location.hash=hash;
   return
  }
  if(home&&!desk&&!lan){if(location.hash!=='#start')location.hash='start';else document.getElementById('logo')?.click()}
  if(home)window.scrollTo(0,0);
  if(!lan&&host.isConnected)workbench.refresh();
  return
 }
 document.querySelectorAll('audio,video').forEach(x=>x.pause());
 if(!loaded||scope()!==lastScope)root.innerHTML='<p class="mute">Shwann</p>';
 try{await hydrate()}catch{if(seq!==switching)return;readError();root.innerHTML='<p>'+L('无法访问设备存储，请开启站点存储后重试。','Enable site storage and retry.')+'</p><button class="light" id="retryRoom">'+L('重试','Retry')+'</button>';$('retryRoom').onclick=()=>go(view);return}
 if(seq!==switching||!loaded||lastScope!==scope())return;
 if(view==='canvas')muse.render();else if(view==='memory')muse.memory();else if(view==='partner')muse.partner();else if(view==='shelf')shelf();else if(view==='create')creative();else if(view==='gallery')gallery.render();else if(view==='ai')aiCenter.render();else if(view==='saved')savedPage();else profile();
 enhancePage();
 $('area').scrollTop=rooms.get(view)||0
}
function mediaActions(){
 if(desk){
  if(!document.getElementById('rail'))return;
  host.setAttribute('native-rail','');
  document.addEventListener('click',e=>{
   const tab=e.target.closest?.('#rail [data-room], #matches [data-room]');
   if(!tab||host.hidden)return;
   const input=document.getElementById('look')?.value||'';
   document.getElementById('finder')?.close();
   if(tab.dataset.room==='film'){document.getElementById('muFilmInput')?.click();return}
   if(tab.dataset.room==='find')commands(input);else go(tab.dataset.room)
  });
  return
 }
 if(lan)return;
 document.documentElement.classList.add('workspace');
 const actions=document.getElementById('actions');
 const launcher=document.createElement('button');launcher.type='button';launcher.id='findTools';
 launcher.innerHTML=searchIcon;launcher.onclick=commands;actions.prepend(launcher);
 const hero=document.querySelector('#start>.hero');
 const row=document.createElement('div');row.className='startNow';
 hero.append(row);
 const bar=document.createElement('div');bar.className='jumpList';
 const tools=document.getElementById('quickStudio');
 tools.after(bar);
 const key=()=>document.getElementById('files')?.click();
 const action=(target,glyph,text,handler)=>{
  const b=document.createElement('button');b.type='button';b.innerHTML=icon(glyph)+'<span>'+text+'</span>';
  b.onclick=handler;target.append(b);return b
 };
 const title=document.createElement('div');title.className='mediaTitle';
 document.getElementById('logo').after(title);
 const direct=hero.querySelector('.direct'),compat=hero.querySelector('#compat');
 if(direct){
  const platform=document.createElement('div');platform.className='chooseDevice';
  platform.append(direct);if(compat)platform.append(compat);
  document.getElementById('get').before(platform)
 }
 const draw=()=>{
  launcher.setAttribute('aria-label',L('快速查找','Quick find'));
  title.textContent=L('影视工作台','Media workspace');
  bar.replaceChildren();row.replaceChildren();
  if(!offlineCopy&&typeof shareForm!=='undefined'){
   const paste=action(row,'link',L('粘贴链接','Paste link'),()=>shareForm.quick());
   paste.id='quickPaste';paste.setAttribute('aria-controls','links');
   shareForm.paint()
  }
  if(offlineCopy){
   const offline=document.getElementById('offlineIntro');
   if(offline){
    offline.querySelector('b').textContent=L('本机工具','Local tools');
    offline.querySelector('p').textContent=L('素材留在本机，完成后记得导出。','Files stay here. Export your work when finished.');
    offline.querySelector('a').textContent=L('在线解析 ↗','Online tools ↗')
   }
  }
  action(row,'clip',L('开始剪辑','Edit video'),()=>window.shwannDesk.open('clip'));
  action(row,'pic',L('导入素材','Import'),key);
  action(row,'create',L('灵感画布','Canvas'),()=>go('canvas'));
  action(bar,'grid',L('素材库','Library'),()=>original('library'));
  action(bar,'shelf',L('继续阅读','Continue reading'),async()=>{
   await go('shelf');if(view==='shelf'&&recent)read(recent)
  });
  action(bar,'create',L('AI 创作中心','AI Studio'),()=>go('create'));
  const studio=document.getElementById('studio');
  if(studio&&!document.getElementById('homeTools')){
   const back=action(studio,'media',L('返回首页','Back to start'),()=>go('media',true,false));
   back.id='homeTools';back.querySelector('svg').outerHTML=backArrow;studio.prepend(back)
  }
  const h=document.querySelector('#homeTools span');if(h)h.textContent=L('返回首页','Back to start')
 };
 draw();
 new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
}
function pageFocus(){
 // Keep keyboard users out of the inactive page, including its hidden header controls.
 const overlay=view!=='media';
 for(const el of document.querySelectorAll(desk?'body #app':'body>main,body>header')){
  if(overlay&&!el.inert){el.inert=true;el.dataset.workspaceInert=''}
  else if(!overlay&&'workspaceInert' in el.dataset){el.inert=false;delete el.dataset.workspaceInert}
 }
 document.documentElement.classList.toggle('hubOpen',overlay);
 host.toggleAttribute('overlay',overlay);
 host.toggleAttribute('rail',!lan&&(!desk||overlay));
 if(overlay&&document.activeElement!==host)document.activeElement?.blur()
}
function wireControls(){
 document.addEventListener('keydown',hotkeys);
 new MutationObserver(syncTone).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme']});
 new MutationObserver(syncTone).observe(document.body,{attributes:true,attributeFilter:['class']});
 const viewport=window.visualViewport;
 const focus=()=>{
  const e=ui.activeElement||document.activeElement;
  const typing=!!e?.matches('textarea,input:not([type]),input:is([type=text],[type=number],[type=search],[type=password],[type=email])');
  host.toggleAttribute('input-mode',typing);
  const raised=typing&&viewport&&innerHeight-viewport.height>115&&viewport.scale<1.1;
  host.toggleAttribute('keyboard',!!raised);
  if(raised){
   const {top,bottom}=e.getBoundingClientRect();
   if(bottom>viewport.offsetTop+viewport.height-14||top<viewport.offsetTop)
    e.scrollIntoView({block:'center',behavior:'instant'})
  }
 };
 viewport?.addEventListener('resize',focus);
 for(const type of ['focusin','focusout'])document.addEventListener(type,()=>requestAnimationFrame(focus),true);
 for(const type of ['focusin','focusout'])ui.addEventListener(type,()=>requestAnimationFrame(focus),true);
 pageFocus()
}
const buildVersion='2.4.7';
const releaseURL='https://github.com/Shwann04/Shwann/releases/latest';
const onlineSite=!desk&&!lan&&/^https?:$/.test(location.protocol)&&!window.Mobile&&!window.webkit?.messageHandlers?.shwann;
const offlineCopy=!!document.getElementById('hubContents');
let checking=false,lastCheck=0,upgrade='',checkState='idle';
function updateLabel(){
 for(const item of ui.querySelectorAll('[data-view="me"]'))item.classList.toggle('hasUpdate',!!upgrade)
 const button=$('checkUpdate');
 if(!button)return;
 const title=upgrade?L('更新至 ','Update to ')+upgrade:checking?L('检查中…','Checking…'):L('检查更新','Check for updates');
 button.innerHTML=symbol('M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5M12 8v8m-3-3 3 3 3-3')+'<span>'+title+'</span>';
 button.disabled=checking;
 const hint=$('updateState');
 if(hint){
  hint.hidden=upgrade!==''||(!checking&&checkState==='idle');
  hint.textContent=checking?L('正在获取版本信息…','Fetching version details…'):checkState==='error'?L('未能连接更新服务，可稍后重试。','Could not reach the update service. Try again later.'):L('已是最新版本','You are up to date')+' · '+new Date(lastCheck).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})
 }
}
async function checkUpdate(manual=false){
 if(checking||offlineCopy||(!manual&&Date.now()-lastCheck<900000))return;
 checking=true;lastCheck=Date.now();updateLabel();
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),9000);
 try{
  const res=await fetch(onlineSite?'/sw.js':'https://api.github.com/repos/Shwann04/Shwann/releases/latest',{cache:'no-store',credentials:'omit',signal:ctrl.signal});
  if(!res.ok)throw Error();
  const latest=onlineSite?(await res.text()).match(/releaseVersion='([\d.]+)'/)?.[1]:(await res.json()).tag_name?.replace(/^v/,'');
  if(!/^\d+\.\d+\.\d+$/.test(latest))throw Error();
  const diff=latest.split('.').map((v,i)=>Number(v)-Number(buildVersion.split('.')[i])).find(n=>n!==0);
  if(onlineSite&&navigator.serviceWorker){
   navigator.serviceWorker.getRegistration().then(reg=>reg?.update()).catch(()=>{})
  }
  checkState='ok';const changed=latest!==upgrade;upgrade=diff>0?latest:'';
  if(upgrade&&changed){
   if(!host.hidden&&view!=='me')notify(L('发现新版 ','Update available ')+latest+L(' · 请在「我的」更新',' · Open Me to update'))
  }
 }catch{checkState='error'}
 finally{clearTimeout(timer);checking=false;updateLabel()}
}
function showUpdates(){
 if(offlineCopy||!$('language'))return;
 const button=document.createElement('button');button.id='checkUpdate';button.className='choice';
 const hint=document.createElement('small');hint.id='updateState';hint.setAttribute('role','status');
 $('language').after(button,hint);updateLabel();
 button.onclick=async()=>{
  if(checking)return;
  if(!upgrade)return checkUpdate(true);
  if(!onlineSite){
   openPanel(L('获取新版','Get update'),'<a class="choice" rel="noopener noreferrer" target="_blank" href="'+releaseURL+'">GitHub Releases · '+upgrade+'</a>');return
  }
  openPanel(L('刷新工作台？','Refresh workspace?'),'<p>'+L('请先导出未完成的媒体作品。书籍、收藏和本机设置会保留。','Export unfinished media first. Books, saved items and settings are kept.')+'</p><div class="end"><button data-close>'+L('稍后','Later')+'</button><button class="primary" id="applyUpdate">'+L('刷新更新','Refresh')+'</button></div>');
  $('applyUpdate').onclick=async()=>{
   if(delta&&!await persist())return;
   await queued;
   if(status==='error'){modal.close();readError();return}
   location.reload()
  }
 }
}
if(!offlineCopy){
 setTimeout(()=>checkUpdate(),3000);
 window.addEventListener('online',()=>{lastCheck=0;checkUpdate()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkUpdate()});
 setInterval(()=>{if(!document.hidden)checkUpdate()},900000)
}

function enhancePage(){
 muse.entry(view);
 const title=root.querySelector('.title');
 if(!title||$('findHere')||view==='gallery')return;
 const find=document.createElement('button');find.id='findHere';find.type='button';
 find.innerHTML=searchIcon;find.setAttribute('aria-label',L('快速查找','Quick find'));find.onclick=commands;title.append(find);
 const heading=title.querySelector('h1');
 if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
 if(view==='shelf'){
  const field=$('search');
  field.placeholder=L('搜索书名或作者','Title or author');
  field.setAttribute('aria-label',field.placeholder);
  root.querySelectorAll('[data-filter]').forEach(el=>el.setAttribute('aria-pressed',String(el.classList.contains('on'))))
 }
 if(view==='create'){
  $('line').placeholder=L('写下此刻的想法…','What’s on your mind?');
  $('by').placeholder=L('写下署名或来源','Name or source')
 }
 if(view==='me')showUpdates();
 if(view==='me'&&themeButton()){
  const b=document.createElement('button');b.className='choice';b.id='appearance';
  const update=()=>{b.innerHTML=(nightUI()?sun:moon)+'<div>'+L(nightUI()?'切换至浅色':'切换至深色',nightUI()?'Use light mode':'Use dark mode')+'</div>'};
  b.onclick=()=>{themeButton().click();update()};update();$('language').after(b)
 }
}


// WORKBENCH_MODULE
// COLLECT_BRIDGE
function install(){
 document.body.append(host);
 wireControls();mediaActions();muse.cinema();
 const app=document.getElementById('app');
 if(desk){
  const check=()=>{host.hidden=app.hidden||!document.getElementById('who')?.textContent;
   if(host.hidden||scope()!==lastScope){rooms.clear();loading=null;if(finder.open)finder.close();if(modal.open)modal.close();go('media',false);loaded=false;applyData()}
  };
  new MutationObserver(check).observe(app,{attributes:true,attributeFilter:['hidden']});
  new MutationObserver(check).observe(document.getElementById('who'),{childList:true});
  check();if(!document.getElementById('rail'))app.style.paddingBottom='128px'
 }else{
  const old=document.querySelector('body>footer');if(old){old.style.setProperty('display','none','important');old.setAttribute('aria-hidden','true')}
  const update=()=>drawNav();
  new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const routeHub=()=>go(panelByHash(location.hash),false);
  window.addEventListener('hashchange',routeHub);
  if(['#canvas','#memory','#partner','#books','#create','#gallery','#ai','#saved','#me'].includes(location.hash))routeHub();
  const back=window.mobileBack;
  window.mobileBack=()=>{if(modal.open){modal.close();return true}if(finder.open){finder.close();return true}if(['canvas','memory','partner'].includes(view)){go(({canvas:'create',memory:'saved',partner:'me'})[view]);return true}if(['gallery','ai'].includes(view)){go('create');return true}if(view!=='media'){go('media');return true}return back?back():false};
  document.getElementById('detail')?.addEventListener('close',()=>{if(view==='saved'){savedPage();enhancePage()}});
  document.body.style.paddingBottom='110px'
 }
 ui.addEventListener('click',e=>{
  const a=e.target.closest('a');if(!a)return;
  if(window.webkit?.messageHandlers?.shwann){e.preventDefault();sendMessage('open',{url:a.href}).catch(()=>notify(L('请在浏览器打开','Open in browser')))}
  if(window.Mobile)a.target='_self'
 });
 drawNav();
 if(!lan){installCollection();workbench.install()}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install()
})();
