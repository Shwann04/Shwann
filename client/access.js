// A retry is safe for this read only. Never replay invitation or other POSTs.
function parseAccess(status,text){
 if(status===429)throw Error('wait');
 if(status===401||status===403)throw Error('refused');
 if(status>=500)throw Error('unavailable');
 if(status!==200)throw Error('unexpected');
 let data;try{data=JSON.parse(text)}catch{throw Error('unexpected')}
 if(!data||['locked','allowed','paused'].some(k=>typeof data[k]!=='boolean'))throw Error('unexpected');
 return data;
}
function accessByXHR(ms){
 return new Promise((resolve,reject)=>{
  const x=new XMLHttpRequest();
  x.open('GET','/api/access',true);x.timeout=ms;
  x.setRequestHeader('Accept','application/json');
  x.onerror=x.onabort=()=>reject(Error('network'));
  x.ontimeout=()=>reject(Error('timeout'));
  x.onload=()=>{
   try{
    if(x.responseURL&&new URL(x.responseURL).origin!==location.origin)throw Error('unexpected');
    resolve(parseAccess(x.status,x.responseText));
   }catch(err){reject(err)}
  };
  x.send();
 });
}
async function accessOnce(retry){
 const ms=retry?9500:5500;
 if((retry||typeof fetch!=='function')&&typeof XMLHttpRequest==='function')return accessByXHR(ms);
 const abort=typeof AbortController==='function'?new AbortController():null;
 let clock;
 try{
  const limit=new Promise((_,reject)=>{clock=setTimeout(()=>{reject(Error('timeout'));if(abort)abort.abort()},ms)});
  const response=fetch('/api/access',{credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json'},...(abort?{signal:abort.signal}:{})})
   .then(async r=>parseAccess(r.status,await r.text()));
  return await Promise.race([response,limit]);
 }finally{clearTimeout(clock)}
}
async function readAccess(fresh,notify){
 try{return await accessOnce(false)}
 catch(err){
  if(!fresh()||err.message==='refused'||err.message==='wait')throw err;
  notify();
  await new Promise(done=>setTimeout(done,450));
  if(!fresh())throw Error('cancelled');
  return accessOnce(true);
 }
}
