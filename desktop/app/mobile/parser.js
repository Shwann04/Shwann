'use strict';
function splitLinks(text){
  const clean=text.replace(/\\([:./?&=_#%+~-])/g,'$1').replace(/&amp;/gi,'&').replace(/[\u200b\ufeff]/g,'');
  const arr=clean.match(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)*(?:douyin|iesdouyin|kuaishou|gifshow|chenzhongtech|xiaohongshu|xhslink|rednote)\.com\/[a-z0-9_./?=&%+#~!$*:@-]+/gi)||[];
  return [...new Set(arr.map(u=>'https://'+u.replace(/^https?:\/\//i,'').replace(/[.!]+$/,'')))];
}
function stateValues(html){
  const values=[], marker=/(?:window\.)?(?:__INITIAL_STATE__|INIT_STATE|_ROUTER_DATA|__INITIAL_DATA__)\s*=\s*(?=\{)/g;
  let m;
  while((m=marker.exec(html))){
    const start=marker.lastIndex;let str=false,level=0;
    for(let i=start;i<html.length;i++){
      let c=html[i];
      if(str&&c==='\\'){i++;continue}
      if(c==='"'){str=!str;continue}
      if(str)continue;
      if(c==='{')level++;
      if(c==='}'&&--level===0){
        try{values.push(JSON.parse(html.slice(start,i+1).replace(/("(?:[^"\\]|\\.)*")|\bundefined\b/g,(a,b)=>b||'null')))}catch(_){}
        marker.lastIndex=i+1;break;
      }
    }
  }
  return values;
}
function media(v,n=0){
  if(!v||n>8)return '';
  if(typeof v==='string')return /^(https?:)?\/\//i.test(v)?v.replace(/^(?:http:)?\/\//i,'https://'):'';
  const a=Array.isArray(v)?v:['masterUrl','urlDefault','url','urlPre','url_list','urlList','infoList','backupUrls'].map(k=>v[k]);
  for(const e of a){const u=media(e,n+1);if(u)return u}
  return '';
}
// Only choose playback URLs the platform supplied for this work.
function preferredPlayback(video){
  const entry=video?.play_addr, urls=Array.isArray(entry?.url_list)?entry.url_list:[entry];
  const candidates=urls.slice(0,16).map(v=>media(v)).filter(Boolean);
  return candidates.find(u=>!/\/playwm(?:\/|\?|$)|[?&](?:watermark|wm)=1(?:&|$)/i.test(u))||candidates[0]||entry;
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
          if(item){const r=make(item.desc,item.images?.length?null:preferredPlayback(item.video),item.video?.cover,item.images);if(r)return r}
        }
      }
    }else if(kind==='Xiaohongshu'){
      const notes=state.note?.noteDetailMap||{};
      const note=notes[id||state.note?.firstNoteId]?.note||state.noteData?.data?.noteData||state.noteData?.data?.note||state.noteData?.note;
      if(!note || (id&&note.noteId&&note.noteId!==id))continue;
      const streams=note.video?.media?.stream||note.video?.stream||{};
      const r=make(note.title||note.desc,[streams.h264,streams.h265,streams.av1,note.video?.masterUrl],note.imageList?.[0],note.type==='video'?[]:note.imageList);
      if(r)return r;
    }else{
      for(const x of [state,...Object.values(state)]){
        const photo=x?.photo||x?.data?.photo||x?.visionVideoDetail?.photo;if(!photo)continue;
        let ext=photo.ext_params||photo.extParams||{};if(typeof ext==='string'){try{ext=JSON.parse(ext)}catch(_){ext={}}}
        const atlas=ext.atlas||photo.atlas||x.atlas||{},host=(atlas.cdn||atlas.cdnList||[])[0];
        const images=(atlas.list||[]).map(p=>media(p)||(host&&typeof p==='string'?'https://'+host+'/'+p.replace(/^\/+/,''):''));
        const r=make(photo.caption,images.length?null:[photo.mainMvUrls,photo.photoUrl,photo.playUrl],photo.coverUrls||photo.coverUrl,images);
        if(r)return r;
      }
    }
  }
  return null;
}
async function parseMobile(url){
  if(!window.Mobile){
    const r=await fetch('parse',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:url})});
    if(!r.ok)throw Error('Public page unavailable');return r.json();
  }
  const parsed=new URL(url),host=parsed.hostname;
  const kind=/(?:ies)?douyin\.com$/i.test(host)?'Douyin':/xiaohongshu|xhslink/i.test(host)?'Xiaohongshu':'Kuaishou';
  const read=async u=>{
    const res=await fetch('/fetch?url='+encodeURIComponent(u));if(!res.ok)throw Error('unavailable');return res.json();
  };
  const getId=u=>u.match(/\/(?:slides|video|item|note)\/(\d{10,22})(?:\/|$|[?#])/)?.[1] || u.match(/[?&](?:modal_id|aweme_id|item_ids?)=(\d{10,22})\b/)?.[1];
  if(kind==='Douyin'){
    let id=getId(url);
    if(!id){let page=await read(url);id=getId(page.url);if(id){const res=extractPage(page.html,kind,id);if(res)return res}}
    if(id)return extractPage((await read('https://www.iesdouyin.com/share/video/'+id+'/')).html,kind,id);
    return null;
  }
  const page=await read(url);
  return extractPage(page.html,kind,page.url.match(/\/(?:explore|discovery\/item|notes)\/([\w-]+)/)?.[1]);
}
