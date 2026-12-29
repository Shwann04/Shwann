// Run scripts/build.mjs to include the parser and static files in this Worker.
const WEB_DEPLOYMENT=/* WEB_DEPLOYMENT */{};
const ASSET_PATHS=/* ALIASES */{};
const VERSIONED_FILES=new Set([...Object.values(ASSET_PATHS),'/folder.webp']);
const FILES=/* ASSETS */{};
const PUBLIC_PATHS=new Map([
  ['/', '/home.html'], ['/app','/index.html'], ['/app/','/index.html'],
  ['/admin','/admin.html'], ['/app/install.png','/install.png']
]);
// The 2.4.2 shell can survive a rollout without the controls required by bindShareForm.
// Supply these before mobile.js initializes, without reloading or clearing typed text.
function upgradeLegacyForm(version){
 const get=id=>document.getElementById(id);
 if(!get('share')||!get('clear'))return;
 if(!get('shareInfo')){
  const status=document.createElement('div');
  status.id='shareInfo';
  status.setAttribute('role','status');
  get('share').after(status);
  get('share').setAttribute('aria-describedby',status.id);
 }
 if(!get('stopBatch')){
  const button=document.createElement('button');
  Object.assign(button,{id:'stopBatch',type:'button',hidden:true,className:'plain',textContent:'停止'});
  get('clear').before(button);
 }
 if(get('inviteCode'))Object.assign(get('inviteCode'),{placeholder:'6–32 · A–Z / 0–9',autocapitalize:'none'});
 if(version){
  for(const el of document.querySelectorAll('title,#logo small,#version')){
   for(const n of el.childNodes)if(n.nodeType===3)n.data=n.data.replace(/\d+\.\d+\.\d+/,version);
  }
 }
}
/* PARSER */
const POST=/^(?:[a-z0-9-]+\.)*(?:douyin|iesdouyin|kuaishou|gifshow|chenzhongtech|xiaohongshu|xhslink|rednote)\.com$/;
const CDN=/^v5-dy-ov-experiment\.zjcdn\.com$|^(?:[a-z0-9-]+\.)*(?:douyinpic|douyinvod|douyin|iesdouyin|snssdk|bytecdn|byteimg|ixigua|365yg|xhscdn|xiaohongshu|rednote|kwimgs|yximgs|gifshow|kuaishou|kwai|ksapisrv|kwaicdn|kwaivideo|kspkg|douyincdn|bytevcloud|douyincdn|douyinstatic)\.(?:com|net|cn)$/;
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const limits=new Map();
const sec={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'geolocation=(), microphone=(), camera=()'};
function json(data,status=200){return Response.json(data,{status,headers:{...sec,'Cache-Control':'private, no-store'}})}
// This edge is selected by the public player in some hosting regions.
// Never expose the server-region URL to the browser or accept it as a submitted URL.
const PLAYER_EDGE=/^v5-hl-mly-ov\.zjcdn\.com$/;
const PLAYBACK_MIRROR=/^vbbhbguhvujhid\.jspcdn\.cn$/;
function checked(raw,pattern){
  if(typeof raw!=='string'||raw.length>16384||!/^https:\/\//i.test(raw)||/[\s\\]/.test(raw))throw Error('invalid');
  const u=new URL(raw);
  if(!pattern.test(u.hostname)||(u.port&&!(pattern===PLAYBACK_MIRROR&&u.port==='20443'))||u.username||u.password||u.protocol!=='https:')throw Error('invalid');
  u.hash='';return u.href;
}
function cleanMedia(raw){try{return checked(raw,CDN)}catch{return ''}}
async function requestUpstream(raw,pattern,headers,timeout=12500,stop){
  const deadline=Date.now()+timeout;
  let from='';
  for(let step=0;step<6;step++){
    let url;
    try{
      // This media mirror is only valid for a redirect from the matching Douyin CDN.
      const to=new URL(raw);
      const mirror=pattern===CDN&&/^[a-z0-9-]+\.douyinvod\.com$/i.test(from)&&
        PLAYBACK_MIRROR.test(to.hostname)&&to.pathname.startsWith('/'+from+'/');
      const edge=pattern===CDN&&from==='aweme.snssdk.com'&&PLAYER_EDGE.test(to.hostname);
      url=checked(raw,mirror?PLAYBACK_MIRROR:edge?PLAYER_EDGE:pattern);
      from=to.hostname;
    }catch{throw Error('restricted')}
    const remaining=deadline-Date.now();
    if(remaining<=0||stop?.aborted)throw Error('network');
    const control=new AbortController();
    const abort=()=>control.abort();
    stop?.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(abort,remaining);
    let r;
    try{r=await fetch(url,{redirect:'manual',headers:{'User-Agent':UA,...headers},signal:control.signal})}
    catch{throw Error('network')}
    finally{clearTimeout(timer);stop?.removeEventListener("abort",abort)}
    if(r.status===200)return {r,url};
    if(r.body)await r.body.cancel().catch(()=>{});
    if(![301,302,303,307,308].includes(r.status)||!r.headers.get('Location'))throw Error('platform_'+r.status);
    raw=new URL(r.headers.get('Location'),url).href.replace(/^http:/i,'https:');
  }
  throw Error('redirect');
}
async function bounded(response,max,timeout=7500){
  if(!response.body||Number(response.headers.get('Content-Length'))>max)throw Error('length');
  const reader=response.body.getReader(),dec=new TextDecoder();
  let total=0,out='',expired=false;
  const timer=setTimeout(()=>{expired=true;reader.cancel().catch(()=>{})},timeout);
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(expired)throw Error('network');
      if(done)break;
      total+=value.byteLength;if(total>max)throw Error('length');
      out+=dec.decode(value,{stream:true});
    }
    return out+dec.decode();
  }finally{clearTimeout(timer);await reader.cancel().catch(()=>{})}
}
async function read(raw){
  // Some mobile share pages negotiate an empty client-rendered shell for an explicit HTML-only Accept.
  const headers={Accept:'*/*','Accept-Language':'zh-CN,zh;q=0.9'};
  const {r,url}=await requestUpstream(raw,POST,headers);
  const page=new URL(url);
  if(/\/(?:error|access-denied)\/?$/i.test(page.pathname)){
    if(r.body)await r.body.cancel().catch(()=>{});
    throw Error(page.searchParams.get('error_code')==='300011'?'platform_restricted':'restricted');
  }
  if(/\/(?:login|captcha|verify|404|livestream|security)(?:[/?]|$)/i.test(new URL(url).pathname)){
    if(r.body)await r.body.cancel().catch(()=>{});
    throw Error('restricted');
  }
  if(!r.body)throw Error('no_data');
  const html=await bounded(r,4000000,9000);
  if(!/(?:__INITIAL_STATE__|INIT_STATE|_ROUTER_DATA|__INITIAL_DATA__)\s*=/.test(html)&&!url.includes('douyin.com/')){
    if(/verifycenter|captcha|身份验证|安全验证|登录后|访问受限/i.test(html))throw Error('restricted');
    if(!/og:video|application\/ld\+json/i.test(html))throw Error(html.length<3000?'short_page':'no_data');
  }
  return {url,html};
}
const transient=e=>['network','platform_502','platform_503','platform_504'].includes(e.message);

