// Run from a fresh, managed Sites source checkout. The release never controls this program.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,mkdirSync,cpSync,mkdtempSync,lstatSync,realpathSync,rmSync} from 'node:fs';
import {join,resolve,dirname,basename,relative} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {liveRequest,runChecks} from './web-checks.mjs';

const repo='Shwann04/Shwann';
const remote='https://github.com/'+repo+'.git';
const api='https://api.github.com/repos/'+repo;
const record='web-deployment.json';
const tagPattern=/^v?([0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}(?:\.[0-9]{1,6})?)$/;
const hash=/^[a-f0-9]{40}$/;
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const state=()=>read(record);

async function getJSON(path){
 const res=await fetch(api+path,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(25000),
  headers:{'User-Agent':'Shwann-site-release-check','Accept':'application/vnd.github+json'}});
 if(!res.ok)throw Error('GitHub '+res.status+' '+path);
 return res.json();
}
export function release(raw){
 const m=typeof raw?.tag_name==='string'&&raw.tag_name.match(tagPattern);
 assert(m&&Number.isSafeInteger(raw.id)&&raw.id>0&&raw.draft===false&&raw.prerelease===false&&raw.published_at,'Not a published production release');
 return {tag:raw.tag_name,version:m[1],releaseId:raw.id};
}
export function compare(a,b){
 assert(tagPattern.test(a)&&tagPattern.test(b),'Invalid version');
 const aa=a.replace(/^v/,'').split('.'),bb=b.replace(/^v/,'').split('.');
 for(let i=0;i<4;i++){
  const d=Number(aa[i]||0)-Number(bb[i]||0);
  if(d)return Math.sign(d);
 }
 return 0;
}
function git(dir,args,options={}){
 return execFileSync('git',['-c','credential.helper=','-c','http.followRedirects=false','-c','core.autocrlf=false',...args],
  {cwd:dir,encoding:'utf8',maxBuffer:16*1024*1024,timeout:150000,windowsHide:true,
   env:{...process.env,GIT_TERMINAL_PROMPT:'0',GIT_ASKPASS:'',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null'},...options});
}
export async function withScratch(fn){
 const parent=realpathSync(tmpdir()),dir=mkdtempSync(join(parent,'shwann-publish-'));
 try{return await fn(dir)}
 finally{
  if(dirname(dir)===parent&&basename(dir).startsWith('shwann-publish-')&&!lstatSync(dir).isSymbolicLink()&&realpathSync(dir)===dir)
   rmSync(dir,{recursive:true,force:true,maxRetries:3});
 }
}
async function latest(){
 const raw=await getJSON('/releases/latest');
 return release(raw);
}
async function active(){
 const r=await liveRequest('/api/web-version');
 if(!r.ok)throw Error('Site not reachable: '+r.status);
 const live=await r.json();
 assert(hash.test(live.commit)&&live.tag?.replace(/^v/,'')===live.version&&Number.isSafeInteger(live.releaseId),'Unknown live state');
 return live;
}
export function decision(next,live,local){
 if(compare(next.version,live.version)<=0)return 'CURRENT';
 assert(compare(local.version,next.version)<=0,'Newer source already staged');
 assert(compare(local.version,live.version)>=0,'Stale checkout');
 if(local.version===live.version)assert(local.commit===live.commit,'Source and production disagree');
 return 'UPDATE';
}
async function plan(){
 const [next,live]=await Promise.all([latest(),active()]);
 const local=state(),action=decision(next,live,local);
 console.log(JSON.stringify({action,live:live.version,latest:next.tag}));
 return {next,live,local,action};
}
async function checkout(dir,next){
 const project=await getJSON('');
 assert.equal(project.id,1511126285);
 assert.equal(project.owner.id,370212505);
 assert.equal(project.default_branch,'main');
 assert.equal(project.full_name,repo);
 git(dir,['init','--quiet','--bare']);
 git(dir,['fetch','--quiet','--no-tags',remote,'refs/heads/main:refs/heads/main','refs/tags/'+next.tag+':refs/tags/'+next.tag]);
 const commit=git(dir,['rev-parse','--verify','refs/tags/'+next.tag+'^{commit}']).trim();
 assert(hash.test(commit));
 git(dir,['merge-base','--is-ancestor',commit,'refs/heads/main']);
 return {...next,commit};
}
export function allowed(path){
 return path==='scripts/build.mjs'||/^(?:client|worker)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?:html|css|js|mjs|svg|jpg|jpeg|webp|png|ico|json|webmanifest|pdf|woff2?)$/.test(path);
}
function releaseFiles(dir,candidate){
 const entries=git(dir,['ls-tree','-r','-z',candidate.commit,'--','client','worker','scripts/build.mjs']).split('\0').filter(Boolean);
 const files=new Map(),names=new Set();
 let total=0;
 assert(entries.length>0&&entries.length<=500,'Unexpected release tree');
 for(const entry of entries){
  const [header,path]=entry.split('\t');
  const [mode,type,oid]=header.split(' ');
  assert(type==='blob'&&/^100(644|755)$/.test(mode)&&hash.test(oid)&&allowed(path)&&!names.has(path.toLowerCase()),'Unexpected file in release');
  names.add(path.toLowerCase());
  const content=git(dir,['cat-file','blob',oid],{encoding:'buffer'});
  total+=content.length;
  assert(total<32*1024*1024,'Web source too large');
  files.set(path,content);
 }
 for(const path of ['worker/index.js','worker/security.js','client/index.html','client/home.html','client/sw.js','scripts/build.mjs'])assert(files.has(path),'Missing '+path);
 return files;
}
function putFiles(root,files,candidate){
 for(const [name,data] of files){
  assert(allowed(name));
  const target=join(root,name);
  assert(!relative(root,target).startsWith('..'));
  mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,data);
 }
 writeFileSync(join(root,record),JSON.stringify(candidate,null,2)+'\n');
}
function copyGuards(root,output){
 for(const item of ['scripts','package.json','drizzle','release-files','releases.json'])cpSync(join(root,item),join(output,item),{recursive:true});
 mkdirSync(join(output,'.openai'));
 writeFileSync(join(output,'.openai','hosting.json'),JSON.stringify({d1:'DB',r2:'BUCKET'}));
}
export function testCandidate(root,output,files,candidate){
 copyGuards(root,output);
 putFiles(output,files,candidate);
 runChecks(output);
}
async function confirm(candidate){
 const next=await latest();
 assert.equal(next.releaseId,candidate.releaseId,'Superseded release');
 assert.equal(next.tag,candidate.tag);
 const refs=git(resolve('.'),['ls-remote',remote,'refs/tags/'+candidate.tag,'refs/tags/'+candidate.tag+'^{}']).trim().split('\n');
 const commit=(refs.find(line=>line.endsWith('^{}'))||refs[0]).split('\t')[0];
 assert.equal(commit,candidate.commit,'Tag changed since validation');
 const live=await active();
 assert(compare(live.version,candidate.version)<0,'Already live or newer production release');
 console.log('READY',candidate.tag,commit);
}
async function prepare(){
 const {next,local,live,action}=await plan();
 if(action!=='UPDATE')return;
 const root=realpathSync('.');
 assert(read('.openai/hosting.json').project_id,'Only run inside the linked Site');
 assert(!git(root,['status','--porcelain']).trim(),'Use a clean checkout');
 await withScratch(async scratch=>{
  const bare=join(scratch,'repo'),output=join(scratch,'test');mkdirSync(bare);mkdirSync(output);
  const candidate=await checkout(bare,next);
  if(local.version===candidate.version)assert.equal(local.commit,candidate.commit,'Tag moved during retry');
  git(bare,['merge-base','--is-ancestor',live.commit,candidate.commit]);
  const files=releaseFiles(bare,candidate);
  testCandidate(root,output,files,candidate);
  await confirm(candidate);
  // Only replace version-controlled web files in this disposable source checkout.
  const old=git(root,['ls-files','-z','--','client','worker']).split('\0').filter(Boolean);
  assert(old.every(p=>allowed(p)&&lstatSync(join(root,p)).isFile()&&realpathSync(join(root,p))===join(root,p)));
  for(const folder of ['worker','client','scripts'])assert.equal(realpathSync(join(root,folder)),join(root,folder));
  for(const path of old)if(!files.has(path))rmSync(join(root,path));
  putFiles(root,files,candidate);
  console.log('STAGED',candidate.tag,candidate.commit);
 });
}
async function audit(){
 const next=await latest();
 await withScratch(async bare=>{
  const candidate=await checkout(bare,next);
  const files=releaseFiles(bare,candidate);
  console.log('GitHub public read verified',candidate.tag,candidate.commit,files.size,'files. No changes.');
 });
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 switch(process.argv[2]){
  case 'audit':await audit();break;
  case 'check':await plan();break;
  case 'prepare':await prepare();break;
  case 'confirm':await confirm(state());break;
  default:throw Error('Use audit, check, prepare or confirm');
 }
}
