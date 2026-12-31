// Extra controls share the original editor's preview and export pipeline.
const photoTools=(()=>{
 let maxW=1,maxH=1;
 const n=id=>$(id),clamp=(k,lo,hi)=>Math.min(hi,Math.max(lo,Math.round(Number(n(k).value)||0)));
 function reset(){
  maxW=photo.width;maxH=photo.height;
  for(const [id,value] of Object.entries({cropX:0,cropY:0,cropW:maxW,cropH:maxH,light:100,contrast:100,filterMode:'natural'}))$(id).value=value;
  $('vFlip').checked=false;$('upscale').checked=false;
 }
 function region(){
  const x=clamp('cropX',0,maxW-1),y=clamp('cropY',0,maxH-1),w=clamp('cropW',1,maxW-x),h=clamp('cropH',1,maxH-y);
  return {x,y,w,h};
 }
 function draw(){
  if(!photo)return;
  const {x,y,w,h}=region(),cap=Number($('pixels').value);
  const scale=Math.min($('upscale').checked?2:1,cap/Math.max(w,h));
  const dw=Math.max(1,Math.round(w*scale)),dh=Math.max(1,Math.round(h*scale));
  const c=$('preview'),swap=rotation%180!==0;
  c.width=swap?dh:dw;c.height=swap?dw:dh;c.hidden=false;
  const g=c.getContext('2d');
  if($('format').value==='JPEG'){g.fillStyle='white';g.fillRect(0,0,c.width,c.height)}
  g.translate(c.width/2,c.height/2);g.scale(flipped?-1:1,$('vFlip').checked?-1:1);g.rotate(rotation*Math.PI/180);
  g.imageSmoothingQuality='high';g.drawImage(photo,x,y,w,h,-dw/2,-dh/2,dw,dh);
  const light=Number($('light').value)/100,contrast=Number($('contrast').value)/100,mode=$('filterMode').value;
  if(mode!=='natural'||light!==1||contrast!==1){
   const image=g.getImageData(0,0,c.width,c.height),data=image.data;
   const [r,b,z]=data;
   for(let i=0;i<data.length;i+=4){
    if(mode==='knockout'&&Math.abs(data[i]-r)+Math.abs(data[i+1]-b)+Math.abs(data[i+2]-z)<65)data[i+3]=0;
    const y=.299*data[i]+.587*data[i+1]+.114*data[i+2];
    for(let j=0;j<3;j++){
     const v=mode==='gray'?y:mode==='pop'?y+(data[i+j]-y)*1.25:data[i+j];
     data[i+j]=((v-128)*contrast+128)*light;
    }
   }
   g.putImageData(image,0,0);
  }
  $('meta').textContent=c.width+' × '+c.height+' px';
 }
 function setup(){
  for(const id of ['cropX','cropY','cropW','cropH','light','contrast','filterMode','vFlip','upscale']){
   $(id).onchange=()=>{if($('filterMode').value==='knockout')$('format').value='PNG';draw()};
  }
  $('resetPhoto').onclick=()=>{if(photo){rotation=0;flipped=false;reset();draw()}};
 }
 return {draw,reset,setup};
})();
photoTools.setup();
function paint(){photoTools.draw()}
async function loadPhoto(file){
 const img=new Image(),url=URL.createObjectURL(file);
 try{
  img.src=url;await img.decode();photo=img;
  photoTools.reset();rotation=0;flipped=false;paint()
 }finally{URL.revokeObjectURL(url)}
}
$('source').onchange=guard(async e=>{
 const f=e.target.files[0];e.target.value='';
 if(f)await loadPhoto(f)
});
$('pixels').onchange=$('format').onchange=paint;
$('quality').oninput=e=>$('qval').textContent=e.target.value+'%';
$('rotate').onclick=()=>{rotation=(rotation+90)%360;paint()};$('flip').onclick=()=>{flipped=!flipped;paint()};
async function output(keep){
  if(!photo)return note(t('pick'));
  const fmt=$('format').value.toLowerCase(),mime='image/'+fmt,blob=await new Promise(resolve=>$('preview').toBlob(resolve,mime,Number($('quality').value)/100));
  if(!blob||blob.type!==mime)throw Error(t('unsupported'));
  window.shwannLog?.('edit');
  const name='Shwann-'+Date.now()+'.'+(fmt==='jpeg'?'jpg':fmt);
  if(keep){await storeFile(blob,name);note(t('done'))}else await exportFile(blob,name);
}
$('export').onclick=guard(()=>output(false));$('keep').onclick=guard(()=>output(true));
function database(){return new Promise((resolve,reject)=>{const r=indexedDB.open('shwann-mobile',1);r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id',autoIncrement:true});r.onsuccess=()=>resolve(r.result);r.onerror=reject})}
async function db(method,...args){
 const vault=typeof Pocket!=='undefined'&&Pocket.user;
 const guest=typeof nativeGuestFiles==='function'?nativeGuestFiles:browserDB;
 const result=await (vault?Pocket.files(method,...args):guest(method,...args));
 if(method==='add'||method==='delete')window.shwannLog?.(method==='add'?'save':'delete');
 return result;
}
async function browserDB(method,...args){
 const d=await database();
 const run=params=>new Promise((resolve,reject)=>{
  const tx=d.transaction('files',method==='getAll'?'readonly':'readwrite');
  const request=tx.objectStore('files')[method](...params);
  tx.oncomplete=()=>resolve(request.result);tx.onabort=()=>reject(tx.error||Error('storage'))
 });
 try{
  try{
   const rows=await run(args);
   if(method==='getAll')for(const row of rows){
    if(row.buffer247 instanceof ArrayBuffer){
     row.blob=new Blob([row.buffer247],{type:row.type});delete row.buffer247
    }
   }
   return rows
  }catch(e){
   const row=args[0];
   if(!['add','put'].includes(method)||!(row?.blob instanceof Blob)||!['UnknownError','DataCloneError','NotSupportedError'].includes(e.name))throw e;
   const {blob,...rest}=row;
   return await run([{...rest,type:blob.type,buffer247:await blob.arrayBuffer()}])
  }
 }finally{d.close()}
}
async function storeFile(file,name){if(file.size>80*1024**2)throw Error();return db('add',{name,blob:file,fav:false,savedAt:Date.now()})}
$('add').onclick=$('add2').onclick=()=>$('files').click();
const libraryText=(zh,eng)=>en?eng:zh;
let importing=false;
window.addEventListener('hashchange',()=>{
 const report=$('importReport');
 if(report&&location.hash!=='#library')report.hidden=true
});
$('files').onchange=guard(async e=>{
 const field=e.target,files=Array.from(field.files),entry=location.hash,owner=Pocket.user;
 field.value='';
 if(!files.length||importing)return;
 let count=0,large=0,invalid=0,failed=0;
 importing=field.disabled=true;
 try{
  for(const [i,f] of files.entries()){
   if(Pocket.user!==owner)return;
   if(!f.size||!/^(image|audio|video)\//.test(f.type)){invalid++;continue}
   if(f.size>80*1024**2){large++;continue}
   if(files.length>1)note(libraryText('正在导入 ','Importing ')+(i+1)+' / '+files.length);
   try{await storeFile(f,f.name);count++}
   catch(err){
    failed++;
    if(err.name==='QuotaExceededError'){failed+=files.length-i-1;break}
   }
  }
 }finally{importing=field.disabled=false}
 if(Pocket.user!==owner)return;
 const notes=[libraryText('已导入 ','Imported ')+count+' / '+files.length];
 if(large)notes.push(libraryText('超过 80 MB','Over 80 MB')+' × '+large);
 if(invalid)notes.push(libraryText('空文件或格式不支持','Empty or unsupported')+' × '+invalid);
 if(failed)notes.push(libraryText('未能保存，请检查可用空间','Check available storage')+' × '+failed);
 const message=notes.join(' · ');
 if(!count||location.hash!==entry){note(message);return}
 window.shwannDesk.clearFilters();
 let report=$('importReport');
 if(!report){
  report=node('div',null,$('library'));report.id='importReport';report.setAttribute('role','status');
  $('library').firstElementChild.after(report)
 }
 report.replaceChildren();report.hidden=false;
 node('span',message,report);
 const dismiss=node('button','×',report);
 dismiss.setAttribute('aria-label',libraryText('关闭导入结果','Dismiss import summary'));
 dismiss.onclick=()=>{report.hidden=true};
 $('toast').hidden=true;
 if(location.hash!=='#library')location.hash='library';else go('library')
});
function preview(item,host,small=false){
 const type=item.blob.type.split('/')[0];
 if(small&&type==='audio'){node('i','♫',host);return}
 const player=node(type==='image'?'img':type,null,host);
 if(type==='image'){player.alt=small?'':item.name;player.decoding='async';if(small)player.loading='lazy'}
 else{player.controls=!small;player.playsInline=true;player.preload='metadata'}
 if(small&&previewObserver){previewFiles.set(player,item.blob);previewObserver.observe(player)}
 else{
  const url=URL.createObjectURL(item.blob);player.src=url;
  if(small)urls.push(url);else currentFile=url
 }
}
// Bound the number of open media resources while scrolling through a large library.
const previewFiles=new WeakMap();
const previewObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const {target, isIntersecting} of entries){
  if(!target.isConnected)continue;
  const old=target.getAttribute('src');
  if(isIntersecting&&!old){
   const url=URL.createObjectURL(previewFiles.get(target));
   urls.push(url);target.src=url
  }else if(!isIntersecting&&old){
   target.removeAttribute('src');if(target.tagName==='VIDEO')target.load();
   URL.revokeObjectURL(old);const i=urls.indexOf(old);if(i>=0)urls.splice(i,1)
  }
 }
},{rootMargin:'300px'}):null;
async function openFile(item){
 const owner=Pocket.user;
 const blob=await Pocket.blob(item);
 if(owner!==Pocket.user)return;
 const c=modal(),box=node('div',null,c);box.className='mediaSheet';
 node('h2',item.name,box);preview({...item,blob},box);
 const type=blob.type.split('/')[0],tool=type==='image'?'edit':type==='video'?'clip':'audio';
 const size=blob.size<1048576?Math.ceil(blob.size/1024)+' KB':(blob.size/1048576).toFixed(2)+' MB';
 node('p',size+' · '+blob.type,box);
 const edit=node('button',window.shwannDesk.label(tool),box);edit.className='primary editMedia';
 edit.onclick=guard(async()=>{
  if(edit.disabled||Pocket.user!==owner)return;
  edit.disabled=true;
  try{
   if(tool==='edit')await loadPhoto(blob);
   if(!box.isConnected||!$('detail').open||owner!==Pocket.user)return;
   $('detail').close();
   window.shwannDesk.editItem(tool,blob,item.name)
  }finally{edit.disabled=false}
 });
 const actions=node('div',null,box);actions.className='mediaActions';
 if(window.ShwannCollect){
  const keep=node('button',libraryText('加入万物收藏','Add to collection'),actions);
  keep.type='button';keep.onclick=()=>{if(owner===Pocket.user)window.ShwannCollect.edit({kind:type,title:item.name,name:item.name,blob,source:libraryText('素材库','Media library')})}
 }
 button(item.fav?'unfav':'favorite',async()=>{
  await db('put',{...item,fav:!item.fav});
  $('detail').close();if(tab==='library')render();else if(window.shwannDesk.current==='album')window.shwannDesk.route('album')
 },actions);
 button('down',()=>exportFile(blob,item.name),actions);
 button('delete',async()=>{
  if(!confirm(t('confirm')))return;
  await db('delete',item.id);$('detail').close();
  if(tab==='library')render();else if(window.shwannDesk.current==='album')window.shwannDesk.route('album')
 },actions).className='removeMedia'
}
let gen=0;
const render=guard(async()=>{
 const n=++gen,list=(await db('getAll')).reverse();
 if(n!==gen||tab!=='library')return;
 window.shwannDesk.showLibrary(list)
});
$('query').oninput=()=>window.shwannDesk.filterLibrary();
$('fav').onclick=()=>{star=!star;window.shwannDesk.filterLibrary()};
