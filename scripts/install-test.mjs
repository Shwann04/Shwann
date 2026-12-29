import {localDatabase} from './local-db.mjs';
const {env:fixture}=localDatabase({locked:false});
// Validate the same detection and guide selection code included in the built site.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import worker from '../dist/server/index.js';
const base='https://local.invalid/';
const js=await (await worker.fetch(new Request(base+'mobile.js'))).text();
const page=await (await worker.fetch(new Request(base+'app'))).text();
assert.ok(page.includes('id="deviceName"')&&page.includes('id="deviceText"'));
const fn=js.slice(js.indexOf('function detectPlatform('),js.indexOf('const standalone='));
const words=js.slice(js.indexOf('const words='),js.indexOf('const icons='));
const cases=[
 ['Windows edge',{userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/132 Edg/132',maxTouchPoints:10},'windows','winEdge'],
 ['Windows Chrome',{userAgent:'Windows NT 10.0 Chrome/132.0.0.0'},'windows','desktopChrome'],
 ['Windows hints',{userAgentData:{platform:'Windows'}},'windows','winEdge'],
 ['Mac Safari',{platform:'MacIntel',userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15'},'mac','macSafari'],
 ['Mac Chrome',{userAgentData:{platform:'macOS'},userAgent:'Chrome/132'},'mac','desktopChrome'],
 ['iPhone',{platform:'iPhone',userAgent:'iPhone; CPU iPhone OS 16_0 like Mac OS X'},'ios','iosSafari'],
 ['iPad desktop',{platform:'MacIntel',userAgent:'Macintosh; Intel Mac OS X',maxTouchPoints:5},'ios','iosSafari'],
 ['Android phone',{userAgent:'Linux; Android 14; Chrome/125'},'android','androidChrome'],
 ['Android tablet',{userAgentData:{platform:'Android'},userAgent:'Linux'},'android','androidChrome'],
 ['HarmonyOS 7',{userAgent:'Mozilla/5.0 (Linux; OpenHarmony 7.0; EMA-AL00U) HuaweiBrowser'},'harmony','harmonyGuide'],
 ['HarmonyOS 6',{userAgent:'Mozilla/5.0 (Linux; Android 12; HarmonyOS 6.0)'},'harmony','harmonyGuide'],
 ['HarmonyOS 4',{userAgent:'Mozilla/5.0 (Linux; Android 12; HarmonyOS 4.2)'},'android','androidChrome'],
 ['Other',{userAgent:'Linux X11'},'',undefined]
];
for(const [name,navigator,key,expected] of cases){
 const ctx=vm.runInNewContext(words+fn+';({os,devices,words,instructions})',{navigator});
 assert.equal(ctx.os,key,name);
 assert.equal(ctx.instructions(ctx.os,navigator.userAgent||'')[0]?.[1],expected,name);
 for(const k of Object.keys(ctx.devices)){
   const list=ctx.instructions(k,'');
   assert.ok(list.length>0);
   for(const [,w] of list)assert.ok(ctx.words[w].length===2&&ctx.words[w].every(Boolean));
 }
}
console.log('Platform selection, desktop iPad, browser-specific guides, fallback and EN/ZH passed for',cases.length,'profiles');

import fs from 'node:fs';
const packages=JSON.parse(fs.readFileSync('releases.json','utf8'));
const client=await Promise.all(['links','mobile','library'].map(async name=>(await worker.fetch(new Request(base+name+'.js'))).text()));
assert(!js.includes('/* RELEASES */'));
for(const [name,navigator,key] of cases){
 function element(tag){
  return {tag,children:[],dataset:{},style:{},classList:{toggle(){},remove(){},add(){}},setAttribute(k,v){this[k]=v},addEventListener(){},appendChild(e){this.children.push(e)},append(e){this.children.push(e)},replaceChildren(){this.children=[]},insertAdjacentHTML(){},getContext(){},close(){},showModal(){},querySelector(){return element('span')}};
 }
 let dom=Object.fromEntries([...page.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],element()])),listener;
 const doc={getElementById(id){return dom[id]||null},querySelectorAll(){return []},querySelector(){return element()},body:element(),documentElement:element(),createElement:element,addEventListener(n,cb){if(n==='DOMContentLoaded')listener=cb}};
 const box={document:doc,location:{hash:'',origin:base},navigator:{userAgent:'',...navigator},matchMedia:()=>({matches:false}),window:{addEventListener(){},scrollTo(){}},console,URL,AbortController,Blob,clearTimeout,setTimeout};
 vm.createContext(box);
 for(const script of client)vm.runInContext(script,box);
 listener();
 function checkLink(key){
  assert.equal(Boolean(dom.package.hidden),!packages[key],name);
  if(packages[key]){
   if(key==='android'){
    assert.equal(dom.package.href,doc.documentElement.lang==='en'?'/android?lang=en':'/android');
    assert.equal(dom.package.download,undefined);
   }else{
    assert.equal(dom.package.href,'/download/'+key);
    assert.equal(dom.package.download,packages[key].name);
   }
   assert(dom.package.textContent.includes(packages[key].name.split('.').at(-1).toUpperCase()));
  }
 }
 checkLink(key);dom.language.onclick();assert.equal(doc.documentElement.lang,'en');checkLink(key);
 dom.switchOS.onclick();
 const all=e=>[e,...e.children.flatMap(all)],buttons=all(dom.content).filter(e=>e.tag==='button'&&e.dataset.platform&&e.id!=='installHere');
 assert.equal(buttons.length,5,name);
 const links=()=>all(dom.content).filter(e=>e.tag==='a'&&e.dataset.installer).map(e=>e.href);
 const expected=k=>k==='android'?['/android?lang=en']:packages[k]?['/download/'+k]:[];
 assert.deepEqual(links(),expected(key));
 for(const b of buttons){
  b.onclick();const k=b.dataset.platform;
  assert.deepEqual(links(),expected(k),name+' to '+k);
 }
}
console.log('One-click download, manual switching, iOS web app and bilingual UI passed');
for(const [key,file] of Object.entries(packages)){
 const object='release/'+file.name.split('-')[1]+'/'+key+'/'+file.sha256;
 const env={...fixture,BUCKET:{async head(k){assert.equal(k,object);return {size:file.size}},async get(k,opts){assert.equal(k,object);const r=opts?.range;return {size:file.size,body:new Uint8Array(r?r.length:1)}}}};
 const fetch=(headers={},method='GET',kind=key)=>worker.fetch(new Request(base+'download/'+kind,{method,headers}),env);
 if(key!=='android'){
  const missing={...fixture,BUCKET:{get:async()=>null}};
  const fallback=await worker.fetch(new Request(base+'download/'+key),missing);
  assert.equal(fallback.status,302);
  assert.equal(fallback.headers.get('Location'),'https://github.com/Shwann04/Shwann/releases/download/v'+file.name.split('-')[1]+'/'+file.name);
 }
 const h=await fetch({},'HEAD');
 assert.equal(h.status,200);assert.equal(h.headers.get('Content-Length'),String(file.size));assert.ok(h.headers.get('Content-Disposition').includes(file.name));assert.equal(h.headers.get('X-Checksum-SHA256'),file.sha256);
 for (const [range,start,end] of [['0-3',0,3],['-17',file.size-17,file.size-1],[(file.size-9)+'-',file.size-9,file.size-1]]){
  const r=await fetch({Range:'bytes='+range});assert.equal(r.status,206);assert.equal(r.headers.get('Content-Range'),'bytes '+start+'-'+end+'/'+file.size);assert.equal((await r.arrayBuffer()).byteLength,end-start+1);
 }
 for(const range of ['-0',file.size+'-','3-1','0-4,6-9'])assert.equal((await fetch({Range:'bytes='+range})).status,416);
 assert.equal((await fetch({Range:'bytes=0-5','If-Range':'"old"'})).status,200);
 assert.equal((await fetch({},'POST')).status,405);
 for(const unknown of ['ios','toString','__proto__','windows/extra'])assert.equal((await fetch({},'GET',unknown)).status,404);
}
console.log('Installer metadata, attachment headers, resumable downloads and invalid requests passed');


const sw=await (await worker.fetch(new Request(base+'sw.js'))).text();
const paths=[...page.matchAll(/(?:src|href)="(\/assets\/\w+\/[^"]+)"/g)].map(m=>m[1]);
assert.equal(paths.length,12);
for(const path of paths){
 assert(sw.includes(path));
 const fresh=await worker.fetch(new Request(new URL(path,base)));
 assert.equal(fresh.status,200);
 if(path.endsWith('/mobile.js'))assert.equal(await fresh.text(),js);
}
console.log('Fresh HTML requests versioned JS and CSS, even with the previous service worker');
