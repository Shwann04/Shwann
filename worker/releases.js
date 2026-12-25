// Public downloads are selected from an immutable, build-time allowlist.
const releases=/* RELEASES */{};
const signedAndroid=/* PRIVATE_APK */'';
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
 const file=releases[kind],tag='"'+file.sha256+'"';
 const options={'Accept-Ranges':'bytes','ETag':tag,'Vary':'Cookie','Cache-Control':'private, no-store, no-transform'};
 const match=req.headers.get('If-Range');
 const range=rangeOf(match&&match!==tag?null:req.headers.get('Range'),file.size);
 if(range===false)return new Response(null,{status:416,headers:{...options,'Content-Range':'bytes */'+file.size}});
 const key='release/2.4.1/'+kind+'/'+file.sha256;
 const head=req.method==='HEAD';
 try{
  // Only called after secureEndpoint has checked the policy, session and download limits.
  const obj=kind==='android'?privateAndroid(head,range,file.size):head?await env.BUCKET.head(key):await env.BUCKET.get(key,range?{range}:undefined);
  if(!obj&&kind!=='android'){
    // Public, version-pinned installers. Request has passed the original access checks.
    const url='https://github.com/Shwann04/Shwann/releases/download/v2.4.1/'+encodeURIComponent(file.name);
    return new Response(null,{status:302,headers:{...sec,...options,Location:url,'X-Checksum-SHA256':file.sha256}});
  }
  if(!obj||obj.size!==file.size)throw Error('object absent');
  const headers={...sec,...options,'Content-Type':file.mime,'Content-Disposition':'attachment; filename="'+file.name+'"',
    'Content-Length':String(range?range.length:file.size),'X-Checksum-SHA256':file.sha256};
  if(range)headers['Content-Range']='bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+file.size;
  return new Response(head?null:obj.body,{status:range?206:200,headers});
 }catch{return json({error:'download_unavailable'},503)}
}
