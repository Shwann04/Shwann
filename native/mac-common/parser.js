const CDN=/^v5-dy-ov-experiment\.zjcdn\.com$|^(?:[a-z0-9-]+\.)*(?:douyinpic|douyinvod|douyin|iesdouyin|snssdk|bytecdn|byteimg|ixigua|365yg|xhscdn|xiaohongshu|rednote|kwimgs|yximgs|gifshow|kuaishou|kwai|ksapisrv|kwaicdn|kwaivideo|kspkg|douyincdn|bytevcloud|douyincdn|douyinstatic)\.(?:com|net|cn)$/;
function checked(raw,pattern){
  if(typeof raw!=='string'||raw.length>16384||!/^https:\/\//i.test(raw)||/[\s\\]/.test(raw))throw Error('invalid');
  const u=new URL(raw);
  if(!pattern.test(u.hostname)||u.port||u.username||u.password||u.protocol!=='https:')throw Error('invalid');
  u.hash='';return u.href;
}
function cleanMedia(raw){try{return checked(raw,CDN)}catch{return ''}}
function stateValues(html){
  const values=[], marker=/(?:window\.)?(?:__INITIAL_STATE__|INIT_STATE|_ROUTER_DATA|__INITIAL_DATA__)\s*=\s*(?=\{)/g;
  let m;
  while((m=marker.exec(html))){
    if(values.length>=12)break;
    const start=marker.lastIndex;let str=false,level=0,found=false;
    for(let i=start;i<html.length;i++){
      let c=html[i];
      if(str&&c==='\\'){i++;continue}
      if(c==='"'){str=!str;continue}
      if(str)continue;
      if(c==='{')level++;
      if(c==='}'&&--level===0){
        try{values.push(JSON.parse(html.slice(start,i+1).replace(/("(?:[^"\\]|\\.)*")|\bundefined\b/g,(a,b)=>b||'null')))}catch(_){}
        marker.lastIndex=i+1;found=true;break;
      }
    }
    if(!found)break;
  }
  return values;
}
// Reject explicitly marked variants, even when listed before the normal stream.
// Keep signed playback URLs unchanged. Only Douyin's player can inspect playwm.
function markedMedia(url){
  return /\/(?:playwm|watermark)(?:\/|$)/i.test(url.pathname)||
    [...url.searchParams].some(([k,v])=>/^(?:wm|water_?mark)$/i.test(k)&&/^(?:1|true)$/i.test(v));
}
function originalNoteImage(entry){
  const raw=media(entry);
  const id=entry?.fileId||entry?.traceId;
  if(typeof id!=='string'||!/^[\w-]{16,100}$/.test(id)||!raw)return raw;
  const u=new URL(raw);
  // Only accept a matching ID in an actual public XHS preview.
  if(!u.hostname.endsWith('.xhscdn.com')||u.pathname.split('!')[0].split('/').pop()!==id)return raw;
  return 'https://sns-img-qc.xhscdn.com/'+id;
}
function media(v,n=0,inspectMarked=false){
  if(!v||n>8||!['string','object'].includes(typeof v))return '';
  if(typeof v==='string'){
    if(!/^(https?:)?\/\//i.test(v))return '';
    const raw=v.replace(/^(?:http:)?\/\//i,'https://');
    try{
      const u=new URL(raw);
      if(u.username||u.password||(!inspectMarked&&markedMedia(u)))return '';
      return raw;
    }catch{return ''}
  }
  const a=Array.isArray(v)?v:['masterUrl','master_url','urlDefault','url','urlPre','url_list','urlList','infoList','backupUrls','backupUrl'].map(k=>v[k]);
  for(const e of a){const u=media(e,n+1,inspectMarked);if(u)return u}
  return '';
}
// Keep the platform's first normal playback stream. Only reconstruct the standard
// public player for an exact Douyin playwm response tied to this video.
function preferredPlayback(video){
  const rates=Array.isArray(video?.bit_rate)?video.bit_rate.slice(0,12):[];
  let normal='';
  for(const entry of [video?.play_addr,...rates.map(x=>x?.play_addr)]){
    const refs=Array.isArray(entry?.url_list)?entry.url_list:[entry];
    for(const v of refs.slice(0,16)){
      const raw=media(v,0,true);if(!raw)continue;
      let u;try{u=new URL(raw)}catch{continue}
      if(u.username||u.password||u.port||u.protocol!=='https:')continue;
      const q=u.searchParams;
      if(!markedMedia(u))return raw;
      if(normal||u.hostname!=='aweme.snssdk.com'||!/^\/aweme\/v1\/playwm\/?$/.test(u.pathname)||
         [...q.keys()].some(k=>!['video_id','line','ratio','logo_name','wm','watermark','water_mark'].includes(k))||q.getAll('video_id').length!==1)continue;
      const id=q.get('video_id');
      if(!/^[A-Za-z0-9_-]{8,128}$/.test(id)||(entry?.uri&&entry.uri!==id))continue;
      const args=new URLSearchParams({video_id:id});
      if(/^\d{3,4}p$/.test(q.get('ratio')))args.set('ratio',q.get('ratio'));
      if(/^\d{1,2}$/.test(q.get('line')))args.set('line',q.get('line'));
      normal='https://aweme.snssdk.com/aweme/v1/play/?'+args;
    }
  }
  return normal;
}
function extractPage(html,kind,id){
  function make(title,video,cover,images){
    const v=media(video),imgs=[...new Set((images||[]).map(i=>media(i)).filter(Boolean))];
    if(!v&&!imgs.length)return null;
    return {platform:kind,title:String(title||'').slice(0,600),video_url:v,cover_url:media(cover)||imgs[0]||'',image_list:v?[]:imgs};
  }
  for(const state of stateValues(html)){
    if(kind==='Douyin'){
      for(const x of Object.values(state.loaderData||{})){
        for(const y of [x,...Object.values(x||{})]){
          const item=(y?.item_list||[]).find(i=>!i.aweme_id||String(i.aweme_id)===id);
          if(item){
            const r=make(item.desc,item.images?.length?null:preferredPlayback(item.video),item.video?.cover,item.images);
            if(!r)continue;
            // Keep the original list server-side so a retry stays on the selected image.
            if(r.image_list.length)Object.defineProperty(r,'imageSources',{value:item.images});
            return r;
          }
        }
      }
    }else if(kind==='Xiaohongshu'){
      const notes=state.note?.noteDetailMap||{};
      const note=notes[id||state.note?.firstNoteId]?.note||state.noteData?.data?.noteData||state.noteData?.data?.note||state.noteData?.note||(Object.keys(notes).length===1?Object.values(notes)[0]?.note:null)||state.noteData;
      if(!note || (id&&note.noteId&&note.noteId!==id))continue;
      const streams=note.video?.media?.stream||note.video?.stream||{};
      const list=note.imageList||note.images;
      const photos=Array.isArray(list)?list.map(originalNoteImage):[];
      const r=make(note.title||note.desc,[streams.h264,streams.h265,streams.av1,note.video?.masterUrl,note.video?.url],photos[0]||note.cover,note.type==='video'?[]:photos);
      if(r)return r;
    }else{
      for(const x of [state,...Object.values(state)]){
        const photo=x?.photo||x?.data?.photo||x?.visionVideoDetail?.photo;if(!photo)continue;
        let ext=photo.ext_params||photo.extParams||{};if(typeof ext==='string'){try{ext=JSON.parse(ext)}catch(_){ext={}}}
        let atlas=ext.atlas||photo.atlas||x.atlas||{};
        if(typeof atlas==='string')try{atlas=JSON.parse(atlas)}catch{atlas={}}
        const hosts=[atlas.cdn,atlas.cdnList].flat().filter(h=>typeof h==='string').slice(0,6);
        const images=(Array.isArray(atlas.list)?atlas.list:[]).map(entry=>{
          if(media(entry)||typeof entry!=='string')return entry;
          const path=entry.replace(/^\/+/,'');
          return {url_list:hosts.map(h=>'https://'+h.replace(/^(?:https?:)?\/\//i,'').replace(/\/+$/,'')+'/'+path)};
        });
        const r=make(photo.caption,images.length?null:[photo.mainMvUrls,photo.photoUrl,photo.playUrl],photo.coverUrls||photo.coverUrl,images);
        if(r){
          if(r.image_list.length)Object.defineProperty(r,'imageSources',{value:images});
          return r;
        }
      }
    }
  }
  return null;
}
// Only use public video metadata on a specific, accessible work page.
function publicVideo(page,kind){
  if(!/^\/(?:explore|discovery\/item|notes|short-video|fw\/photo|photo)\/[\w-]+\/?$/.test(new URL(page.url).pathname))return null;
  const pick=(title,src,poster)=>{
    const url=cleanMedia(media(src));
    if(!url)return null;
    return {platform:kind,title:String(title||'').slice(0,600),video_url:url,cover_url:cleanMedia(media(poster)),image_list:[]};
  };
  const html=page.html.slice(0,300000);
  const meta=new Map();
  for(const match of html.matchAll(/<meta\b[^<>]{1,16384}>/gi)){
    const attrs=new Map();
    for(const m of match[0].matchAll(/\s(property|name|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)){
      attrs.set(m[1].toLowerCase(),(m[2]??m[3]).replace(/&(?:amp|#38);/gi,'&').replace(/&quot;/g,'"'));
    }
    const key=(attrs.get('property')||attrs.get('name')||'').toLowerCase();
    if(attrs.has('content')&&key.startsWith('og:'))meta.set(key,attrs.get('content'));
  }
  for(const k of ['og:video:secure_url','og:video:url','og:video']){
    const src=meta.get(k);
    if(!src||(!/\.(mp4|webm|mov)(?:$|[?#])/i.test(src)&&!/^video\/(?:mp4|webm|quicktime)$/i.test(meta.get('og:video:type'))))continue;
    const result=pick(meta.get('og:title'),src,meta.get('og:image'));
    if(result)return result;
  }
  for(const m of html.matchAll(/<script\b([^<>]*)>([\s\S]*?)<\/script\s*>/gi)){
    if(!/\btype\s*=\s*["']application\/ld\+json["']/i.test(m[1]))continue;
    try{
      const obj=JSON.parse(m[2]);
      const item=obj?.mainEntity||obj?.video||obj;
      if(item?.['@type']==='VideoObject'){
        const result=pick(item.name,item.contentUrl,item.thumbnailUrl);if(result)return result;
      }
    }catch{}
  }
  return null;
}
async function parseMobile(url){
  const parsed=new URL(url),host=parsed.hostname;
  const kind=/(?:^|\.)(?:ies)?douyin\.com$/i.test(host)?'Douyin':/(?:^|\.)(?:xiaohongshu|xhslink|rednote)\.com$/i.test(host)?'Xiaohongshu':'Kuaishou';
  const getId=u=>u.match(/\/(?:slides|video|item|note)\/(\d{10,22})(?:\/|$|[?#])/)?.[1] || u.match(/[?&](?:modal_id|aweme_id|item_ids?)=(\d{10,22})\b/)?.[1];
  if(kind==='Douyin'){
    let id=getId(url);
    if(!id){let page=await read(url);id=getId(page.url);if(id){const res=extractPage(page.html,kind,id);if(res)return res}}
    if(id)return extractPage((await read('https://www.iesdouyin.com/share/video/'+id+'/')).html,kind,id);
    return null;
  }
  const page=await read(url);
  const result=extractPage(page.html,kind,page.url.match(/\/(?:explore|discovery\/item|notes)\/([\w-]+)/)?.[1]);
  if(result)return result;
  if(/安全验证|登录后查看|请求过于频繁|无法访问|登录后即可|当前地区|作品不存在|访问频繁|暂时无法|验证后继续/.test(page.html))throw Error('restricted');
  return publicVideo(page,kind);
}
