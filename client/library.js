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
$('source').onchange=guard(async e=>{const f=e.target.files[0];if(!f)return;const img=new Image(),url=URL.createObjectURL(f);try{img.src=url;await img.decode();photo=img;photoTools.reset();rotation=0;flipped=false;paint()}finally{URL.revokeObjectURL(url);e.target.value=''}});
$('pixels').onchange=$('format').onchange=paint;
$('quality').oninput=e=>$('qval').textContent=e.target.value+'%';
$('rotate').onclick=()=>{rotation=(rotation+90)%360;paint()};$('flip').onclick=()=>{flipped=!flipped;paint()};
async function exportFile(blob,name){
    const f=new File([blob],name,{type:blob.type});
    if(navigator.canShare?.({files:[f]})&&navigator.maxTouchPoints>0){try{await navigator.share({files:[f]})}catch(e){if(e.name==='AbortError')return;return downloadBlob(blob,name)}return}
    const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),45000);
}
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
 const result=await (vault?Pocket.files(method,...args):guestFiles(method,...args));
 if(method==='add'||method==='delete')window.shwannLog?.(method==='add'?'save':'delete');
 return result;
}
async function guestFiles(method,...args){
 const d=await database();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('files',method==='getAll'?'readonly':'readwrite'),r=tx.objectStore('files')[method](...args);tx.oncomplete=()=>resolve(r.result);tx.onabort=tx.onerror=reject})}finally{d.close()}
}
async function storeFile(file,name){if(file.size>80*1024**2)throw Error();return db('add',{name,blob:file,fav:false})}
$('add').onclick=$('add2').onclick=()=>$('files').click();
$('files').onchange=guard(async e=>{
 const files=[...e.target.files];e.target.value='';let count=0;
 for(const f of files){if(f.size<=80*1024**2 && /^(image|audio|video)\//.test(f.type)){await storeFile(f,f.name);count++}}
 if(location.hash!=='#library')location.hash='library';else go('library');note(t('done')+' '+count+'/'+files.length+(count!==files.length?' · '+t('tooBig'):''));
});
function preview(item,host,small=false){
 let type=item.blob.type.split('/')[0];if(small&&type==='audio'){node('i','♫',host);return}
 const el=node(type==='image'?'img':type,null,host),url=URL.createObjectURL(item.blob);el.src=url;if(type==='video'||type==='audio'){el.controls=!small;el.playsInline=true;el.preload='metadata'}
 if(small)urls.push(url);else currentFile=url;
}
async function openFile(item){
 if(item.vault)item.blob=await Pocket.blob(item);
 const c=modal();node('h2',item.name,c);preview(item,c);node('p',(item.blob.size/1048576).toFixed(2)+' MB',c);
 button(item.fav?'unfav':'favorite',async()=>{item.fav=!item.fav;await db('put',item);$('detail').close();if(tab==='library')render();else if(window.shwannDesk?.current==='album')window.shwannDesk.route('album')},c);
 button('down',()=>exportFile(item.blob,item.name),c);
 button('delete',async()=>{if(confirm(t('confirm'))){await db('delete',item.id);$('detail').close();if(tab==='library')render();else if(window.shwannDesk?.current==='album')window.shwannDesk.route('album')}},c);
}
let gen=0;
const render=guard(async()=>{
 const n=++gen,list=(await db('getAll')).reverse().filter(f=>(!star||f.fav)&&f.name.toLowerCase().includes($('query').value.toLowerCase()));
 if(n!==gen||tab!=='library')return;
 urls.forEach(u=>URL.revokeObjectURL(u));urls=[];$('grid').replaceChildren();if(!list.length)node('p',t('none'),$('grid'));
 list.forEach(item=>{const b=node('button',null,$('grid'));if(item.vault)node('i',item.type.startsWith('audio/')?'♫':item.type.startsWith('image/')?'▧':'▷',b);else preview(item,b,true);node('span',(item.fav?'★ ':'')+item.name,b);b.onclick=()=>openFile(item)});
});
$('query').oninput=render;$('fav').onclick=()=>{star=!star;$('fav').classList.toggle('on',star);render()};
