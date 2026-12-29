const releases=/* RELEASES */{};
const signedAndroid=/* PRIVATE_APK */'';
// Public release metadata is separate from the web build and the private installer mirrors.
const repoReleases='https://github.com/Shwann04/Shwann/releases';
const releaseAPI='https://api.github.com/repos/Shwann04/Shwann/releases/latest';
const releaseSuffix={windows:'Setup-x64.exe',mac:'macOS-Universal.dmg',android:'Android.apk',offline:'Offline.html'};
const mirrorVersion=releases.android.name.split('-')[1];
const catalogKey='release/catalog/github-v1.json';
const catalogTTL=300000;
let catalogMemo,refreshAfter=0;

function releaseCatalog(raw,checkedAt){
 const tag=raw.tag_name;
 if(raw.draft!==false||raw.prerelease!==false||typeof tag!=='string'||!/^v?\d{1,6}\.\d{1,6}(?:\.\d{1,6}){0,2}$/.test(tag)||!Array.isArray(raw.assets))throw Error('Invalid release');
 const version=tag.replace(/^v/,''),files={};
 for(const [kind,suffix] of Object.entries(releaseSuffix)){
  const name='Shwann-'+version+'-'+suffix;
  const url=repoReleases+'/download/'+tag+'/'+name;
  const matches=raw.assets.filter(a=>a?.name===name);
  if(matches.length!==1)continue;
  const a=matches[0];
  if(a.state!=='uploaded'||a.browser_download_url!==url||!Number.isSafeInteger(a.size)||a.size<=0||!/^sha256:[a-f0-9]{64}$/.test(a.digest))continue;
  files[kind]={name,size:a.size,sha256:a.digest.slice(7),url};
 }
 return {version,tag,checkedAt,files,source:'github'};
}
function builtInCatalog(){
 const tag='v'+mirrorVersion;
 const files={};
 for(const [kind,f] of Object.entries(releases))files[kind]={...f,url:repoReleases+'/download/'+tag+'/'+f.name};
 return {version:mirrorVersion,tag,checkedAt:0,files,source:'bundled'};
}
// A second read after a failed fetch can pick up a simultaneous refresh in another isolate.
async function readCatalogCache(bucket){
 if(!bucket?.get)return;
 try{
  const saved=await (await bucket.get(catalogKey))?.json();
  const now=Date.now();
  if(!saved||!Number.isSafeInteger(saved.at)||saved.at<=0||saved.at>now+5000||saved.at<(catalogMemo?.checkedAt||0))return;
  const cached=releaseCatalog(saved.release,saved.at);
  if(now-saved.at<catalogTTL){
   catalogMemo=cached;
   refreshAfter=saved.at+catalogTTL;
  }else catalogMemo={...cached,source:'cached'};
 }catch{/* Storage failure must not block a public GitHub check. */}
}
async function refreshCatalog(bucket,timeout){
 const requestedAt=Date.now();
 const res=await fetch(releaseAPI,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(timeout),
  headers:{Accept:'application/vnd.github+json','User-Agent':'Shwann-release-catalog'},cf:{cacheTtlByStatus:{'200-299':60,'400-599':0},cacheEverything:true}});
 if(!res.ok||Number(res.headers.get('content-length'))>1048576)return false;
 const current=releaseCatalog(await res.json(),requestedAt);
 if((catalogMemo?.checkedAt||0)>requestedAt)return true;
 catalogMemo=current;
 refreshAfter=requestedAt+catalogTTL;
 // Store only verified file metadata. Visitor data and upstream release notes stay out of R2.
 if(bucket?.put){
  const release={tag_name:current.tag,draft:false,prerelease:false,assets:Object.values(current.files).map(f=>({
   name:f.name,state:'uploaded',size:f.size,digest:'sha256:'+f.sha256,browser_download_url:f.url
  }))};
  try{await bucket.put(catalogKey,JSON.stringify({at:requestedAt,release}))}catch{}
 }
 return true;
}
async function getCatalog(env){
 if(!env||env.SHWANN_OFFLINE_TEST)return builtInCatalog();
 if(catalogMemo?.source==='github'&&Date.now()<refreshAfter)return catalogMemo;
 await readCatalogCache(env.BUCKET);
 // Even during a local backoff, use a newer release already discovered by another instance.
 if(catalogMemo&&Date.now()<refreshAfter)return catalogMemo;
 let retry=false;
 try{if(await refreshCatalog(env.BUCKET,3000))return catalogMemo}
 catch{retry=true}
 await readCatalogCache(env.BUCKET);
 if(catalogMemo?.source==='github'&&Date.now()<refreshAfter)return catalogMemo;
 if(retry&&!catalogMemo?.checkedAt){
  try{if(await refreshCatalog(env.BUCKET,1500))return catalogMemo}catch{}
 }
 if(catalogMemo?.source==='github'&&Date.now()<refreshAfter)return catalogMemo;
 refreshAfter=Date.now()+60000;
 return catalogMemo=catalogMemo?.checkedAt?{...catalogMemo,source:'cached'}:builtInCatalog();
}
function installerSize(bytes){
 return bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':Math.ceil(bytes/1024)+' KB';
}
function renderCatalog(html,info,home){
 // This snapshot gives the first paint and the JS controls the same package data.
 const meta='<meta id="releaseCatalog" name="shwann-release" content="'+encodeURIComponent(JSON.stringify(info))+'">';
 let page=html.replace('<meta charset="utf-8">','<meta charset="utf-8">'+meta);
 if(!home)return page;
 page=page.replaceAll('{{VERSION}}',info.version)
  .replace('{{STATUS}}',info.source==='github'?'GitHub 正式版':info.source==='cached'?'上次同步版本':'内置备用版本');
 for(const kind of Object.keys(releaseSuffix)){
  const f=info.files[kind];
  page=page.replace('{{SIZE_'+kind+'}}',f?installerSize(f.size):'暂不可用')
   .replace('{{LINK_'+kind+'}}',f?'href="'+f.url+'"':'hidden');
 }
 return page;
}
function privateAndroid(head,range,size){
 if(head)return {size};
 const bytes=decodeAsset(signedAndroid);
 return {size:bytes.length,body:range?bytes.subarray(range.offset,range.offset+range.length):bytes};
}
function rangeOf(raw,size){
 if(!raw)return null;
 const m=/^bytes=(\d*)-(\d*)$/i.exec(raw.trim());
 if(!m||!(m[1]||m[2]))return false;
 const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
 const end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=size)return false;
 return {offset:start,length:end-start+1};
}
async function releaseFile(req,env,kind){
 if(!Object.hasOwn(releases,kind))return json({error:'not_found'},404);
 const catalog=await getCatalog(env);
 const file=catalog.files[kind];
 if(!file)return json({error:'asset_unavailable',version:catalog.version},503);
 const original=releases[kind];
 const tag='"'+file.sha256+'"';
 const options={'Accept-Ranges':'bytes','ETag':tag,'Vary':'Cookie','Cache-Control':'private, no-store, no-transform'};
 const redirect=()=>new Response(null,{status:302,headers:{...sec,...options,Location:file.url,'X-Checksum-SHA256':file.sha256,'Referrer-Policy':'no-referrer'}});
 // A bundled APK or private object is usable only if it matches this exact release.
 if(original.name!==file.name||original.sha256!==file.sha256||original.size!==file.size)return redirect();
 const match=req.headers.get('If-Range');
 const range=rangeOf(match&&match!==tag?null:req.headers.get('Range'),file.size);
 if(range===false)return new Response(null,{status:416,headers:{...options,'Content-Range':'bytes */'+file.size}});
 const key='release/'+mirrorVersion+'/'+kind+'/'+file.sha256;
 const head=req.method==='HEAD';
 try{
  // Only called after secureEndpoint has checked the policy, session and download limits.
  const obj=kind==='android'?privateAndroid(head,range,file.size):head?await env.BUCKET.head(key):await env.BUCKET.get(key,range?{range}:undefined);
  if(!obj||obj.size!==file.size)return redirect();
  const headers={...sec,...options,'Content-Type':original.mime,'Content-Disposition':'attachment; filename="'+file.name+'"',
    'Content-Length':String(range?range.length:file.size),'X-Checksum-SHA256':file.sha256};
  if(range)headers['Content-Range']='bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+file.size;
  return new Response(head?null:obj.body,{status:range?206:200,headers});
 }catch{return redirect()}
}
