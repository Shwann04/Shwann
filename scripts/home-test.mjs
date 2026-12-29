import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import site from '../dist/server/index.js';
import {setTimeout as delay} from 'node:timers/promises';
import {localDatabase} from './local-db.mjs';
const url='https://test.invalid';
const {env:pageEnv}=localDatabase();
const req=async path=>site.fetch(new Request(url+path),pageEnv);
const home=await (await req('/')).text(),app=await(await req('/app')).text(),sw=await(await req('/sw.js')).text();
assert.match(home,/<a [^>]*data-device="android"[^>]*href="\/android"/);
assert(!sw.includes('"/android"'));
assert.match(home,/id="ctaText"/);assert.match(app,/id="workarea"/);
assert.match(home,/href="\/app#edit"/);assert.match(app,/href="\/#top"/);
assert.equal((await(await req('/manifest.webmanifest')).json()).start_url,'/app');
assert(sw.includes('"/app"')&&!sw.includes('Shwann-2.3.pdf')&&!sw.includes('/download/'));
// Check destinations as well as status codes: the homepage and workspace both return 200.
const admin=await (await req('/admin')).text();
assert.match(admin,/<a href="\/app">返回工作台<\/a>/);
assert(home.includes('id="downloads"')&&home.includes('href="/app#verifyFiles"'));
assert(app.includes('id="verifyFiles"')&&app.includes('id="more"'));
const qr=fs.readFileSync('client/install.png');
for(const path of ['/', '/app','/app/','/index.html']){
 const page=await(await req(path)).text(),src=page.match(/<img [^>]*src="([^"]*install\.png)"/)?.[1];
 assert.equal(src,'/install.png',path);
 const resolved=new URL(src,url+path);
 assert.deepEqual(Buffer.from(await(await req(resolved.pathname)).arrayBuffer()),qr);
 for(const [,raw] of page.matchAll(/(?:src|href)="([^"]+)"/g)){
  if(raw.startsWith('#i-'))continue;
  const link=new URL(raw,url+path);
  if(link.href==='https://github.com/Shwann04/Shwann/releases/latest'||link.href.startsWith('https://github.com/Shwann04/Shwann/releases/download/'))continue;
  assert.equal(link.origin,url);assert.equal((await req(link.pathname)).status,200,link.pathname);
  if(link.hash){
   const dest=await (await req(link.pathname)).text();
   if(link.pathname==='/app'&&['#books','#create','#ai','#saved','#me'].includes(link.hash)){
    const router=await (await req('/hub.js')).text();
    assert(dest.includes('/hub.js"')&&router.includes("'"+link.hash+"'"),raw);
   }else assert(dest.includes('id="'+link.hash.slice(1)+'"'),raw);
  }
 }
}
assert.deepEqual(Buffer.from(await(await req('/app/install.png')).arrayBuffer()),qr);
console.log('Workspace QR, legacy path, admin return, internal links, installer verification and anchors passed');
const embedded=home.match(/srcset="data:image\/webp;base64,([^"]+)"/)?.[1];
assert(embedded && Buffer.from(embedded,'base64').equals(fs.readFileSync('client/Shwann-2.4-cover.webp')));
assert(home.includes('property="og:image"')&&home.includes('Shwann-2.4-wide.jpg'));
assert.equal((home.match(/class="spot /g)||[]).length,3);
const previous=await req('/assets/0123456789abcd/folder.webp');
assert.equal(previous.status,200);
assert(!previous.headers.get('Cache-Control')?.includes('immutable'));
assert(Buffer.from(await previous.arrayBuffer()).equals(fs.readFileSync('client/folder.webp')));
assert.equal((await req('/assets/0123456789abcd/unknown.png')).status,404);
const appAssets=Array.from(app.matchAll(/(?:src|href)="(\/assets\/[0-9a-f]{14}\/[^"]+)"/g),m=>m[1]);
assert(appAssets.some(path=>path.endsWith('/hub.js')));
for(const path of [...appAssets,'/assets/00000000000000/gallery.webp']){
 const old=await req(path.replace(/\/[0-9a-f]{14}\//,'/0123456789abcd/'));
 assert.equal(old.status,200,path);
 assert.equal(old.headers.get('Cache-Control'),'no-cache');
 const freshAsset=await req(path.slice(path.lastIndexOf('/')));
 if(path.endsWith('/mobile.js')){
  const compat=await old.text();
  assert(compat.endsWith(await freshAsset.text()));
  assert(compat.includes('upgradeLegacyForm')&&compat.includes('function bindShareForm('));
  new vm.Script(compat);
 }else assert.deepEqual(await old.arrayBuffer(),await freshAsset.arrayBuffer());
}
for(const name of ['admin.js','index.html','sw.js','download/android','unknown.png']){
 assert.equal((await req('/assets/0123456789abcd/'+name)).status,404,name);
}
const fresh=Array.from(home.matchAll(/(?:src|href)="(\/assets\/\w+\/[^"]+)"/g),m=>m[1]);
assert.equal(fresh.length,3);
for(const path of fresh){assert(sw.includes(path));assert.equal((await req(path)).status,200)}
for(const [file,type] of [['Shwann-2.4-wide.jpg','image/jpeg'],['Shwann-2.4-poster.webp','image/webp'],['folder-legacy.jpg','image/jpeg'],['Shwann-2.3.pdf','application/pdf'],['Shwann-2.3-wide.webp','image/webp'],['Shwann-2.3-poster.webp','image/webp']]){
 const r=await req('/'+file);
 assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),type);
 assert.deepEqual(Buffer.from(await r.arrayBuffer()),fs.readFileSync('client/'+file));
}
const js=await(await req(fresh.find(path=>path.endsWith('home.js')))).text();
const packages=JSON.parse(fs.readFileSync('releases.json','utf8'));
const make=()=>({hidden:true,dataset:{},classList:{add(){},toggle(){},contains(){return false}},setAttribute(){},addEventListener(){},querySelectorAll(){return []},showModal(){this.open=true},close(){this.open=false},focus(){},select(){},value:''});
const fixture=async(userAgent,options={})=>{
 const {env,code}=localDatabase();
 env.BUCKET={head:async k=>({size:packages[k.split('/')[2]].size})};
 let cookie='',dest='',requests=0;
 const location={origin:url,hash:'',replace(x){dest=x},assign(x){dest=x}};
 const fetch=async(path,opts={})=>{
  ++requests;
  const response=await site.fetch(new Request(url+path,{...opts,headers:{Origin:url,Cookie:cookie,...opts.headers}}),env);
  const c=response.headers.get('Set-Cookie');
  if(c)cookie=c.split(';')[0];
  return response;
 };
 const dom=Object.fromEntries(Array.from(home.matchAll(/\bid="([^"]+)"/g),m=>[m[1],make()]));
 const devices=Object.keys({...packages,ios:1}).map(device=>Object.assign(make(),{dataset:{device}}));
 const document={...make(),getElementById:id=>dom[id],documentElement:{},querySelectorAll(q){return q==='[data-device]'?devices:q==='[data-device="android"]'?devices.filter(b=>b.dataset.device==='android'):[]}};
 const ctx={window:make(),document,navigator:{userAgent,...options},location,localStorage:{getItem(){return null}},fetch,matchMedia:()=>({matches:false}),AbortController,setTimeout,clearTimeout};
 vm.runInNewContext(js,ctx);
 async function idle(){ for(let i=0;i<100&&dom.verify.disabled;i++)await delay(5);assert(!dom.verify.disabled) }
 async function click(btn){let handled=false;if(btn.onclick)btn.onclick({preventDefault(){handled=true}});if(!handled&&btn.href)location.assign(btn.href);await idle()}
 return {dom,fetch,idle,click,devices,code,requests:()=>requests,dest:()=>dest};
};
for(const [ua,key] of [['Windows NT 10.0','windows'],['Macintosh','mac'],['Android 15','android'],['Android MQQBrowser/15.0','android']]){
 const f=await fixture(ua);
 await f.click(f.dom.get);
 if(key==='android'){
  assert.equal(f.dom.get.onclick,undefined);assert.equal(f.dom.get.href,'/android');
  assert.equal(f.dest(),'/android');assert.equal(f.requests(),0);
  f.dom.lang.onclick();assert.equal(f.dom.get.href,'/android?lang=en');
  await f.click(f.devices.find(b=>b.dataset.device==='android'));
  assert.equal(f.dest(),'/android?lang=en');assert.equal(f.requests(),0);
  continue;
 }
 assert.equal(f.dom.join.hidden,false);assert(!f.dest());
 f.dom.code.value=f.code;f.dom.join.onsubmit({preventDefault(){}});
 await f.idle();
 assert.equal(f.dest(),'/download/'+key);
 const result=await f.fetch(f.dest(),{method:'HEAD'});
 assert.equal(result.status,200);assert(result.headers.get('content-disposition').includes(packages[key].name));
 await f.click(f.devices.find(b=>b.dataset.device===(key==='windows'?'android':'windows')));
 assert.equal(f.dest(),key==='windows'?'/android':'/download/windows');
}
for(const ua of ['Android 14 MicroMessenger/8.0','iPhone QQ/8.7.0','iPhone QQTheme/default']){
 const f=await fixture(ua);assert.equal(f.dom.inapp.hidden,false);
 await f.click(f.dom.get);assert.equal(f.dom.qr.hidden,false);assert.equal(f.requests(),0);
 await f.click(f.devices.find(b=>b.dataset.device==='android'));assert.equal(f.dest(),'');
}
for(const [ua,hints] of [['iPhone Safari',{}],['Macintosh Safari',{platform:'MacIntel',maxTouchPoints:5}]]){
 const f=await fixture(ua,hints);await f.click(f.dom.get);assert.match(f.dom.guide.textContent,/Safari/);assert.equal(f.requests(),0)
}
const hm=await fixture('Mozilla/5.0 (Linux;OpenHarmony 7.0; EMA-AL00U) HuaweiBrowser');
await hm.click(hm.dom.get);assert.equal(hm.dest(),'/app#studio');assert.equal(hm.requests(),0);
const pwa=await fixture('iPhone',{standalone:true});assert.equal(pwa.dest(),'/app');
const other=await fixture('unknown');await other.click(other.dom.get);assert.equal(other.requests(),0);
console.log('Home: assets, access and resuming download, Windows/Mac/Android, mobile QQ browser, 3 in-app profiles, iPhone, iPad, PWA, fallback passed');
