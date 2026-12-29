import vm from 'node:vm';
import app from '../dist/server/index.js';
const source=async path=>(await app.fetch(new Request('https://local.invalid'+path))).text();
const html=await source('/app');
const scripts=await Promise.all(['links','mobile','library','gate'].map(n=>source('/'+n+'.js')));
function make(tag){return {tag,children:[],dataset:{},style:{},classList:{toggle(){},remove(){},add(){}},setAttribute(k,v){this[k]=v},addEventListener(){},appendChild(e){this.children.push(e)},append(e){this.children.push(e)},replaceChildren(){this.children=[]},insertAdjacentHTML(){},getContext(){},close(){},focus(){},scrollIntoView(){},showModal(){},querySelector(){return make('span')}}}
async function harness(fail,legacy=false){
 const dom=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],make()])),handlers={};let calls=[],dest='';
 const doc={getElementById:id=>dom[id],querySelectorAll(){return []},querySelector(){return make()},body:make(),documentElement:make(),createElement:make,addEventListener(k,f){(handlers[k]??=[]).push(f)}};
 const ctx={document:doc,location:{hash:'',origin:'https://local.invalid',assign(p){dest=p}},navigator:{userAgent:'Mozilla/5.0 Android 12 Chrome/90.0',onLine:true},matchMedia:()=>({matches:false}),window:{addEventListener(){},scrollTo(){}},URL,Blob,AbortController,clearTimeout,setTimeout,requestAnimationFrame:f=>f(),fetch:async url=>{calls.push(url);if(fail==='html')return new Response('<html/>');
 if(fail==='timeout')return new Promise(()=>{});
 if(typeof fail==='number'&&fail>100)return new Response('error',{status:fail});
 if(fail===true||fail===calls.length)throw Error('connection failed');return Response.json({locked:true,paused:false,allowed:false})}};
 ctx.setTimeout=(cb,ms)=>setTimeout(cb,Math.min(ms,5));
 if(fail==='xhr'){
  ctx.fetch=async()=>{calls.push('fetch');throw Error('offline')};
  ctx.XMLHttpRequest=class {
   open(method,path){assert.equal(method,'GET');assert.equal(path,'/api/access')}
   setRequestHeader(){}
   send(){calls.push('xhr');this.status=200;this.responseText='{"locked":true,"paused":false,"allowed":false}';this.onload()}
  };
 }
 vm.createContext(ctx);if(legacy)vm.runInContext('Object.hasOwn=undefined',ctx);
 for(const js of scripts)vm.runInContext(js,ctx);
 handlers.DOMContentLoaded.forEach(f=>f());
 await new Promise(r=>setTimeout(r,65));
 let prevented=false,err='';
 try{for(const cb of handlers.click)await cb({preventDefault(){prevented=true},target:{closest:()=>dom.package}})}catch(e){err=e.message}
 return {legacy,calls,fallback:!dom.getAndroid.hidden,detail:dom.reason.textContent,access:dom.accessLabel.textContent,prevented,problem:err,href:dom.package.href,dest};
}

