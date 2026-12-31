// Shared by web, offline bundle and native shells. Station and online requests are separate.
// AI_ONLINE_MODULE
const aiCenter=(()=>{
 const station=document.querySelector('meta[name="shwann-ai"]')?.content;
 const sample=station&&document.querySelector('meta[name="shwann-example"]')?.content;
 const pc=station&&station!=='pair';
 let token=pc?station:'';
 if(station&&!pc)try{token=sessionStorage.getItem('studio-session')||''}catch{}
 let status=null,records=[],mode='draw',idea='',ratio='1:1',seed='',style=0,reference='',task=null,revision=0,out=null,filter='';
 const shapes=['1:1','4:5','9:16','16:9'];
 const tab=()=>({draw:L('AI 生图','Generate'),optimize:L('提示词优化','Refine'),reverse:L('图片反推','Describe'),history:L('创作历史','History')});
 const looks=()=>[L('原始风格','As written'),L('通透水彩','Watercolor'),L('胶片摄影','Analog film'),L('国风水墨','Ink wash'),L('黏土微缩','Miniature clay')];
 const paths={
  draw:'M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z M19 2v5m-2.5-2.5h5',
  optimize:'M4 20h4L20 8l-4-4L4 16v4ZM13 7l4 4M12 20h8',
  reverse:'M4 8V4h4m8 0h4v4M4 16v4h4m8 0h4v-4M5 12h14M9 9h6m-6 6h6',
  history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l3 2'
 };
 const example=()=>L('水彩静物，海蓝色陶碗里放着三颗柠檬，碗旁两片绿叶，晨光斜照，米白手工纸，清透留白。','Watercolor of three lemons in a blue bowl with two green leaves, morning sunlight on ivory paper.');
 const current=()=>loaded&&lastScope===scope();
 const fresh=rev=>rev===revision&&current();
 const limit=()=>phoneAI.enabled?4096:1200;
 const asText=t=>typeof t==='string'?t.slice(0,4096):'';
 function clean(row){
  if(!row||!['draw','optimize','reverse'].includes(row.kind)||!asText(row.text).trim()||
     !/^[a-f0-9]{24}$/.test(String(row.id))||!Number.isSafeInteger(row.time)||row.time<=0||row.time>8640000000000000)return;
  let photo='';
  if(row.kind==='draw'){
   if(typeof row.photo!=='string'||row.photo.length>1500000||!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(row.photo))return;
   photo=row.photo
  }
  return {id:String(row.id),kind:row.kind,text:asText(row.text),original:asText(row.original),time:row.time,photo,
   seed:Number.isInteger(row.seed)&&row.seed>=0&&row.seed<=2147483647?row.seed:null,
   ratio:shapes.includes(row.ratio)?row.ratio:'1:1',engine:['offline','online'].includes(row.engine)?row.engine:'model'}
 }
 function merge(data){
  if(!Array.isArray(data))return 0;
  const before=new Set(records.map(r=>r.id)),seen=new Set(before);
  for(const src of data.slice(0,30)){
   const r=clean(src);if(r&&!seen.has(r.id)){records.push(r);seen.add(r.id)}
  }
  records=records.sort((a,b)=>b.time-a.time).slice(0,30);
  return records.filter(r=>!before.has(r.id)).length
 }
 function load(data){
  revision++;cancel();records=[];out=null;idea=reference=seed=filter='';mode='draw';ratio='1:1';style=0;merge(data)
 }
 function entry(){
  const block=document.createElement('div');block.className='aiStart';
  block.innerHTML=Object.entries(tab()).map(([key,name])=>'<button data-ai="'+key+'">'+symbol(paths[key])+'<span>'+name+'</span></button>').join('');
  $('openGallery').before(block);
  block.onclick=e=>{const m=e.target.closest('button')?.dataset.ai;if(m)open(m)}
 }
 function open(next,text){
  if(text!==undefined){idea=text;style=0;seed='';out=null}
  mode=next;rooms.delete('ai');go('ai')
 }
 async function api(action,data={}){
  if(!station)throw Error('offline');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),action==='send'||action==='receive'?60000:12000);
  try{
   const res=await fetch('/ai/'+action,{method:'POST',cache:'no-store',signal:controller.signal,
    headers:{'Content-Type':'application/json','X-Shwann':token},body:JSON.stringify(data)});
   if(!res.ok){
    if(res.status===401){status=null;if(!pc){token='';try{sessionStorage.removeItem('studio-session')}catch{}}}
    throw Error(String(res.status))
   }
   return await res.json()
  }finally{clearTimeout(timer)}
 }
 function problem(e){
  return ({
   'online-busy':L('免费模型繁忙或暂不可用。稍后再试，或切到离线工具。','The free model is busy or unavailable. Retry later or use offline tools.'),
   'online-quota':L('免费额度已用完或请求过多，请稍后再试。','Free quota or rate limit reached. Try again later.'),
   'online-network':L('无法连接模型服务，请检查网络。输入已保留。','Model service unreachable. Check your connection. Your input is intact.'),
   'online-timeout':L('等待超过 150 秒。已停止接收，可稍后重试。','Stopped waiting after 150 seconds. Try again later.'),
   'online-invalid':L('没有收到可用的结果。输入已保留，请稍后再试。','No usable result. Your input is intact. Try again later.'),
   '401':L('配对已失效，请重新连接。','Pair again to continue.'),'403':L('配对码错误或已过期。','Invalid or expired code.'),
   '400':L('检查提示词、图片和种子值。','Check your text, image and seed.'),'404':L('记录已过期或不存在，请重试。','Expired or missing. Please retry.'),
   '409':L('模型正忙，请稍后重试。','Model busy. Try again shortly.'),'413':L('记录太大，请在「我的」导出备份。','Too large. Use backup in Me.'),
   '429':L('尝试太多，请稍等一分钟。','Wait one minute before trying again.'),
   '503':L('模型文件不完整，请在电脑检查。','Check model files on the computer.'),
   'model':L('模型未完成任务。请关掉占用显存的应用后重试。','Model failed. Free up GPU memory and retry.'),
   'invalid':L('请选择 16 MB 内的常规图片。','Use a compatible photo up to 16 MB.')})[e.message]||
   L('未连接创作站，请检查电脑服务和网络。','Check the station and your network.')
 }
 async function check(){
  if(!station||!token)return;
  try{status=await api('status')}catch{status=null}
  paintStatus()
 }
 function paintStatus(){
  if(!$('aiConnect'))return;
  if(phoneAI.available){
   $('aiConnect').textContent=phoneAI.enabled?L('在线 AI · 切换','Online AI · Switch'):L('离线工具 · 切换','Offline · Switch');
   $('aiConnect').classList.toggle('online',phoneAI.enabled);
   return
  }
  $('aiConnect').textContent=status?(!status.draw||!status.vision?L('模型不完整','Check models'):pc&&status.mobile?L('连接手机','Pair a phone'):L('已连接 · 本地','Local AI online')):station?token?L('检查连接','Check station'):L('配对电脑','Pair device'):L('离线工具','Offline tools');
  $('aiConnect').classList.toggle('online',!!status);
  if($('aiRun')&&!task)$('aiRun').textContent=runLabel()
 }
 function connect(){
  if(phoneAI.available)return phoneAI.settings();
  const pairing=station&&!pc&&!token, mobile=status?.mobile&&pc;
  openPanel(L('本地创作站','Local AI station'),'<div class="aiHelp">'+
   '<p>'+L('在电脑上运行「启动 AI 创作中心」。生图使用 Z-Image Turbo，优化和识图使用 Qwen3-VL。','Run the AI Studio launcher on your PC. Generation uses Z-Image Turbo. Language and vision use Qwen3-VL.')+'</p>'+
   '<p>'+L('手机联动请使用「手机联动」启动器，保持电脑开启。用手机浏览器打开电脑显示的地址，输入一次性配对码。局域网 HTTP 未加密，仅在可信私人网络使用。','For phones, run the LAN launcher on your PC. Keep it on, open the displayed URL on your phone and pair. HTTP is unencrypted. Use a trusted private network only.')+'</p>'+
   (!station?'<p>'+L('独立使用时可整理提示词、提取画面色彩和管理记录。','Offline mode supports prompt templates, palette analysis and history.')+'</p>':'')+
   (pairing?'<label>'+L('电脑上显示的 8 位配对码','8-digit pairing code')+'<input type="text" inputmode="numeric" maxlength="8" id="aiPair"></label>':'')+
   (station?'<button class="primary" id="aiLink">'+(pairing?L('配对','Pair'):mobile?L('生成一次性配对码','Get pairing code'):L('重新检测','Reconnect'))+'</button>':'')+
   (mobile?'<button class="light" id="aiRevoke">'+L('断开所有手机','Disconnect phones')+'</button>':'')+
   '<div id="aiPairMsg" role="status"></div></div>');
  if(!station)return;
  const msg=$('aiPairMsg');
  if(status&&(!status.draw||!status.vision))msg.textContent=L('请检查创作站的 runtime 目录。','Check your runtime folder.');
  $('aiLink').onclick=async()=>{
   try{
    if(pairing){
     const a=await api('pair',{code:$('aiPair').value.trim()});
     token=a.token;try{sessionStorage.setItem('studio-session',token)}catch{}
    }
    if(mobile){
     const a=await api('pin');
     msg.textContent=a.code+L(' · 5 分钟有效',' · expires in 5 min');
     for(const [i,addr] of a.addresses.entries()){
      const line=document.createElement('div');line.textContent=addr;msg.append(line);
      if(a.codes?.[i]){
       const img=new Image();img.src=a.codes[i];img.width=176;img.alt=L('手机扫码打开','Scan with your phone');msg.append(img)
      }
     }
     return
    }
    await check();
    if(!status)throw Error('offline');
    if(msg.isConnected){modal.close();render()}
   }catch(e){msg.textContent=problem(e)}
  };
  if(mobile)$('aiRevoke').onclick=async()=>{
   try{await api('revoke');msg.textContent=L('已断开，未领取记录已清除。','Devices disconnected and transfers cleared.')}catch(e){msg.textContent=problem(e)}
  }
 }
 function runLabel(){
  if(phoneAI.enabled)return mode==='draw'?L('生成图片','Generate image'):mode==='reverse'?L('反推提示词','Describe image'):L('优化提示词','Refine prompt');
  if(!station&&phoneAI.available&&mode==='draw')return L('切换到在线生图','Switch to online AI');
  if(!station)return mode==='draw'?L('查看本机生图方式','How to generate'):mode==='reverse'?L('提取色彩与光线','Analyze palette'):L('用模板优化','Apply template');
  if(!token)return L('先配对电脑','Pair your computer');
  if(status&&!(mode==='draw'?status.draw:status.vision))return L('检查模型文件','Check model setup');
  return mode==='draw'?L('生成图片','Generate image'):mode==='reverse'?L('反推提示词','Describe image'):L('优化提示词','Refine prompt')
 }
 function render(){
  root.innerHTML='<div id="aiStudio"><div class="aiHeading"><button class="plain" id="aiBack">‹ '+L('创意首页','Create')+'</button><button id="aiConnect"></button></div>'+
   '<div class="aiTitle"><h1>'+L('AI 创作中心','AI Studio')+'</h1><button class="light" id="aiGallery">'+L('提示词画廊','Gallery')+' ↗</button></div>'+
   '<div class="aiTabs">'+Object.entries(tab()).map(([key,name])=>'<button aria-pressed="'+(key===mode)+'" data-ai="'+key+'">'+symbol(paths[key])+'<span>'+name+'</span></button>').join('')+'</div>'+
   '<div id="aiBody"></div></div>';
  $('aiBack').onclick=()=>go('create');$('aiGallery').onclick=()=>go('gallery');$('aiConnect').onclick=connect;
  for(const b of root.querySelectorAll('[data-ai]'))b.onclick=()=>{mode=b.dataset.ai;render();$('area').scrollTop=0};
  if(mode==='history')historyView();else editor();
  paintStatus();check()
 }

 function editor(){
  const draw=mode==='draw',rev=mode==='reverse';
  $('aiBody').innerHTML='<div class="aiGrid"><section class="panel aiInputs">'+
   (rev?'<label for="aiFile">'+L('参考图片','Reference')+'</label><label class="aiDrop" for="aiFile" id="aiDrop">'+
     (reference?'<img alt="" src="'+reference+'">':symbol(paths.reverse))+'<span>'+L(reference?'更换照片':'选择或拖入照片',reference?'Replace photo':'Choose or drop a photo')+'</span>'+
     '<input type="file" id="aiFile" accept="image/jpeg,image/png,image/webp"></label>'+
     (reference?'<button class="plain" id="aiClear">'+L('移除照片','Remove')+'</button>':'')+
     '<small>'+(phoneAI.enabled?L('确认后仅发送压缩副本与描述指令，历史只留文字。','Confirm before sending a resized copy and instruction. Only text enters history.'):L(station?'点击反推时，压缩副本会发到配对电脑。历史只留文字。':'在此设备分析颜色、明暗与画幅，无法识别主体。',
      station?'On submit, a resized copy goes to the paired PC. Only text enters history.':'Local color, lighting and framing only. No subject recognition.'))+'</small>':
    '<div class="aiRow"><label for="aiIdea">'+(draw?L('画面描述','Prompt'):L('你的灵感','Your idea'))+'</label><button class="plain" id="aiExample">'+L('试试示例','Example')+'</button></div>'+
    '<textarea class="txt" id="aiIdea" maxlength="'+limit()+'" rows="5" placeholder="'+L('例如，清晨的窗边，一只橘猫趴在摊开的书上…','An orange cat on an open book in the morning sun…')+'"></textarea>'+
    '<div class="aiRow"><button class="plain" id="aiSwitch">'+(draw?L('✧ 先优化提示词','✧ Refine first'):L('直接去生图','Generate instead'))+'</button><small id="aiCount"></small></div>'+
    '<label for="aiStyle">'+L('画面风格','Style')+'</label><select id="aiStyle">'+looks().map((n,i)=>'<option value="'+i+'" '+(i===style?'selected':'')+'>'+n+'</option>').join('')+'</select>')+
   (draw?'<label>'+L('画幅','Aspect ratio')+'</label><div class="aiRatios">'+shapes.map(r=>'<button data-ratio="'+r+'" aria-pressed="'+(ratio===r)+'">'+r+'</button>').join('')+'</div>'+
    '<details'+(seed!==''?' open':'')+'><summary>'+L('随机种子','Seed')+'</summary><input type="text" inputmode="numeric" id="aiSeed" maxlength="10" placeholder="'+L('留空随机 · 0 到 2147483647','Blank for random · 0–2147483647')+'"></details>':'')+
   '<div id="aiBusy" role="status"></div><button id="aiRun" class="primary">'+runLabel()+'</button><small class="aiNote">'+
   (phoneAI.enabled?L('设备直连 · 每次发送前确认 · 无需 API Key','Connect directly · Confirm each time · No API key')+(mode==='optimize'?L('。优化结果可能为英文。',' Results may be in English.'):''):phoneAI.available?L('当前只用此设备的离线工具。','Offline tools on this device only.'):station?L('仅在电脑上计算 · 无需 API Key','Runs on your PC · No API key'):L('当前为独立模式，模型功能需打开电脑创作站。','Standalone mode. Models need a local station.'))+'</small></section>'+
   '<section class="panel aiPreview" id="aiResult" aria-live="polite"></section></div>';
  if(rev){
   const dz=$('aiDrop'),file=$('aiFile');
   file.onchange=()=>pick(file.files[0]);
   dz.ondragover=e=>e.preventDefault();dz.ondrop=e=>{e.preventDefault();pick(e.dataTransfer.files[0])};
   if($('aiClear'))$('aiClear').onclick=()=>{reference='';editor()}
  }else{
   const input=$('aiIdea');input.value=idea;
   input.oninput=()=>{idea=input.value;$('aiCount').textContent=idea.length+' / '+limit()};
   input.oninput();
   input.onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&!e.isComposing&&!task){e.preventDefault();run()}};
   $('aiExample').onclick=()=>{input.value=example();input.oninput();style=0;$('aiStyle').value='0';input.focus()};
   $('aiSwitch').onclick=()=>{mode=draw?'optimize':'draw';render()};
   $('aiStyle').onchange=e=>style=+e.target.value
  }
  if(draw){
   for(const b of root.querySelectorAll('[data-ratio]'))b.onclick=()=>{
    ratio=b.dataset.ratio;
    for(const c of b.parentElement.children)c.setAttribute('aria-pressed',String(b===c))
   };
   $('aiSeed').value=seed;$('aiSeed').oninput=e=>seed=e.target.value.trim()
  }
  $('aiRun').onclick=()=>{
   if(!task)return run();
   if(task.remote)notify(L('已停止等待。对方可能仍在处理已发出的请求。','Stopped waiting. The service may still process the request.'));
   cancel()
  };
  progress();result()
 }
 async function pick(file){
  if(!file)return;
  const field=$('aiFile'),rev=revision,url=URL.createObjectURL(file);
  try{
   if(!/^image\/(jpeg|webp|png)$/.test(file.type)||file.size>16777216)throw Error('invalid');
   const img=new Image();img.src=url;await img.decode();
   const w=img.naturalWidth,h=img.naturalHeight;
   if(w*h>40000000||Math.min(w,h)<32)throw Error('invalid');
   const scale=Math.min(1,768/Math.max(w,h)),c=document.createElement('canvas');
   c.width=Math.round(w*scale);c.height=Math.round(h*scale);
   if(Math.min(c.width,c.height)<16)throw Error('invalid');
   const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
   if(!fresh(rev)||!field.isConnected)return;
   reference=c.toDataURL('image/jpeg',.9);out=null;editor()
  }catch{if(field.isConnected){field.value='';notify(problem(Error('invalid')))}}
  finally{URL.revokeObjectURL(url)}
 }
 async function offline(data){
  if(data.kind==='optimize')return {text:(data.text+L('。以主体为视觉焦点，前景轻微虚化，背景留出呼吸空间。柔和侧光勾勒轮廓，强调材质细节与明暗层次，配色统一。',
   '. Give the subject clear focus, with a soft foreground and generous negative space. Use gentle side light, tactile details and a cohesive palette.')).slice(0,1200)};
  const img=new Image();img.src=data.image;await img.decode();
  const c=document.createElement('canvas');c.width=c.height=40;
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0,40,40);
  const pixels=ctx.getImageData(0,0,40,40).data,colors=new Map();let light=0,top=0;
  for(let i=0;i<pixels.length;i+=4){
   const v=pixels[i]*.299+pixels[i+1]*.587+pixels[i+2]*.114;
   light+=v;top+=i<3200?v:-v;
   const hex='#'+[0,1,2].map(k=>((pixels[i+k]>>5)*32+16).toString(16)).join('');
   colors.set(hex,1+(colors.get(hex)||0))
  }
  const palette=[...colors].sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0]).join(' · ');
  return {text:[img.width===img.height?L('方形构图','Square'):img.width<img.height?L('竖幅构图','Portrait'):L('横幅构图','Landscape'),
   light>288000?L('高调明亮','High key'):light<144000?L('低调暗色','Low key'):L('中间调','Mid-tones'),
   Math.abs(top)<16000?L('均匀明暗','Balanced light'):top>0?L('上亮下暗','Bright upper half'):L('下亮上暗','Bright lower half'),palette].join(' · ')}
 }
 function progress(){
  const b=$('aiRun');if(!b)return;
  b.textContent=task?task.remote?L('停止等待','Stop waiting'):L('取消任务','Cancel task'):runLabel();
  if(task){
   $('aiBusy').className='running';
   $('aiBusy').textContent=tab()[task.kind]+' · '+(task.remote?(task.state==='waiting'?L('提交中','Sending'):L('排队或生成中','Queued or working')):task.state==='waiting'?L('等待显卡','Queued'):L('计算中','Working'))+' '+Math.floor((Date.now()-task.time)/1000)+'s'
  }else{$('aiBusy').className='';$('aiBusy').textContent=''}
 }
 function cancel(){
  if(!task)return;
  clearInterval(task.timer);task.controller?.abort();
  if(task.ticket)api('cancel',{ticket:task.ticket}).catch(()=>{});
  task=null;progress()
 }
 let confirming=false;
 async function run(){
  if(!current()||task||confirming)return;
  if((status&&!(mode==='draw'?status.draw:status.vision))||(station&&!token)||(!station&&!phoneAI.enabled&&mode==='draw'))return connect();
  const kind=mode,orig=idea.trim(),text=kind==='reverse'?'':orig+(style?L('，画面风格为 ','. Style: ')+looks()[style]:'');
  if(kind!=='reverse'&&!orig){notify(L('请先描述画面。','Write your idea first.'));$('aiIdea').focus();return}
  if(text.length>limit()){notify(L('含风格最多 '+limit()+' 字，请缩短。','Shorten the prompt including style.'));return}
  if(kind==='reverse'&&!reference){notify(L('请先选择照片。','Choose a photo first.'));return}
  if(kind==='draw'&&seed&&(!/^\d+$/.test(seed)||+seed>2147483647)){notify(L('种子为 0 到 2147483647 之间的整数。','Seed must be 0–2147483647.'));return}
  const rev=revision,data={kind,text,en:lang(),ratio,seed:kind==='draw'&&seed!==''?+seed:null};
  if(kind==='reverse')data.image=reference;
  const remote=phoneAI.enabled,source=$('aiRun');
  if(remote){
   confirming=true;source.disabled=true;
   try{
    if(!await phoneAI.allow(data)||!source.isConnected||!fresh(rev))return;
    if(!await phoneAI.confirm(data)||!source.isConnected||!fresh(rev))return
   }catch{notify(problem(Error('online-network')));return}
   finally{confirming=false;source.disabled=false}
  }
  clearTimeout(toastTimer);$('toast').hidden=true;
  const job=task={time:Date.now(),kind,state:'waiting',remote};
  if(remote)job.timer=setInterval(progress,1000);
  progress();
  try{
   let res;
   if(station){
    job.ticket=(await api('start',data)).ticket;
    if(task!==job){api('cancel',{ticket:job.ticket}).catch(()=>{});return}
    let failures=0;
    while(task===job&&fresh(rev)){
     await new Promise(ok=>setTimeout(ok,750));
     if(task!==job)return;
     let reply;
     try{reply=await api('poll',{ticket:job.ticket});failures=0}catch(e){if(++failures<3&&e.message!=='401')continue;throw e}
     if(task!==job)return;
     job.state=reply.state;progress();
     if(reply.state==='error')throw Error('model');
     if(reply.state==='done'){res=reply.result;break}
    }
   }else res=remote?await phoneAI.run(data,job):await offline(data);
   if(task!==job||!fresh(rev))return;
   const id=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
   const record=clean({...res,kind,ratio:data.ratio,original:kind==='optimize'?orig:'',id,time:Date.now(),engine:station?'model':remote?'online':'offline'});
   if(!record)throw Error('model');
   if(kind==='reverse'&&reference===data.image)reference='';
   out=record;records=[record,...records].slice(0,30);
   const saved=await persist(true);
   if(!fresh(rev))return;
   if(view==='ai'&&mode==='history')historyView();
   else if(view==='ai'&&mode!==kind){notify(L('结果已存入创作历史。','Ready in History.'))}
   else if(view==='ai'){
    if(kind==='reverse'&&mode==='reverse'&&!reference)editor();else result();
    if(matchMedia('(max-width:740px)').matches)$('aiResult').scrollIntoView({behavior:'smooth',block:'start'})
   }else notify(L('已完成，见创作历史。','Ready in History.'));
   if(!saved)notify(L('保存失败，请先下载结果。','Could not save. Download the result.'))
  }catch(e){
   if(task===job&&fresh(rev)){
    if($('aiResult')){
     $('aiResult').textContent=problem(e);
     if(job.remote){
      const info=document.createElement('p');info.className='mute';
      info.textContent=L('不会自动重发。可在右上角切换为离线模板或色彩分析。','No automatic retry. Use the top switch for offline templates or palette analysis.');
      $('aiResult').append(info)
     }
     if(job.remote&&matchMedia('(max-width:740px)').matches)$('aiResult').scrollIntoView({block:'nearest'})
    }
    notify(problem(e));paintStatus()
   }
  }finally{if(task===job)cancel()}
 }

 function result(){
  const target=$('aiResult'),r=out;
  if(!r){
   target.innerHTML='<div class="aiDemo">'+(sample?'<img src="'+esc(sample)+'" alt="'+L('蓝碗中的柠檬水彩画','Watercolor of lemons in a blue bowl')+'">':'<span class="pgArt pgT0"></span>')+
    '<div><small>'+(sample?L('本机生图示例 · Z-Image Turbo','Local example · Z-Image Turbo'):L('画廊示例','Gallery artwork'))+'</small><h2>'+
    (sample?L('柠檬与晨光','Lemons in morning light'):L('从灵感开始','Find inspiration'))+'</h2></div></div>'+
    '<p>'+L('生成的图片或提示词会显示在这里，可继续编辑或做成卡片。','Your results will appear here. Edit them or make a card.')+'</p>';return
  }
  target.innerHTML='<div class="aiRow"><b>'+tab()[r.kind]+'</b><small>'+(r.photo?'Z-Image Turbo · '+r.ratio:r.engine==='online'?(r.kind==='reverse'?'Qwen3-VL · Online':'Qwen Image PE · Online'):r.engine==='model'?'Qwen3-VL':L('离线工具','Offline'))+'</small></div>'+
   (r.photo?'<img id="aiPicture" src="'+r.photo+'" alt="'+esc(clip(r.text,64))+'"><small>'+L('种子 ','Seed ')+r.seed+'</small>':'')+
   (r.original?'<details><summary>'+L('原始想法','Original')+'</summary><p class="txt">'+esc(r.original)+'</p></details>':'')+
   (r.kind==='reverse'?'<small>'+L('画面描述可能有误，请核对数量和细节。','Check counts and details before use.')+'</small>':'')+
   '<textarea class="txt" aria-label="'+L('编辑结果','Edit result')+'" id="aiText" maxlength="4096" rows="'+(r.photo?3:7)+'"></textarea>'+
   '<div class="aiActions">'+(r.photo?'<button class="primary" id="aiDownload">'+L('下载图片','Download')+'</button><button class="light" id="aiCard">'+L('做成卡片','Make a card')+'</button>':'')+
   '<button id="aiApply" class="'+(r.photo?'light':'primary')+'">'+(r.photo?L('复用参数','Reuse settings'):L('用于生图','Use prompt'))+'</button>'+
   '<button class="light" id="aiCopy">'+L('复制文本','Copy')+'</button></div>';
  const field=$('aiText');field.value=r.text;
  $('aiCopy').onclick=async()=>{
   try{await navigator.clipboard.writeText(field.value);notify(L('已复制','Copied'))}
   catch{field.focus();field.select();notify(L('已选中，请手动复制。','Selected. Copy manually.'))}
  };
  $('aiApply').onclick=()=>{
   const value=field.value.trim();if(!value)return field.focus();
   idea=value;style=0;
   if(r.photo){ratio=r.ratio;seed=String(r.seed??'')}
   mode='draw';render();$('area').scrollTop=0;$('aiIdea').focus({preventScroll:true})
  };
  if(!r.photo)return;
  const addCanvas=document.createElement('button');addCanvas.id='aiCanvas';addCanvas.className='primary';
  addCanvas.textContent=L('放入画布','Add to canvas');addCanvas.onclick=()=>muse.fromPhoto(r.photo);$('aiDownload').before(addCanvas);
  $('aiDownload').onclick=async()=>{
   try{
    const buf=Uint8Array.from(atob(r.photo.split(',')[1]),x=>x.charCodeAt(0));
    const blob=new Blob([buf],{type:'image/jpeg'}),file='Shwann-AI-'+r.time+'.jpg';
    if(typeof exportFile==='function'&&(desk||lan||window.Mobile||window.webkit?.messageHandlers?.shwann))await exportFile(blob,file);
    else{
     const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;
     document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),45000)
    }
   }catch{notify(L('请长按图片保存。','Long press the image to save.'))}
  };
  $('aiCard').onclick=()=>replaceDraft({line:draft.line||'',by:draft.by||'',tone:0,stamp:'',ratio:r.ratio,photo:r.photo})
 }
 function historyView(){
  $('aiBody').innerHTML='<div class="aiRow"><strong>'+L('本机最近 30 条','Last 30 on this device')+' · '+records.length+'</strong>'+
   '<button class="light" id="aiTransfer">'+L('跨设备同步','Sync')+'</button></div>'+
   '<div class="aiRow aiFilter"><input type="search" id="aiSearch" placeholder="'+L('搜索提示词','Search prompts')+'"><small>'+L('仅保存生成结果','Results only')+'</small></div><div id="aiRecords"></div>';
  const input=$('aiSearch');input.value=filter;
  input.oninput=()=>{filter=input.value;paintRecords()};
  $('aiTransfer').onclick=transfer;paintRecords()
 }
 function paintRecords(){
  const list=$('aiRecords'),rows=records.filter(r=>(r.text+' '+r.original).toLowerCase().includes(filter.trim().toLowerCase()));
  list.innerHTML=rows.map(r=>'<article class="aiRecord" data-record="'+r.id+'"><button class="aiRecall">'+
   (r.photo?'<img loading="lazy" alt="" src="'+r.photo+'">':symbol(paths[r.kind]))+
   '<span><small>'+tab()[r.kind]+' · '+new Date(r.time).toLocaleString(lang()?'en':'zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+'</small>'+
   '<span class="txt">'+esc(clip(r.text,60))+'</span></span></button><button class="error aiDelete">'+L('删除','Delete')+'</button></article>').join('')||
   '<p>'+L(filter?'没有匹配的记录。':'完成第一次创作后，结果会自动保存在这里。',filter?'No matches.':'Your first creation will appear here.')+'</p>';
  for(const el of list.querySelectorAll('[data-record]')){
   const r=rows.find(x=>x.id===el.dataset.record);
   el.querySelector('.aiRecall').onclick=()=>recall(r);
   el.querySelector('.aiDelete').onclick=()=>{
    openPanel(L('删除这条创作？','Delete this creation?'),'<p>'+L('不影响已制作的卡片或其他设备。','Existing cards and other devices are unaffected.')+'</p><button class="error" id="aiConfirm">'+L('确认删除','Delete')+'</button>');
    $('aiConfirm').onclick=()=>{
     records=records.filter(x=>x.id!==r.id);if(out===r)out=null;
     modal.close();historyView();persist(true)
    }
   }
  }
 }
 function transfer(){
  if(station&&!token)return connect();
  openPanel(L('同步创作历史','Transfer history'),'<div class="aiHelp"><p>'+L('两台设备也可通过「我的 → 导出备份 / 导入备份」合并工作区。','You can also merge workspaces using backup in Me.')+'</p>'+
   (station?'<p>'+L('点击发送，将本机最近 30 条结果和提示词临时放到配对电脑，另一台设备输入一次性领取码即可合并。5 分钟有效，仅在可信网络使用。','Send the last 30 results and prompts to the computer for five minutes. Enter the code on the other paired device to merge. Trusted networks only.')+'</p>'+
   '<button id="aiSend" class="primary" '+(!records.length?'disabled':'')+'>'+L('发送本机记录','Send history')+'</button>'+
   '<label>'+L('接收另一台设备的记录','Receive from another device')+'<input type="text" id="aiCode" inputmode="numeric" maxlength="8" placeholder="'+L('8 位领取码','8-digit code')+'"></label>'+
   '<button id="aiReceive" class="light">'+L('接收并合并','Receive and merge')+'</button><div id="aiMsg" role="status"></div>':'')+'</div>');
  if(!station)return;
  const rev=revision,msg=$('aiMsg');
  for(const action of ['Send','Receive']){
   const button=$('ai'+action);
   button.onclick=async()=>{
    if(!fresh(rev))return;
    button.disabled=true;
    try{
     const a=await api(action.toLowerCase(),action==='Send'?{records}:{code:$('aiCode').value.trim()});
     if(!fresh(rev)||!msg.isConnected)return;
     if(action==='Send'){msg.textContent=L('一次性领取码 ','One-time code ')+a.code;return}
     const n=merge(a.records),ok=await persist(true);
     if(!ok||!fresh(rev)||!msg.isConnected)return;
     modal.close();filter='';historyView();notify(L('已合并，新增 '+n+' 条。','Merged · '+n+' new.'))
    }catch(e){msg.textContent=problem(e)}
    finally{button.disabled=false}
   }
  }
 }
 async function recall(r){
  if(view!=='ai')await go('ai');
  if(view!=='ai'||!records.includes(r))return;
  out=r;mode=r.kind;idea=r.original||r.text;style=0;seed=String(r.seed??'');ratio=r.ratio;
  render();$('aiResult')?.scrollIntoView({block:'nearest'})
 }
 // Do not display prompt text or source photos on the home screen.
 const homeProjects=(limit=6)=>records.slice(0,limit).map((r,i)=>({kind:'ai',title:tab()[r.kind],id:r.id||r.time+'-'+i,time:r.time,content:r.text,
  img:r.kind==='draw'?r.photo:'',source:new Date(r.time).toLocaleDateString(lang()?'en':'zh-CN'),run:()=>recall(r)}));
 return {entry,render,open,homeProjects,snapshot:()=>[...records],load,merge}
})();
