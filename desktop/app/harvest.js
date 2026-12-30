/* Native Windows studio only. No collected HTML is ever mounted in this view. */
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=x=>typeof x==='string'?x:JSON.stringify(x,null,2);
const compact=(x,n=76)=>Array.from(String(x||'')).slice(0,n).join('');
const size=b=>b>=1073741824?(b/1073741824).toFixed(1)+' GB':b>=1048576?(b/1048576).toFixed(1)+' MB':Math.ceil(b/1024)+' KB';
const date=x=>String(x||'').replace('T',' ');
const btn=(action,title,id='',style='')=>`<button type="button" class="${style}" data-hv="${action}" data-id="${esc(id)}">${esc(title)}</button>`;
const main=(a,t,k='')=>btn(a,t,k,'hmain');
const label=(t,s)=>`<label class="hlabel">${esc(t)}${s}</label>`;
const input=(k,v='',type='text',more='')=>`<input name="${k}" type="${type}" value="${esc(v)}" ${more}>`;
const tick=(k,t,on,v='1')=>`<label class="hchoice"><input type="checkbox" name="${k}" value="${esc(v)}" ${on?'checked':''}>${esc(t)}</label>`;
const select=(k,items,v)=>`<select name="${k}">${items.map(x=>{const [a,b]=Array.isArray(x)?x:[x,x];return `<option value="${esc(a)}" ${v===a?'selected':''}>${esc(b)}</option>`}).join('')}</select>`;
const block=(title,html)=>`<section class="hbox"><h3>${esc(title)}</h3>${html}</section>`;
const pre=x=>`<pre class="hpre">${esc(fmt(x))}</pre>`;
const badge=t=>`<span class="hbadge">${esc(t)}</span>`;
const row=(...items)=>`<div class="hflex">${items.join('')}</div>`;
const pathLabel=t=>`<p class="hpath">${esc(t)}</p>`;
const modes=['单页','批量','多页','自定义'];
const builtins={'文章正文':['标题','文章'],'图片列表':['标题','图片'],'视频采集':['标题','视频信息'],'表格':['表格'],'链接清单':['链接']};
const tabs=['新建采集','批量采集','任务中心','采集结果','采集资源库','定时任务','采集模板','采集设置'];
const running=['排队中','采集中','暂停中','停止中'];
const urlLink=(x,label='打开来源')=>/^https?:\/\//i.test(x)?`<a href="${esc(x)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'';
const dl=(data,file)=>{
 const url=URL.createObjectURL(new Blob([typeof data==='string'?data:fmt(data)],{type:'application/octet-stream'}));
 const a=document.createElement('a');a.href=url;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
};
const pickFile=accept=>new Promise(resolve=>{
 const i=document.createElement('input');i.type='file';i.accept=accept;
 i.addEventListener('cancel',()=>resolve(null));i.onchange=()=>resolve(i.files[0]);i.click()
});
async function call(op,p={}){
 const resp=await fetch('/api/harvest/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Shwann-Request':'collector'},body:JSON.stringify(p)});
 const x=await resp.json();if(!resp.ok)throw Error(x.message||'操作失败');return x
}
function field(f={}){
 return `<div class="hfield"><div class="hgrid">${label('字段名',input('hname',f.name))}${label('CSS 或 XPath',input('selector',f.selector))}${label('text / href / src / 属性',input('attr',f.attr||'text'))}</div>
 ${row(tick('many','多值',f.many),tick('detailField','在详情页提取',f.detail),btn('delField','移除此字段'))}</div>`
}
function table(data){
 return `<div class="hresult"><table>${data.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')}</table></div>`
}
export function collector(host,api,toast){
 let root,body,tab=0,job='',env,list,cfg,title='灵感采集',urls='',dir='',timer,epoch=0,jobState,errors=[],sheetData,templateId='',drawer,model='',grid=true,detail,fullImage,part=0,logPage=0,loading=false;
 let q={},page=0,items=[],selected=new Set(),templateName='文章正文';
 const el=s=>root?.querySelector(s),all=s=>Array.from(root?.querySelectorAll(s)||[]);
 const named=k=>el('[name="'+k+'"]'),val=k=>named(k)?.value?.trim()||'';
 const boxes=k=>all('[name="'+k+'"]:checked').map(x=>x.value);
 const err=t=>{if(el('.herror')){el('.herror').textContent=t;el('.herror').scrollIntoView({block:'nearest'})}};
 const output=(x)=>{body.innerHTML=x};
 const jobOptions=()=>list.jobs.map(t=>[t.id,t.title+' · '+date(t.stamp)]);
 const formats=()=>env.formats.map(f=>[f,({xlsx:'Excel',csv:'CSV',txt:'TXT',json:'JSON',md:'Markdown',html:'HTML'})[f]]);
 const checks=()=>row(...Object.entries(env.flags).map(([k,v])=>badge((v?'✓ ':'缺失 · ')+k)))+`<p>可用空间 ${size(env.free)}　·　仅本机账号可见</p>`+(Object.values(env.flags).includes(false)?'<p>组件缺失时请重装完整采集版，或检查保存路径。</p>':'');
 const choose=async()=> (await call('choose')).folder;
 async function reload(){list=await call('list');if(!job&&list.jobs.length)job=list.jobs[0].id}
 function remember(){
  if(!el('[name="urls"]'))return;
  urls=val('urls');title=val('title')||'灵感采集';
  for(const k of ['mode','format','domains','next','wait','detail','container','layout','naming'])cfg[k]=val(k);
  for(const k of ['pages','depth','interval','concurrency','retries','timeout','scroll','delay','files'])cfg[k]=Number(val(k));
  for(const k of ['follow','save','saveVideo'])cfg[k]=named(k).checked;
  cfg.kinds=boxes('kinds');cfg.fields=all('.hfield').map(n=>{
   const get=k=>n.querySelector('[name="'+k+'"]');
   return {name:get('hname').value.trim(),selector:get('selector').value.trim(),attr:get('attr').value.trim(),many:get('many').checked,detail:get('detailField').checked}
  });
 }

 function edit(){
  const c=cfg,number=(k,t,min,max)=>label(t,input(k,c[k],'number',`min="${min}" max="${max}"`));
  output(`<div class="hsplit"><section class="hbox">
    <div class="hspread"><h2>${tab===1?'批量采集':'采集一个网页'}</h2>${btn('import','导入 TXT / Excel')}</div>
    <p>粘贴公开且有权采集的网址，点「开始采集」或按 Ctrl + Enter。多行网址自动切换到批量模式。</p>
    <div class="hflex">${Object.keys(builtins).map(k=>btn('preset',k,k,templateName===k?'sel':'')).join('')}</div>
    <div class="hgrid hsection">${label('任务名',input('title',title))}${label('采集模式',select('mode',modes,c.mode))}</div>
    <label class="hlabel hsection">目标网址 · 每行一个<textarea name="urls" rows="${tab===1?6:3}" spellcheck="false" placeholder="https://quotes.toscrape.com/">${esc(urls)}</textarea></label>
    <div class="hflex hsection">${main('create','开始采集')}${btn('preview','试采一页')}${btn('checkUrls','检查网址')}${btn('local','导入已保存网页')}</div>
    <div class="hsmall" id="hvCount" aria-live="polite"></div><div id="hvSheet"></div>
    <p class="hsmall">如代理只返回临时地址，自动向 Cloudflare 加密查询域名。查询不含网页路径、参数或正文。</p>
    <span class="hsp">采集内容</span><div class="hchecks">${env.kinds.map(k=>tick('kinds',k,c.kinds.includes(k),k)).join('')}</div>
    <div class="hchecks">${tick('save','下载图片和文档原件',c.save)}${tick('saveVideo','下载公开视频',c.saveVideo)}</div>
    <p class="hsmall">视频默认只记来源。勾选下载后支持 MP4、WebM 直链，每个文件最多 20 MB。请只下载有权保存的内容。</p>
    <div class="hgrid hsection">${number('pages','最大页数',1,5000)}${number('interval','采集间隔（秒）',1,120)}${number('files','每个任务的附件上限',0,300)}${label('额外导出',select('format',[['','仅自动保存'],...formats()],c.format))}</div>
    <details ${c.mode==='自定义'?'open':''}><summary>高级设置 · 翻页、选择器与文件</summary>
    <div class="hgrid">${number('depth','最大深度',0,8)}${number('concurrency','并发',1,2)}${number('retries','重试',0,4)}${number('timeout','超时（秒）',5,90)}${number('scroll','滚动次数',0,30)}${number('delay','加载等待（毫秒）',0,10000)}${label('分目录',select('layout',['任务','日期','站点'],c.layout))}${label('文件命名',select('naming',['标题','编号'],c.naming))}</div>
    <p>多页与自定义模式默认只跟随起始站点的下一页。种子深度为 0，详情页也计入上限。</p>
    ${tick('follow','同时跟随站内链接',c.follow)}
    <div class="hgrid">${[['domains','额外允许域名，逗号分隔'],['next','下一页按钮 · CSS / XPath'],['wait','等待元素 · CSS / XPath'],['container','重复容器，如 .quote'],['detail','详情页链接，如 a.detail']].map(([k,t])=>label(t,input(k,c[k]))).join('')}</div>
    <div class="hsection" id="hvFields">${c.fields.map(field).join('')}</div>${row(btn('addField','＋ 添加字段'),btn('quoteRule','填入名言列表示例规则'))}
    </details>
    <details><summary>保存位置与定时</summary><div class="hpath">${esc(dir||env.folder)}</div>${row(btn('choose','选择目录'),btn('default','改用默认目录'))}
    <p>默认写入本机文档。选用同步盘或共享目录时文件可能对他人可见，应用账号隔离不能代替系统权限。</p>
    <div class="hgrid">${label('首次执行 · '+env.zone,input('when','','datetime-local'))}${label('重复',select('repeat',['一次','每天','每周']))}</div>
    <p>需要保持客户端运行，错过时可手动补跑。</p>${btn('schedule','添加定时任务')}</details>
    <div class="hflex hsection">${btn('templateSave',templateId?'更新模板':'保存为模板')}</div>
    </section>
    <aside><section class="hside"><div class="hflex"><i class="hicon"><svg viewBox="0 0 24 24"><path d="M4 7V4h4M16 4h4v3M4 17v3h4M16 20h4v-3M3 12h18M8 8h8M8 16h5"/></svg></i><h3>本机采集</h3></div>
    <p>直接保存正文、出处与清单。喜欢的句子可以摘到灵感画布。</p>${checks()}${pathLabel(dir||env.folder)}${btn('choose','更换本次目录')}</section>
    <div class="hsection" id="hvSample" aria-live="polite">${block('试采预览','<p>试采只展示当前页的内容与匹配数量，不加入正式资源库。</p>')}</div></aside></div>`)
 }
 async function validate(){
  remember();const v=await call('validate',{lines:urls.split(/\r?\n/)});errors=v.errors;
  if(el('#hvCount'))el('#hvCount').innerHTML=`有效 ${v.urls.length}　重复 ${v.duplicates}　无效 ${errors.length} ${errors.length?'第 '+errors.slice(0,10).map(e=>e.行号).join('、')+' 行 '+btn('errors','导出错误清单'):''}`;
  return v.urls
 }
 async function submit(op){
  const list=await validate();if(!list.length)throw Error('请填写有效的公开网址');
  if(op==='checkUrls')return;
  if(op==='preview'){
   const dest=el('#hvSample');dest.innerHTML=block('试采中','<p>正在安全加载第一个有效网址…</p>');
   try{
    const r=await call('preview',{url:list[0],cfg});
    dest.innerHTML=block('试采结果',`<h3>${esc(r.title)}</h3>${urlLink(r.final)}<p>${Object.entries(r.counts).map(([a,v])=>badge(a+' × '+v)).join(' ')}</p>${r.thumbs.map(x=>'<img alt="图片预览" width="80" src="'+x+'">').join('')}${Object.entries(r.data).map(([k,v])=>'<b>'+esc(k)+'</b>'+(v?.length?k==='表格'?v.map(table).join(''):pre(v):'<p>未找到，请检查选择器、加载等待或访问权限。</p>')).join('')}`);
    dest.scrollIntoView({block:'nearest'})
   }catch(e){dest.innerHTML=block('试采未完成',pre(e.message));throw e}return
  }
  if(errors.length&&!confirm('跳过 '+errors.length+' 行无效网址，使用其余 '+list.length+' 条？'))return;
  if(cfg.save&&!cfg.kinds.some(x=>['图片','文档'].includes(x)))throw Error('请勾选图片或文档，再下载原件');
  if((cfg.save||cfg.saveVideo)&&!confirm('本次下载'+[cfg.saveVideo?'公开视频':'',cfg.save?'图片或文档':''].filter(Boolean).join('、')+'。每个任务最多 '+cfg.files+' 个附件，每个不超过 20 MB。\n位置　'+(dir||env.folder)+'\n确认仅下载已获授权的内容？'))return;
  if(op==='schedule'&&!val('when'))throw Error('请选择首次执行时间');
  const result=await call(op,{title,urls:list,cfg,folder:dir,nonce:crypto.randomUUID(),time:val('when'),repeat:val('repeat')});
  if(result.id)job=result.id;await openTab(op==='schedule'?5:2)
 }
 async function runView(){
  const rootNow=body;
  if(!job)return output(block('暂无任务','<p>新建任务后，这里会显示进度与运行日志。</p>'+main('new','新建采集')));
  const t=await call('status',{job});if(rootNow!==body||tab!==2||t.id!==job)return;
  jobState=t;const active=running.includes(t.state),ok=t.counts['成功']||0,bad=t.counts['失败']||0;
  const stable=['已完成','部分失败','全部失败'].includes(t.state)||['批量','单页'].includes(t.cfg.mode);
  const data=`<div class="hspread"><h3>${esc(t.title)}</h3>${badge(t.warnings&&!active?'网页已处理 · 部分附件未保存':t.state)}</div><p>任务 ${esc(job)}　·　${esc(t.note)}</p>
   <progress aria-label="采集进度" ${stable?'max="'+t.total+'" value="'+(ok+bad)+'"':''}></progress>
   <p>已处理 ${ok+bad}　成功 ${ok}　失败 ${bad}　待采集 ${t.counts['待采集']||0}　处理中 ${t.counts['在途']||0}</p>${row(badge(t.records+' 条结果'),badge(t.files+' 个文件'),...Object.entries(t.downloads||{}).map(([k,n])=>badge(k+'原件 × '+n)))}
   ${t.warnings?'<p role="status">有 '+t.warnings+' 页的附件未全部保存，请在「查看结果」中核对原因。</p>':''}
   <div class="hflex hsection">${['排队中','采集中'].includes(t.state)?btn('pause','暂停'):''}${['已中断','已暂停'].includes(t.state)?main('resume','继续采集'):''}
   ${active||['已暂停','已中断'].includes(t.state)?btn('stop','停止'):''}${bad&&!active&&t.state!=='已停止'?btn('retry','重试失败页'):''}
   ${btn('result','查看结果')}${btn('resources','在资源库查看')}${btn('clone','复制规则') }${!active?btn('hide','删除历史记录'):''}</div>
   ${pathLabel(t.folder)}${row(btn('open','打开文件夹'),btn('path','复制路径'))}
   <h3 class="hsp">运行日志</h3>${pre(t.logs.map(x=>date(x.stamp)+'　'+x.msg).join('\n'))}${btn('older','查看更多日志')}<div id="hvLogs"></div>`;
  if(!el('#hvState')){
   output(`<div class="hsplit"><section class="hbox" id="hvState"></section><aside>${row(main('new','＋ 新建采集'),btn('refresh','刷新'))}<div class="hsection">${list.jobs.map(x=>`<div class="hline">${row(btn('switchJob',x.title,x.id,x.id===job?'sel':''),badge(x.state))}<small>${esc(date(x.stamp))}</small></div>`).join('')}</div></aside></div>`)
  }
  el('#hvState').innerHTML=data;
  if(active)timer=setTimeout(()=>runView().catch(e=>err(e.message)),1600)
 }
 const pager=(total,n)=>row(page?btn('prev','上一页'):'',badge(`第 ${page+1} 页 · 共 ${total} 条`),(page+1)*n<total?btn('next','下一页'):'');
 function toolbar(lib){
  return `<section class="hbox"><div class="hgrid">${label('所属任务',select('job',lib?[['','全部任务'],...jobOptions()]:jobOptions(),lib?q.job:job))}
  ${label('搜索',input('search',q.search||'','search'))}
  ${lib?label('分类',select('kind',[['','全部资源'],'收藏','视频',...env.kinds],q.kind))+label('站点包含',input('site',q.site))+label('标签包含',input('tag',q.tag))+label('文件状态',select('availability',[['','全部'],'正常','文件缺失','位置不可用','文件变化','无附件'],q.availability))+label('排序',select('order',['时间','名称','大小'],q.order)):label('采集状态',select('status',[['','全部'],'成功','失败'],q.status))+label('排序',select('direction',[['desc','最新优先'],['asc','最早优先']],q.direction))}
  ${label(lib?'采集日期':'起始日期',input(lib?'date':'start',lib?q.date:q.start,'date'))}</div>
  <div class="hflex hsection">${main('filter','应用筛选')}${btn('reset','重置')}${lib?btn('grid',grid?'切换列表':'切换网格'):btn('backJob','定位任务')}${btn('selectAll','全选本页')}</div>
  <div class="hgrid hsection">${label('导出格式',select('fmt',formats(),q.fmt||'xlsx'))}${!lib?label('导出范围',select('range',['当前筛选','全部','勾选结果'])):''}</div>
  <div class="hflex hsection">${btn('export',lib?'导出选中':'导出文件')}${lib?btn('copy','批量另存')+btn('move','移动原件')+btn('remove','从库移除')+btn('disk','删除文件'):btn('exportAs','换目录导出')}</div></section>`
 }
 async function browse(){
  const lib=tab===4;
  if(!job&&!lib)return output(block('还没有任务',main('new','开始采集')));
  const seq=epoch;
  const data=await call(lib?'library':'results',{...q,page,...(!lib?{job}:{})});
  if(seq!==epoch)return;
  items=data.items;
  const cards=lib?`<div class="${grid?'hcards':''}">${items.map(x=>`<section class="hline"><div class="hspread">${tick('pick',x.kind,selected.has(x.id),x.id)}${btn('star',x.star?'★ 已收藏':'☆ 收藏',x.id)}</div>
   ${x.kind==='图片'&&x.availability==='正常'?`<img class="hthumb" data-thumb="${x.id}" alt="本地图片" loading="lazy">`:''}
   <b>${esc(compact(x.title,42))}</b><div class="hsmall">${esc(new URL(x.source).hostname)} · ${esc(x.stamp.slice(0,10))}</div>
   <p class="hclip">${esc(x.tags||x.brief)}</p>${row(btn('detail','查看详情',x.id),badge(x.availability),x.size?size(x.size):'')}</section>`).join('')}</div>`:
   `<section class="hbox hresult"><table><thead><tr><th>选择</th><th>采集时间</th><th>采集内容</th><th>状态</th><th>操作</th></tr></thead><tbody>${items.map((x,i)=>`<tr><td>${tick('pick','',selected.has(x.编号),x.编号)}</td><td>${esc(date(x.采集时间))}</td><td>${esc(compact(Object.values(x.字段).map(fmt).join(' · '),135))}<br>${urlLink(x.最终网址||x.原始网址)}</td><td>${esc(x.状态==='成功'&&x.失败原因?'已采集 · 附件有提示':x.状态)} ${esc(x.失败原因)}</td><td>${row(btn('record','详情',i),btn('copyUrl','复制链接',i),x.状态==='失败'?btn('singleRetry','重试',x.编号.slice(3)):'')}</td></tr>`).join('')}</tbody></table></section>`;
  output(toolbar(lib)+pager(data.total,lib?24:25)+'<div class="hsection">'+(items.length?cards:block('没有匹配内容','<p>可以重置筛选条件，或先完成一次采集。</p>'))+'</div>');
  const observer=new IntersectionObserver(entries=>entries.forEach(({target:t,isIntersecting})=>{
   if(isIntersecting){observer.unobserve(t);call('thumb',{id:t.dataset.thumb}).then(r=>t.src=r.data).catch(()=>t.alt='无法预览')}
  }));all('[data-thumb]').forEach(img=>observer.observe(img))
 }

 async function showResource(id,reset=true){
  if(reset)part=0;
  const item=await call('resource',{id});detail=item;
  const isImage=item.kind==='图片'&&item.file,isArticle=item.kind==='文章',v=item.edited||fmt(item.body);
  const images=items.filter(x=>x.kind==='图片'&&x.file);
  const idx=images.findIndex(x=>x.id===id);
  const line=compact(v.replace(/[#>*_~]/g,'').split(/\n|(?<=[。！？])/).map(t=>t.trim()).filter(t=>t.length>9).sort((a,b)=>Math.abs(a.length-38)-Math.abs(b.length-38))[0]||item.title,120);
  const isTable=item.kind==='表格';
  fullImage='';
  output(block(item.title,`<p>${badge(item.kind)}　${esc(date(item.stamp))}　${urlLink(item.source)}　${size(item.size)}</p>
  ${row(btn('refresh','返回资源库'),btn('locateJob','原任务',item.job),btn('openRes','所在目录'),btn('copyContent','复制内容'),btn('copySource','复制出处'),item.file?btn('relink','重新定位文件'):'')}
  ${pathLabel(item.source)}${pathLabel(item.file)}<p>${esc(item.availability)} · 编号 ${esc(item.id)}</p>
  ${isImage?`<img class="hthumb" id="hvFull" alt="图片预览">${row(images.length>1?btn('detail','上一张',images[(idx+images.length-1)%images.length].id):'',btn('zoom','放大 / 适应'),images.length>1?btn('detail','下一张',images[(idx+1)%images.length].id).replace('>下一张','>下一张'):'',btn('asset','加入素材库'))}`:
    isTable?table(item.body.slice(part*20,part*20+20))+row(part?btn('tablePrev','上一页'):'',item.body.length>(part+1)*20?btn('tableNext','下一页'):''):
    `<div class="hbody">${esc(v)}</div>`}
  ${isArticle?row(btn('book','加入书架'),btn('editBody','编辑副本'),item.edited?btn('original','查看原文'):''):''}
  <div id="hvEdit"></div><div class="hsection">${label('标签，多个用逗号分隔',input('tags',item.tags))}${btn('tag','保存标签')}</div>
  <div class="hside hsection"><h3>灵感摘句</h3><p>从素材里挑一句话。可以自行改写，创作前会确认来源。</p>${label('摘句 · 最多 120 字',`<textarea name="excerpt" maxlength="120">${esc(line)}</textarea>`)}
  ${row(main('canvas','送到灵感画布'),btn('summary','用本机模型分析摘句'))}<div id="hvAI"></div></div>`));
  if(isImage){
   const img=el('#hvFull');fullImage=(await call('thumb',{id,full:true})).data;
   if(img?.isConnected)img.src=fullImage
  }
 }
 function settings(){
  output(block('运行环境',checks()+`<p>浏览器独立运行，基础功能不需要模型或密钥。离线可管理、导出已采集的资料。</p><p>遇到代理临时地址时，通过 Cloudflare 加密查询公开域名，结果最多缓存 60 秒。不会更改系统网络设置。</p>`+row(btn('refresh','重新检查'),btn('diagnose','导出脱敏诊断'),btn('clear','清理域名与规则缓存、旧日志')))+
   block('默认保存目录',pathLabel(env.folder)+`<p>首次默认使用 Windows 文档目录。如果该目录已重定向到同步盘或共享位置，请检查可见范围。各账号独立建目录，系统文件权限仍由 Windows 管理。</p><p>新设置只影响后续任务。资源文件 ${size(env.used)}　·　索引 ${size(env.cache)}</p>`+row(btn('base','选择默认目录'),btn('baseOpen','打开目录'),btn('baseCopy','复制路径')))+
   block('恢复与备份',`<p>备份包含账号收藏、标签、文件关联和编辑副本，不含原件，请妥善保管。先选择包含采集结果.json 的任务文件夹重建索引，再恢复元数据。清缓存不影响原件和编辑副本。</p>`+row(btn('rebuild','从任务清单恢复 / 关联新目录'),btn('backup','备份元数据'),btn('restore','恢复元数据')))+
   block('本地 AI（可选）',`<p>仅在点击分析并确认后，把选中的摘句提交给本机 Ollama。留空即关闭。</p>${label('模型名，例如 qwen2.5:3b',input('model',model))}${btn('model','在本次会话使用')}`))
 }
 async function openTab(n,reset=true){
  remember();clearTimeout(timer);const seq=++epoch;tab=n;
  if(reset){
   q={};page=0;selected.clear();logPage=0;
   if(n===1)cfg.mode='批量';if(n===0&&cfg.mode==='批量')cfg.mode='单页';
  }
  root.innerHTML=`<nav class="htabs" aria-label="智能采集分区">${tabs.map((x,i)=>btn('tab',x,i,n===i?'sel':'')).join('')}</nav><div class="herror" role="alert"></div><div class="hvbody" aria-live="polite"></div>`;
  body=el('.hvbody');output('<p>正在读取本机资料…</p>');
  await reload();if(seq!==epoch)return;
  if(n<2)return edit();
  if(n===2)return runView();
  if(n===3||n===4)return browse();
  if(n===5)return output(block('定时任务','<p>本地时区 '+esc(env.zone)+'。仅在客户端运行时触发。退出期间错过的任务不会静默补跑。</p>'+btn('new','在新建采集里设置时间'))+list.plans.map(t=>block(t.title,`<p>${esc(t.repeat)} · ${date(t.next)}　${badge(t.missed?'已错过':t.enabled?'已启用':'未启用')}</p>${pathLabel(t.folder)}${row(btn('toggle',t.enabled?'停用':'启用',t.id),btn('runPlan','手动执行',t.id),btn('dropPlan','删除计划',t.id))}`)).join(''));
  if(n===6)return output(block('采集模板',`<p>模板只保存规则。网址、保存位置和隐私信息不会随模板导出。修改不会影响已创建任务。</p>${row(btn('templateImport','导入 JSON 模板'),btn('new','新建自定义模板'))}`)+list.templates.map(x=>block(x.title,`<p>${esc(x.cfg.mode)}　·　${esc(x.cfg.kinds.join(' / '))}</p>${row(...[['use','使用 / 编辑'],['duplicate','复制'],['rename','重命名'],['templateExport','导出 JSON'],['dropTemplate','删除']].map(([a,t])=>btn(a,t,x.id)))}`)).join(''));
  env=await call('check');if(epoch===seq)settings()
 }
 const confirmFolder=async()=>{const folder=await choose();if(!folder)throw Error('已取消目录选择');return folder};
 async function handle(a,id,b){
  if(a==='tab')return openTab(+id);
  if(a==='refresh')return openTab(tab,false);
  if(a==='new'){remain();return openTab(0)}
  if(a==='choose'||a==='default'){remember();dir=a==='choose'?await confirmFolder():'';edit();return}
  if(a==='preset'){
   remember();templateId='';templateName=id;
   cfg={...env.defaults,mode:tab===1?'批量':'单页',kinds:builtins[id].slice()};edit();return
  }
  if(a==='local'){
   remember();
   const url=urls.split(/\r?\n/)[0]||prompt('请输入原始网页的公开网址，用于标注出处和解析链接。');
   if(!url)return;
   const file=await pickFile('.htm,.html');if(!file)return;
   if(file.size>6000000)throw Error('离线网页不能超过 6 MB');
   if(!confirm('仅提取这份已保存网页的静态内容，不运行脚本、翻页或联网下载附件。\n请核对来源　'+url))return;
   const data=await file.arrayBuffer();let html;
   try{html=new TextDecoder('utf-8',{fatal:true}).decode(data)}catch{html=new TextDecoder('gb18030').decode(data)}
   const res=await call('local',{html,url,cfg,title,nonce:crypto.randomUUID(),folder:dir});
   job=res.id;return openTab(2)
  }
  if(a==='import'){
   const file=await pickFile('.txt,.xlsx');if(!file)return;
   if(file.size>8000000)throw Error('导入文件不能超过 8 MB');
   if(file.name.toLowerCase().endsWith('.xlsx')){
    sheetData=await new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=fail;r.readAsDataURL(file)});
    const {sheets}=await call('sheet',{blob:sheetData});
    el('#hvSheet').innerHTML=`<div class="hgrid">${label('工作表',select('sheet',sheets))}${label('网址列',input('col','A'))}</div>${row(tick('head','跳过首行',true),btn('sheetRead','读取网址'))}`;return
   }
   named('urls').value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());named('mode').value='批量';return validate()
  }
  if(a==='sheetRead'){
   const {lines}=await call('sheet',{blob:sheetData,sheet:val('sheet'),col:val('col'),head:named('head').checked});
   named('urls').value=lines.join('\n');named('mode').value='批量';sheetData=null;el('#hvSheet').replaceChildren();return validate()
  }
  if(['create','schedule','preview','checkUrls'].includes(a))return submit(a);
  if(a==='errors')return dl(errors,'无效网址行号.json');
  if(a==='addField'){el('#hvFields').insertAdjacentHTML('beforeend',field());return}
  if(a==='delField'){b.closest('.hfield').remove();return}
  if(a==='quoteRule'){
   named('mode').value='自定义';named('container').value='.quote';named('pages').value=2;
   el('#hvFields').innerHTML=field({name:'名言',selector:'.text'})+field({name:'作者',selector:'.author'});
   if(!val('urls'))named('urls').value='https://quotes.toscrape.com/';return
  }
  if(a==='templateSave'||a==='duplicate'||a==='rename'||a==='templateExport'||a==='use'){
   remember();const old=list.templates.find(x=>x.id===(id||templateId));
   if(a==='use'){cfg=structuredClone(old.cfg);templateId=id;templateName='';title=old.title;return openTab(cfg.mode==='批量'?1:0,false)}
   const obj={version:1,title:old?.title||title,cfg:a==='templateSave'?cfg:old.cfg};
   if(a==='templateExport')return dl(obj,'采集模板.json');
   obj.title=prompt('模板名',obj.title+(a==='duplicate'?' 副本':''));if(!obj.title)return;
   await call('template',{template:obj,save:true,id:a==='duplicate'?'':old?.id});return openTab(6)
  }
  if(a==='templateImport'||a==='restore'){
   const file=await pickFile('.json');if(!file)return;
   const obj=JSON.parse(await file.text());
   if(a==='restore'){
    if(confirm('按当前账号的资源编号和摘要恢复标签、收藏和编辑内容？'))toast('匹配 '+(await call('restore',{meta:obj})).count+' 项');return
   }
   const t=await call('template',{template:obj});if(confirm('导入前请确认模板\n'+compact(fmt(t),1400))){await call('template',{template:t,save:true});return openTab(6)}return
  }
  if(['toggle','runPlan','dropPlan','dropTemplate'].includes(a)){
   if(a.startsWith('drop')&&!confirm('删除此设置？已有采集结果不受影响。'))return;
   const r=await call(a,{id});if(r.id){job=r.id;return openTab(2)}return openTab(tab)
  }
  if(a==='switchJob'||a==='locateJob'||a==='backJob'){job=id||job;return openTab(2)}
  if(a==='result')return openTab(3);
  if(a==='resources'){const current=job;q={job:current};page=0;selected.clear();return openTab(4,false)}
  if(a==='clone'){
   cfg=jobState.cfg;urls=jobState.seeds.join('\n');title=jobState.title;dir='';templateId='';templateName='';
   return openTab(cfg.mode==='批量'?1:0,false)
  }
  if(a==='older'){
   const logs=(await call('logs',{job,page:logPage})).items;
   el('#hvLogs').innerHTML=pre(logs.map(x=>date(x.stamp)+'　'+x.msg).join('\n')||'没有更早的日志');
   logPage=logs.length===50?logPage+1:0;return
  }
  if(['pause','resume','stop','retry','hide','singleRetry'].includes(a)){
   if(a==='hide'&&!confirm('删除这条任务历史？保留资源库条目、原件和清单。'))return;
   if(a==='stop'&&!confirm('停止后不会自动重启，已保存的结果会保留。'))return;
   await call(a==='singleRetry'?'retry':a,{job,qid:id});if(a==='hide')job='';return openTab(2)
  }
  if(a==='path'||a==='baseCopy'){await navigator.clipboard.writeText(a==='path'?jobState.folder:env.folder);return toast('路径已复制')}
  if(['open','openRes','baseOpen'].includes(a))return call('open',a==='open'?{job}:a==='openRes'?{id:detail.id}:{});
  if(a==='reset')return openTab(tab);
  if(['filter','prev','next','grid'].includes(a)){
   if(a==='grid')grid=!grid;
   if(a==='filter'){
    selected.clear();q={};for(const k of ['kind','site','date','start','tag','availability','order','direction','status','search','fmt'])if(val(k))q[k]=val(k);
    if(tab===3)job=val('job');else q.job=val('job');page=0
   }
   if(a==='next')page++;if(a==='prev')page=Math.max(0,page-1);
   return browse()
  }
  if(a==='selectAll'){
   const on=all('[name="pick"]').some(c=>!c.checked);
   for(const c of all('[name="pick"]')){c.checked=on;if(on)selected.add(c.value);else selected.delete(c.value)}return
  }
  if(a==='record'){
   const x=items[+id];output(block('记录详情',row(btn('refresh','返回结果'),urlLink(x.最终网址||x.原始网址),btn('copyUrl','复制链接',id))+pre(x)));return
  }
  if(a==='copyUrl'){await navigator.clipboard.writeText(items[+id].最终网址||items[+id].原始网址);return toast('链接已复制')}
  if(a==='export'||a==='exportAs'){
   const mode=val('range');if((tab===4||mode==='勾选结果')&&!selected.size)throw Error('请先勾选需要导出的内容');
   const args=mode==='当前筛选'?q:{ids:mode==='全部'?null:[...selected]};
   const folder=a==='exportAs'?await confirmFolder():'';
   const r=await call(tab===4?'rows':'export',{...args,job,folder,fmt:val('fmt')});return err('已导出　'+r.path)
  }
  if(['move','copy','remove','disk'].includes(a)){
   const ids=[...selected];if(!ids.length)throw Error('请先勾选要处理的资源');
   if(a==='move'||a==='copy'){
    const folder=await confirmFolder();
    if(!confirm('将 '+ids.length+' 个项目'+(a==='move'?'移动':'另存')+'到\n'+folder+'\n文件重名将自动追加序号。'))return;
    const r=await call(a,{folder,ids});alert('成功 '+r.done.length+' 项。'+(r.failed.length?'以下编号未处理，可能是文件缺失或不受托管：\n'+r.failed.join('\n'):''))
   }else{
    if(!confirm('从资源库移除 '+ids.length+' 项，'+(a==='disk'?'并删除托管文件。':'保留磁盘文件。')))return;
    if(a==='disk'&&!confirm('再次确认永久删除这 '+ids.length+' 项关联的磁盘原件？'))return;
    await call('remove',{ids,disk:a==='disk',confirm:'删除已选文件'})
   }
   selected.clear();return browse()
  }
  if(a==='star'){await call('edit',{id,star:!items.find(x=>x.id===id).star});return browse()}
  if(a==='detail')return showResource(id);
  if(a==='zoom'){const img=el('#hvFull');img.style.maxHeight=img.style.maxHeight?'':'none';return}
  if(a==='tablePrev'||a==='tableNext'){part+=a==='tableNext'?1:-1;return showResource(detail.id,false)}
  if(a==='tag'){await call('edit',{id:detail.id,tags:val('tags')});return toast('标签已保存')}
  if(a==='copyContent'||a==='copySource'){await navigator.clipboard.writeText(a==='copySource'?detail.source:detail.edited||fmt(detail.body));return toast('已复制')}
  if(a==='editBody'||a==='original'){
   el('#hvEdit').innerHTML=a==='original'?pre(detail.body):`<textarea rows="9" name="editor">${esc(detail.edited||detail.body)}</textarea>${main('saveText','保存副本')}`;return
  }
  if(a==='saveText'){await call('edit',{id:detail.id,edited:val('editor')});return showResource(detail.id)}
  if(a==='canvas'||a==='book'){
   const text=a==='canvas'?val('excerpt'):detail.edited||detail.body;
   if(!text)throw Error('摘句不能为空');
   if(confirm((a==='book'?'将文章加入本机书架？':'把这句话放进当前画布？')+'\n'+compact(text,150)+'\n'+detail.source+'\n'+detail.stamp))await window.shwannClipping(a,detail,text);return
  }
  if(a==='asset'){
   if(!fullImage)throw Error('请等待图片加载');
   if(!confirm('把此图的预览副本导入私密相册？原件保留在采集目录。\n'+detail.source+'\n'+detail.stamp))return;
   const albums=await host.loadAssets();
   const album=albums.find(x=>x.name==='采集灵感'&&x.visibility==='private')?.id||(await api('/api/albums',{name:'采集灵感',visibility:'private'})).id;
   const filename='摘图-'+detail.digest.slice(0,18)+'.jpg';
   if((await api('assets')).items.some(i=>i.name===filename))return toast('此素材已在库中');
   const img=new File([await (await fetch(fullImage)).blob()],filename,{type:'image/jpeg'});
   await host.upload(album,[img]);
   const added=(await api('assets')).items.find(i=>i.name===filename&&i.album_id===album);
   if(added)await api('meta',{id:added.id,tags:'智能采集',note:detail.source+' · '+detail.stamp});
   return toast('已加入私密素材库')
  }
  if(a==='summary'){
   if(!model)throw Error('请先在采集设置填写本机 Ollama 模型名称');
   if(confirm('只把以下摘句发送给本机 Ollama？\n'+val('excerpt')))el('#hvAI').innerHTML=pre((await call('ai',{id:detail.id,model,text:val('excerpt')})).summary);return
  }
  if(a==='model'){model=val('model');return toast(model?'已选择本机模型':'已关闭本机分析')}
  if(a==='base'){env=await call('settings',{folder:await confirmFolder()});dir='';settings();return toast('仅对新任务生效')}
  if(a==='relink'){await call('locate',{folder:await confirmFolder(),id:detail.id});return showResource(detail.id)}
  if(a==='rebuild'){const r=await call('rebuild',{folder:await confirmFolder()});toast('新增 '+r.count+' 项，已有编号已校验关联');return openTab(4)}
  if(a==='backup')return dl(await call('backup'),'Shwann-采集元数据.json');
  if(a==='diagnose')return dl({flags:env.flags,free:env.free,used:env.used,cache:env.cache},'采集环境诊断.json');
   if(a==='clear'){await call('clear');return toast('已清理域名与规则缓存，保留最近 2000 条日志')}
 }
 function remain(){
  if(named('urls'))named('urls').remove();cfg=structuredClone(env.defaults);title='灵感采集';templateName='';urls='';dir='';templateId=''
 }
 return {
  ready:false,
  async check(){try{await call('hello');this.ready=true;return true}catch{return false}},
  leave(){clearTimeout(timer);epoch++;remember();if(root)root.remove();root=body=null},
  async show(pane){
   root=document.createElement('div');root.className='hv';pane.append(root);
   const current=root;
   root.onclick=async e=>{
    const b=e.target.closest('button[data-hv]');if(!b||b.disabled)return;
    el('.herror').textContent='';b.disabled=true;
    try{await handle(b.dataset.hv,b.dataset.id,b)}catch(ex){if(current===root)err(ex.message||'请检查输入内容')}
    finally{b.disabled=false}
   };
   root.onchange=e=>{
    const node=e.target;
    if(node.name==='pick'){if(node.checked)selected.add(node.value);else selected.delete(node.value)}
    if(node.name==='mode'&&['多页','自定义'].includes(node.value)&&val('pages')==='1')named('pages').value=10;
    if(node.name==='save'&&node.checked&&!boxes('kinds').some(k=>['图片','文档'].includes(k))){
     el('[name=kinds][value="图片"]').checked=true
    }
    if(node.name==='saveVideo'&&node.checked){
     el('[name=kinds][value="视频信息"]').checked=true;
     if(!named('save').checked&&val('files')==='15')named('files').value=1
    }
    if(node.name==='kinds'){
     if(!boxes('kinds').includes('视频信息'))named('saveVideo').checked=false;
     if(!boxes('kinds').some(k=>['图片','文档'].includes(k)))named('save').checked=false;
     templateName='';all('[data-hv=preset]').forEach(b=>b.classList.remove('sel'))
    }
   };
   root.oninput=e=>{
    if(e.target.name!=='urls')return;
    const count=e.target.value.split(/\r?\n/).filter(s=>s.trim()).length;
    if(count>1&&val('mode')==='单页')named('mode').value='批量';
    el('#hvCount').textContent=count>1&&val('mode')==='批量'?'共 '+count+' 行，将自动去重并逐页采集。':''
   };
   root.onkeydown=e=>{
    if(e.key!=='Enter'||e.isComposing||e.repeat)return;
    if(e.target.name==='search')el('[data-hv=filter]')?.click();
    if(e.target.name==='urls'&&e.ctrlKey){e.preventDefault();el('[data-hv=create]')?.click()}
   };
   try{
    root.innerHTML='<p>正在检查采集组件…</p>';env=await call('check');if(root!==current)return;
    if(!cfg){cfg=structuredClone(env.defaults);cfg.kinds=builtins[templateName].slice()}
    await openTab(tab,false)
   }catch(e){if(current===root)root.textContent=e.message}
  }
 }
}
