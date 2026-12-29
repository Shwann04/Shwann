// Server and browser smoke tests for both a built artifact and a public deployment.
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {Script} from 'node:vm';

export const siteURL='https://shwann.neighborlyhatch10.chatgpt.site';
export async function smoke(request,state){
 const text=async path=>{
  const r=await request(path);
  assert.equal(r.status,200,path);
  return r.text();
 };
 const info=JSON.parse(await text('/api/web-version'));
 assert.match(info.revision,/^[0-9a-f]{14}$/);
 if(state){
  for(const key of ['version','tag','commit','releaseId'])assert.equal(info[key],state[key],key);
 }
 const sw=await text('/sw.js');
 assert(sw.includes("releaseVersion='"+info.version+"'")&&sw.includes(info.revision),'web update metadata');
 const home=await text('/'),app=await text('/app');
 assert(home.includes('id="downloads"')&&home.includes('Shwann04/Shwann/releases/latest'),'download center');
 assert(app.includes('id="workarea"')&&app.includes('CLOUD '+info.version),'workspace version');
 const paths=new Set([...(home+app).matchAll(/(?:src|href)="(\/assets\/[a-f0-9]+\/[\w.-]+\.(?:js|css))"/g)].map(m=>m[1]));
 for(const file of ['home.js','hub.js','mobile.js','gate.js','home.css','mobile.css']){
  assert(paths.has('/assets/'+info.revision+'/'+file),'Missing '+file);
 }
 paths.add('/assets/'+info.revision+'/hub.css');
 for(const path of paths){
  assert(path.startsWith('/assets/'+info.revision+'/'),'mixed web versions');
  const asset=await text(path);
  assert(asset.length>40&&asset[0]!=='<',path);
  if(path.endsWith('.js'))new Script(asset,{filename:path});
  if(path.endsWith('/hub.js'))assert(asset.includes("buildVersion='"+info.version+"'"),'workspace update version');
 }
 const downloads=JSON.parse(await text('/api/releases'));
 assert(downloads.files&&downloads.version,'download catalog');
 const policy=JSON.parse(await text('/api/access'));
 assert.equal(typeof policy.locked,'boolean');
 if(policy.locked&&!policy.paused)assert.equal(policy.allowed,false);
 console.log('Web checks passed:',info.version,info.revision,paths.size,'assets, access and catalog');
 return info;
}

export function isolated(script,cwd,write=false){
 const args=['--permission','--allow-fs-read=.'];
 if(write)args.push('--allow-fs-write=dist');
 const env={NODE_NO_WARNINGS:'1'};
 if(process.platform==='win32')env.SystemRoot=process.env.SystemRoot;
 execFileSync(process.execPath,[...args,script],{cwd,env,timeout:90000,stdio:'inherit',windowsHide:true});
}
export function runChecks(cwd){
 mkdirSync(resolve(cwd,'dist'),{recursive:true});
 isolated('scripts/build.mjs',cwd,true);
 for(const name of ['validate-artifact','release-sync-test','home-test','install-test','android-test','security-test','test','web-checks']){
  isolated('scripts/'+name+'.mjs',cwd);
 }
}
export function liveRequest(path){
 return fetch(siteURL+path,{cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(30000)});
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const state=existsSync('web-deployment.json')?JSON.parse(readFileSync('web-deployment.json','utf8')):null;
 if(process.argv[2]==='build')runChecks(resolve('.'));
 else if(process.argv[2]==='live'){
  assert(state,'Missing pinned release record');
  await smoke(liveRequest,state);
 }else{
  const {default:site}=await import('../dist/server/index.js');
  const {localDatabase}=await import('./local-db.mjs');
  const {env,db}=localDatabase();
  try{await smoke(path=>site.fetch(new Request('https://local.invalid'+path),env),state)}
  finally{db.close()}
 }
}
