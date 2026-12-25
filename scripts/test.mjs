import {localDatabase} from './local-db.mjs';
const {env:fixture}=localDatabase({locked:false});
// Run node scripts/build.mjs before this deterministic offline suite.
import {strict as assert} from 'node:assert';
import vm from 'node:vm';
import worker from '../dist/server/index.js';

const origin='https://shwann.test';
function api(path,url,index,client='test'){
  return worker.fetch(new Request(origin+'/api/'+path,{
    method:'POST',body:JSON.stringify({url,index}),
    headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':client}
  }),fixture);
}
const dy='https://www.iesdouyin.com/share/video/123456789012345/';
const ks='https://v.kuaishou.com/demo';
const xhs='https://www.xiaohongshu.com/discovery/item/example?source=webshare';
const images=[1,2].map(i=>({
  url_list:['https://a.douyinpic.com/'+i,'https://b.douyinpic.com/'+i],
  download_url_list:['https://a.douyinpic.com/watermarked/'+i]
}));
const testImage=()=>new Response(Uint8Array.of(1,2,3,4),{headers:{'content-type':'image/jpeg','content-length':'4'}});
let calls=[],scenario='healthy',aborted=false;
const realFetch=globalThis.fetch;
globalThis.fetch=async (url,opts)=>{
  calls.push(url);
  if(url===dy)return new Response('window._ROUTER_DATA='+JSON.stringify({loaderData:{note:{item_list:[{images}]}}}));
  if(url===ks){
    if(opts.headers.Accept!=='*/*')return new Response('window.INIT_STATE = {}');
    const photo=scenario==='album'?{ext_params:JSON.stringify({atlas:{cdn:['a.yximgs.com','b.yximgs.com'],list:['aa.jpg','bb.jpg']}})}:{mainMvUrls:[{url:'https://vid.kwimgs.com/v.mp4'}]};
    return new Response('window.INIT_STATE = '+JSON.stringify({post:{photo}}));
  }
  if(url===xhs){
    if(scenario==='denied')return Response.redirect('https://www.rednote.com/discovery/error?error_code=300011');
    return new Response('window.__INITIAL_STATE__='+JSON.stringify({noteData:{data:{noteData:{noteId:'example',imageList:[{urlDefault:'https://img.xhscdn.com/p.jpg'}]}}}}));
  }
  if(url.startsWith('https://a.')){
    if(scenario==='hang')return new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>{aborted=true;reject(Error('stop'))}));
    if(typeof scenario==='number')return new Response(null,{status:scenario});
  }
  if(url==='https://vid.kwimgs.com/v.mp4')return new Response(Uint8Array.of(0,0,1),{headers:{'content-type':'video/mp4','content-length':'3'}});
  return testImage();
};
try{
  assert.equal((await api('parse','https://invalid.example/item')).status,400);
  assert.equal((await api('parse','https://rednote.com.invalid.example/item')).status,400);
  assert.equal((await api('parse',ks)).status,200);
  let resp=await api('download',ks,-1);
  assert.equal(resp.headers.get('content-type'),'video/mp4');
  assert.equal((await resp.arrayBuffer()).byteLength,3);
  assert.equal(calls.filter(u=>u===ks).length,1,'downloads reuse fresh routes');
  scenario='album';
  let result=await (await api('parse',ks)).json();
  assert.equal(result.image_list.length,2);
  assert.equal(result.imageSources,undefined);
  assert.equal((await api('download',ks,1)).status,200);
  assert.equal(calls.at(-1),'https://a.yximgs.com/bb.jpg');
  scenario='denied';
  assert.equal((await (await api('parse',xhs)).json()).error,'platform_restricted');
  scenario='healthy';
  assert.equal((await api('parse',xhs)).status,200);
  assert.equal((await api('download',xhs,0)).status,200);
  assert.equal((await api('parse',dy)).status,200);
  calls=[];
  await api('download',dy,0,'second user');
  assert.equal(calls[0],dy,'isolated by client');
  for(const mode of [503,'hang',403,429]){
    const preview=await (await api('parse',dy)).json();
    assert.deepEqual(preview.direct_images,preview.image_list);
    calls=[];scenario=mode;
    const f=await api('download',dy,1);
    if(mode===403||mode===429){
      assert.equal(f.status,422);
      assert.deepEqual(calls,images[1].url_list.slice(0,1));
    }else{
      assert.equal(f.status,200);
      assert.deepEqual(calls,images[1].url_list);
      assert.match(f.headers.get('content-disposition'),/^attachment/);
      if(mode==='hang')assert.ok(aborted);
    }
  }
  const script=await (await worker.fetch(new Request(origin+'/mobile.js'))).text();
  const code=script.slice(script.indexOf('async function action('),script.indexOf('function external('));
  const sandbox={Blob,AbortController,clearTimeout,setTimeout,fetch:async()=>testImage()};
  const download=vm.runInNewContext(code+';fetchResult',sandbox);
  assert.equal((await download('download',{})).size,4);
  sandbox.fetch=async()=>new Response(Uint8Array.of(1),{headers:{'Content-Length':'4'}});
  await assert.rejects(download('download',{}),/timeout/);
  sandbox.fetch=async()=>Response.json({error:'platform_restricted'},{status:422});
  await assert.rejects(download('parse',{}),/redBlocked/);
  const adapter=script.slice(script.indexOf('async function getFile('),script.indexOf('function saveButton('));
  const getFile=vm.runInNewContext(adapter+';getFile',Object.assign(sandbox,{URL}));
  const trace=[];
  sandbox.fetch=async(u,o)=>{trace.push(u);if(u.startsWith('https:'))assert.equal(o.credentials,'omit');return testImage()};
  const direct='https://cdn.douyinpic.com/first.jpg';
  assert.equal((await getFile(dy,0,direct)).size,4);
  assert.deepEqual(trace,[direct]);
  trace.length=0;
  sandbox.fetch=async u=>{trace.push(u);if(u.startsWith('https:'))throw new TypeError('offline');return testImage()};
  assert.equal((await getFile(dy,0,direct)).size,4);
  assert.deepEqual(trace,[direct,'/api/download']);
  trace.length=0;
  assert.equal((await getFile(dy,0,'https://cdn.douyinpic.com.example.com/img')).size,4);
  assert.deepEqual(trace,['/api/download']);
  sandbox.fetch=async()=>new Response(null,{status:429});
  await assert.rejects(getFile(dy,0,direct),/wait/);
  scenario='album';await api('parse',ks);
  globalThis.fetch=async()=>new Response(Uint8Array.of(255,216,255,224,1,2,3,4),{headers:{'content-type':'application/octet-stream'}});
  const chunked=await api('download',ks,0);
  assert.equal(chunked.headers.get('content-type'),'image/jpeg');
  assert.equal(chunked.headers.get('content-length'),'8');
  globalThis.fetch=async()=>new Response('<script>text</script>',{headers:{'content-type':'application/octet-stream'}});
  assert.equal((await api('download',ks,0)).status,422);
  const overseas='https://v5-dy-ov-experiment.zjcdn.com/';
  let destination=overseas+'test.mp4';
  const dyVideo='https://www.iesdouyin.com/share/video/123456789012349/';
  globalThis.fetch=async u=>{
    if(u===dyVideo)return new Response('window._ROUTER_DATA='+JSON.stringify({loaderData:{item:{item_list:[{video:{play_addr:{url_list:['https://aweme.snssdk.com/playwm/test','https://aweme.snssdk.com/test']}}}]}}}));
    if(u==='https://aweme.snssdk.com/test')return Response.redirect(destination);
    if(u===overseas+'test.mp4')return new Response(Uint8Array.of(0,0,1,0),{headers:{'content-type':'video/mp4','content-length':'4'}});
    throw new Error('unexpected domain');
  };
  assert.equal((await (await api('parse',dyVideo)).json()).direct_video,destination);
  assert.equal((await api('download',dyVideo,-1)).status,200);
  destination='https://unrelated.zjcdn.com/test.mp4';
  assert.equal((await (await api('parse',dyVideo)).json()).direct_video,undefined);
  assert.equal((await (await api('download',dyVideo,-1)).json()).error,'restricted');
  console.log('PASS: selected Douyin video host and other subdomain rejection');
  console.log('PASS: direct browser download, network fallback, domain check, rate limit, chunked image, non-media rejection');
  console.log('PASS: public metadata, cache isolation, guarded retries, slow CDN cancellation, selected image, video attachment, truncated file, restricted pages');
}finally{globalThis.fetch=realFetch}
