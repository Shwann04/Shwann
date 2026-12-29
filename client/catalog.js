// Built into both the public landing page and the web workspace, never the native updater.
const catalogMeta=document.getElementById('releaseCatalog');
function readCatalog(fallback){
 if(catalogMeta?.content){
  try{return JSON.parse(decodeURIComponent(catalogMeta.content))}catch{}
 }
 return {version:fallback.android.name.split('-')[1],files:fallback,source:'bundled',checkedAt:0};
}
function watchCatalog(initial,apply){
 if(!catalogMeta?.content)return;
 let last=initial.source==='github'?initial.checkedAt:0,pending=false;
 async function refresh(){
  if(pending||document.hidden||Date.now()-last<60000)return;
  pending=true;last=Date.now();
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),8500);
  try{
   const response=await fetch('/api/releases',{signal:stop.signal,cache:'no-store',credentials:'omit',redirect:'error'});
   if(!response.ok)return;
   const data=await response.json();
   if(data.files&&/^\d+\.\d+(?:\.\d+){0,2}$/.test(data.version))apply(data);
  }catch{/* Keep the validated server snapshot when offline. */}
  finally{clearTimeout(timer);pending=false}
 }
 window.addEventListener('pageshow',refresh);
 window.addEventListener('online',refresh);
 document.addEventListener('visibilitychange',refresh);
 setInterval(refresh,300000);
}