import assert from 'node:assert/strict';
import fs from 'node:fs';
import {localDatabase} from './local-db.mjs';
const base='https://local.invalid';
const {env,code,db}=localDatabase();
const spec=JSON.parse(fs.readFileSync('releases.json','utf8')).android;
env.BUCKET={get:async key=>{
 assert.equal(key,'release/'+spec.name.split('-')[1]+'/android/'+spec.sha256);
 return {size:spec.size,body:new Uint8Array(spec.size)};
}};
const get=(path,headers={},bindings=env)=>app.fetch(new Request(base+path,{headers}),bindings);
const send=(path,body,opts={})=>app.fetch(new Request(base+path,{method:'POST',body,headers:{Origin:base,'Content-Type':'application/x-www-form-urlencoded',...opts}}),env);
const post=(body,opts)=>send('/android',body,opts);
const input=new URLSearchParams({code:code.match(/.{4}/g).join('-')});
for(const path of ['/android','/android/','/android?lang=en']){
 const page=await get(path),text=await page.text();
 assert.equal(page.status,200);
 assert.match(page.headers.get('cache-control'),/private, no-store/);
 assert.match(page.headers.get('content-security-policy'),/form-action 'self'/);
 assert.match(text,/<form method="post" action="\/android/);
 assert.ok(!text.includes('/download/android')&&!text.includes('<script')&&!text.includes(code));
 if(path.includes('?'))assert.match(text,/Verify invitation/);
}
assert.equal((await get('/android.css')).status,200);
const harmony=await(await get('/android',{'User-Agent':'OpenHarmony 7.0 HuaweiBrowser'})).text();
assert.match(harmony,/<details open><summary>/);assert.match(harmony,/href="\/app#studio"/);
assert.equal((await get('/android',{},{})).status,503);
assert.match(await(await get('/android',{'User-Agent':'Android MicroMessenger/8.0'})).text(),/在浏览器打开/);
assert.match(await(await get('/android?verified=1')).text(),/Cookie/);
assert.equal((await post(input,{Origin:'https://other.invalid'})).status,403);
assert.equal((await post(input,{'Content-Type':'application/json'})).status,403);
assert.equal((await send('/api/invite',input)).status,403);
assert.equal((await post('code=x&code=y')).status,400);
assert.equal((await post('code='+'x'.repeat(2050))).status,400);
const wrong=await post('code=WRONG');
assert.equal(wrong.status,403);assert.match(await wrong.text(),/邀请码不正确/);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM device_pass').get().n,0);
const denied=await get('/download/android'); assert.equal(denied.status,401);
assert.match(await denied.text(),/href="\/android"/);
const redirect=await post(input);
assert.equal(redirect.status,303);assert.equal(redirect.headers.get('location'),'/android?verified=1');
const set=redirect.headers.get('set-cookie');assert.match(set,/Secure; HttpOnly; SameSite=Lax/);
const headers={Cookie:set.split(';')[0]};
const unlocked=await(await get('/android?verified=1',headers)).text();
assert.ok(unlocked.includes('href="/download/android" download="'+spec.name+'"')&&!unlocked.includes(code)&&!unlocked.includes('<form'));
assert.equal((await(await get('/api/access',headers)).json()).allowed,true);
const file=await get('/download/android',headers);
assert.equal(file.status,200);assert.ok(file.headers.get('content-disposition').includes(spec.name));
const release=fs.readFileSync('release-files/'+spec.name);
assert.deepEqual(Buffer.from(await file.arrayBuffer()),release);
const chunk=await get('/download/android',{...headers,Range:'bytes=1024-4095'});
assert.equal(chunk.status,206);assert.deepEqual(Buffer.from(await chunk.arrayBuffer()),release.subarray(1024,4096));
assert.equal((await get('/release-files/'+spec.name)).status,404);
assert.equal((await get('/'+spec.name)).status,404);
const marker=release.subarray(0,75).toString('base64');
for(const path of ['/','/app','/android','/mobile.js','/sw.js','/studio.js','/pocket.js','/cut.js'])assert(!(await(await get(path)).text()).includes(marker));

assert.equal((await send('/api/forget','{}',{...headers,'Content-Type':'application/json'})).status,200);
assert.equal((await get('/download/android',headers)).status,401);
const open=localDatabase({locked:false});
assert.match(await(await get('/android',{},open.env)).text(),/href="\/download\/android"/);
open.db.exec('UPDATE access_settings SET paused=1 WHERE id=1');
const paused=await get('/android',{},open.env);
assert.equal(paused.status,503);assert.match(await paused.text(),/暂停下载/);
const limited=localDatabase();
for(let i=0;i<8;i++){
 const res=await app.fetch(new Request(base+'/api/invite',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:'{"code":"X"}'}),limited.env);
 assert.equal(res.status,403);
}
const wait=await app.fetch(new Request(base+'/android',{method:'POST',headers:{Origin:base},body:new URLSearchParams({code:limited.code})}),limited.env);
assert.equal(wait.status,429);assert.ok(wait.headers.has('retry-after'));assert.match(await wait.text(),/次数过多/);
console.log('Native Android form, access policy, shared limits, session, download, revocation and failure messages passed');

for(const [mode,count,reason] of [[false,1],[1,2],['xhr',2],[true,2,/未能连接/],['html',2,/验证结果/],['timeout',2,/超时/],[503,2,/服务暂时/],[429,1,/频繁/],[403,1,/验证服务/]]){
 const result=await harness(mode,true);
 assert.equal(result.problem,'');assert.equal(result.prevented,false);assert.equal(result.href,'/android');
 assert.equal(result.calls.length,count);assert.equal(result.fallback,!!reason);
 if(reason)assert.match(result.detail,reason);
 else assert.match(result.access,/云端功能需要邀请码/);
 if(mode==='xhr')assert.deepEqual(result.calls,['fetch','xhr']);
}
console.log('Legacy Android, native clicks, XHR recovery, timeout, offline, HTML, 503, 429 and 403 passed');
