// Exercise the built Worker with isolated storage, a fake clock and synthetic releases.
import assert from 'node:assert/strict';
import {localDatabase} from './local-db.mjs';
import {readFileSync} from 'node:fs';
const local=localDatabase({locked:false});
const {env}=local;
delete env.SHWANN_OFFLINE_TEST;
const origin='https://test.invalid';
const upstream='https://github.com/Shwann04/Shwann/releases/download/';
let now=Date.now(),calls=0,record=null;
const oldNow=Date.now,oldFetch=globalThis.fetch;
const fixture=(v='8.0.1')=>{
 const tag='v'+v;
 return {tag_name:tag,draft:false,prerelease:false,body:'not a file name',
  assets:['Android.apk','macOS-Universal.dmg','Setup-x64.exe','Offline.html'].map((s,i)=>{
   const name='Shwann-'+v+'-'+s;
   return {state:'uploaded',name,size:(i+1)*4194304,digest:'sha256:'+String(i+1).repeat(64),browser_download_url:upstream+tag+'/'+name};
  })};
};
let release=fixture();
env.BUCKET={
 async get(key){assert.equal(key,'release/catalog/github-v1.json');return record&&{json:async()=>JSON.parse(record)}},
 async put(key,value){assert.equal(key,'release/catalog/github-v1.json');record=value}
};
const entry=async id=>(await import('../dist/server/index.js?case='+id)).default;
let worker=await entry(1);
const request=(path,method='GET',extra={})=>worker.fetch(new Request(origin+path,{method,headers:extra}),env);
const get=async path=>(await request(path)).text();
const latest=async()=>await(await request('/api/releases')).json();
const advance=()=>now+=301000;
try{
 Date.now=()=>now;
 globalThis.fetch=async (url,opts)=>{
  assert.equal(url,'https://api.github.com/repos/Shwann04/Shwann/releases/latest');
  assert.equal(opts.redirect,'error');
  assert.equal(opts.credentials,'omit');
  assert(!Object.keys(opts.headers).some(k=>/cookie|authorization/i.test(k)));
  calls++;
  return release?Response.json(release):new Response(null,{status:403});
 };
 const info=await latest();
 assert.equal(info.source,'github');
 assert.equal(info.version,'8.0.1');
 assert.equal(Object.keys(info.files).length,4);
 assert(!record.includes('not a file name'));
 const home=await get('/');
 assert.match(home,/GitHub 正式版 · v8\.0\.1/);
 assert.match(home,/Shwann 小帅子 8\.0\.1/);
 assert(!home.includes('2.4.7')&&!home.includes('{{'));
 for(const file of Object.values(info.files))assert(home.includes('href="'+file.url+'"'));
 for(const page of ['/app','/app/','/index.html']){
  const html=await get(page);
  const snapshot=JSON.parse(decodeURIComponent(html.match(/name="shwann-release" content="([^"]+)"/)[1]));
  assert.deepEqual(snapshot,info);
  assert(!html.includes('<title>Shwann 小帅子 · 8.0.1 云端版'));
 }
 for(const path of ['/android','/android?lang=en']){
  const android=await get(path);
  assert(android.includes(info.files.android.name)&&android.includes(info.files.android.sha256)&&android.includes('4.0 MB'));
 }
 for(const kind of ['android','mac','windows']){
  const f=info.files[kind];
  for(const method of ['HEAD','GET']){
   const r=await request('/download/'+kind,method,{Cookie:'user=private'});
   assert.equal(r.status,302);
   assert.equal(r.headers.get('Location'),f.url);
   assert.equal(r.headers.get('X-Checksum-SHA256'),f.sha256);
   assert.equal(r.headers.get('Referrer-Policy'),'no-referrer');
  }
 }
 assert.equal((await request('/api/releases','POST')).status,405);
 assert.equal((await request('/download/unknown')).status,404);
 assert.equal((await request('/api/releases','HEAD')).body,null);
 assert.equal(calls,1);
 worker=await entry(2);
 assert.deepEqual(await latest(),info);
 assert.equal(calls,1);
 console.log('PASS live home, workspace, Android, 3 package redirects, metadata, durable cache, isolation');
 advance();release=fixture('8.1.0');
 release.assets[0].state='starter';
 release.assets[1].browser_download_url='https://example.invalid/mac.dmg';
 release.assets[2].digest='';
 const partial=await latest();
 assert.equal(partial.version,'8.1.0');
 assert.deepEqual(Object.keys(partial.files),['offline']);
 assert.equal((await request('/download/android')).status,503);
 assert((await get('/android')).includes('暂未提供 APK'));
 assert(!(await get('/')).includes('example.invalid'));
 advance();release=fixture('8.1.0');
 const repaired=await latest();
 assert.equal(Object.keys(repaired.files).length,4);
 assert.equal((await request('/download/android')).headers.get('Location'),repaired.files.android.url);
 console.log('PASS partial release, invalid URL and digest, missing APK, later upload');
 for(const invalid of [{draft:true},{prerelease:true},{tag_name:'../test'},{tag_name:'v9.0.1-alpha'},null]){
  advance();release=invalid&&{...fixture('9.0.1'),...invalid};
  worker=await entry(calls+8);
  const cached=await latest();
  assert.equal(cached.source,'cached');
  assert.equal(cached.version,'8.1.0');
  assert.deepEqual(cached.files,repaired.files);
 }
 record=null;worker=await entry(99);advance();
 const fallback=await latest();
 assert.equal(fallback.source,'bundled');
 assert.equal(fallback.files.android.name,JSON.parse(readFileSync('releases.json','utf8')).android.name);
 advance();release=fixture('9.0.0');
 assert.equal((await latest()).version,'9.0.0');
 // Concurrent cold starts: one GitHub request fails while another worker finishes a fresh sync.
 const stored=record;
 record=null;release=null;worker=await entry(101);
 const getRecord=env.BUCKET.get;
 let reads=0;
 env.BUCKET.get=async key=>{
  if(++reads===2)record=stored;
  return getRecord(key);
 };
 assert.equal((await latest()).source,'github');
 env.BUCKET.get=getRecord;
 record=null;worker=await entry(102);
 assert.equal((await latest()).source,'bundled');
 record=stored;
 const other=await latest();
 assert.equal(other.version,'9.0.0');
 assert.equal(other.source,'github');
 assert.ok(other.files.offline.url.endsWith('-Offline.html'));
 console.log('PASS concurrent cold start, fresh shared cache overrides local error backoff');
 local.db.exec('UPDATE access_settings SET locked=1');
 assert.equal((await request('/download/android')).status,401);
 local.db.exec('UPDATE access_settings SET paused=1');
 assert.equal((await request('/download/mac')).status,503);
 console.log('PASS draft/pre-release exclusion, API outage, recovery, invitation and pause policy');
}finally{
 Date.now=oldNow;globalThis.fetch=oldFetch;local.db.close();
}
