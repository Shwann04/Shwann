// Shwann Collect. Local records and their original attachments have separate lifetimes.
// The host bridge exposes references into the current workspace. Never serialise those callbacks.
;(()=>{
 'use strict';
 const bridge=()=>window.ShwannCollectBridge||{};
 const L=(zh,en)=>/^en/i.test(document.documentElement.lang)?en:zh;
 const MB=1024*1024, maxFile=80*MB, maxBackup=32*MB, maxCount=3000, chunk=768*1024;
 const owner=()=>{
   if(bridge().scope)return String(bridge().scope()||'');
   if(document.getElementById('who'))return document.getElementById('app')?.hidden?'':'windows/'+document.getElementById('who').textContent;
   return typeof Pocket!=='undefined'&&Pocket.user?'pocket/'+Pocket.user.keyname:'local';
 };
 const check=u=>{if(!u||u!==owner())throw Error('session')};
 const vault=u=>u.startsWith('pocket/');
 const disk=u=>!vault(u)&&location.protocol==='file:'&&window.webkit?.messageHandlers?.shwann;
 const errorText=e=>({
   session:L('账号已切换，请重新打开。','Account changed. Reopen collections.'),
   url:L('请填写有效的 http 或 https 网址，不含账号和密码。','Use an HTTP or HTTPS address without credentials.'),
   empty:L('请输入标题、网址、笔记或选择文件。','Add a title, link, note or file.'),
   large:L('请选择 80 MB 以内的非空文件。','Choose a non-empty file up to 80 MB.'),
   backup:L('备份超过 32 MB。请分批备份，大附件可在详情中单独另存。','Backup exceeds 32 MB. Select fewer items or save large attachments from their details.'),
   format:L('无法读取这份收藏备份。请选择 Shwann-Collection.json。','Invalid collection backup. Choose Shwann-Collection.json.'),
   attachment:L('未能读取原文件，请检查文件是否仍在本机。','Could not read the original file. Check device storage.'),
   changed:L('这条收藏已在别处修改。请返回并重新打开。','Changed elsewhere. Go back and reopen the item.'),
   limit:L('收藏已满，请先整理回收站。','Library is full. Review your trash.'),
   conflict:L('这项内容已在收藏或回收站中，未覆盖。','Already saved or in trash. Nothing overwritten.'),
   source:L('原项目无法打开，请从工作台查看。','Open the original from the workspace.'),
   export:L('导出失败，请检查保存权限或稍后重试。','Export failed. Check permissions or try again.'),
   canvas:L('未能加入画布，请检查图片或可用空间。','Cannot open in canvas. Check the image or free space.'),
   length:L('内容太长，请缩短后保存。','Content is too long. Shorten it before saving.')
 }[e?.message]||L('无法读写本机收藏，请检查存储权限和剩余空间。','Device storage unavailable. Check permissions and free space.'));
 const text=(s,max)=>typeof s==='string'?s.trim().slice(0,max):'';
 const key=s=>s.normalize('NFKC').toLowerCase();
 const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),v=>v.toString(16).padStart(2,'0')).join('');
 const safeURL=value=>{
   if(!value)return '';
   if(typeof value!=='string'||value.length>8192||!/^\s*https?:\/\//i.test(value))throw Error('url');
   let u;try{u=new URL(value)}catch{throw Error('url')}
   if(!/^https?:$/.test(u.protocol)||u.username||u.password||!u.hostname)throw Error('url');
   return u.href;
 };
 function canonical(raw){
   const u=new URL(raw),p=u.pathname,h=u.hostname.toLowerCase();
   const post=/(?:^|\.)xiaohongshu\.com$/.test(h)?p.match(/^\/(?:explore|discovery\/item)\/([a-f0-9]{16,})/i):
     /(?:^|\.)(?:ies)?douyin\.com$/.test(h)?p.match(/^\/(?:share\/)?(?:video|note|slides)\/(\d+)/):
     /(?:^|\.)kuaishou\.com$/.test(h)?p.match(/^\/(?:short-video|photo|f)\/([\w-]+)/):null;
   if(post)return h.replace(/^(?:www\.|m\.)/,'').replace(/^iesdouyin\./,'douyin.')+'/'+post[1];
   for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);
   return u.href;
 }
 const tagsOf=raw=>{
   const parts=(Array.isArray(raw)?raw:[raw]).flatMap(t=>String(t||'').split(/[\s,，、;；#]+/u));
   const seen=new Set(),tags=[];
   for(const item of parts){const t=text(item,28);if(t&&!seen.has(key(t))){seen.add(key(t));tags.push(t)}if(tags.length===20)break}
   return tags;
 };
 const types=()=>({link:L('链接','Link'),note:L('笔记','Note'),image:L('图片','Image'),video:L('视频','Video'),audio:L('音频','Audio'),file:L('文件','File'),book:L('书摘','Book'),canvas:L('画布','Canvas'),ai:L('AI 创作','AI'),card:L('卡片','Card')});
 const known=k=>Object.prototype.hasOwnProperty.call(types(),k);
 const typeName=k=>known(k)?types()[k]:types().file;
 const mime=m=>/^(?:image\/(?:jpeg|png|webp|gif|avif|bmp)|video\/(?:webm|mp4|quicktime)|audio\/(?:mpeg|mp4|ogg|wav|webm|x-wav|aac))$/i.test(m)?m.toLowerCase():'application/octet-stream';
 const kindOf=type=>mime(type).split('/')[0]==='application'?'file':type.split('/')[0];
 const when=n=>Number.isFinite(n)&&n>0&&n<=Date.now()+86400000?n:Date.now();
 const fmtSize=n=>!n?'0 KB':n<MB?Math.max(1,Math.round(n/1024))+' KB':(n/MB).toFixed(1)+' MB';
 const bytesTo64=blob=>new Promise((resolve,reject)=>{
   const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('attachment'));r.readAsDataURL(blob)
 });
 function from64(raw){
   const value=atob(raw), out=new Uint8Array(value.length);
   for(let n=0;n<out.length;n++)out[n]=value.charCodeAt(n);
   return out;
 }
 // Digest a tree of small chunks to avoid a full-file ArrayBuffer on low-memory phones.
 async function fingerprint(file){
   if(!crypto.subtle)return '';
   const digests=[];
   for(let p=0;p<file.size;p+=chunk)digests.push(await crypto.subtle.digest('SHA-256',await file.slice(p,p+chunk).arrayBuffer()));
   const hash=await crypto.subtle.digest('SHA-256',await new Blob(digests).arrayBuffer());
   return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
 }
 async function thumb(file){
   if(kindOf(file.type)!=='image')return '';
   const url=URL.createObjectURL(file);
   try{
     const img=new Image();img.src=url;await img.decode();
     if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40000000)return '';
     const scale=Math.min(1,220/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
     c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));
     c.getContext('2d').drawImage(img,0,0,c.width,c.height);
     return c.toDataURL('image/jpeg',.73)
   }catch{return ''}finally{URL.revokeObjectURL(url)}
 }
 // Pocket records and attachments must pass through its signed-in encrypted store.
 // WKWebView file origins use the existing native library bridge.
 let connection;
 function database(){
   if(connection)return connection;
   return connection=new Promise((resolve,reject)=>{
     const r=indexedDB.open('Shwann-Collect',1);
     r.onupgradeneeded=()=>r.result.createObjectStore('local');
     r.onerror=r.onblocked=()=>{connection=null;reject(Error('storage'))};
     r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();connection=null};resolve(db)}
   });
 }
 async function resource(u,k,value){
   check(u);
   if(vault(u)){
     if(typeof Pocket==='undefined'||'pocket/'+Pocket.user?.keyname!==u)throw Error('session');
     return value===undefined?Pocket.get(k,null):Pocket.put(k,value)
   }
   if(disk(u)){
     const req={action:'file',key:k};
     if(value!==undefined)req.value=value===null?'':JSON.stringify(value);
     const reply=await disk(u).postMessage(req);
     return value===undefined&&reply?JSON.parse(reply):null;
   }
   const db=await database();check(u);
   return new Promise((resolve,reject)=>{
     const tx=db.transaction('local',value===undefined?'readonly':'readwrite'),s=tx.objectStore('local'),k2=[u,k];
     const r=value===undefined?s.get(k2):value===null?s.delete(k2):s.put(value,k2);
     tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error||Error('storage'));
   });
 }
 const INDEX='collect247';
 async function read(u){
   const rows=await resource(u,INDEX);check(u);
   if(rows==null)return [];
   if(!Array.isArray(rows)||rows.some(r=>!r||!/^[a-f0-9]{20}$/.test(r.id)))throw Error('storage');
   return rows
 }
 async function putBlob(u,row,file){
   const k='cl'+row.id;
   if(!disk(u)&&!vault(u)){
     // Some WebKit profiles can store ArrayBuffers but abort Blob transactions.
     // Only fall back after an unsuccessful write, never retry quota failures.
     if(!row.chunked){
       try{return await resource(u,k,file)}
       catch(e){if(!file||!['UnknownError','DataCloneError','NotSupportedError'].includes(e.name))throw e}
       row.chunked=true
     }
     for(let i=0,p=0;p<row.size;i++,p+=chunk){
       await resource(u,k+'p'+i,file?await file.slice(p,p+chunk).arrayBuffer():null)
     }
     return
   }
   for(let i=0,p=0;p<row.size;i++,p+=chunk)await resource(u,k+'p'+i,file?await bytesTo64(file.slice(p,p+chunk)):null)
 }
 async function getBlob(u,row){
   check(u);
   if(!row.size)throw Error('attachment');
   let blob;
   if(row.external)blob=typeof row.blob==='function'?await row.blob():row.blob;
   else if(!disk(u)&&!vault(u)&&!row.chunked)blob=await resource(u,'cl'+row.id);
   else{
     const parts=[];
     for(let i=0,p=0;p<row.size;i++,p+=chunk){
       const part=await resource(u,'cl'+row.id+'p'+i);
       if(row.chunked&&!(part instanceof ArrayBuffer))throw Error('attachment');
       parts.push(row.chunked?part:from64(part))
     }
     blob=new Blob(parts,{type:row.type})
   }
   check(u);
   if(!(blob instanceof Blob)||blob.size!==row.size)throw Error('attachment');
   return blob
 }
 let serial=Promise.resolve();
 function write(u,fn){
   async function run(){
     const rows=await read(u),created=[],purge=[];
     try{
       const result=await fn(rows,created,purge);
       if(rows.length>maxCount)throw Error('limit');
       await resource(u,INDEX,rows);check(u);
       for(const row of purge)await putBlob(u,row,null).catch(()=>{});
       window.dispatchEvent(new CustomEvent('shwann:collection'));
       return result;
     }catch(e){
       for(const row of created)await putBlob(u,row,null).catch(()=>{});
       throw e
     }
   }
   const next=serial.then(()=>navigator.locks?.request?navigator.locks.request('shwann-collection-write',run):run());
   serial=next.catch(()=>{});return next;
 }
 function fields(raw,old){
   if((raw.note?.length||0)>50000||(raw.title?.length||0)>600)throw Error('length');
   const url=safeURL(text(raw.url,8193)),note=text(raw.note,50000);
   const title=text(raw.title,600)||note.slice(0,80)||text(raw.name||raw.blob?.name,200)||(url?new URL(url).hostname:'');
   if(!title&&!raw.blob&&!old?.size)throw Error('empty');
   return {title:title||L('本地文件','Local file'),note,url,source:text(raw.source,180),tags:tagsOf(raw.tags),
     kind:old?.size?old.kind:url?'link':'note'};
 }
 function identity(row){
   if(row.size)return row.hash?'file/'+row.size+'/'+row.hash:'';
   if(row.url)return 'url/'+canonical(row.url);
   return 'note/'+JSON.stringify([row.title,row.note,row.source]);
 }
 function duplicate(rows,row){
   const k=identity(row);return k&&rows.find(r=>identity(r)===k)
 }
 async function prepare(input){
   const r={...fields(input),created:when(input.created),updated:Date.now(),id:id()},file=input.blob;
   // A workspace reference is private to this device and account. Backups whitelist fields and omit these IDs.
   if(input.external&&input.originId)r.originId=input.originId;
   if(file){
     if(!(file instanceof Blob)||!file.size||file.size>maxFile)throw Error('large');
     r.size=file.size;r.type=mime(file.type);r.kind=kindOf(r.type);
     r.name=text(input.name||file.name,255)||r.title;
     r.hash=await fingerprint(file);r.thumb=await thumb(file);
   }
   return r;
 }
 async function insert(u,rows,created,row,file,restore,keys){
   const existing=keys?keys.get(identity(row)):duplicate(rows,row);
   if(existing){
     const restored=!!existing.deleted&&restore;
     if(restored){delete existing.deleted;existing.updated=Date.now()}
     return {id:existing.id,duplicate:true,restored}
   }
   if(rows.length>=maxCount)throw Error('limit');
   if(row.size){
     created.push(row);await putBlob(u,row,file.slice(0,file.size,row.type));
   }
   rows.push(row);if(keys&&identity(row))keys.set(identity(row),row);
   return {id:row.id,duplicate:false,restored:false}
 }
 async function add(input){
   const u=owner();check(u);
   const prepared=await prepare(input);
   return write(u,(rows,created)=>insert(u,rows,created,prepared,input.blob,true))
 }
 const newest=(a,b)=>(b.deleted||b.updated)-(a.deleted||a.updated);
 async function recent(limit=6){return (await read(owner())).filter(i=>!i.deleted).sort(newest).slice(0,limit)}

 // Backups never export linked workspaces. Validate the complete import before committing its manifest.
 async function saveFile(blob,name){
   try{
     if(typeof exportFile==='function')return (await exportFile(blob,name))!==false;
     const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
     document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return true
   }catch{throw Error('export')}
 }
 async function backup(u,items,includeFiles){
   const out=[];let total=0;
   for(const item of items){
     const {title,url,note,source,created,tags,name,type,size}=item;
     const row={title,url,note,source,created,tags};
     if(size&&includeFiles){
       total+=Math.ceil(size/3)*4;
       if(total>maxBackup)throw Error('backup');
       row.attachment={name,type,data:await bytesTo64(await getBlob(u,item))}
     }else if(size)row.note=[note,L('原文件','Original')+' · '+name].filter(Boolean).join('\n').slice(0,50000);
     out.push(row)
   }
   const data=new Blob([JSON.stringify({format:'shwann-collection-1',items:out})],{type:'application/json'});
   if(data.size>maxBackup)throw Error('backup');
   check(u);return saveFile(data,'Shwann-Collection.json')
 }
 async function merge(u,file){
   if(!file||file.size>maxBackup)throw Error('backup');
   let data;
   try{data=JSON.parse(await file.text())}catch{throw Error('format')}
   if(data?.format!=='shwann-collection-1'||!Array.isArray(data.items)||!data.items.length||data.items.length>maxCount)throw Error('format');
   return write(u,async(rows,created)=>{
     let count=0;
     const keys=new Map(rows.map(row=>[identity(row),row]).filter(([k])=>k));
     for(const x of data.items){
       if(!x||typeof x.title!=='string'||typeof x.note!=='string'||typeof x.url!=='string'||!Array.isArray(x.tags)||x.tags.some(t=>typeof t!=='string'))throw Error('format');
       const item={title:x.title,note:x.note,url:x.url,source:x.source,tags:x.tags,created:x.created};
       if(x.attachment){
         const {name,type,data:encoded}=x.attachment;
         if(typeof encoded!=='string'||!encoded||typeof type!=='string'||typeof name!=='string')throw Error('format');
         try{item.blob=new Blob([from64(encoded)],{type:mime(type)});item.name=name}catch{throw Error('format')}
       }
       const row=await prepare(item);
       const result=await insert(u,rows,created,row,item.blob,false,keys);
       if(!result.duplicate)count++;
     }
     return {count,skipped:data.items.length-count}
   })
 }
 // Full-phrase ranking first, then independent words and Chinese segmentation.
 let segmenter;try{segmenter=new Intl.Segmenter('zh-Hans',{granularity:'word'})}catch{}
 function queryOf(input){
   const q=key(input.trim()),tags=[],words=[];
   for(const part of q.split(/\s+/u).filter(Boolean)){
     if(part.startsWith('#')&&part.length>1)tags.push(part.slice(1));
     else {
       let split=[];
       if(segmenter&&/[\u3400-\u9fff]/.test(part))split=[...segmenter.segment(part)].filter(t=>t.isWordLike).map(t=>t.segment);
       words.push({part,split})
     }
   }
   return {q,tags,words}
 }
 const index=new WeakMap();
 function score(row,query){
   if(!query.q)return 1;
   if(!index.has(row))index.set(row,{title:key(row.title),tags:row.tags.map(key),all:key([row.title,row.tags.join(' '),row.name,row.source,row.note,row.url,typeName(row.kind)].join(' '))});
   const {title,tags,all}=index.get(row);
   if(!query.tags.every(t=>tags.includes(t)))return 0;
   let points=title===query.q?200:title.includes(query.q)?100:all.includes(query.q)?30:1;
   for(const {part,split} of query.words){
     if(title.includes(part))points+=12;
     else if(tags.includes(part))points+=8;
     else if(all.includes(part))points+=4;
     else if(split.length>1&&split.every(w=>all.includes(w)))points+=1;
     else return 0
   }
   return points;
 }
 const paths={
  link:'M9 15l6-6M11 7l2-2a4.25 4.25 0 1 1 6 6l-2 2M7 11l-2 2a4.25 4.25 0 1 0 6 6l2-2',
  note:'M5 3h10l4 4v14H5zM9 11h6M9 15h4',file:'M5 3h10l4 4v14H5zM14 3v6h5',
  search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0zM15 15l5 5',
  image:'M3 4h18v16H3zM3 17l5-5 4 4 4-5 5 6M10 9a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  video:'M3 6h12v12H3zM15 10l6-3v10l-6-3',audio:'M10 17V5l10-2v12M10 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  book:'M12 6Q8 3 3 5v14q5-2 9 1 4-3 9-1V5q-5-2-9 1v14',
  back:'M13 5l-7 7 7 7M6 12h14',add:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18L18 6',
  next:'M9 6l6 6-6 6',more:'M5 11.6a.5.5 0 1 0 .2 0M12 11.6a.5.5 0 1 0 .2 0M19 11.6a.5.5 0 1 0 .2 0',check:'M5 12l4 4L19 6',
  edit:'M14 6l4 4M5 16L17 4l3 3L8 19l-4 1z',star:'M6 4h12v17l-6-4-6 4z',
  canvas:'M12 2L2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  ai:'M11 4l2.5 6.5L20 13l-6.5 2.5L11 22l-2.5-6.5L2 13l6.5-2.5zM19 2v5M16.5 4.5h5'
 };
 function element(tag,cls='',value){
   const el=document.createElement(tag);if(cls)el.className=cls;
   if(value!==undefined)el.textContent=value;return el;
 }
 function icon(name){
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
   svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 24 24');path.setAttribute('d',paths[name]||paths.note);svg.append(path);return svg;
 }
 let active=null;
 function valid(s){return active===s&&owner()===s.user&&s.root.open}
 function status(s,message='',error=false){
   if(!valid(s))return;
   s.msg.textContent=message;s.msg.hidden=!message;s.msg.classList.toggle('scWarning',error);
 }
 async function execute(s,fn){
   if(!valid(s)||s.busy)return;
   s.busy=true;s.root.setAttribute('aria-busy','true');
   status(s);
   try{await fn()}catch(e){status(s,errorText(e),true)}
   finally{s.busy=false;s.root.removeAttribute('aria-busy')}
 }
 function button(label,fn,cls='',glyph,iconOnly=false){
   const b=element('button',cls);b.type='button';
   if(glyph)b.append(icon(glyph));
   if(iconOnly){b.setAttribute('aria-label',label);b.title=label}
   else b.append(document.createTextNode(label));
   const s=active;
   b.onclick=()=>{if(valid(s)&&!s.busy)fn(b)};return b;
 }
 function clearPreview(s){
   s.preview++;
   for(const url of s.urls)URL.revokeObjectURL(url);
   s.urls=[];
 }
 function close(){
   if(!active)return;
   const s=active;active=null;
   clearPreview(s);s.root.close();s.root.remove();
   if(s.focus?.isConnected)s.focus.focus({preventScroll:true})
 }
 function back(){
   const s=active;
   if(!s)return false;
   if(s.busy)return true;
   if(s.panel==='form'&&s.current){detail(s,s.current)}
   else if(s.panel!=='list')list(s,true);
   else if(s.batch){s.batch=false;s.checked.clear();list(s,true)}
   else if(s.similar){s.similar=null;list(s,true)}
   else close();
   return true;
 }
 function input(kind,placeholder,value=''){
   const e=element('input');e.type=kind;e.placeholder=placeholder;e.value=value;e.setAttribute('aria-label',placeholder);return e;
 }
 function field(parent,title,control){
   control.removeAttribute('aria-label');
   const label=element('label','scLabel',title);label.append(control);parent.append(label);return control
 }
 function top(s,title,tools=[]){
   const bar=element('div','scBar'),heading=element('h2','',title);heading.id='scHeading';
   const previous=s.panel!=='list'||s.similar||s.batch;
   const prev=button(previous?L('返回','Back'):L('关闭','Close'),back,'scIcon',previous?'back':'close',true);
   bar.append(prev,heading,...tools);
   s.body.replaceChildren(bar);
   s.root.scrollTop=0;s.heading=heading;
 }
 function sourceRecord(a,n){
   let url='';try{url=safeURL(a.url)}catch{}
   return {id:'ref/'+n+'/'+String(a.id||''),originId:a.id==null?'':String(a.id),kind:known(a.kind)?a.kind:'file',title:text(a.title,600)||typeName(a.kind),note:text(a.note,50000),
     tags:tagsOf(a.tags),source:text(a.source,180),url,updated:a.updated||0,thumbnail:a.thumbnail,open:a.open,blob:a.blob,external:true}
 }
 async function sync(s){
   const rows=await read(s.user);if(!valid(s))return;
   s.rows=rows.sort(newest);
 }
 async function start(){
   const u=owner();if(!u)throw Error('session');
   close();
   const root=element('dialog'),body=element('div','scBody'),msg=element('div','scMsg');
   root.id='swCollect';root.setAttribute('aria-labelledby','scHeading');
   msg.setAttribute('role','status');msg.hidden=true;root.append(body,msg);
   const s=active={root,body,msg,user:u,focus:document.activeElement,urls:[],rows:[],refs:[],panel:'list',query:'',type:'',tag:'',sort:'recent',area:'all',limit:48,checked:new Set(),preview:0};
   top(s,L('万物收藏','Collections'));
   root.oncancel=e=>{e.preventDefault();back()};
   root.addEventListener('close',()=>{if(s===active)close()});
   root.addEventListener('keydown',e=>{
     if(e.key==='Escape'){e.preventDefault();e.stopPropagation();back()}
     else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();e.stopPropagation();if(s.panel==='list')s.search?.focus()}
   });
   document.body.append(root);root.showModal();status(s,L('正在读取本机收藏…','Reading local collections…'));
   try{
     await sync(s);
     if(!valid(s))return null;
     status(s);
     Promise.resolve().then(()=>bridge().sources?.()).then(data=>{
       if(!valid(s)||!Array.isArray(data))return;
       s.refs=data.filter(Boolean).map(sourceRecord);
       if(s.panel==='list'&&s.render)s.render(true);
       if(s.panel==='detail'&&s.current?.originId)s.linkOriginal?.();
     }).catch(()=>status(s,L('工作台索引暂不可用，本机收藏仍可查看。','Workspace index unavailable. Local items are still shown.'),true));
     return s
   }catch(e){
     if(valid(s))status(s,errorText(e),true);return null
   }
 }
 async function open(query=''){
   const s=await start();if(!s||!valid(s))return;
   s.query=text(query,220);list(s);
   if(matchMedia('(pointer:fine)').matches)s.search.focus({preventScroll:true})
 }
 async function edit(draft={}){
   const s=await start();if(s&&valid(s))form(s,draft)
 }
 async function show(itemId){
   const s=await start();if(!s||!valid(s))return;
   const row=s.rows.find(r=>r.id===itemId);
   if(row)detail(s,row);else list(s)
 }

 function imageOf(row){
   const src=row.thumb||row.thumbnail;
   if(src instanceof Blob&&kindOf(src.type)==='image')return src;
   if(typeof src!=='string')return '';
   if(/^data:image\/(jpeg|png|webp|gif|avif);base64,/i.test(src)||src.startsWith('blob:'))return src;
   try{const u=new URL(src,location.href);if(u.origin===location.origin&&/^https?:$/.test(u.protocol))return u.href}catch{}
   return '';
 }
 function preview(s,row){
   const frame=element('span','scThumb');frame.dataset.kind=row.kind;
   const src=imageOf(row);
   if(src){
     const img=element('img');img.alt='';img.loading='lazy';img.decoding='async';
     if(src instanceof Blob){img.src=URL.createObjectURL(src);s.urls.push(img.src)}else img.src=src;
     img.onerror=()=>frame.replaceChildren(icon(row.kind));frame.append(img);
   }else frame.append(icon(row.kind));
   return frame;
 }
 function info(row){
   const date=row.updated?new Date(row.updated):null;
   return [typeName(row.kind),row.source||(row.url?new URL(row.url).hostname:''),row.size?fmtSize(row.size):'',date&&Number.isFinite(+date)?date.toLocaleDateString(L('zh-CN','en-US')):''].filter(Boolean).join(' · ');
 }
 function filter(s,main,control,label,pairs){
   const select=element('select');select.setAttribute('aria-label',label);
   const fill=options=>{
     select.replaceChildren(...options.map(([id,name])=>new Option(name,id)));
     if(!options.some(([id])=>id===s[control]))s[control]='';
     select.value=s[control];
   };
   fill(pairs);select.onchange=()=>{s[control]=select.value;s.limit=48;s.render(false)};
   main.append(select);return fill;
 }
 function list(s,restore=false){
   if(!valid(s))return;
   s.panel='list';s.current=null;s.draft=null;status(s);
   const tools=[button(L('添加','Add'),()=>form(s),'scPrimary','add'),button(L('收藏管理','Manage collection'),()=>settings(s),'scIcon','more',true)];
   top(s,s.similar?L('相似图片','Similar images'):L('万物收藏','Collections'),s.similar?[]:tools);
   const nav=element('div','scTabs'),search=element('div','scSearch'),filters=element('div','scFilters');
   const q=input('search',L('搜标题、笔记、来源或 #标签','Search titles, notes, source or #tag'),s.query);
   q.maxLength=220;s.search=q;
   const reset=button(L('清空搜索','Clear search'),()=>{q.value='';q.focus();q.oninput()},'scIcon','close',true);reset.hidden=!s.query;
   search.append(icon('search'),q,reset);
   const navButtons=[['all',L('全部资料','Workspace')],['mine',L('我的收藏','Saved')],['trash',L('回收站','Trash')]].map(([k,title])=>{
     const b=button(title,()=>{
       s.area=k;s.type=s.tag='';s.limit=48;s.checked.clear();s.batch=false;list(s)
     });
     b.setAttribute('aria-pressed',s.area===k);return b;
   });
   nav.append(...navButtons);
   const fillType=filter(s,filters,'type',L('按类型','Filter by type'),[[s.type,L('全部类型','Type')]]);
   const fillTag=filter(s,filters,'tag',L('按标签','Filter by tag'),[[s.tag,L('所有标签','Tag')]]);
   filter(s,filters,'sort',L('排序方式','Sort by'),[['recent',L('最近更新','Latest')],['old',L('最早添加','Oldest')],['name',L('按名称','Title')]]);
   const rowsBox=element('div','scRows'),body=element('div','scGrid');
   s.scroll=rowsBox;
   const controls=element('div','scBar scCount'),count=element('span'),actions=element('div','scBatch');
   const select=button(s.batch?L('完成','Done'):L('多选','Select'),()=>{
     s.batch=!s.batch;s.checked.clear();s.limit=48;list(s)
   },'scText');
   count.setAttribute('aria-live','polite');controls.append(count,select);
   const files=filePicker(s);
   if(!s.similar)s.body.append(search,nav,filters);
   else s.body.append(element('div','scRef',L('参考图片 · ','Reference · ')+s.similar.title));
   s.body.append(controls,rowsBox,actions,files);rowsBox.append(body);
   function render(keep){
     const offset=keep?rowsBox.scrollTop:0;
     clearPreview(s);body.replaceChildren();
     const pool=s.similar?s.similar.rows:[
       ...s.rows.filter(r=>!!r.deleted===(s.area==='trash')),
       ...(s.area==='all'&&!s.batch?s.refs:[])
     ];
     const query=queryOf(s.query);
     const labels=types(),tagNames=[...new Set(pool.flatMap(r=>r.tags))].sort((a,b)=>a.localeCompare(b));
     fillType([['',L('全部类型','Type')],...Object.entries(labels).filter(([k])=>pool.some(r=>r.kind===k))]);
     fillTag([['',L('所有标签','Tag')],...tagNames.map(t=>[t,t])]);
     const results=s.similar?pool:pool.filter(r=>(!s.type||s.type===r.kind)&&(!s.tag||r.tags.includes(s.tag)))
       .map(r=>[r,score(r,query)]).filter(([,n])=>n).sort(([a,p],[b,q])=>q-p||Number(!!a.external)-Number(!!b.external)||
         (s.sort==='old'?(a.created||a.updated)-(b.created||b.updated):s.sort==='name'?a.title.localeCompare(b.title):newest(a,b))).map(([r])=>r);
     const available=new Set(results.filter(r=>!r.external).map(r=>r.id));
     for(const k of s.checked)if(!available.has(k))s.checked.delete(k);
     select.hidden=!!s.similar||(!s.batch&&!available.size);
     count.textContent=s.batch?L('已选 '+s.checked.size+' / '+results.length,'Selected '+s.checked.size+' / '+results.length):L(results.length+' 项',results.length+' results');
     actions.hidden=!s.batch;
     if(s.batch)batchBar(s,actions,results);
     if(!results.length){
       const empty=element('div','scEmpty');empty.append(icon(s.similar||s.query?'search':'star'));
       const filtered=!!(s.query||s.type||s.tag);
       const title=s.similar?L('没有找到相似图片','No similar images found'):filtered?L('没有匹配的内容','No matches'):s.area==='trash'?L('回收站还是空的','Trash is empty'):L('保存第一份灵感','Save your first idea');
       empty.append(element('strong','',title));
       if(s.similar)empty.append(button(L('返回收藏','Back to collections'),back,'scSoft'));
       else if(filtered)empty.append(button(L('清除筛选','Clear filters'),()=>{s.type=s.query=s.tag='';list(s)},'scSoft'));
       else if(s.area!=='trash'&&!s.batch){
         empty.append(element('span','',L('粘贴网址、记下想法，或从本机选取素材。','Paste a link, write a note or choose local files.')));
         empty.append(button(L('写笔记或存链接','Note or link'),()=>form(s),'scSoft','edit'),button(L('导入本机文件','Choose files'),()=>files.click(),'scText'));
       }
       body.append(empty);
     }else{
       for(const row of results.slice(0,s.limit)){
         const selected=s.checked.has(row.id);
         const b=button('',()=>{
           if(s.batch){if(selected)s.checked.delete(row.id);else s.checked.add(row.id);render(true);focusRow(s,row.id)}
           else {s.offset=rowsBox.scrollTop;s.last=row.id;detail(s,row)}
         },'scItem');
         b.dataset.record=row.id;
         const copy=element('span','scCopy');
         copy.append(element('b','',row.title),element('small','',info(row)));
         const hint=row.tags.length?'#'+row.tags.slice(0,3).join('   #'):row.note||row.url;
         if(hint)copy.append(element('small','scHint',hint.slice(0,160)));
         b.append(preview(s,row),copy);
         if(s.batch){
           b.setAttribute('aria-pressed',selected);
           const mark=element('span','scMark');if(selected)mark.append(icon('check'));b.append(mark)
         }else b.append(icon(row.external?'next':'star'));
         body.append(b)
       }
       if(results.length>s.limit)body.append(button(L('查看更多','Show more'),()=>{s.limit+=48;render(true);focusRow(s,results[s.limit-48]?.id)},'scMore scSoft'));
     }
     rowsBox.scrollTop=offset;
   }
   s.render=render;
   q.oninput=()=>{s.query=q.value;reset.hidden=!s.query;s.limit=48;s.render(false)};
   q.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();body.querySelector('button')?.focus()}};
   render(false);
   if(restore){rowsBox.scrollTop=s.offset||0;focusRow(s,s.last)}
 }
 function focusRow(s,id){
   const btn=[...s.body.querySelectorAll('[data-record]')].find(b=>b.dataset.record===id);
   (btn||s.body.querySelector('.scItem')||s.search)?.focus({preventScroll:true})
 }
 function filePicker(s){
   const picker=input('file',L('选择本机文件','Choose files'));picker.hidden=true;picker.multiple=true;
   picker.onchange=()=>{
     const files=Array.from(picker.files||[]);picker.value='';
     if(!files.length)return;
     execute(s,async()=>{
       let ok=0,dup=0,bad=0;
       for(const file of files){
         if(!valid(s))return;
         status(s,L('正在保存 ','Saving ')+(ok+dup+bad+1)+' / '+files.length);
         try{
           const result=await add({title:file.name,blob:file});if(result.duplicate&&!result.restored)dup++;else ok++
         }catch{bad++}
       }
       await revealMine(s);
       status(s,L('已保存 '+ok+' 项，重复 '+dup+' 项','Saved '+ok+', duplicates '+dup)+(bad?L('，失败 '+bad+' 项。请检查空间和 80 MB 单个文件限制。',', failed '+bad+'. Check available storage and the 80 MB file limit.'):' '),bad>0)
     })
   };
   return picker;
 }
 async function revealMine(s){
   await sync(s);if(!valid(s))return;
   s.batch=false;s.checked.clear();s.area='mine';s.type=s.query=s.tag='';s.similar=null;s.sort='recent';list(s)
 }
 async function updateRows(s,ids,fn,success){
   await write(s.user,(rows,created,purge)=>{
     const chosen=rows.filter(r=>ids.includes(r.id));
     if(chosen.length!==ids.length)throw Error('changed');
     for(const row of chosen)fn(row,rows,purge)
   });
   await sync(s);if(!valid(s))return;
   s.checked.clear();s.batch=false;s.similar=null;list(s,true);status(s,success);
 }
 function trash(s,ids,restore=false){
   execute(s,()=>updateRows(s,ids,r=>{
     if(restore){delete r.deleted;r.updated=Date.now()}else r.deleted=Date.now()
   },restore?L('已恢复到收藏','Restored to collections'):L('已移至回收站，可随时恢复。','Moved to trash. You can restore these items.')))
 }
 function erase(s,ids){
   if(!window.confirm(L('永久删除所选的 '+ids.length+' 项收藏及其附件？无法恢复。','Permanently delete '+ids.length+' items and their attachments? This cannot be undone.')))return;
   execute(s,()=>updateRows(s,ids,(r,rows,purge)=>{
     if(!r.deleted)throw Error('changed');if(r.size)purge.push(r);rows.splice(rows.indexOf(r),1)
   },L('已永久删除','Permanently deleted')))
 }
 function batchBar(s,bar,items){
   const ids=[...s.checked],selected=items.filter(r=>s.checked.has(r.id));
   const all=!!items.length&&ids.length===items.length;
   const toggle=button(all?L('取消全选','Clear'):L('全选','All'),()=>{
     s.checked=new Set(all?[]:items.map(r=>r.id));s.render(true)
   },'scSoft');
   const controls=s.area==='trash'?[button(L('恢复','Restore'),()=>trash(s,ids,true),'scPrimary'),button(L('永久删除','Delete forever'),()=>erase(s,ids),'scDanger')]:
     [button(L('加标签','Tag'),()=>tagForm(s,ids),'scSoft'),button(L('导出','Export'),()=>settings(s,selected),'scSoft'),
      button(L('移入回收站','Trash'),()=>trash(s,ids),'scDanger')];
   for(const b of controls)b.disabled=!ids.length;
   bar.replaceChildren(toggle,...controls);
 }
 function tagForm(s,ids){
   s.panel='tag';top(s,L('批量加标签','Tag selected items'));
   const target=element('div','scInner');s.body.append(target);
   const entry=field(target,L('给 '+ids.length+' 项添加标签','Tag '+ids.length+' items'),input('text',L('用空格或逗号分隔','Separate with spaces or commas')));
   target.append(button(L('应用标签','Apply tags'),()=>{
     const tags=tagsOf(entry.value);if(!tags.length){entry.focus();return}
     execute(s,()=>updateRows(s,ids,r=>{
       if(r.deleted)throw Error('changed');
       const all=tagsOf([...r.tags,...tags]);if(!tags.every(x=>all.some(y=>key(x)===key(y))))throw Error('length');
       r.tags=all;r.updated=Date.now()
     },L('已更新标签','Tags updated')))
   },'scPrimary'));
   entry.focus()
 }

 function form(s,initial={},existing=false){
   s.panel='form';clearPreview(s);status(s);if(!existing)s.current=null;
   top(s,existing?L('编辑收藏','Edit item'):L('添加收藏','Add to collections'));
   const box=element('div','scInner');s.body.append(box);
   const title=field(box,L('标题','Title'),input('text',L('可留空，自动用网址或内容命名','Optional. Defaults to link or note'),text(initial.title,600)));
   const url=field(box,L('原始网址','Source link'),input('url','https://',text(initial.url,8192)));url.autocapitalize='none';
   const note=field(box,L('笔记','Note'),element('textarea'));note.placeholder=L('记下为什么想收藏它…','Why keep this?');note.value=text(initial.note,50000);
   const tags=field(box,L('标签','Tags'),input('text',L('旅行、摄影、灵感','Travel, photo, ideas'),tagsOf(initial.tags).join(' ')));
   title.maxLength=600;note.maxLength=50000;url.maxLength=8192;tags.maxLength=600;
   const files=input('file',L('添加附件','Attach file'));files.hidden=true;
   const uploads=element('div','scAttachment');
   let blob=initial.blob instanceof Blob?initial.blob:null;
   function attached(){
     uploads.replaceChildren();
     if(existing&&initial.size)uploads.append(element('div','scRef',initial.name+' · '+fmtSize(initial.size)));
     if(existing)return;
     if(blob)uploads.append(element('div','scRef',(blob.name||initial.name||typeName(kindOf(blob.type)))+' · '+fmtSize(blob.size)),button(L('移除附件','Remove file'),()=>{blob=null;files.value='';attached()},'scText'));
     else uploads.append(button(L('添加本机附件','Attach local file'),()=>files.click(),'scSoft','add'),element('small','',L('单个文件 ≤ 80 MB','Up to 80 MB')))
   }
   attached();files.onchange=()=>{blob=files.files[0]||null;attached()};
   const save=button(existing?L('保存修改','Save changes'):L('保存收藏','Save item'),()=>execute(s,async()=>{
     const input={url:url.value,title:title.value,note:note.value,tags:tags.value,source:initial.source,blob,name:blob?.name||initial.name};
     status(s,L('正在保存…','Saving…'));
     if(existing){
       await updateRows(s,[initial.id],(r,rows)=>{
         if(r.deleted||r.updated!==initial.updated)throw Error('changed');
         const next={...r,...fields(input,r),updated:Date.now()};
         if(duplicate(rows.filter(x=>x.id!==r.id),next))throw Error('conflict');
         Object.assign(r,next)
       },L('修改已保存','Changes saved'));
     }else{
       const result=await add(input);
       if(result.duplicate&&!result.restored){
         status(s,L('已经收藏过这项内容。原记录和你的输入均未改动。','Already saved. Your inputs and the original are unchanged.'),true);
         await sync(s);
         if(valid(s)&&s.rows.some(r=>r.id===result.id)){
           alternate.hidden=false;alternate.onclick=()=>{if(valid(s)){s.offset=0;detail(s,s.rows.find(r=>r.id===result.id))}}
         }
         return
       }
       await revealMine(s);status(s,result.restored?L('已从回收站恢复原收藏','Restored the previous item from trash'):L('已保存到本机收藏','Saved on this device'))
     }
   }),'scPrimary');
   const alternate=button(L('查看原收藏','View saved item'),()=>{},'scSoft');alternate.hidden=true;
   box.append(uploads,files,element('small','scInfo',L('仅存本机。链接保留原网址，不自动抓取网页。','On this device only. Saving a URL does not download its content.')));
   const foot=element('div','scBatch');foot.append(alternate,save);s.body.append(foot);
   title.focus({preventScroll:true});
 }
 function detail(s,row){
   if(!valid(s))return;
   if(!row){list(s);return}
   s.panel='detail';s.current=row;clearPreview(s);status(s);
   const token=s.preview;
   top(s,row.external?L('工作台资料','Workspace item'):row.deleted?L('已删除','In trash'):L('收藏详情','Saved item'),
     !row.external&&!row.deleted?[button(L('编辑','Edit'),()=>form(s,row,true),'scSoft','edit')]:[]);
   const body=element('div','scInner'),actions=element('div','scBatch');s.body.append(body,actions);
   body.append(element('h3','',row.title),element('div','scRef',info(row)));
   const media=element('div','scFeature');
   if(imageOf(row))media.append(preview(s,row));
   body.append(media);
   const live=()=>valid(s)&&s.preview===token&&s.panel==='detail';
   if(!row.external&&row.size&&['image','video','audio'].includes(row.kind)){
     getBlob(s.user,row).then(blob=>{
       if(!live())return;
       const src=URL.createObjectURL(blob);s.urls.push(src);
       const el=element(row.kind==='image'?'img':row.kind);el.src=src;
       if(row.kind==='image')el.alt=row.title;else{el.controls=true;el.playsInline=true;el.preload='metadata'}
       el.onerror=()=>{if(live())media.replaceChildren(element('span','scInfo',L('此设备无法预览该格式。','No preview for this format on this device.')))};
       media.replaceChildren(el);
     }).catch(()=>{if(live())status(s,errorText(Error('attachment')),true)})
   }
   if(row.tags.length){
     const group=element('div','scTags');
     for(const t of row.tags)group.append(button('#'+t,()=>{s.area=row.deleted?'trash':'all';s.query=s.type='';s.similar=null;s.tag=t;list(s)},'scSoft'));
     body.append(group);
   }
   if(row.note)body.append(element('div','scNote',row.note));
   if(row.url){
     const link=element('a','scLink',row.url);link.href=safeURL(row.url);link.rel='noopener noreferrer';link.target='_blank';link.prepend(icon('link'));
     if(window.Mobile)link.target='_self';
     if(window.Mobile||window.webkit?.messageHandlers?.shwann){
       const hint=L('若无法打开，请复制网址到系统浏览器。','If the link does not open, copy it into your browser.');
       link.addEventListener('click',()=>status(s,hint));
       const copy=button(L('复制网址','Copy link'),async()=>{
         try{
           await navigator.clipboard.writeText(link.href);
           if(live())status(s,L('网址已复制，可在浏览器中打开。','Link copied. Open it in your browser.'))
         }catch{
           if(!live())return;
           let field=body.querySelector('.scManualLink');
           if(!field){
             field=element('textarea','scManualLink');field.readOnly=true;field.value=link.href;
             field.setAttribute('aria-label',L('网址','Link'));copy.after(field)
           }
           field.focus();field.select();status(s,L('长按选中的网址即可复制。','Copy the selected link.'))
         }
       },'scSoft','link');
       body.append(copy);
     }
     if(window.webkit?.messageHandlers?.shwann)link.onclick=e=>{
       e.preventDefault();window.webkit.messageHandlers.shwann.postMessage({action:'open',url:row.url}).catch(()=>status(s,errorText(Error('source')),true))
     };
     body.append(link)
   }
   if(row.deleted){
     actions.append(button(L('恢复收藏','Restore'),()=>trash(s,[row.id],true),'scPrimary'),button(L('永久删除','Delete forever'),()=>erase(s,[row.id]),'scDanger'));
     return;
   }
   if(row.kind==='image'&&imageOf(row)&&window.ShwannSimilarity?.rank)body.append(button(L('找相似图片','Find similar images'),()=>execute(s,async()=>{
     status(s,L('正在本机比对缩略图…','Comparing local thumbnails…'));
     const candidates=[...s.rows.filter(i=>!i.deleted),...s.refs].filter(i=>i.kind==='image'&&imageOf(i));
     const results=await window.ShwannSimilarity.rank(row,candidates);
     if(!live())return;
     s.similar={title:row.title,rows:results};s.limit=48;s.batch=false;list(s)
   }),'scSoft','search'));
   if(row.kind==='image'&&(row.size||row.blob)&&bridge().canvas)body.append(button(L('送入画布','Open in canvas'),()=>execute(s,async()=>{
     const blob=row.external?(typeof row.blob==='function'?await row.blob():row.blob):await getBlob(s.user,row);
     if(!live())return;
     if(await bridge().canvas(blob,row.title)===true){if(live())close()}else throw Error('canvas')
   }),'scSoft','canvas'));
   const original=button(L('打开原项目','Open original'),async()=>{
     const ref=row.external?row:s.refs.find(a=>a.originId===row.originId);
     if(!ref||typeof ref.open!=='function'||!live())return;
     const account=s.user;close();
     try{await ref.open()}catch{
       if(owner()!==account)return;
       const a=await start();if(a&&valid(a)){list(a);status(a,errorText(Error('source')),true)}
     }
   },'scSoft');
   s.linkOriginal=()=>{
     original.hidden=!(row.external?typeof row.open==='function':row.originId&&s.refs.some(a=>a.originId===row.originId&&typeof a.open==='function'))
   };
   s.linkOriginal();
   if(row.external){
     actions.append(button(L('存入收藏','Save a copy'),()=>execute(s,async()=>{
       const blob=typeof row.blob==='function'?await row.blob():row.blob;
       if(!live())return;
       if(row.blob&&!(blob instanceof Blob))throw Error('attachment');
       const result=await add({...row,blob});
       await revealMine(s);status(s,result.duplicate&&!result.restored?L('已在收藏中','Already saved'):L('已加入收藏','Saved'))
     }),'scPrimary','star'));
     actions.append(original)
   }else{
     body.append(original);
     if(row.size)actions.append(button(L('另存文件','Save file'),()=>execute(s,async()=>{
       const file=await getBlob(s.user,row);if(!live())return;
       const type=mime(row.type),suffix=type.split('/')[1];
       const ext=type==='application/octet-stream'?'bin':({jpeg:'jpg',quicktime:'mov',mpeg:'mp3','x-wav':'wav'})[suffix]||suffix;
       if(await saveFile(file.slice(0,file.size,type),'Shwann-'+Date.now()+'.'+ext))status(s,L('已交给系统，请确认保存位置。','Check your system’s save destination.'))
     }),'scPrimary'));
     if(row.kind==='file'&&row.size)body.append(element('small','scInfo',L('通用附件另存为 .bin，内容不变。确认来源可信后可恢复原文件名。原名为 ','Other attachments are saved unchanged as .bin. Restore the original filename only if trusted. Original name ')+row.name));
     actions.append(button(L('移入回收站','Move to trash'),()=>trash(s,[row.id]),'scDanger'))
   }
 }
 function settings(s,selection=null){
   s.panel='settings';clearPreview(s);status(s);
   const items=selection||s.rows.filter(i=>!i.deleted);
   top(s,selection?L('导出所选','Export selection'):L('收藏管理','Manage collections'));
   const box=element('div','scInner');s.body.append(box);
   if(!selection){
     const picker=filePicker(s);
     box.append(element('h3','',L('导入素材','Add files')),button(L('从本机批量选择','Choose local files'),()=>picker.click(),'scSoft','add'),picker,element('small','scInfo',L('每个文件不超过 80 MB。重复文件会跳过。','Up to 80 MB per file. Exact duplicates are skipped.')))
   }
   const storage=items.reduce((a,b)=>a+(b.size||0),0);
   box.append(element('h3','',L('收藏备份','Collection backup')),element('div','scRef',L(items.length+' 项 · 附件 '+fmtSize(storage),items.length+' items · Files '+fmtSize(storage))));
   box.append(element('p','scNote',L('仅含万物收藏，不含工作台源文件或回收站。备份为明文，可能含私人笔记和链接，请妥善保管。单份限 32 MB。','Only collection items are backed up. Workspace originals and trash are excluded. Keep this unencrypted file private. Limit 32 MB per backup.')));
   for(const full of [true,false]){
     const b=button(full?L('导出含附件备份','Include files'):L('仅导出文字清单','Text only'),()=>execute(s,async()=>{
       if(await backup(s.user,items,full))status(s,L('已提交导出，请在系统中确认。','Export started. Confirm in your system.'))
     }),full?'scPrimary':'scSoft');
     b.disabled=!items.length;box.append(b)
   }
   if(!selection){
     const picker=input('file',L('选择收藏备份','Choose backup'));picker.accept='.json,application/json';picker.hidden=true;
     picker.onchange=()=>{
       const file=picker.files[0];picker.value='';if(!file)return;
       execute(s,async()=>{
         status(s,L('正在校验…','Checking backup…'));
         const {count,skipped}=await merge(s.user,file);
         await revealMine(s);status(s,L('已导入 '+count+' 项，跳过重复 '+skipped+' 项。','Imported '+count+', skipped '+skipped+' duplicates.'))
       })
     };
     box.append(element('h3','',L('合并收藏','Merge backups')),button(L('导入收藏备份','Import backup'),()=>picker.click(),'scSoft'),picker,element('small','scInfo',L('请选择 Shwann-Collection.json，重复内容不会覆盖本机记录。','Choose Shwann-Collection.json. Existing matches are kept.')))
   }
 }
 window.ShwannCollect=Object.freeze({open,show,edit,add,recent,close,back});
})();