// Each fallback belongs to the same image and must come from the upstream page.
function routes(item){
  const byImage=new Map();
  for(const img of (item.imageSources||[]).slice(0,100)){
    const key=cleanMedia(media(img));
    const list=img?.url_list;
    // Keep CDN retries on the same rendition, including its transformation path.
    if(!key||!Array.isArray(list))continue;
    const urls=list.slice(0,10).map(s=>cleanMedia(media(s))).filter(Boolean);
    if(!urls.length)continue;
    const host=new URL(urls[0]).hostname;
    byImage.set(key,[key,urls.find(s=>new URL(s).hostname!==host && new URL(s).pathname===new URL(key).pathname)].filter(Boolean));
  }
  return {platform:item.platform,video:item.video_url,images:item.image_list.map(url=>byImage.get(url)||[url])};
}

// Bounded, per-instance metadata only. No cookies, media bytes or raw submitted links.
const recent=new Map();
async function memoKey(client,url){
  if(!/(?:^|\.)(?:douyin|iesdouyin|kuaishou|gifshow|chenzhongtech)\.com$/.test(new URL(url).hostname))return '';
  const key=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(client+'\n'+url));
  return Array.from(new Uint8Array(key)).join('.');
}
function remember(key,value){
  if(!key||JSON.stringify(value).length>100000)return;
  recent.delete(key);
  if(recent.size>=32)recent.delete(recent.keys().next().value);
  recent.set(key,{value,until:Date.now()+90000});
}
async function fetchFile([main,backup],headers){
  if(!backup){
    try{return await requestUpstream(main,CDN,headers,7200)}
    catch(e){
      if(!transient(e))throw e;
      return requestUpstream(main,CDN,headers,10000);
    }
  }
  // Avoid waiting for a dead CDN before starting a second server for this file.
  const controllers=[new AbortController(),new AbortController()];
  const get=(url,id)=>requestUpstream(url,CDN,headers,11000,controllers[id].signal)
    .then(value=>({id,value}),error=>({id,error}));
  const first=get(main,0);
  let timer;
  const slow=new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2300)});
  const early=await Promise.race([first,slow]);
  clearTimeout(timer);
  if(early?.value)return early.value;
  if(early?.error&&!transient(early.error))throw early.error;
  const second=get(backup,1);
  if(early){
    const result=await second;
    if(result.error)throw result.error;
    return result.value;
  }
  const winner=await Promise.race([first,second]),other=winner.id===0?second:first;
  if(winner.value||!transient(winner.error)){
    controllers[1-winner.id].abort();
    other.then(o=>o.value?.r.body?.cancel()).catch(()=>{});
    if(winner.error)throw winner.error;
    return winner.value;
  }
  const result=await other;
  if(result.error)throw result.error;
  return result.value;
}
// Expose only the CDN URL returned by the platform. The original route remains
// available for cloud downloads if a browser cannot read the CDN response.
async function directVideo(item){
  if(item.platform!=='Douyin'||!item.video_url)return '';
  const src=new URL(item.video_url);
  if(src.hostname!=='aweme.snssdk.com')return '';
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),2600);
  try{
    const r=await fetch(src.href,{method:'HEAD',redirect:'manual',headers:{'User-Agent':UA,Referer:'https://www.douyin.com/'},signal:ctl.signal});
    if(![301,302,303,307,308].includes(r.status)||!r.headers.has('location'))return '';
    const url=new URL(r.headers.get('location'),src);
    if(!url.hostname.endsWith('.douyinvod.com')&&url.hostname!=='v5-dy-ov-experiment.zjcdn.com')return '';
    return cleanMedia(url.href.replace(/^http:/i,'https:'));
  }catch{return ''}
  finally{clearTimeout(timer)}
}
async function imageBuffer(body){
  const rd=body.getReader(),parts=[];
  let bytes=0,timeout=false;
  const timer=setTimeout(()=>{timeout=true;rd.cancel().catch(()=>{})},15000);
  try{
    for(;;){
      const {value,done}=await rd.read();
      if(timeout)throw Error('network');
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>12*1024**2)throw Error('length');
      parts.push(value);
    }
    if(!bytes)throw Error('network');
    const data=new Uint8Array(bytes);
    let offset=0;
    for(const part of parts){data.set(part,offset);offset+=part.length}
    return data;
  }finally{clearTimeout(timer);rd.cancel().catch(()=>{})}
}
function imageMime(b){
  const tag=(i,n)=>String.fromCharCode(...b.subarray(i,i+n));
  if(b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
  if(b[0]===137&&tag(1,3)==='PNG')return 'image/png';
  if(tag(0,4)==='RIFF'&&tag(8,4)==='WEBP')return 'image/webp';
  if(tag(0,4)==='GIF8')return 'image/gif';
  if(tag(4,8)==='ftypavif')return 'image/avif';
  return '';
}
async function download(result,index){
  const files=index===-1?(result.video?[result.video]:null):result.images[index];
  if(!files)return json({error:'not_found'},404);
  const ref={Douyin:'douyin',Xiaohongshu:'xiaohongshu',Kuaishou:'kuaishou'}[result.platform];
  const headers={Referer:'https://www.'+ref+'.com/','Accept-Encoding':'identity'};
  const {r}=await fetchFile(files,headers);
  let type=(r.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
  let size=Number(r.headers.get('content-length')),body=r.body;
  const encoded=r.headers.get('content-encoding')&&r.headers.get('content-encoding')!=='identity';
  if(index>=0&&body&&size<=12*1024**2&&(!size||encoded||!type||type==='application/octet-stream')){
    body=await imageBuffer(body);
    type=imageMime(body);
    size=body.byteLength;
  }
  const ext={'video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm','image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/avif':'avif','image/heic':'heic','image/gif':'gif'}[type];
  if(!body||!ext||!type.startsWith(index<0?'video/':'image/')||!Number.isSafeInteger(size)||size<1||size>80*1024**2||(encoded&&body===r.body)){
    if(r.body)await r.body.cancel().catch(()=>{});
    return json({error:'direct_only'},422);
  }
  return new Response(body,{headers:{...sec,'Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; sandbox",'Content-Disposition':'attachment; filename="Shwann-'+Date.now()+'.'+ext+'"','Content-Type':type,'Content-Length':String(size)}});
}
async function api(req,path,client){
  if(req.method!=='POST')return json({error:'method'},405);
  if(req.headers.get('Origin')!==new URL(req.url).origin||!req.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'origin'},403);

  const now=Date.now(),bucket=limits.get(client);
  if(limits.size>=1024)limits.delete(limits.keys().next().value);
  if(!bucket||bucket.until<now)limits.set(client,{until:now+60000,n:1});
  else if(++bucket.n>40)return json({error:'wait'},429);
  let url,index;
  try{
    const data=JSON.parse(await bounded(req,16384));
    url=checked(data.url,POST);index=data.index;
    if(new URL(url).pathname==='/'||url.length>8192)throw Error('invalid');
    if(path==='/api/download'&&(!Number.isInteger(index)||index< -1||index>=80))throw Error('invalid');
  }catch{return json({error:'invalid'},400)}
  try{
    const key=await memoKey(client,url);
    for(const [id,entry] of recent)if(entry.until<=Date.now())recent.delete(id);
    if(path==='/api/download'&&key&&recent.has(key)){
      try{return await download(recent.get(key).value,index)}
      catch(e){recent.delete(key);throw e}
    }
    const item=await parseMobile(url);
    if(!item)throw Error('missing');
    item.video_url=cleanMedia(item.video_url);
    item.cover_url=cleanMedia(item.cover_url);
    item.image_list=item.image_list.map(cleanMedia).filter(Boolean).slice(0,80);
    if(!item.video_url&&!item.image_list.length)throw Error('format');
    const sources=routes(item);
    if(path==='/api/download'){
      const file=await download(sources,index);
      if(file.ok)remember(key,sources);
      return file;
    }
    const direct=await directVideo(item);
    if(direct)item.direct_video=direct;
    if(sources.platform==='Douyin'&&sources.images.length)item.direct_images=sources.images.map(a=>a[0]);
    remember(key,sources);
    return json(item);
  }catch(e){
    const error=/^(?:invalid|length|network|redirect|restricted|platform_restricted|short_page|no_data|missing|format|platform_\d{3})$/.test(e.message)?e.message:'unavailable';
    return json({error},422)
  }
}
function decodeAsset(data){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(data);
  const raw=atob(data),buf=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);
  return buf;
}
export default {
  async fetch(req,env,ctx){
    const u=new URL(req.url),path=u.pathname;
    if(path==='/books/24264.txt' && req.method==='GET'){
      // Only this fixed public-domain edition. Never forward credentials or user URLs.
      try{
        const source=await fetch('https://www.gutenberg.org/cache/epub/24264/pg24264.txt',{redirect:'error',signal:AbortSignal.timeout(22000),cf:{cacheEverything:true,cacheTtl:86400}});
        if(source.status!==200||!source.headers.get('Content-Type')?.startsWith('text/plain'))throw Error('unavailable');
        const book=await bounded(source,4000000,18000);
        if(!book.includes('END OF THE PROJECT GUTENBERG'))throw Error('invalid');
        return new Response(book,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*','X-Content-Type-Options':'nosniff'}});
      }catch{return json({error:'source_unavailable'},503)}
    }
    if(path==='/api/web-version'){
      if(!['GET','HEAD'].includes(req.method))return json({error:'method'},405);
      const result=json(WEB_DEPLOYMENT);
      return req.method==='HEAD'?new Response(null,{headers:result.headers}):result;
    }
    if(path==='/api/releases'){
      if(!['GET','HEAD'].includes(req.method))return json({error:'method'},405);
      const result=json(await getCatalog(env));
      return req.method==='HEAD'?new Response(null,{headers:result.headers}):result;
    }
    if(path==='/android'||path==='/android/')return androidPage(req,env);
    if(path.startsWith('/download/')||['/api/access','/api/control','/api/invite','/api/forget','/api/permit','/api/parse','/api/download'].includes(path)){
      try{return await secureEndpoint(req,env,path)}catch{return json({error:'unavailable'},503)}
    }
    if(!['GET','HEAD'].includes(req.method))return json({error:'method'},405);
    // Older workspaces loaded the QR relative to /app/ instead of the site root.
    // During rollout an older HTML response may still point at the previous build.
    // Only supply public versioned files, with revalidation for these old URLs.
    const legacy=path.match(/^\/assets\/[a-f0-9]{14}(\/[^/]+)$/)?.[1];
    const key=PUBLIC_PATHS.get(path)||ASSET_PATHS[path]||(VERSIONED_FILES.has(legacy)?legacy:path);
    if((key==='/home.html'||key==='/index.html')&&req.method==='GET'&&env?.DB){
      const visit=Promise.resolve().then(()=>countSQL(env.DB,'views',Date.now()).run()).catch(()=>{});
      if(ctx?.waitUntil)ctx.waitUntil(visit);else await visit;
    }
    if(!Object.hasOwn(FILES,key))return json({error:'not_found'},404);
    const [mime,data,b64]=FILES[key];
    const headers={...sec,'Content-Type':mime,'Cache-Control':key.startsWith('/admin')?'private, no-store':'no-cache',
      'Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob: https:; media-src 'self' blob: https:; connect-src 'self' https://v5-dy-ov-experiment.zjcdn.com https://*.douyinvod.com https://*.douyinpic.com https://*.kwimgs.com https://*.yximgs.com; object-src 'none'; base-uri 'none'; frame-src 'none'; frame-ancestors 'none'; form-action 'self'"};
    if(key==='/index.html')headers['Content-Security-Policy']=headers['Content-Security-Policy'].replace("connect-src 'self'", "connect-src 'self' https://tongyi-mai-z-image-turbo.hf.space https://hugging-apps-qwen-image-2-1-prompt-enhancer.hf.space https://prithivmlmods-qwen3-vl-outpost.hf.space");
    if(ASSET_PATHS[path])headers['Cache-Control']='public, max-age=31536000, immutable';
    if(key.startsWith('/Shwann-')){
      headers['Content-Disposition']='inline; filename="'+key.slice(1)+'"';
      headers['Cache-Control']='public, max-age=3600';
      if(mime==='application/pdf')headers['Content-Security-Policy']="frame-ancestors 'none'; base-uri 'none'";
    }
    if(key==='/sw.js')headers['Service-Worker-Allowed']='/';
    if(key==='/mobile.js'&&legacy&&!ASSET_PATHS[path]){
      const version=FILES['/index.html'][1].match(/<title>[^<]*?(\d+\.\d+\.\d+)/)?.[1]||'';
      // The links script may still be cached from before bindShareForm existed.
      const adapter="'use strict';\n"+FILES['/links.js'][1]+"\n;("+upgradeLegacyForm.toString()+")('"+version+"');\n";
      return new Response(req.method==='HEAD'?null:adapter+data,{headers});
    }
    // Embed the cover in the HTML response, keeping one copy in the Worker bundle.
    let value=data;
    if(key==='/home.html'||key==='/index.html'){
      value=renderCatalog(data,await getCatalog(env),key==='/home.html');
      if(key==='/home.html')value=value.replace('{{COVER_24}}',()=>FILES['/Shwann-2.4-cover.webp'][1]);
    }
    return new Response(req.method==='HEAD'?null:b64?decodeAsset(value):value,{headers});
  }
};
