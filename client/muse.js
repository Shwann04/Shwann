// Shwann 2.4.7. This module lives inside the workspace closure in every client.
// Coordinates are fractions of the output, independent of CSS pixels and zoom.
const muse=(()=>{
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
 const num=(v,a,b,d)=>Number.isFinite(v)?clamp(v,a,b):d;
 const text=(v,n)=>typeof v==='string'?Array.from(v).slice(0,n).join(''):'';
 const key=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
 const ratios={'16:9':[1920,1080],'4:5':[1200,1500],'1:1':[1440,1440],'9:16':[1080,1920]};
 const tones=['#fff8ed','#fff098','#ffb6c4','#abe6e3','#20223b'];
 const sceneNames=()=>[L('海边列车','Last train'),L('山间明月','Moonrise'),L('雨夜街灯','City rain')];
 const quotes=()=>[L('再慢一点，就能赶上落日。','Slow down and catch the sunset.'),L('有一盏灯，记得我回家的路。','One light knows my way home.'),L('雨停以前，借我半边晴天。','Share your sky until the rain stops.'),L('世界很大，今晚只走到这里。','This is far enough for tonight.')];
 const moods=()=>[L('温暖胶片','Warm film'),L('清冷月光','Moonlight'),L('霓虹夜色','Neon nights')];
 const scenes=new Map(),media=new Map(),photos=new Map();
 const list=()=>[L('影视空间','Cinema'),L('沉浸书房','Reading'),L('灵感画布','Canvas'),L('记忆星球','Memories'),L('AI 伙伴','Companion')];
 const paths={
  art:'M3 4h18v16H3z M4 16l5-5 4 4 3-3 5 5 M15 8h.01',
  eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',film:'M3 4h18v16H3z M7 4v16m10 0V4M3 9h4m10 0h4M3 15h4m10 0h4',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  canvas:'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6M8 8h8v8H8z',
  star:'M17 11a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM4 11c-9 9 5 6 12 2 7-4 8-9 0-6M19 19v3m-1.5-1.5h3',
  ai:'M10 4l2.5 6.5L19 13l-6.5 2.5L10 22l-2.5-6.5L1 13l6.5-2.5ZM19 2v6m-3-3h6',
  add:'M12 4v16M4 12h16',type:'M4 7V4h16v3M12 4v16m-4 0h8',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',undo:'m8 4-6 6 6 6M2 10h12q7 0 7 7v2',
  redo:'m16 4 6 6-6 6m6-6H10q-7 0-7 7v2',stack:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  pin:'M5 3h14v18l-7-4-7 4z',trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-8 4v7m4-7v7',
  play:'M6 3v18l15-9Z',pause:'M8 4v16m8-16v16',arrow:'M5 12h14m-6-6 6 6-6 6',swap:'M3 7h17l-4-4m5 14H4l4 4'
 };
 const ico=k=>symbol(paths[k]);
 const btn=(id,label,k='',cls='')=>'<button type="button" class="muBtn '+cls+'" data-mu="'+id+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+(k?ico(k):'')+(cls.includes('glyph')?'':'<span>'+esc(label)+'</span>')+'</button>';
 const find=id=>ui.querySelector('[data-mu="'+id+'"]');
 const layer=(kind,more={})=>({id:key(),kind,x:.5,y:.47,w:.46,h:.38,angle:0,locked:false,hidden:false,...more});
 const word=(s,by='')=>layer('text',{text:text(s,120),by:text(by,50),x:.5,y:.74,w:.86,size:.077,color:tones[0],font:0,align:'left'});
 function blank(scene=0){
  return {id:key(),title:sceneNames()[scene],time:Date.now(),ratio:'16:9',scene,shade:.57,layers:[word(quotes()[scene],L('一帧一句','FRAME NOTES'))]}
 }
 let board,projects=[],taste=0,pace=1,selected='',undo=[],redo=[],epoch=0,leaving=null,dirty=false,played=false;
 const current=()=>board.layers.find(l=>l.id===selected);
 const clone=d=>({...d,layers:d.layers.map(l=>({...l}))});
 const mine=()=>loaded&&scope()===lastScope;
 function clean(b){
  if(!b||typeof b.title!=='string'||!Array.isArray(b.layers)||b.layers.length>18||!Object.hasOwn(ratios,b.ratio))throw Error('board');
  const out={...blank(),title:text(b.title,36),ratio:b.ratio,scene:Math.round(num(b.scene,0,2,0)),shade:num(b.shade,0,.9,.57),time:num(b.time,1,Date.now()+86400000,Date.now())};
  if(typeof b.id==='string'&&/^[\w-]{4,48}$/.test(b.id))out.id=b.id;
  const ids=new Set();
  out.layers=b.layers.map(l=>{
   if(!['text','image','video'].includes(l?.kind))throw Error('kind');
   const t=l.kind==='text',o=t?word(l.text,l.by):layer(l.kind);
   if(typeof l.id==='string'&&/^[\w-]{4,48}$/.test(l.id)&&!ids.has(l.id))o.id=l.id;
   ids.add(o.id);
   for(const a of ['x','y','w','h'])o[a]=num(l[a],a==='w'||a==='h'?.06:0,a==='w'||a==='h'?2:1,o[a]);
   o.angle=num(l.angle,-180,180,0);o.locked=!!l.locked;o.hidden=!!l.hidden;
   if(t){
    o.size=num(l.size,.025,.17,.077);o.color=tones.includes(l.color)?l.color:tones[0];o.font=l.font===1?1:0;
    o.align=['left','center','right'].includes(l.align)?l.align:'left'
   }else{
    if(typeof l.src!=='string'||l.src.length>5500000||!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(l.src))throw Error('image');
    o.src=l.src;o.fill=!!l.fill;o.name=text(l.name,46);o.at=num(l.at,0,1e6,0)
   }
   return o
  });
  return out
 }
 function clearMedia(){
  for(const v of media.values()){v.pause();URL.revokeObjectURL(v.src);v.removeAttribute('src');v.load()}
  photos.clear();media.clear()
 }
 function reset(data){
  leave();clearMedia();epoch++;projects=[];board=blank();undo=[];redo=[];dirty=false;
  taste=Math.round(num(data?.taste,0,2,0));pace=num(data?.pace,.6,1.6,1);
  if(data?.draft)try{board=clean(data.draft);dirty=true}catch{}
  if(Array.isArray(data?.projects))for(const p of data.projects.slice(0,60))try{projects.push(clean(p))}catch{}
  if(projects.some(p=>p.id===board.id&&p.time===board.time))dirty=false;
  selected=board.layers.at(-1)?.id||''
 }
 function merge(data){
  if(!data)return 0;
  if(!Array.isArray(data.projects)||data.projects.length>60)throw Error('projects');
  const add=data.projects.map(clean);
  if(data.draft)add.push(clean(data.draft));
  const before=projects.length;
  if(!projects.length&&!dirty&&data.taste!==undefined){
   taste=Math.round(num(data.taste,0,2,0));pace=num(data.pace,.6,1.6,1)
  }
  for(const p of add){
   if([board,...projects].some(q=>q.id===p.id&&q.time===p.time))continue;
   if(projects.some(q=>q.id===p.id)||board.id===p.id)p.id=key();
   if(projects.length>=60)throw Error('limit');
   projects.push(p)
  }
  return projects.length-before
 }
 const snapshot=()=>({draft:clone(board),projects:projects.map(clone),taste,pace});
 const queue=()=>{dirty=true;board.time=Date.now();dirtyBase=true;later()};
 function remember(){
  undo.push({b:clone(board),selected});if(undo.length>26)undo.shift();redo=[];
 }
 function commit(){queue();refresh()}
 function travel(from,to){
  if(!from.length)return;for(const v of media.values())v.pause();played=false;to.push({b:clone(board),selected});const next=from.pop();board=next.b;selected=next.selected;commit()
 }
 function add(l){
  if(board.layers.length>=18){notify(L('每张画布最多 18 层','Up to 18 layers'));return false}
  remember();board.layers.push(l);selected=l.id;commit();return true
 }
 function leave(){
  if(leaving){const fn=leaving;leaving=null;fn()}
  for(const v of media.values())v.pause();
  played=false
 }
 // Scene art is drawn locally at export resolution, also on the first offline launch.
 function scene(id){
  if(scenes.has(id))return scenes.get(id);
  const c=document.createElement('canvas');c.width=1920;c.height=1080;
  const g=c.getContext('2d');g.scale(2,2);let seed=76;
  const r=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  const rect=(x,y,w,h,f)=>{g.fillStyle=f;g.fillRect(x,y,w,h)};
  function dot(x,y,s,f){g.fillStyle=f;g.beginPath();g.arc(x,y,s,0,Math.PI*2);g.fill()}
  function line(s,f,w=1){g.strokeStyle=f;g.lineWidth=w;g.stroke(new Path2D(s))}
  function path(s,f){g.fillStyle=f;g.fill(new Path2D(s))}
  function glow(x,y,s,col){const a=g.createRadialGradient(x,y,0,x,y,s);a.addColorStop(0,col);a.addColorStop(1,col.slice(0,7)+'00');dot(x,y,s,a)}
  function grad(y,h,cols){const a=g.createLinearGradient(0,y,0,y+h);cols.forEach((x,i)=>a.addColorStop(i/(cols.length-1),x));return a}
  rect(0,0,960,540,grad(0,540,[['#5b629d','#df8c98','#ffbb77','#ffe69d','#b3687e'],['#131a43','#445b92','#a3d8dd','#284778'],['#121334','#594285','#c46597','#ffb082']][id]));
  function hill(y,h,a,col){
   g.beginPath();g.moveTo(0,540);
   for(let x=0;x<1000;x+=9)g.lineTo(x,y+Math.sin(x/86+a)*h+Math.cos(x/31+a)*h*.23+r()*6);
   g.lineTo(970,540);g.fillStyle=col;g.fill()
  }
  if(id===0){
   glow(653,217,210,'#ffe298');dot(653,217,55,'#fff2bd');
   for(let j=0;j<14;j++){const x=r()*1050,y=56+r()*172;path('M'+x+' '+y+'l-180 15 84 -11 30 1Z','#ffddaa66')}
   hill(249,40,2,'#b2707f');hill(281,28,.5,'#885872');
   rect(0,299,960,244,grad(299,244,['#fec189','#c38491','#515481']));
   for(let i=0;i<600;i++){const d=r()*236;rect(i%3?r()*960:639+(r()-.5)*(120+d),299+d,3+r()*50,1+r()*2,i%3?'#78476761':'#fff29bab')}
   g.save();g.translate(-80,293);g.rotate(-.033);
   for(let x=24;x<1100;x+=126)path('M'+x+' 57h30l-6 9v170h-18V66Z','#282342');
   rect(0,49,1100,9,'#232039');
   for(let x=0;x<780;x+=151){
    rect(x,0,149,46,'#242139');rect(x,4,148,2,'#dd856f');rect(x,29,148,2,'#dc7257');
    for(let j=6;j<140;j+=20){rect(x+j,10,15,14,r()>.2?'#ffdb99':'#b78777');rect(x+j,13,15,1,'#41314b')}
    rect(x+34,-5,65,5,'#30283e')
   }
   path('M900 0l13 6 9 29 -4 11H894V0Z','#242139');path('M903 11h10l4 15h-14Z','#ffc188');dot(918,34,3,'#fff4be');
   for(let x=95;x<1150;x+=260){rect(x,-80,4,132,'#34283e');rect(x-18,-61,41,3,'#34283e');line('M'+x+' -60q130 37 260 0','#34283e',1.7)}
   rect(0,-33,1100,2,'#34283e');line('M332 0l-28 -21 21 -12h26M683 0l-26 -21 22 -12h26','#302039',2);g.restore();
   line('M430 144q10-5 16 4 4-11 17-10M477 120q8-1 12 4 1-6 12-8M490 162q7-2 11 3 1-6 8-7','#403248',2);
   for(let i=0;i<170;i++){const x=r()*960;dot(x,548-Math.abs(x-474)*.28+r()*40,20+r()*37,'#202038')}
  }else if(id===1){
   for(let i=0;i<220;i++)dot(r()*960,r()*290,.3+r()*1.4,'#dce9feaa');
   glow(628,151,162,'#bceafe88');dot(628,151,47,'#fff7de');
   path('M0 267L206 155 282 197 333 152 507 269 575 229 643 257 824 142 960 215V540H0Z','#697dae');
   path('M263 208 333 152 405 201 355 179 367 198 339 175 334 193 326 170ZM730 201 824 142 887 176 826 155 794 191 810 161Z','#e2ebf6');
   hill(262,39,1,'#405e88');hill(318,35,2,'#224065');
   const tree=(x,y,s,col)=>{g.save();g.translate(x,y);g.scale(s,s);path('M-2 0v-17l-25 3 12-12-9 2 14-17-11 3 14-17-9 3 12-18-7 3 11-34 11 34-7-4 12 20-9-4 15 18-10-4 13 17-10-2 14 13-27-4V0Z',col);g.restore()};
   for(let i=0;i<250;i++){const x=r()*960;tree(x,374-Math.abs(x-540)*.16+r()*24,.16+r()*.51,'#193752')}
   rect(558,330,93,65,'#223349');path('M540 331l39-40h56l35 40Z','#111e33');
   for(let i=0;i<5;i++)rect(564+17*i,341,13,16,'#ffbe75');glow(600,351,84,'#ffab605c');
   for(let i=0;i<210;i++){const x=r()*960;tree(x,480+r()*90,.48+Math.abs(x-590)/470*r()*2.6,'#12273c')}
   hill(471,24,1,'#12273c')
  }else{
   glow(533,324,195,'#ff9a69');
   for(let j=0;j<3;j++)for(let x=-10;x<960;){
    const w=26+r()*60,h=48+Math.abs(x-480)*(.18+j*.16)+r()*107,y=355+j*15-h;
    if(Math.abs(x-485)>j*69){
     rect(x,y,w+1,h,['#674f86','#392f64','#212440'][j]);
     for(let a=6;a<w-7;a+=12)for(let z=9;z<h-9;z+=16)if(r()<.29)rect(x+a,y+z,6,7,r()<.55?'#ffbb9499':'#91b5fc70');
     if(j===2&&r()>.22){rect(x+7,y+13,11,68,r()>.5?'#ef6192':'#7bc3f3');rect(x+11,y+17,2,48,'#ffeefb')}
    }x+=w
   }
   rect(0,380,960,160,'#282642');path('M97 540 480 352 540 352 823 540Z','#715584');
   for(let i=0;i<260;i++)rect(r()*960,381+r()*160,3+r()*47,1+r()*4,r()<.5?'#f99b9e80':'#8ecbff91');
   line('M0 40Q500 206 960 26M0 10Q480 191 960 135M590 383V202q0-25-24-25h-51','#181936',5);
   rect(510,174,46,7,'#fff2ac');glow(531,181,90,'#ffcc7e');
   path('M668 394l4-82h20l5 82h-9l-8-29-5 29Z','#141730');dot(680,303,12,'#13162b');
   path('M618 301q61-66 124 0Z','#ff785e');glow(680,287,47,'#ffae6b4c');
   for(let i=0;i<360;i++)line('M'+r()*960+' '+r()*480+'l-4 14','#c4e6ff47',.9)
  }
  scenes.set(id,c);return c
 }


 // Draw the same raster for the editor, saved thumbnails and downloadable PNGs.
 function cover(g,source,x,y,w,h){
  const W=source.videoWidth||source.naturalWidth||source.width,H=source.videoHeight||source.naturalHeight||source.height;
  if(!W||!H)return;
  const k=Math.max(w/W,h/H),a=w/k,b=h/k;
  g.drawImage(source,(W-a)/2,(H-b)/2,a,b,x,y,w,h)
 }
 function image(src){
  if(photos.has(src))return photos.get(src);
  const i=new Image();i.src=src;i.onload=()=>{if(view==='canvas')paint()};
  if(photos.size>25)photos.delete(photos.keys().next().value);
  photos.set(src,i);return i
 }
 function paintText(g,l,W,H){
  let fs=Math.max(9,Math.min(W,H)*l.size),lines=[];
  const w=W*l.w;
  for(let step=0;step<16;step++){
   g.font='600 '+fs+'px '+(l.font?'system-ui,sans-serif':'"Songti SC",STSong,SimSun,serif');
   lines=[''];
   for(const ch of l.text){
    const i=lines.length-1;
    if(ch==='\n')lines.push('');
    else if(lines[i]&&g.measureText(lines[i]+ch).width>w)lines.push(ch);
    else lines[i]+=ch
   }
   if(lines.length*fs*1.38<.75*H||fs<8)break;
   fs*=.88
  }
  const h=fs*(lines.length*1.38+(l.by?.98:0));
  const x=(l.align==='left'?-.5:l.align==='right'?.5:0)*w;
  g.fillStyle=l.color;g.textAlign=l.align;g.textBaseline='middle';g.shadowColor='#0d15317a';g.shadowBlur=fs*.22;g.shadowOffsetY=fs*.04;
  lines.forEach((s,i)=>g.fillText(s,x,-h/2+fs*(.69+i*1.38),w));
  if(l.by){g.font='500 '+fs*.53+'px system-ui,sans-serif';g.fillText('—  '+l.by,x,h/2-fs*.32,w)}
  g.shadowBlur=0;g.shadowOffsetY=0;return h
 }
 let hit=[],raf=0;
 function draw(c,b,edit=false,small=false){
  const W=c.width,H=c.height,g=c.getContext('2d');
  cover(g,scene(b.scene),0,0,W,H);
  if(edit)hit=[];
  const layers=[...b.layers.filter(l=>l.fill),null,...b.layers.filter(l=>!l.fill)];
  for(const l of layers){
   if(!l){
    const f=g.createLinearGradient(0,H*.26,0,H);f.addColorStop(0,'#070d2200');f.addColorStop(1,'rgba(8,14,38,'+b.shade+')');g.fillStyle=f;g.fillRect(0,0,W,H);continue
   }
   if(l.hidden)continue;
   g.save();
   const x=W*l.x,y=H*l.y,a=l.angle*Math.PI/180,w=W*l.w;
   let h=H*l.h;
   g.translate(x,y);g.rotate(a);
   if(l.kind==='text')h=paintText(g,l,W,H);
   else{
    const v=media.get(l.id),img=(!small&&v&&v.readyState>=2)?v:image(l.src);
    if(img.videoWidth||img.naturalWidth){
     if(l.fill)cover(g,img,-w/2,-h/2,w,h);else g.drawImage(img,-w/2,-h/2,w,h)
    }
   }
   if(edit){
    hit.push({x,y,w,h,a,l});
    if(selected===l.id&&!l.locked&&!l.fill){
     const d=W/Math.max(c.clientWidth,220);
     g.strokeStyle='#ffffffcb';g.lineWidth=d;g.setLineDash([5*d,4*d]);g.strokeRect(-w/2,-h/2,w,h);
     g.fillStyle='#fff';g.beginPath();g.arc(w/2,h/2,d*5.5,0,7);g.fill()
    }
   }
   g.restore()
  }
 }
 function paint(){
  const c=$('muStage');if(!c||view!=='canvas')return;
  draw(c,board,true);
  if(played&&!raf)raf=requestAnimationFrame(()=>{raf=0;if(played)paint()})
 }
 async function loadedImages(b){
  await Promise.all(b.layers.filter(l=>!l.hidden&&l.src).map(l=>image(l.src).decode()))
 }
 function aspect(b,r){
  const [w,h]=ratios[r];const a=ratios[b.ratio];const shift=(w/h)/(a[0]/a[1]);
  for(const l of b.layers)if(l.src&&!l.fill)l.h=clamp(l.h*shift,.06,2);
  b.ratio=r
 }
 function touch(c){
  let drag=null;const points=new Map();
  const pos=e=>{const box=c.getBoundingClientRect();return {x:(e.clientX-box.left)/box.width*c.width,y:(e.clientY-box.top)/box.height*c.height}};
  const dist=()=>{const [a,b]=[...points.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
  c.onpointerdown=e=>{
   if(e.button!==0)return;
   const p=pos(e);
   if(points.size>=2)return;
   if(drag&&points.size===1){points.set(e.pointerId,p);c.setPointerCapture(e.pointerId);drag.zoom=true;drag.d=dist()||1;drag.base={...drag.l};return}
   const slop=14*c.width/c.clientWidth;let corner=false;
   const box=[...hit].reverse().find(o=>{
    if(o.l.locked||o.l.fill)return false;
    const x=(p.x-o.x)*Math.cos(o.a)+(p.y-o.y)*Math.sin(o.a),y=-(p.x-o.x)*Math.sin(o.a)+(p.y-o.y)*Math.cos(o.a);
    corner=selected===o.l.id&&Math.hypot(x-o.w/2,y-o.h/2)<slop;
    return corner||(Math.abs(x)<=o.w/2+slop*.3&&Math.abs(y)<=o.h/2+slop*.3)
   });
   if(!box){for(const v of media.values())v.pause();played=false;selected='';refresh();return}
   const l=box.l;if(selected!==l.id){for(const v of media.values())v.pause();played=false}selected=l.id;drag={l,p,base:{...l},corner,d:Math.hypot(p.x-box.x,p.y-box.y)||1};
   points.set(e.pointerId,p);c.setPointerCapture(e.pointerId);refresh()
  };
  c.onpointermove=e=>{
   if(!drag||!points.has(e.pointerId))return;
   const p=pos(e);points.set(e.pointerId,p);const {l,base:b}=drag;
   if(!drag.moved){if(!drag.zoom&&Math.hypot(p.x-drag.p.x,p.y-drag.p.y)<2)return;remember();drag.moved=true}
   if(drag.zoom||drag.corner){
    const k=(drag.zoom?dist():Math.hypot(p.x-l.x*c.width,p.y-l.y*c.height))/drag.d;
    if(l.kind==='text')l.size=clamp(b.size*k,.025,.17);
    else scale(l,b,k)
   }else{
    const snap=v=>Math.abs(v-.5)<.012?.5:clamp(v,0,1);
    l.x=snap(b.x+(p.x-drag.p.x)/c.width);l.y=snap(b.y+(p.y-drag.p.y)/c.height)
   }
   paint()
  };
  c.onpointerup=c.onpointercancel=c.onlostpointercapture=e=>{
   if(!drag||!points.has(e.pointerId))return;
   points.clear();const changed=drag.moved;drag=null;if(changed)commit()
  }
 }
 function scale(l,b,k){
  k=clamp(k,Math.max(.06/b.w,.06/b.h),Math.min(2/b.w,2/b.h));l.w=b.w*k;l.h=b.h*k
 }
 function row(title,html){return '<div class="muGroup"><b>'+title+'</b><div class="muRow">'+html+'</div></div>'}
 function ratiosUI(){return Object.keys(ratios).map(k=>'<button data-ratio="'+k+'" aria-pressed="'+(board.ratio===k)+'">'+k+'</button>').join('')}
 function sceneUI(){
  const node=$('muScenes');node.replaceChildren();
  sceneNames().forEach((name,i)=>{
   const b=document.createElement('button');b.type='button';b.dataset.scene=i;
   const c=document.createElement('canvas');c.width=240;c.height=116;cover(c.getContext('2d'),scene(i),0,0,240,116);
   b.append(c,document.createTextNode(name));b.setAttribute('aria-pressed',String(board.scene===i&&!board.layers.some(l=>l.fill&&!l.hidden)));
   node.append(b)
  })
 }
 const label=l=>l.kind==='text'?(l.text||L('文字','Text')):l.name||L('图片','Image');
 function refresh(){
  if(!$('muStage')||view!=='canvas')return;
  const c=$('muStage'),[w,h]=ratios[board.ratio];
  if(w!==c.width||h!==c.height){c.width=w;c.height=h}
  c.style.aspectRatio=w+'/'+h;
  $('muDims').textContent=w+' × '+h;
  $('muName').value=board.title;
  $('muRatio').innerHTML=ratiosUI();
  sceneUI();
  const el=current(),t=el?.kind==='text',disabled=!el||el.locked;
  $('muLayers').innerHTML=[...board.layers].reverse().map(l=>'<button data-layer="'+l.id+'" aria-pressed="'+(l===el)+'">'+ico(l.kind==='text'?'type':l.kind==='video'?'film':'art')+'<span>'+esc(clip(label(l),17))+'</span>'+(l.locked?' ◈':'')+(l.hidden?' ◌':'')+'</button>').join('')||L('添加文字或照片来开始','Add text or an image');
  const range=(id,name,value,min,max,step=1)=>'<label class="muSlide"><span>'+name+'</span><input type="range" data-range="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"></label>';
  const v=media.get(el?.id);
  $('muInspector').innerHTML=(el?
   '<div class="muRow muSmall">'+btn('lock',el.locked?L('解锁','Unlock'):L('锁定','Lock'))+btn('hide',el.hidden?L('显示','Show'):L('隐藏','Hide'))+btn('up',L('上移','Raise'))+btn('down',L('下移','Lower'))+btn('copy',L('复制','Copy'))+btn('remove',L('移除','Remove'),'trash','glyph')+'</div>'+
   (disabled?'<p>'+L('已锁定，解锁后编辑','Unlock this layer to edit')+'</p>':
    (t?'<textarea rows="2" maxlength="120" id="muWords" aria-label="'+L('画布文字','Caption')+'"></textarea><div class="muRow"><input id="muBy" maxlength="50" aria-label="'+L('署名','Credit')+'" placeholder="'+L('署名或来源','Credit')+'">'+btn('next',L('换一句','Shuffle'),'swap')+'</div>'+
     '<div class="muRow muPaint">'+tones.map((col,i)=>'<button data-color="'+i+'" aria-label="'+L('文字颜色 ','Text color ')+(i+1)+'" aria-pressed="'+(col===el.color)+'"></button>').join('')+btn('font',el.font?L('黑体','Sans'):L('宋体','Serif'))+btn('align',L(['左对齐','居中','右对齐'][['left','center','right'].indexOf(el.align)],el.align))+'</div>'+
     range('size',L('字号','Size'),el.size*100,2.5,17,.1)
    :'<div class="muRow">'+btn('fill',el.fill?L('恢复图层','As layer'):L('铺满背景','Fill frame'))+
    (v?btn('play',played?L('暂停','Pause'):L('预览','Play'),played?'pause':'play')+btn('auto',L('智能选帧','Best frame'))+btn('freeze',L('截取此帧','Capture frame')):'')+'</div>'+
    (v?range('seek',L('进度','Time'),v.currentTime,0,v.duration,.01):el.kind==='video'?'<small>'+L('视频以关键帧恢复。要继续播放，请重新导入原视频。','Video restored as a still. Reimport the clip to play.')+'</small>':'')+
    (!el.fill?range('scale',L('宽度','Width'),el.w*100,6,200):''))+
    (!el.fill?range('angle',L('旋转','Rotate'),el.angle,-180,180):'')):'<p>'+L('点选图层，再拖动或双指缩放。','Select a layer to move or pinch to scale.')+'</p>')+
    range('shade',L('暗部','Fade'),board.shade*100,0,90);
  for(const b of root.querySelectorAll('[data-color]'))b.style.setProperty('--tone',tones[+b.dataset.color]);
  if($('muWords')){$('muWords').value=el.text;$('muBy').value=el.by}
  for(const name of ['up','down','copy','remove'])if(find(name))find(name).disabled=disabled||((name==='up'||name==='down')&&el.fill);
  find('undo').disabled=!undo.length;find('redo').disabled=!redo.length;
  $('muStatus').textContent=stateText();paint()
 }
 function bindFields(){
  let initial=null;
  const input=e=>{
   const a=e.target,l=current(),prop=a.dataset.range;
   if(!a.matches('#muName,#muWords,#muBy,[data-range]'))return;
   if(initial?.field!==a){remember();initial={field:a,l:{...l}}}
   if(a.id==='muName')board.title=a.value;
   else if(a.id==='muWords'||a.id==='muBy'){
    l[a.id==='muBy'?'by':'text']=a.value;
    ui.querySelector('[data-layer="'+l.id+'"] span').textContent=clip(label(l),17)
   }else if(prop==='seek'){
    const v=media.get(l.id);if(v){v.pause();played=false;v.currentTime=+a.value}
   }else if(prop==='shade')board.shade=+a.value/100;
   else if(prop==='scale')scale(l,initial.l,+a.value/100/initial.l.w);
   else if(prop==='size')l.size=+a.value/100;
   else if(prop==='angle')l.angle=+a.value;
   find('undo').disabled=false;find('redo').disabled=true;queue();paint()
  };
  $('muEditor').oninput=input;
  $('muEditor').onchange=e=>{
   initial=null;
   if(e.target.dataset.range==='seek'){
    const l=current(),v=media.get(l?.id);
    if(v)saveFrame(l,v)
   }
  }
 }


 // Video data never enters a backup. Keep a JPEG of the user's selected frame.
 function capture(v){
  const c=document.createElement('canvas'),k=Math.min(1,1600/Math.max(v.videoWidth,v.videoHeight));
  c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);
  c.getContext('2d').drawImage(v,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.91)
 }
 function wait(v,event,ms=10000){
  return new Promise((ok,no)=>{
   const done=()=>finish(ok),bad=()=>finish(no),clock=setTimeout(bad,ms);
   function finish(cb){clearTimeout(clock);v.removeEventListener(event,done);v.removeEventListener('error',bad);cb()}
   v.addEventListener(event,done);v.addEventListener('error',bad)
  })
 }
 async function saveFrame(l,v){
  if(v.seeking)try{await wait(v,'seeked')}catch{return}
  if(!board.layers.includes(l)||!mine()||view!=='canvas')return;
  l.src=capture(v);l.at=v.currentTime;commit()
 }
 async function bestFrame(l,v){
  const id=epoch;v.pause();played=false;
  const sampler=document.createElement('canvas');sampler.width=96;sampler.height=54;
  const g=sampler.getContext('2d',{willReadFrequently:true});let best=-Infinity,at=0;
  try{
   for(let j=0;j<7;j++){
    if(id!==epoch||!mine()||current()!==l||view!=='canvas')return;
    $('muStatus').textContent=L('分析画面 ','Comparing frames ')+(j+1)+'/7';
    v.currentTime=v.duration*(j+.5)/7;await wait(v,'seeked');if(id!==epoch||view!=='canvas'||current()!==l)return;
    g.drawImage(v,0,0,96,54);const px=g.getImageData(0,0,96,54).data;
    let score=0;
    for(let i=4;i<px.length;i+=4){const y=px[i+1];score+=Math.min(48,Math.abs(y-px[i-3]))-(y<18||y>245?9:0)}
    if(score>best){best=score;at=v.currentTime}
   }
   if(current()!==l||id!==epoch||view!=='canvas'||!mine())return;
   remember();v.currentTime=at;await saveFrame(l,v);notify(L('已选出较清晰的一帧','A clearer frame selected'))
  }catch{notify(L('请手动选择画面','Choose a frame manually'))}
 }
 async function putMedia(src,name,v=null,base=false){
  const id=epoch;
  const img=image(src);await img.decode();
  if(!mine()||epoch!==id||view!=='canvas')throw Error('changed');
  const [w,h]=ratios[board.ratio];
  const k=Math.min(.68,.73*h*img.width/(img.height*w));
  const item=layer(v?'video':'image',{src,name:text(name,46),w:base?1:k,h:base?1:k*w*img.height/(img.width*h),x:.5,y:base?.5:.43,fill:base});
  if(v){
   if(media.size>=6)throw Error('clips');
   media.set(item.id,v);v.onseeked=()=>{if(view==='canvas')paint()};
   v.onended=()=>{played=false;if(current()?.id===item.id)refresh()}
  }
  if(!add(item)){media.delete(item.id);return false}
  if(base){board.layers=board.layers.filter(l=>!l.fill||l===item);board.layers.unshift(board.layers.pop());refresh()}
  return true
 }
 async function receive(file,base=false){
  if(!file)return;
  const id=epoch;let v;
  try{
   if(file.type.startsWith('video/')){
    v=document.createElement('video');v.playsInline=true;v.muted=true;v.preload='auto';
    const p=wait(v,'loadeddata',18000);v.src=URL.createObjectURL(file);v.load();await p;
    if(id!==epoch||!v.videoWidth||!Number.isFinite(v.duration)||v.duration<=0)throw Error('clip');
    if(await putMedia(capture(v),file.name,v,base)){v=null;notify(L('可预览视频，导出及备份保存选定静帧','Preview video here. Export and backup keep a still.'))}
   }else{
    const src=await resized(file);if(id===epoch)await putMedia(src,file.name,null,base)
   }
  }catch(e){if(id===epoch)notify(e?.message==='clips'?L('同时预览上限 6 段，重新打开后可继续','Six live clips per session. Reopen to add more.'):L('请使用可播放的视频或 32 MB 内的图片','Use a supported video or an image under 32 MB'))}
  finally{if(v){URL.revokeObjectURL(v.src);v.removeAttribute('src');v.load()}}
 }
 async function deliver(blob,name){
  if(!blob)throw Error('file');
  if(typeof exportFile==='function'&&(desk||lan||window.Mobile||window.webkit?.messageHandlers?.shwann))return await exportFile(blob,name);
  if(typeof downloadBlob==='function'&&blob.type==='image/png')return downloadBlob(blob,name);
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),45000)
 }
 async function output(project=false){
  const id=epoch;
  try{
   for(const l of board.layers)if(media.has(l.id)&&!l.hidden){
    const v=media.get(l.id);v.pause();played=false;
    if(v.seeking)await wait(v,'seeked');if(id!==epoch||!mine())return;
    l.at=v.currentTime;l.src=capture(v);queue()
   }
   const b=clone(board);refresh();let data;
   if(project){
    data=new Blob([JSON.stringify({shwannCanvas:1,board:b})],{type:'application/json'});
    if(data.size>60*1024*1024){notify(L('工程超过 60 MB，请减少图层','Project exceeds 60 MB. Remove layers.'));return}
   }
   else{
    await loadedImages(b);
    const c=document.createElement('canvas');[c.width,c.height]=ratios[b.ratio];draw(c,b);
    data=await new Promise(ok=>c.toBlob(ok,'image/png'))
   }
   if(id!==epoch||!mine())return;
   if(await deliver(data,'Shwann-'+Date.now()+(project?'.shwann.json':'.png'))!==false)notify(L('已发起导出','Export requested'))
  }catch{notify(L('导出未完成，请重试','Export incomplete. Please retry.'))}
 }
 async function save(){
  const sid=epoch;
  for(const l of board.layers){
   const v=media.get(l.id);
   if(!v||l.hidden)continue;
   v.pause();played=false;
   try{
    if(v.seeking)await wait(v,'seeked');
    if(epoch!==sid||!mine())return false;
    l.src=capture(v);l.at=v.currentTime
   }catch{notify(L('视频未就绪，请稍后再试','Wait for video to load'));return false}
  }
  if(view==='canvas')refresh();
  const i=projects.findIndex(b=>b.id===board.id);
  if(i<0&&projects.length>=60){notify(L('已满 60 份，请先整理作品','60 projects saved. Remove one first.'));return false}
  const item=clone(board);item.title=item.title.trim()||L('我的画布','Canvas');item.time=Date.now();board.time=item.time;
  const previous=projects;projects=[item,...projects.filter(b=>b.id!==item.id)];
  const token=epoch;
  if(!await persist(true)){if(epoch===token)projects=previous;return false}
  if(epoch!==token)return false;
  dirty=board.time!==item.time;notify(L('已收藏到记忆星球','Saved to Memories'));return true
 }
 async function use(b){
  if(!mine())return;
  const id=epoch;
  if(dirty&&b.id!==board.id&&(!await save()||dirty))return;
  if(dirty&&b.id===board.id){await go('canvas');return}
  if(id!==epoch||!mine())return;
  leave();clearMedia();epoch++;undo=[];redo=[];board=clone(b);dirty=!projects.some(x=>x.id===b.id);selected=board.layers.at(-1)?.id||'';
  dirtyBase=true;later();rooms.delete('canvas');await go('canvas')
 }
 async function importProject(f){
  if(!f)return;
  const id=epoch;
  try{
   if(f.size>60*1024*1024)throw Error();
   const bundle=JSON.parse(await f.text());if(bundle.shwannCanvas!==1)throw Error();
   const b=clean(bundle.board);b.id=key();await loadedImages(b);if(id===epoch&&view==='canvas')await use(b)
  }catch{notify(L('不是可用的画布工程，当前作品未变','Invalid project. Your canvas is unchanged.'))}
 }
 function makePrompt(){
  const q=board.layers.filter(x=>!x.hidden&&x.kind==='text').map(x=>x.text).join(' / ');
  const bg=[L('海边高架电车、金色夕阳、海鸟和波光','Coastal train, golden sunset, seabirds and reflections'),L('山谷月光、松林、木屋暖灯和轻雾','Moonlight over a pine valley, cabin lights, mist'),L('紫蓝雨夜、橙色雨伞、灯光倒映在街道','Blue violet rain, orange umbrella, street reflections')][board.scene];
  return [q,board.layers.some(x=>x.fill&&!x.hidden)?L('按文字重新想象场景','Reimagine the caption'):bg,moods()[taste],board.ratio,L('电影构图，主体靠右，左下留白，无文字','Cinematic lighting, subject on right, empty lower left, no lettering')].filter(Boolean).join(' · ')
 }
 async function preview(){
  const id=epoch;const b=clone(board);
  try{
   await loadedImages(b);if(!mine()||view!=='canvas'||id!==epoch)return;
   openPanel(board.title||L('预览成品','Preview'),'<canvas id="muFinal"></canvas><div class="muRow">'+btn('finish',L('导出 PNG','Export PNG'),'save','muPrimary')+'<button class="light" data-close>'+L('继续编辑','Keep editing')+'</button></div>');
   const c=$('muFinal');[c.width,c.height]=ratios[b.ratio];draw(c,b);
   find('finish').onclick=async()=>{try{const file=await new Promise(ok=>c.toBlob(ok,'image/png'));if(mine()&&epoch===id)await deliver(file,'Shwann-'+Date.now()+'.png')}catch{notify(L('导出失败','Export failed'))}}
  }catch{notify(L('请重新载入图片','Please reload the photo'))}
 }
 function promptDialog(){
  openPanel(L('从画布到 AI','Canvas to AI'),'<p>'+L('这里只整理文字和风格，不上传画面。进入 AI 后需再次确认发送。','Only text and style are used. Confirm in AI Studio before sending.')+'</p><textarea class="muPrompt" id="muIdea" maxlength="1200" rows="6"></textarea><div class="muRow">'+btn('refine',L('优化提示词','Refine'))+btn('draw',L('去 AI 生图','Generate'),'ai','muPrimary')+'</div>');
  $('muIdea').value=makePrompt().slice(0,1200);
  for(const [id,mode] of [['draw','draw'],['refine','optimize']])find(id).onclick=()=>{const s=$('muIdea').value.trim();if(s)aiCenter.open(mode,s)}
 }
 async function sources(){
  const pics=aiCenter.snapshot().filter(x=>x.photo);
  const items=[
   ...pics.map(x=>[L('AI 图片','AI image'),x.text,()=>putMedia(x.photo,'AI')]),
   ...works.map(w=>[L('图文卡片','Card'),w.line||w.by,async()=>{
    const c=document.createElement('canvas');const img=w.photo?image(w.photo):null;if(img)await img.decode();drawCard(c,w,img);
    await putMedia(c.toDataURL('image/jpeg',.9),w.line)
   }]),
   ...books.map(b=>[L('书籍','Book'),b.name,()=>read(b)]),
   ...marks().map(([b,i])=>[L('书签','Bookmark'),b.chapters[i].title,()=>add(word(b.chapters[i].body.trim(),b.name))])
  ];
  const id=epoch;
  if(!desk&&typeof db==='function')try{
   const rows=await db('getAll');if(id!==epoch||view!=='canvas'||!mine())return;
   for(const x of rows.filter(y=>/^(image|video)\//.test(y.type||y.blob?.type||'')).slice(0,60)){
    items.push([L('素材库','Media'),x.name||'Media',async()=>{
     const f=x.vault?await Pocket.blob(x):x.disk?await readLocalBlob(x):x.blob;
     if(id===epoch&&mine())await receive(f)
    }])
   }
  }catch{}
  if(id!==epoch||view!=='canvas'||!mine())return;
  openPanel(L('从作品和书架取材','Add from library'),'<div class="muRow">'+btn('photo',L('导入照片','Photo'),'art')+btn('clip',L('导入视频','Video'),'film')+'</div>'+items.map(([type,name],i)=>'<button class="choice" data-source="'+i+'"><small>'+type+'</small><div class="txt">'+esc(clip(name,34))+'</div></button>').join(''));
  modal.querySelector('[data-mu=photo]').onclick=()=>{modal.close();$('muPhoto').click()};modal.querySelector('[data-mu=clip]').onclick=()=>{modal.close();$('muClip').click()};
  modal.querySelectorAll('[data-source]').forEach(el=>el.onclick=async()=>{modal.close();try{await items[+el.dataset.source][2]()}catch{readError()}})
 }
 function editAction(op){
  const l=current();if(!l)return;const a=board.layers,i=a.indexOf(l),v=media.get(l.id);
  if(op==='play'&&v){
   if(played){played=false;v.pause();remember();saveFrame(l,v)}
   else v.play().then(()=>{if(view!=='canvas')v.pause();else{played=true;refresh()}}).catch(()=>notify(L('无法播放此格式','Unsupported video')));
   return
  }
  if(op==='auto'&&v){bestFrame(l,v);return}
  if(op==='freeze'&&v){v.pause();played=false;add(layer('image',{x:.5,y:.5,w:l.w*.86,h:l.h*.86,src:capture(v),name:L('电影截帧','Film still')}));return}
  if(op==='copy'&&l.kind!=='video'){add({...l,id:key(),x:clamp(l.x+.04,0,1),y:clamp(l.y+.05,0,1),fill:false});return}
  if(op==='copy'&&v){editAction('freeze');return}
  remember();
  if(op==='next'){const q=quotes();l.text=q[(q.indexOf(l.text)+1)%q.length];l.by=L('一帧一句','Frame notes')}
  if(op==='align')l.align=({left:'center',center:'right',right:'left'})[l.align];
  if(op==='font')l.font=1-l.font;
  if(op==='hide'){l.hidden=!l.hidden;v?.pause();played=false}
  if(op==='lock')l.locked=!l.locked;
  if(op==='remove'){v?.pause();played=false;a.splice(i,1);selected=a.at(-1)?.id||''}
  if(op==='up'||op==='down'){const j=clamp(i+(op==='up'?1:-1),a.some(x=>x.fill)?1:0,a.length-1);a.splice(i,1);a.splice(j,0,l)}
  if(op==='fill'){
   if(!l.fill){board.layers=board.layers.filter(x=>x!==l&&!x.fill);board.layers.unshift(l);Object.assign(l,{x:.5,y:.5,w:1,h:1,angle:0,fill:true})}
   else{const img=image(l.src),[w,h]=ratios[board.ratio],ratio=img.naturalHeight/img.naturalWidth||1;l.fill=false;l.w=Math.min(.72,h*.72/w/ratio);l.h=l.w*w/h*ratio}
  }
  if(op==='copy'&&!v){undo.pop();add({...l,id:key(),kind:'image',fill:false});return}
  commit()
 }
 function render(){
  root.innerHTML='<section id="muEditor" class="mu"><div class="muTop"><div><small>SHWANN　/　2.4.7</small><h1>'+L('灵感画布','Inspiration canvas')+'</h1></div><div class="muRow">'+btn('memory',L('作品夹','Projects'),'star')+btn('export',L('导出 PNG','Export PNG'),'save','muPrimary')+'</div></div>'+
  '<div class="muWork"><div class="muLeft"><div class="muPanel muMain"><div class="muRow muHead"><input id="muName" aria-label="'+L('项目名','Project name')+'" maxlength="36"><div class="muRow">'+btn('view',L('预览成品','Preview'),'eye','glyph')+btn('undo',L('撤销','Undo'),'undo','glyph')+btn('redo',L('重做','Redo'),'redo','glyph')+btn('new',L('新建画布','New canvas'),'add','glyph')+'</div></div>'+
  '<div class="muPaper"><canvas id="muStage" tabindex="0" aria-label="'+L('拖动图层，拖右下角缩放，方向键微调','Drag layers or their corner. Use arrows to nudge.')+'"></canvas></div>'+
  '<div class="muRow muBar"><div class="muRow" id="muRatio"></div><small id="muDims"></small></div><div class="muRow muInputs">'+
  btn('words',L('文字','Text'),'type')+btn('photo',L('照片','Photo'),'art')+btn('clip',L('视频','Video'),'film')+btn('source',L('取材','Library'),'stack')+btn('ai',L('AI 生图','AI art'),'ai')+'</div></div>'+
  '<div class="muRow muInfo"><small id="muStatus" role="status"></small>'+btn('save',L('保存到记忆','Save project'),'pin')+'</div></div>'+
  '<div class="muPanel muRight"><div class="muRow muSub"><h2>'+L('一帧一句','Frame notes')+'</h2>'+btn('partner',L('AI 伙伴','Companion'),'ai')+'</div><div id="muScenes"></div>'+
  '<div id="muInspector"></div>'+row(L('图层 · 从上到下','Layers · front to back'),'<div id="muLayers"></div>')+
  '<div class="muRow muMore">'+btn('project',L('导出工程','Export project'))+btn('open',L('打开工程','Import project'))+btn('create',L('图文卡片','Cards'))+'</div>'+
  '<small>'+L('拖动图层或缩放角点。视频导出为选定的静帧。','Drag a layer or its corner. Video exports as a still.')+'</small></div></div>'+
  '<input type="file" hidden id="muPhoto" accept="image/*"><input type="file" hidden id="muClip" accept="video/*"><input type="file" hidden id="muProject" accept=".json,application/json"></section>';
  const ed=$('muEditor'),c=$('muStage');touch(c);bindFields();
  const actions={view:preview,memory:()=>go('memory'),export:()=>output(),project:()=>output(true),open:()=>$('muProject').click(),create:()=>go('create'),undo:()=>travel(undo,redo),redo:()=>travel(redo,undo),new:()=>use(blank((board.scene+1)%3)),words:()=>{if(add({...word(L('写下一句话','Write a line')),y:.35})){$('muWords').focus();$('muWords').select()}},source:sources,ai:promptDialog,partner:()=>go('partner'),save,photo:()=>$('muPhoto').click(),clip:()=>$('muClip').click()};
  for(const id of ['muPhoto','muClip','muProject'])$(id).onchange=e=>{
   const f=e.target.files[0];e.target.value='';if(id==='muProject')importProject(f);else receive(f)
  };
  ed.onclick=e=>{
   const b=e.target.closest('button');if(!b||b.disabled)return;
   const d=b.dataset;
   if(d.mu){const fn=actions[d.mu];if(fn)fn();else editAction(d.mu);return}
   if(d.layer){for(const v of media.values())v.pause();played=false;selected=d.layer;refresh();return}
   remember();
   if(d.ratio)aspect(board,d.ratio);
   if(d.scene!=null){if(sceneNames().includes(board.title))board.title=sceneNames()[+d.scene];board.scene=+d.scene;for(const l of board.layers)if(l.fill)l.hidden=true}
   if(d.color!=null)current().color=tones[+d.color];
   commit()
  };
  c.onkeydown=e=>{
   const l=current();if(!l||l.locked||l.fill||!e.key.startsWith('Arrow'))return;
   e.preventDefault();remember();const d=e.shiftKey?.05:.005;
   if(['ArrowLeft','ArrowRight'].includes(e.key))l.x=clamp(l.x+(e.key==='ArrowLeft'?-d:d),0,1);
   else l.y=clamp(l.y+(e.key==='ArrowUp'?d*-1:d),0,1);
   commit()
  };
  ed.ondragover=e=>{e.preventDefault();ed.classList.add('muOver')};
  ed.ondragleave=()=>ed.classList.remove('muOver');
  ed.ondrop=e=>{e.preventDefault();ed.classList.remove('muOver');receive(e.dataTransfer.files[0])};
  refresh()
 }


 function title(name,subtitle,button=''){
  return '<div class="muTop"><div><small>SHWANN　/　2.4.7</small><h1>'+name+'</h1><p>'+subtitle+'</p></div>'+button+'</div>'
 }
 function memory(){
  const items=[...projects.map(b=>({type:0,id:b.id,title:b.title,time:b.time,run:()=>use(b),b})),
   ...aiCenter.snapshot().map(o=>({type:1,title:o.text,time:o.time,run:()=>o.photo?fromPhoto(o.photo):aiCenter.open('draw',o.text),photo:o.photo})),
   ...marks().map(([b,i])=>({type:2,title:b.name+' · '+b.chapters[i].title,run:()=>{b.pos=i;read(b)}})),
   ...works.map(w=>({type:3,title:w.line||w.by,run:()=>replaceDraft({...w},w.id)}))
  ].sort((a,b)=>(b.time||0)-(a.time||0));
  const types=[L('画布','Canvas'),'AI',L('书签','Books'),L('卡片','Cards')];
  root.innerHTML='<section id="muMemory" class="mu">'+title(list()[3],L('在时间线上，找回收藏过的片刻。','Revisit your collection.'),btn('back',L('回到画布','Canvas'),'canvas'))+
  '<div class="muSky"><canvas aria-hidden="true"></canvas><div id="muStars"></div><div class="muSkyName">'+ico('star')+' '+L('本机星图','Local sky')+'</div></div>'+
  '<div class="muRow muFilters">'+[L('全部','All'),...types].map((t,i)=>'<button data-filterby="'+(i-1)+'">'+t+'</button>').join('')+'</div><div id="muTimeline"></div></section>';
  const stars=$('muStars'),timeline=$('muTimeline'),sky=stars.previousElementSibling;sky.width=1400;sky.height=356;
  const g=sky.getContext('2d');
  function constellation(points){
   g.clearRect(0,0,sky.width,sky.height);
   for(let i=0;i<260;i++){g.fillStyle='rgba(255,255,255,'+(.3+.6*(i%7)/7)+')';g.fillRect((i*389.21)%1400,(i*i*23.5)%355,1+i%3,1+i%3)}
   g.strokeStyle='#e5e1fd6b';g.lineWidth=2;g.beginPath();
   for(const [x,y] of points)g.lineTo(x*14,y*3.56);
   g.stroke()
  }
  let active=-1;
  function redraw(){
   const filtered=items.filter(x=>active===-1||x.type===active);
   root.querySelectorAll('[data-filterby]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.filterby===active)));
   stars.innerHTML=filtered.slice(0,7).map((x,i)=>'<button data-star="'+i+'" aria-label="'+esc(x.title)+'" title="'+esc(x.title)+'">'+ico(['canvas','ai','book','pin'][x.type])+'</button>').join('')||'<span>'+L('保存第一张画布，点亮一颗星。','Save a canvas to light your first star.')+'</span>';
   const count=Math.min(7,filtered.length),points=[];
   stars.querySelectorAll('[data-star]').forEach((b,i)=>{
    const x=50+(i-(count-1)/2)*Math.min(26,81/Math.max(1,count-1)),y=[54,33,68,39,69,31,58][i];
    points.push([x,y]);b.style.left=x+'%';b.style.top=y+'%';
    b.style.setProperty('--glint',['#ffdc95','#b6b3ff','#90f3db','#ffc0cf'][filtered[i].type])
   });
   constellation(points);
   if(count===1){
    const title=document.createElement('span');title.className='muStarTitle';title.textContent=clip(filtered[0].title,22);stars.append(title)
   }
   timeline.innerHTML=filtered.map((x,i)=>'<div class="muMoment" id="muItem'+i+'"><button data-recall="'+i+'">'+(x.b?'<canvas width="184" height="110"></canvas>':x.photo?'<img src="'+esc(x.photo)+'" alt="">':ico(['canvas','ai','book','pin'][x.type]))+'<span><small>'+types[x.type]+(x.time?'　'+new Date(x.time).toLocaleDateString(lang()?'en':'zh-CN'):'')+'</small><b>'+esc(clip(x.title,40))+'</b></span>'+nextArrow+'</button>'+(x.b?btn('delete'+i,L('删除收藏','Remove project'),'trash','glyph'):'')+'</div>').join('')||'<p>'+L('暂无内容','Nothing here yet')+'</p>';
   filtered.forEach((x,i)=>{
    const c=$('muItem'+i).querySelector('canvas');
    if(c){
     const [w,h]=ratios[x.b.ratio];c.width=Math.round(215*w/Math.max(w,h));c.height=Math.round(215*h/Math.max(w,h));
     draw(c,x.b,false,true);loadedImages(x.b).then(()=>{if(c.isConnected)draw(c,x.b,false,true)}).catch(()=>{})}
   });
   $('muMemory').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    if(d.mu==='back')go('canvas');
    if(d.filterby!=null){active=+d.filterby;redraw()}
    if(d.star!=null){const line=$('muItem'+d.star);for(const x of timeline.children)x.classList.toggle('lit',x===line);line.scrollIntoView({block:'nearest',behavior:'smooth'});line.querySelector('button').focus({preventScroll:true})}
    if(d.recall!=null)filtered[+d.recall].run();
    if(d.mu?.startsWith('delete')){
     const item=filtered[+d.mu.slice(6)];
     openPanel(L('移除这份收藏？','Remove this project?'),'<p class="txt">'+esc(item.title)+'</p>'+btn('confirmDelete',L('确认移除','Remove')));
     find('confirmDelete').onclick=async()=>{
      const a=projects;projects=a.filter(p=>p.id!==item.id);const id=epoch;
      if(!await persist(true)&&id===epoch)projects=a;
      if(id===epoch){modal.close();if(view==='memory')memory()}
     }
    }
   }
  }
  redraw()
 }
 function partner(){
  const last=recent?.chapters[recent.pos]?.body?.trim();
  const target=last?text(last,66):board.layers.find(l=>l.kind==='text')?.text||quotes()[taste];
  const suggestions=[
   [L('把一句话拍成电影','Make a cinematic still'),L('用逆光、风和远景讲述','Backlight, wind and a wide shot of')],
   [L('给这一章画插图','Illustrate this chapter'),L('为下列文字构想一幅无字叙事插画','Create a wordless illustration for')],
   [L('做一张自己的壁纸','Design a wallpaper'),L('竖屏壁纸，主体在下半部，顶部留白，主题','Vertical wallpaper, empty upper third, theme')]
  ];
  root.innerHTML='<section class="mu" id="muBuddy">'+title(list()[4],L('按你的偏好，在本机搭配创作建议。','Local suggestions based on your preferences.'),btn('canvas',list()[2],'canvas'))+
  '<div class="muPartner"><div class="muPanel"><h2>'+L('今天想用哪种光？','Choose the light')+'</h2><div id="muScenes"></div><div class="muStack">'+suggestions.map((a,i)=>'<button data-task="'+i+'">'+ico(['film','book','art'][i])+a[0]+nextArrow+'</button>').join('')+'</div></div>'+
  '<div class="muPanel"><div class="muRow">'+ico('ai')+'<h2>'+L('我的创作简报','Creative brief')+'</h2></div><p id="muOrigin"></p><textarea id="muBrief" rows="7" maxlength="1200" aria-label="'+L('提示词','Prompt')+'"></textarea><div class="muRow">'+btn('refine',L('AI 优化','Refine'))+btn('draw',L('AI 生图','Generate'),'ai','muPrimary')+'</div><small>'+L('内容可改，点击后先预览，确认后才会发给模型。','Editable. Review and confirm before sending to a model.')+'</small></div></div>'+
  '<div class="muRow muFoot">'+btn('history',L('AI 历史','AI history'))+btn('reverse',L('反推图片','Describe image'))+btn('gallery',L('提示词画廊','Gallery'))+'</div></section>';
  sceneUI();let task=last?1:0;
  const renderBrief=()=>{
   for(const b of root.querySelectorAll('[data-task]'))b.setAttribute('aria-pressed',String(+b.dataset.task===task));
   for(const b of root.querySelectorAll('[data-scene]'))b.setAttribute('aria-pressed',String(+b.dataset.scene===taste));
   $('muOrigin').textContent=task===1&&last?L('取自 ','From ')+recent.name+' · '+recent.chapters[recent.pos].title:L('取自灵感画布','From your canvas');
   $('muBrief').value=[suggestions[task][1],task===1?target:board.layers.find(l=>l.kind==='text')?.text||quotes()[taste],sceneNames()[taste],moods()[taste],L('主次分明，保留环境细节，画面无字','Clear focal point, textured surroundings, no lettering')].join(' · ')
  };
  renderBrief();
  $('muBuddy').onclick=e=>{
   const d=e.target.closest('button')?.dataset;if(!d)return;
   if(d.task!=null){task=+d.task;renderBrief()}
   if(d.scene!=null){taste=+d.scene;persist(true);renderBrief()}
   if(['gallery','canvas'].includes(d.mu))go(d.mu);
   if(['reverse','history'].includes(d.mu))aiCenter.open(d.mu);
   if(['draw','refine'].includes(d.mu)&&$('muBrief').value.trim())aiCenter.open(d.mu==='draw'?'draw':'optimize',$('muBrief').value.trim())
  }
 }
 async function fromPhoto(src){
  await go('canvas');if(view==='canvas'&&mine())putMedia(src,L('AI 图片','AI image')).catch(readError)
 }
 function reader(b,ch){
  const strip=document.createElement('div');strip.className='mu muRead muRow';
  strip.innerHTML=btn('excerpt',L('摘到画布','To canvas'),'canvas')+btn('illustrate',L('章节插画','Illustrate'),'ai')+
   (window.speechSynthesis?btn('speed',pace.toFixed(1)+'×'):'');
  $('article').querySelector('h1,h2,h3')?.after(strip);
  if(!strip.isConnected)$('article').prepend(strip);
  let excerpt='';
  const pick=()=>{
   const sel=ui.getSelection?.()||document.getSelection();
   if(sel&&sel.anchorNode&&($('article').contains(sel.anchorNode)||sel.anchorNode===host)&&sel.toString().trim())excerpt=text(sel.toString().trim(),120)
  };
  strip.onpointerdown=pick;
  strip.onclick=async e=>{
   const op=e.target.closest('button')?.dataset.mu;if(!op)return;
   const s=excerpt||text(ch.body.trim(),96);
   if(op==='speed'){
    pace=pace>=1.39?.8:Math.round((pace+.2)*10)/10;find('speed').textContent=pace.toFixed(1)+'×';persist(true);
    if(speaking&&$('listen')){stop();listen(ch.body,$('listen'))}
   }
   if(op==='illustrate')aiCenter.open('draw',[L('章节插画，呈现以下情景','Illustrate this passage'),s,moods()[taste],L('电影远景，叙事光影，画面无字','Cinematic scene, dramatic light, no lettering')].join(' · '));
   if(op==='excerpt'){await go('canvas');if(view==='canvas'&&mine())add({...word(s,b.name+' · '+ch.title),y:.38})}
  }
 }
 function entry(kind){
  if($('muDoor'))return;
  const dest={shelf:'canvas',create:'canvas',saved:'memory',me:'partner',ai:'canvas'}[kind];if(!dest)return;
  const idx={canvas:2,memory:3,partner:4}[dest];
  const node=document.createElement('div');node.className='mu muDoor';node.id='muDoor';
  const sub=kind==='shelf'?L('在章节内摘录或生成插画','Save an excerpt or illustrate a chapter'):dest==='canvas'?L('画面、摘录和 AI 图片，自由组合','Arrange images, clips and quotes'):dest==='memory'?L('沿星图或时间线重访作品','Open projects on your timeline'):L('用最近的阅读与作品找灵感','Personal creative suggestions');
  node.innerHTML='<button data-mu="door"><canvas width="220" height="120"></canvas><span><b>'+list()[idx]+'</b><small>'+sub+'</small></span>'+nextArrow+'</button>';
  const anchor=root.querySelector('.title');if(anchor)anchor.after(node);else root.prepend(node);
  const c=node.querySelector('canvas');cover(c.getContext('2d'),scene(idx===2?board.scene:idx===4?taste:1),0,0,c.width,c.height);
  find('door').onclick=()=>go(dest)
 }
 function cinema(){
  const anchor=document.querySelector('#start>.hero')||document.querySelector('#app #rail')||document.getElementById('rail');
  if(!anchor||document.getElementById('museFilm'))return;
  const b=document.createElement('button');b.id='museFilm';b.type='button';
  b.style.cssText='display:flex;align-items:center;justify-content:center;gap:7px;padding:9px 12px;min-height:44px;border:0;border-radius:14px;background:linear-gradient(115deg,#403684,#714ade);color:white;font-size:14px;font-weight:600;max-width:100%;margin:8px 0;cursor:pointer';
  const update=()=>b.innerHTML=ico('film')+L('影视空间 · 截帧做海报','Cinema · Frame a poster');
  update();new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const f=document.createElement('input');f.type='file';f.id='muFilmInput';f.accept='video/*';f.hidden=true;
  b.onclick=()=>f.click();f.onchange=async()=>{const file=f.files[0];f.value='';if(file){await go('canvas');if(view==='canvas'&&mine())receive(file,true)}};
  const row=anchor.querySelector('.startNow');
  if(row){
   row.style.display='grid';row.style.gridTemplateColumns='repeat(2,minmax(0,1fr))';row.style.gap='8px';
   b.style.width='100%';b.style.marginBottom='0'
  }
  if(desk)document.body.append(f);else anchor.append(b,f)
 }
 const saveStatus=()=>{if($('muStatus'))$('muStatus').textContent=stateText()};
 function openTemplate(title,src){
  const b=blank();b.title=title;b.shade=.32;
  b.layers=[layer('image',{src,name:title,w:1,h:1,x:.5,y:.5,fill:true}),word(title)];
  return use(b)
 }
 return {load:reset,merge,snapshot,leave,memory,partner,render,entry,cinema,reader,save,fromPhoto,saveStatus,rate:()=>pace,
  collectPhoto:(src,name)=>putMedia(src,name),
  openTemplate,homeProjects:(limit=12)=>[...(dirty?[board]:[]),...projects.filter(p=>!dirty||p.id!==board.id)].slice(0,limit).map(p=>({id:p.id,title:p.title,time:p.time,words:p.layers.filter(l=>l.kind==='text').map(l=>l.text).join(' '),photo:p.layers.find(l=>l.src&&!l.hidden)?.src,open:()=>use(p)})),
  undo:()=>travel(undo,redo),redo:()=>travel(redo,undo)}
})();
