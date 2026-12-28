// Included inside hub.js at build time. All personal prompts use the active workspace.
const gallery=(()=>{
 const sprite='/gallery.webp';
 host.style.setProperty('--pg-art','url("'+sprite+'")');
 const source='https://prompt.qqsrc.com/gallery?seed=5622029109';
 const groups={
  all:['全部','All'],people:['人像','Portraits'],art:['插画','Art'],goods:['产品','Products'],
  spaces:['空间','Spaces'],photo:['街拍与旅行','Travel'],mine:['我的','Mine']
 };
 // The atlas is four columns by three rows. These IDs are local to Shwann.
 const catalog=[
  ['people','橘色海风','Coastal light','胶片 逆光 海边 人像','35mm film, backlight, coast',2,
   '海边的风，把今天吹成了夏天。','The wind brought summer to the shore.',
   '清晨的礁石海岸，一位短发成年女性侧身看向镜头，橘色围巾被风吹起，碎发有一圈金色逆光。用 50 mm 镜头拍胸像，远处的蓝绿色海面虚化成光点。保留皮肤的真实纹理，低饱和胶片颗粒，橙与青互补，竖幅 3:4。',
   'Editorial 3:4 portrait of an adult woman in a tangerine scarf on a rocky coast at dawn. Wind catches short dark hair edged by golden light. Frame her from the chest up on a 50 mm lens, soft teal sea bokeh, natural skin texture and fine film grain.'],
  ['art','月亮的航线','Moon passage','绘本 云朵 星夜 帆船','Storybook, clouds, sailboat',4,
   '今夜，把船停在云的背面。','Tonight, moor on the far side of a cloud.',
   '把夜空画成一片海。一艘白帆小船穿行在桃粉色积云间，右上角挂着弯月，下方的云边泛着金光。深群青天空散落细小星点。用水粉厚涂出云层，保留纸纹，视角略低，构图有安静的留白，竖幅 3:4，不加文字。',
   'Paint a night sky as an ocean. A white sailboat drifts between peach cumulus clouds, under a crescent high on the right. Tiny stars on ultramarine, gold light on the cloud rims, layered gouache brushwork on textured paper, quiet open space, 3:4, no lettering.'],
  ['goods','橙花日光','Neroli noon','静物 香水 电商 暖光','Still life, perfume, citrus',2,
   '把午后的阳光，装进一只瓶子。','A little noon light, bottled.',
   '为一瓶琥珀色香水拍夏季主视觉。透明无标签的方形玻璃瓶立在浅色石台上，底部散放带汁水的橙子切片。橙色背景上投下弧形硬阴影，利用侧逆光勾出瓶身折射和橙肉的透光质地。平视，竖幅 3:4，边缘清晰，无商标。',
   'Summer product still life, square unlabeled amber perfume bottle on a cream stone block with fresh orange wedges. Hard curved shadows on a tangerine wall. Side backlight through the glass and fruit, clear refractions, eye-level 3:4 composition, no branding.'],
  ['art','青山有信','Jade peaks','水墨 国风 山水 旅行','Ink wash, mountains, bridge',1,
   '山深不知处，过桥又一程。','One more bridge into the mountains.',
   '一幅竖长青绿山水，远处青黛色峰峦逐层隐入白雾，细瀑沿崖而下。下三分之一处横跨一座石拱桥，桥上一位披红衣的旅人停步远望。用干笔皴出岩石，以淡墨晕开水汽，红色只出现一次。留白充足，不题字、不钤印，3:4。',
   'Vertical ink landscape on warm paper. Jade peaks recede into white mist, a waterfall threads the cliff. A single traveler in vermilion stands on a stone bridge in the lower third. Dry brush rocks and soft gray washes, generous negative space, no text or seal, 3:4.'],
  ['spaces','林间小书店','Forest bookshop','微缩 书店 3D 童话','Miniature, bookshop, diorama',1,
   '书页翻动时，森林也有了风。','A page turns and the forest stirs.',
   '制作一座精细的微缩森林书店，拱形木门半开，暖灯照亮从地面排到屋顶的旧书。陶瓦屋檐长着苔藓，门口有蓝色绣球花和一张小桌。微距镜头，背景柔焦，多层次材质，光斑从树叶之间落在台阶上，竖幅 3:4，不出现招牌文字。',
   'Handcrafted miniature woodland bookshop, arched half-open wooden door, amber lamps and shelves of old books. Moss on rounded terracotta shingles, blue hydrangeas and a small table outside. Macro photography, soft woodland bokeh, dappled light, 3:4, no lettering.'],
  ['spaces','通往蓝色的门','A door to blue','建筑 极简 拱门 海景','Architecture, arch, sea',3,
   '沿着光的方向，走到海边。','Follow the light to the sea.',
   '极简建筑摄影。粉橘色灰泥墙面被一座高拱门切开，门外只有深蓝色海面和一条水平线。几级浅色石阶从左下方通向门口。正午阳光形成利落的斜线和大色块，强调灰泥颗粒，空无一人，竖幅 3:4，保持垂直线端正。',
   'Minimal architectural photograph of a salmon plaster arch framing deep blue sea and a single level horizon. Pale stone steps enter from the lower left. Crisp diagonal noon shadows, tactile plaster, straight verticals, no people, 3:4.'],
  ['art','鹤与红日','Cranes at dawn','海报 版画 国风 白鹤','Poster, print, cranes',2,
   '潮起时，恰好有风。','A rising tide and a passing breeze.',
   '设计一张无字展览海报。巨大的朱红圆日悬在米色纸面上，两只白鹤错落着飞过圆日和深靛色海浪，细线勾勒羽毛。仅用朱红、靛蓝、纸白三色，加入孔版套印的细微错位、油墨颗粒和大块留白，竖幅 3:4。',
   'Text-free exhibition poster. Two white cranes cross a huge vermilion sun over stylized indigo waves. Fine linework on wings, three inks including warm paper white, risograph texture with slight misregistration and ample breathing space. Vertical 3:4.'],
  ['photo','雨夜独行','Rain at dusk','街拍 夜景 霓虹 雨伞','Street, neon, rain',4,
   '一把黄伞，撑起自己的晴天。','A small sun under a yellow umbrella.',
   '雨后入夜的街道，一位行人撑着明黄色的伞沿湿润石板路走远。略高的俯拍角度，紫蓝霓虹在积水中延伸，前景几枝粉色花朵轻微失焦。保留夜色里的暗部细节，伞是唯一明亮的暖色，电影感纪实摄影，竖幅 3:4，无可读招牌。',
   'Slight overhead street photograph at night after rain. A lone yellow umbrella moves away across wet paving, violet and blue neon rippling in puddles, out-of-focus pink blossoms in front. Preserve deep shadow detail. Cinematic 3:4, no readable signs.'],
  ['art','星际来客','Orbital cat','动漫 太空 猫咪 童话','Anime, space, cat',4,
   '好奇心，是去往星空的船票。','Curiosity is a ticket to the stars.',
   '画一只头戴薄荷绿色宇航头盔的蓬松白猫，微微仰头看向一颗带环行星。透明面罩反射星云的微光，胡须和毛尖有细腻高光。淡紫色银河与小星点铺满背景，日系手绘动画质感，神情好奇，竖幅 3:4，不加文字。',
   'Illustrate a fluffy white cat in a mint space helmet gazing up at a ringed planet. Tiny nebula reflections on the clear visor, delicate whisker highlights, lavender galaxies, hand-painted animation look, curious expression, 3:4 with no letters.'],
  ['goods','抹茶一瞬','Matcha in motion','饮品 电商 高速摄影','Drinks, splash, high speed',1,
   '让今天慢一点，冰块还没融化。','Slow down while the ice still glitters.',
   '高速棚拍一杯冰抹茶拿铁。纤细直筒玻璃杯置于浅绿背景前，抹茶与牛奶在杯中形成云纹。几块冰腾空，细小水珠和飞溅的抹茶凝固在半空。大面积柔光配一束侧光，杯缘清晰，背景简洁，竖幅 3:4，无文字或标志。',
   'High-speed studio photograph of iced matcha in a tall glass. Green tea swirls into white milk, suspended ice cubes and droplets above the rim. Pale sage backdrop, large softbox with side light for crisp edges, clean 3:4 commercial composition without logos.'],
  ['people','向光而立','Facing the sun','时尚 棚拍 撞色 侧脸','Fashion, studio, profile',3,
   '抬起头，天空有新的颜色。','Look up. A new color fills the sky.',
   '拍一张色彩鲜明的时尚杂志侧面肖像。一位穿钴蓝色夹克、戴圆形眼镜的成年黑人男性微微仰头，背景是纯净的柠檬黄。侧面硬光描出下颌轮廓，保留自然肤质与镜片反光，画面裁到胸口，竖幅 3:4，无刊头、无文字。',
   'Fashion profile of an adult Black man in a cobalt jacket and round glasses, chin slightly raised against a solid lemon-yellow studio wall. Hard side light outlines his jaw, natural skin texture, subtle lens reflections, chest-up 3:4 crop, no typography.'],
  ['photo','湖边慢读','Lakeside pages','旅行 阅读 胶片 生活','Travel, reading, window',1,
   '翻过这一页，窗外还是夏天。','The page turns. Summer stays.',
   '温暖的旅行胶片照片。木窗前有一本摊开的书、一杯咖啡与几朵小白花，窗外是青蓝色高山湖泊和远处雪峰。午后阳光穿过枝叶，在书页上投下细碎光影，木纹清晰，窗外空气通透。竖幅 3:4，书中文字不可辨认。',
   'Analog travel photograph of an open book, porcelain coffee cup and daisies on a sunlit wooden window seat. Beyond the window, a turquoise alpine lake and distant snow peaks. Dappled afternoon light on the pages, rich wood grain, vertical 3:4, no legible text.']
 ].map(([group,zh,en,tags,keys,tone,line,caption,body,english],tile)=>({
  id:'S'+String(tile+1).padStart(3,'0'),group,tile,zh,en,tags,keys,tone,line,caption,body,english
 }));

 const name=p=>L(p.zh,p.en),body=p=>L(p.body,p.english),tags=p=>L(p.tags,p.keys);
 const group=k=>L(...groups[k]);
 const index=p=>[p.id,p.zh,p.en,p.tags,p.keys,p.body,p.english,...groups[p.group]].join(' ').toLowerCase();
 const at=id=>catalog.find(p=>p.id===id);
 const all=()=>[...own,...catalog];
 const heart=()=>symbol('M20 5a5.5 5.5 0 0 0-8 0 5.5 5.5 0 0 0-8 8l8 8 8-8a5.5 5.5 0 0 0 0-8Z');
 // Public category and search links are opened only on a user click.
 const topics=[
  ['人物写真','Portraits'],['动漫二次元','Anime'],['插画艺术','Illustration'],
  ['海报广告','Posters'],['产品电商','Products'],['随手拍','Snapshots'],
  ['建筑空间场景','Architecture'],['车辆机械3D','3D vehicles'],['游戏','Games']
 ];
 const lookup=(key,query)=>{
  const url=new URL(source);url.searchParams.set(key,query);return esc(url.href)
 };
 function browse(){
  const keyword=term.trim();
  const openLink=(key,text,caption)=>'<a rel="noopener noreferrer" target="_blank" href="'+lookup(key,text)+'">'+esc(caption)+' ↗</a>';
  openPanel(L('探索水仙画廊','Explore Prompt Garden'),
   '<div class="pgBrowse"><p>'+L('选择主题将打开原站。复制有权使用的提示词后，回到这里收录。','Pick a category to visit the original site. Come back to save prompts you have permission to use.')+'</p>'+
   (keyword?'<div class="pgJump">'+openLink('q',keyword,L('在水仙搜索「'+clip(keyword,28)+'」','Search for “'+clip(keyword,28)+'”'))+'</div>':'')+
   '<div class="pgCategories">'+topics.map(([category,english])=>openLink('cat',category,L(category,english))).join('')+'</div>'+
   '<div class="pgRow">'+sourceLink()+'<button class="primary" id="fromSource">'+L('粘贴收录','Paste and add')+'</button></div>'+
   '<p class="pgHint">'+L('外部链接需联网。仅点击搜索链接时会把上述关键词发送给原站。','Requires internet. Only the search link sends your search words to the external site.')+'</p></div>');
  $('fromSource').onclick=()=>{edit();$('pgPaste').click()}
 }
 const sourceLink=()=>'<a class="pgSource" href="'+source+'" rel="noopener noreferrer" target="_blank">'+L('水仙的 AI 提示词 ↗','Prompt Garden ↗')+'</a>';
 let own=[],favorites=new Set(),usage=new Map(),busy=false,epoch=0;
 let selection='all',term='',sort='curated',sub='',favoritesOnly=false,order=[],limit=24;
 const current=()=>loaded&&lastScope===scope();
 const privateItem=(row,id)=>{
  if(!row||typeof row.title!=='string'||!row.title.trim()||typeof row.text!=='string'||!row.text.trim()||
    row.text.length>8000||row.title.length>60)return null;
  const tag=typeof row.tags==='string'?row.tags.slice(0,120):'';
  return {id,group:'mine',zh:row.title.trim(),en:row.title.trim(),body:row.text.trim(),english:row.text.trim(),tags:tag,keys:tag,tile:at(row.base)?.tile??-1,base:at(row.base)?.id||''}
 };
 function snapshot(){
  return {items:own.map(p=>({id:p.id,title:p.zh,text:p.body,tags:p.tags,base:p.base})),favorites:[...favorites],usage:[...usage]}
 }
 function load(data){
  epoch++;busy=false;own=[];favorites=new Set();usage=new Map();selection='all';term=sub='';sort='curated';favoritesOnly=false;order=[];limit=24;
  merge(data)
 }
 function newId(){return 'P'+Date.now().toString(36)+Math.random().toString(36).slice(2,9)}
 function merge(data){
  if(!data)return 0;
  const count=own.length,known=new Map(all().map(p=>[p.id,p])),byText=new Map(own.map(p=>[p.body,p]));
  const mapped=new Map(catalog.map(p=>[p.id,p.id]));
  for(const o of Array.isArray(data.items)?data.items.slice(0,300):[]){
   if(typeof o?.id!=='string'||!/^P[a-z0-9]{1,32}$/.test(o.id))continue;
   const p=privateItem(o,known.has(o.id)?newId():o.id);if(!p)continue;
   if(byText.has(p.body)){mapped.set(o.id,byText.get(p.body).id);continue}
   if(own.length>=300)continue;
   own.push(p);byText.set(p.body,p);known.set(p.id,p);mapped.set(o.id,p.id)
  }
  for(const k of Array.isArray(data.favorites)?data.favorites:[])if(mapped.has(k))favorites.add(mapped.get(k));
  for(const pair of Array.isArray(data.usage)?data.usage:[]){
   if(!Array.isArray(pair))continue;
   const k=mapped.get(pair[0]),n=pair[1];
   if(k&&Number.isSafeInteger(n)&&n>0)usage.set(k,Math.max(usage.get(k)||0,n))
  }
  return own.length-count
 }
 async function commit(fn){
  if(!current()||busy)return false;
  const version=epoch,before=snapshot();busy=true;fn();
  const ok=await persist(true);
  if(version!==epoch||!current())return false;
  busy=false;
  if(!ok){
   const state={selection,term,sub,sort,favoritesOnly,order,limit};
   load(before);
   ({selection,term,sub,sort,favoritesOnly,order,limit}=state);
   notify(L('未能写入，请检查本机存储空间','Save failed. Check local storage.'))
  }
  return ok
 }
 const tile=p=>p.tile<0?'<span class="pgArt pgOwn">'+icon('create')+'</span>':
   '<span class="pgArt pgT'+p.tile+'"></span>';
 function entry(){
  const button=document.createElement('button');button.id='openGallery';
  button.innerHTML='<span class="pgFan">'+[3,0,1].map(i=>tile(catalog[i])).join('')+'</span><span><strong>'+L('提示词画廊','Prompt gallery')+'</strong><small>'+L('找灵感 · 复制提示词 · 用配图做卡片','Explore, copy and make a card')+'</small></span>'+nextArrow;
  root.querySelector('.title').after(button);
  button.onclick=()=>go('gallery')
 }
 function saved(){
  const parent=root.querySelector('[data-group=marks]')?.parentElement;if(!parent)return;
  const list=all().filter(p=>favorites.has(p.id));
  const section=document.createElement('section');section.className='panel';section.dataset.group='prompts';
  section.innerHTML='<h2>'+L('提示词','Prompts')+'</h2>'+(list.map(p=>'<button class="choice pgSaved" data-saved-prompt="'+p.id+'">'+tile(p)+'<span>'+esc(name(p))+'<small>'+esc(clip(tags(p),30))+'</small></span></button>').join('')||'<p>'+L('点画廊里的爱心，把喜欢的提示词留在这里。','Tap a heart in the gallery to save a prompt.')+'</p>')+
  '<button id="savedGallery" class="light space">'+L('去提示词画廊','Open gallery')+'</button>';
  parent.append(section);
  section.querySelectorAll('[data-saved-prompt]').forEach((btn,i)=>{
   btn.dataset.name=index(list[i]);btn.onclick=()=>detail(list[i])
  });
  $('savedGallery').onclick=()=>go('gallery')
 }
 function shuffle(){
  order=all().map(p=>p.id);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 }
 function render(){
  const label=L('搜索主题、关键词或编号','Search tags, words or ID');
  root.innerHTML='<div id="gallery"><div class="pgTop"><button id="galleryBack">'+backArrow+L('AI 创作中心','AI Studio')+'</button>'+'<button class="pgSource" id="browseGarden">'+L('探索水仙画廊','Prompt Garden')+nextArrow+'</button></div>'+
   '<div class="pgHead"><div><h1>'+L('提示词画廊','Prompt gallery')+'</h1><p>'+L('从画面找灵感，把想法写成提示词。','Explore images and make the words your own.')+'</p></div>'+
   '<button class="primary" id="addPrompt">＋ '+L('收录提示词','Add prompt')+'</button></div>'+
   '<div class="pgTools"><label>'+searchIcon+'<input type="search" id="pgFind" autocomplete="off" maxlength="160" placeholder="'+label+'" aria-label="'+label+'"></label>'+
   '<button id="pgFav">'+heart()+'<span>'+L('收藏','Saved')+'</span></button><button id="pgShuffle" aria-label="'+L('随机换一批','Shuffle prompts')+'">'+symbol('M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3')+'<span>'+L('换一批','Shuffle')+'</span></button></div>'+
   '<div class="pgTopics" id="pgTopics"></div><div class="pgTerms" id="pgTerms"></div><div class="pgRow"><span role="status" id="pgCount"></span><select id="pgOrder" aria-label="'+L('排序方式','Sort prompts')+'">'+
   [['curated','精选','Featured'],['new','最新收录','Newest'],['popular','我常用的','Most used'],['random','随机','Random']].map(([v,z,e])=>'<option value="'+v+'">'+L(z,e)+'</option>').join('')+'</select></div>'+
   '<div class="pgGrid" id="pgGrid"></div><button id="pgMore" class="light" hidden>'+L('显示更多','Show more')+'</button>'+
   '<p class="pgFoot">'+L('内置 12 组原创图文。可打开参考画廊，复制有权使用的提示词，在这里收录。','12 original examples. Paste prompts you have permission to use from the reference gallery.')+'</p></div>';
  $('pgFind').value=term;$('pgOrder').value=sort;
  $('galleryBack').onclick=()=>go('create');
  $('addPrompt').onclick=()=>edit();
  $('browseGarden').onclick=browse;
  $('pgFind').oninput=e=>{term=e.target.value;limit=24;paint()};
  $('pgFind').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('pgGrid').querySelector('[data-prompt]')?.click()};
  $('pgOrder').onchange=e=>{sort=e.target.value;if(sort==='random')shuffle();limit=24;paint()};
  $('pgShuffle').onclick=()=>{sort=$('pgOrder').value='random';shuffle();limit=24;paint()};
  $('pgMore').onclick=()=>{limit+=24;paint()};
  $('pgFav').onclick=()=>{favoritesOnly=!favoritesOnly;limit=24;paint()};
  $('pgTopics').innerHTML=Object.keys(groups).map(k=>'<button data-topic="'+k+'">'+group(k)+'</button>').join('');
  $('pgTopics').onclick=e=>{
   const b=e.target.closest('[data-topic]');if(!b)return;
   selection=b.dataset.topic;sub='';limit=24;paint();
   b.scrollIntoView({block:'nearest',inline:'nearest'})
  };
  paint();
  const active=$('pgTopics').querySelector('[aria-pressed=true]');
  if(active)$('pgTopics').scrollLeft=Math.max(0,active.offsetLeft-$('pgTopics').offsetLeft-10)
 }
 function reset(){
  selection='all';term=sub='';favoritesOnly=false;limit=24;
  if($('pgFind')){$('pgFind').value='';$('pgTopics').scrollLeft=0;paint()}
 }
 function flag(b,p){
  const on=favorites.has(p.id);
  b.setAttribute('aria-pressed',String(on));
  b.setAttribute('aria-label',(on?L('取消收藏','Unsave '):L('收藏','Save '))+name(p));
  b.innerHTML=heart()
 }
 async function toggle(p,b){
  if(b.disabled)return;
  b.disabled=true;
  if(await commit(()=>favorites.has(p.id)?favorites.delete(p.id):favorites.add(p.id))){
   if(b.isConnected)flag(b,p);
   if($('pgGrid')){if(favoritesOnly)paint();else{
    const c=$('pgGrid').querySelector('[data-heart="'+p.id+'"]');if(c)flag(c,p)
   }}
  }
  b.disabled=false
 }
 function paint(){
  const grid=$('pgGrid');if(!grid)return;
  $('browseGarden').setAttribute('title',L('到原站按分类和关键词查找','Find more prompts by category or keyword'));
  const find=term.trim().toLowerCase(),terms=find.split(/\s+/).filter(Boolean);
  const candidates=all().filter(p=>(!favoritesOnly||favorites.has(p.id))&&terms.every(w=>index(p).includes(w)));
  for(const b of $('pgTopics').children)b.setAttribute('aria-pressed',String(b.dataset.topic===selection));
  $('pgFav').setAttribute('aria-pressed',String(favoritesOnly));
  $('pgFav').setAttribute('aria-label',L('只看收藏','Only saved prompts'));
  const pool=candidates.filter(p=>selection==='all'||selection===p.group);
  const words=selection==='all'?[]:[...new Set(all().filter(p=>p.group===selection).flatMap(p=>tags(p).split(/[,，、\s]+/)).filter(Boolean))].slice(0,14);
  const facets=$('pgTerms');facets.hidden=!words.length;
  facets.innerHTML=words.map((w,i)=>'<button data-sub="'+i+'" aria-pressed="'+(sub===w)+'">'+esc(w)+'</button>').join('');
  facets.onclick=e=>{const b=e.target.closest('[data-sub]');if(b){const w=words[b.dataset.sub];sub=sub===w?'':w;paint()}};
  const list=pool.filter(p=>!sub||tags(p).split(/[,，、\s]+/).includes(sub));
  if(sort==='random'){
   if(!order.length)shuffle();
   const ranks=new Map(order.map((key,i)=>[key,i]));list.sort((a,b)=>(ranks.get(a.id)??-1)-(ranks.get(b.id)??-1))
  }else if(sort==='popular')list.sort((a,b)=>(usage.get(b.id)||0)-(usage.get(a.id)||0));
  else if(sort==='curated')list.sort((a,b)=>(a.group==='mine')-(b.group==='mine'));
  const direct=list.findIndex(p=>p.id.toLowerCase()===find);
  if(direct>0)list.unshift(list.splice(direct,1)[0]);
  $('pgCount').textContent=L('共 '+list.length+' 条',list.length+' prompts');
  $('pgMore').hidden=list.length<=limit;
  if(!list.length){
   grid.innerHTML='<div class="emptyState">'+icon('create')+'<strong>'+L('这里暂时没有提示词','No matching prompts')+'</strong><button id="resetGallery" class="light">'+L('查看全部','Show all')+'</button></div>';
   $('resetGallery').onclick=reset;
   if(find){
    $('resetGallery').insertAdjacentHTML('afterend','<button id="searchGarden" class="plain">'+L('去水仙画廊查找','Find on Prompt Garden')+nextArrow+'</button>');
    $('searchGarden').onclick=browse
   }
   return
  }
  grid.innerHTML=list.slice(0,limit).map(p=>'<article class="pgTile"><button data-prompt="'+p.id+'">'+tile(p)+'<span class="pgCaption"><strong>'+esc(name(p))+'</strong><small>'+esc(group(p.group))+' · '+esc(clip(p.id,8))+'</small></span></button><button class="pgLike" data-heart="'+p.id+'"></button></article>').join('');
  const visible=new Map(list.map(p=>[p.id,p]));
  for(const b of grid.querySelectorAll('[data-heart]'))flag(b,visible.get(b.dataset.heart));
  grid.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.heart)toggle(visible.get(b.dataset.heart),b);
   else if(b.dataset.prompt)detail(visible.get(b.dataset.prompt))
  }
 }

 function use(p){
  if(!current())return;
  usage.set(p.id,(usage.get(p.id)||0)+1);persist(true)
 }
 async function photo(p){
  const img=new Image();img.src=sprite;await img.decode();
  const w=img.naturalWidth/4,h=img.naturalHeight/3;
  const canvas=document.createElement('canvas');canvas.width=750;canvas.height=1000;
  canvas.getContext('2d').drawImage(img,w*(p.tile%4)+3,h*Math.floor(p.tile/4)+4,w-6,h-8,0,0,750,1000);
  return canvas.toDataURL('image/jpeg',.93)
 }
 function detail(p){
  if(!p)return;
  const hasPicture=p.tile>=0;
  openPanel(name(p),'<div class="pgDetail'+(hasPicture?'':' noPicture')+'">'+(hasPicture?tile(p):'')+'<div class="pgBody">'+
   '<div class="pgRow"><span>'+group(p.group)+' · '+esc(p.id)+'</span><button id="heartPrompt" class="pgLike"></button></div>'+
   '<p class="pgLabels">'+esc(tags(p))+'</p><label for="promptText">'+L('提示词 · 可编辑','Prompt · editable')+'</label>'+
   '<textarea class="txt" id="promptText" rows="6" maxlength="8000" spellcheck="false"></textarea>'+
   '<div class="pgButtons"><button id="copyPrompt" class="primary">'+L('复制提示词','Copy prompt')+'</button><button class="light" id="savePromptAs">'+L('另存为我的','Save a copy')+'</button></div>'+
   '<button class="light" id="pgAI">'+L('用这段提示词生图','Generate with this prompt')+'</button>'+
   (hasPicture?'<button id="makeCard" class="light">'+icon('pic')+L('用示例图做卡片','Use artwork on a card')+'</button>':'')+
   '<p class="pgHint" id="pgMessage" role="status">'+L('可复制到绘图工具。编辑提示词不会改变示例图。','Copy into your image tool. Editing the prompt does not change this image.')+'</p>'+
   (p.group==='mine'?'<div class="pgButtons"><button class="light" id="changePrompt">'+L('编辑原条目','Edit original')+'</button><button class="error" id="dropPrompt">'+L('删除','Delete')+'</button></div>':'')+
   '</div></div>');
  modal.classList.add('promptDialog');
  const text=$('promptText'),heartButton=$('heartPrompt'),message=$('pgMessage');
  text.value=body(p);flag(heartButton,p);heartButton.onclick=()=>toggle(p,heartButton);
  $('copyPrompt').onclick=async()=>{
   const value=text.value.trim();if(!value){text.focus();return}
   try{
    await navigator.clipboard.writeText(value);
    if(text.isConnected){message.textContent=L('已复制，可粘贴到绘图工具。','Copied. Paste into your image tool.');use(p)}
   }catch{text.focus();text.select();text.setSelectionRange(0,text.value.length);message.textContent=L('已选中全文，请长按复制或按 Ctrl+C。','Selected. Long press to copy or press Ctrl+C.')}
  };
  $('pgAI').onclick=()=>{
   const idea=text.value.trim();
   if(!idea||idea.length>1200){message.textContent=L('请保留 1 至 1200 个字符。','Use 1 to 1200 characters.');text.focus();return}
   use(p);modal.close();aiCenter.open('draw',idea)
  };
  $('savePromptAs').onclick=()=>edit(p,text.value,true);
  if(hasPicture)$('makeCard').onclick=async e=>{
   const b=e.currentTarget;b.disabled=true;
   try{
    const background=await photo(p);
    if(!current()||!b.isConnected||!modal.open)return;
    const base=catalog[p.tile];
    use(p);modal.close();
    await replaceDraft({line:hasArt(draft)?draft.line:L(base.line,base.caption),by:draft.by||'',tone:base.tone,stamp:'',ratio:draft.ratio||'4:5',photo:background})
   }catch{message.textContent=L('示例图未加载，请重试。','Preview not loaded. Please try again.')}
   finally{b.disabled=false}
  };
  if($('changePrompt'))$('changePrompt').onclick=()=>edit(p,text.value);
  if($('dropPrompt'))$('dropPrompt').onclick=async()=>{
   if(!confirm(L('删除这条个人提示词？','Delete this personal prompt?')))return;
   if(await commit(()=>{own=own.filter(o=>o.id!==p.id);favorites.delete(p.id);usage.delete(p.id)})){
    modal.close();sub='';paint()
   }
  }
 }
 function edit(p,value='',asCopy=false){
  const updating=p&&!asCopy;
  openPanel(updating?L('编辑提示词','Edit prompt'):L('收录提示词','Add a prompt'),
   '<div class="pgEntry"><p>'+L('把自己写的或获准使用的提示词粘贴到这里，仅保存在当前工作区。','Paste your own or permitted prompts. Stored in this workspace.')+'</p><div class="pgRow">'+sourceLink()+'<button class="light" id="pgPaste">'+L('粘贴','Paste')+'</button></div>'+
   '<label>'+L('名称','Name')+'<input class="full" id="pgName" type="text" maxlength="60" placeholder="'+L('例如，雨后的街角','Example: After the rain')+'"></label>'+
   '<label>'+L('提示词','Prompt')+'<textarea class="txt" id="pgText" rows="6" maxlength="8000"></textarea></label>'+
   '<label>'+L('标签（选填）','Tags (optional)')+'<input class="full" type="text" id="pgTags" maxlength="120" placeholder="'+L('用空格或逗号分隔','Separate with spaces or commas')+'"></label>'+
   '<p id="pgError" role="status"></p><div class="end"><button data-close>'+L('取消','Cancel')+'</button><button class="primary" id="pgSubmit">'+L('保存到我的','Save prompt')+'</button></div></div>');
  const title=$('pgName'),input=$('pgText'),keywords=$('pgTags'),error=$('pgError');
  title.value=p?(name(p)+(asCopy?L(' · 副本',' · copy'):'')).slice(0,60):'';
  input.value=value;keywords.value=p?tags(p):'';
  $('pgPaste').onclick=async()=>{
   const before=input.value;
   try{
    const clipText=(await navigator.clipboard.readText()).trim();
    if(!input.isConnected||input.value!==before||!modal.open)return;
    if(!clipText)throw Error();
    if(clipText.length>input.maxLength){error.textContent=L('超过 8000 字，请分段收录。','Over 8,000 characters. Split into sections.');return}
    if(before.trim()&&!confirm(L('替换输入框内的文字？','Replace the prompt text?')))return;
    input.value=clipText;error.textContent='';
    if(!title.value)title.value=clip(clipText.split(/\r?\n/)[0],24)
   }catch{
    if(!input.isConnected)return;
    error.textContent=L('请长按输入框粘贴，或按 Ctrl+V。','Long press to paste, or press Ctrl+V.');input.focus()
   }
  };
  $('pgSubmit').onclick=async e=>{
   if(!input.value.trim()){error.textContent=L('请填写提示词。','Enter a prompt.');input.focus();return}
   if(!updating&&own.length>=300){error.textContent=L('已达到本机 300 条上限。','Local limit of 300 prompts reached.');return}
   const id=updating?p.id:newId();
   const row=privateItem({title:title.value.trim()||clip(input.value.trim(),25),text:input.value,tags:keywords.value.trim(),base:p?.base||p?.id},id);
   if(!row){error.textContent=L('请检查名称和提示词长度。','Check the title and prompt length.');return}
   if(own.some(o=>o.id!==id&&o.body===row.body)){error.textContent=L('这段文字已经收录了。','This prompt is already in your collection.');return}
   const button=e.currentTarget;button.disabled=true;
   const ok=await commit(()=>{own=[row,...own.filter(o=>o.id!==id)]});
   button.disabled=false;
   if(!ok){error.textContent=L('未能保存，请重试。','Could not save. Retry.');return}
   if(!button.isConnected||!modal.open)return;
   modal.close();selection='mine';sub=term='';favoritesOnly=false;sort='new';limit=24;
   rooms.delete('gallery');await go('gallery');notify(L('已保存到「我的」','Added to Mine'))
  }
 }
 return {load,merge,snapshot,entry,saved,render}
})();

