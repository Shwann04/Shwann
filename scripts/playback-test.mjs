// Run after scripts/build.mjs. Only synthetic fixtures, no network access.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import worker from '../dist/server/index.js';
import {localDatabase} from './local-db.mjs';

const id='example12345';
const marked='https://aweme.snssdk.com/aweme/v1/playwm/?video_id='+id+'&line=0&ratio=720p&logo_name=test';
const normal='https://aweme.snssdk.com/aweme/v1/play/?video_id='+id+'&ratio=720p&line=0';
const cdn='v6-daily-colda.douyinvod.com';
const clean='https://'+cdn+'/file.mp4';
const entry=(...urls)=>({uri:id,url_list:urls});
const video=(...urls)=>({play_addr:entry(...urls)});
const cases=[
  [video(marked),normal],
  [video(marked,clean),clean],
  [{...video(marked),bit_rate:[null,{play_addr:entry(clean)}]},clean],
  [video(clean+'?wm=1',clean+'?wm=0'),clean+'?wm=0'],
  [video(clean+'?water_mark=true'),''],
  [video(marked.replace('aweme.snssdk.com','aweme.snssdk.com.example.org')),''],
  [video(marked.replace('aweme.snssdk.com','aweme.snssdk.com:20443')),''],
  [video(marked.replace(id,'different123')),''],
  [video(marked+'&video_id='+id),''],
  [video(marked+'&signature=example'),''],
  [video(marked.replace(id,'x%26y')),''],
  [video('https://aweme.snssdk.com/playwm/test'),''],
  [{},'']
];
const expected=cases.map(([,result])=>result);
const fileId='1040g0publicimage123456789';
const preview='https://sns-webpic-qc.xhscdn.com/path/'+fileId+'!h5_1080jpg?token=public';
const originalPhoto='https://sns-img-qc.xhscdn.com/'+fileId;
const ksClean='https://example.kwimgs.com/movie?wm=0&signature=exact';
const variants=[{url:ksClean.replace('wm=0','water_mark=true')},{url:ksClean}];
for(const file of ['worker/parser.js','native/common/parser.js','native/mac-common/parser.js','native/windows/lan/parser.js','desktop/app/mobile/parser.js']){
  const box=vm.createContext({URL,URLSearchParams});
  vm.runInContext(readFileSync(file,'utf8'),box,{filename:file});
  assert.deepEqual(cases.map(([v])=>box.preferredPlayback(v)),expected,file);
  assert.equal(box.media(variants),ksClean,file);
  assert.equal(box.media(variants[0]),'',file);
  const image={url:preview,fileId};
  assert.equal(box.originalNoteImage(image),originalPhoto,file);
  assert.equal(box.originalNoteImage({...image,fileId:fileId+'x'}),preview,file);
  const page=s=>'window.__INITIAL_STATE__='+JSON.stringify(s);
  const note=box.extractPage(page({noteData:{imageList:[image]}}),'Xiaohongshu');
  assert.equal(note.cover_url,originalPhoto,file);
  assert.equal(note.image_list[0],originalPhoto,file);
  assert.equal(box.extractPage(page({photo:{mainMvUrls:variants}}),'Kuaishou').video_url,ksClean,file);
}
const py=spawnSync(process.platform==='win32'?'python':'python3',['-B','-c',[
  'import sys,json',
  'sys.path.insert(0,"desktop/app")',
  'from share_parser import preferred_playback,original_note_image,address',
  'preview,key,originalPhoto,variants,ksClean=json.loads(sys.argv[2])',
  'assert original_note_image(dict(url=preview,fileId=key))==originalPhoto',
  'assert original_note_image(dict(url=preview,fileId=key+"x"))==preview',
  'assert address(variants)==ksClean and not address(variants[0])',
  'from mobile_media import CDN, PAGE, allowed, redirect_rule',
  'origin="https://v6-daily-colda.douyinvod.com/test"',
  'for target,kind,ok in json.load(sys.stdin)["redirects"]:',
  ' try: allowed(target,redirect_rule(origin,target,CDN if kind else PAGE))',
  ' except ValueError: assert not ok',
  ' else: assert ok',
  'print(json.dumps([preferred_playback(v) for v in json.loads(sys.argv[1])]))'
].join('\n'),JSON.stringify(cases.map(([v])=>v)),JSON.stringify([preview,fileId,originalPhoto,variants,ksClean])],{input:JSON.stringify({redirects:redirectCases()}),encoding:'utf8'});
assert.equal(py.status,0,py.error?.message||py.stderr);
assert.deepEqual(JSON.parse(py.stdout),expected);
console.log('PASS',cases.length,'playback cases across 5 JS parsers and Windows Python, plus LAN redirects');

function redirectCases(){
  const url='https://vbbhbguhvujhid.jspcdn.cn:20443/'+cdn+'/file.mp4';
  return [
    [url,true,true],[url.replace(':20443',''),true,true],[url,false,false],
    [url.replace(':20443',':8443'),true,false],[url.replace(cdn,'other.douyinvod.com'),true,false],
    [url.replace('vbbhbguhvujhid','other'),true,false]
  ];
}
const {env}=localDatabase({locked:false}),origin='https://shwann.test';
const url='https://www.iesdouyin.com/share/video/123456789012349/';
const api=path=>worker.fetch(new Request(origin+'/api/'+path,{
  method:'POST',body:JSON.stringify({url,index:-1}),
  headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'playback-test'}
}),env);
const mirror=redirectCases()[0][0],original=globalThis.fetch;
try{
  const edge='https://v5-hl-mly-ov.zjcdn.com/file.mp4';
  let redirect=mirror,initial=clean;
  const calls=[];
  globalThis.fetch=async u=>{
    calls.push(u);
    if(u===url)return new Response('window._ROUTER_DATA='+JSON.stringify({loaderData:{item:{item_list:[{video:video(marked)}]}}}));
    if(u===normal)return Response.redirect(initial);
    if(u===clean)return Response.redirect(redirect);
    if(u===mirror||u===edge)return new Response(Uint8Array.of(0,0,1,0),{headers:{'content-type':'video/mp4','content-length':'4'}});
    throw Error('Unexpected destination');
  };
  const preview=await (await api('parse')).json();
  assert.equal(preview.video_url,normal);
  assert.equal(preview.direct_video,clean);
  assert.equal((await api('download')).status,200);
  assert.deepEqual(calls,[url,normal,normal,clean,mirror]);
  for(const [target,media,ok] of redirectCases()){
    if(!media||ok)continue;
    redirect=target;
    assert.equal((await (await api('download')).json()).error,'restricted');
    assert.ok(!calls.includes(target));
  }
  calls.length=0;
  initial=edge;
  assert.equal((await (await api('parse')).json()).direct_video,undefined);
  assert.equal((await api('download')).status,200);
  assert.deepEqual(calls,[url,normal,normal,edge]);
  for(const next of [edge.replace('.com/','.com.example.net/'),edge.replace('.com/','.com:20443/')]){
    initial=next;
    assert.equal((await (await api('download')).json()).error,'restricted');
    assert.ok(!calls.includes(next));
  }
  calls.length=0;
  initial=clean;
  redirect=edge;
  assert.equal((await (await api('download')).json()).error,'restricted');
  assert.ok(!calls.includes(edge));
  initial=mirror;
  assert.equal((await (await api('download')).json()).error,'restricted');
  assert.ok(!calls.includes(mirror));
  console.log('PASS same preview/download route, HTTPS media redirect, unrelated hosts, ports and paths blocked');
}finally{globalThis.fetch=original}
