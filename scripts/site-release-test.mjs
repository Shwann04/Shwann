// Deterministic rehearsal. No contact with the live site, no release, no write to the checkout.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {join,resolve,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {allowed,compare,decision,release,testCandidate,withScratch} from './site-release.mjs';

const live={version:'2.4.5',tag:'v2.4.5',commit:'1'.repeat(40),releaseId:1};
const raw={id:2,tag_name:'v2.5.0',published_at:'2026-12-25',draft:false,prerelease:false};
const next={...release(raw),commit:'2'.repeat(40)};
assert.equal(decision(next,live,live),'UPDATE');
assert.equal(decision(next,next,next),'CURRENT');
assert.equal(decision(live,next,next),'CURRENT');
assert.equal(compare('2.4.10','2.4.9'),1);
assert.equal(compare('v2.4.10','2.4.10.0'),0);
assert.throws(()=>decision(next,live,{...live,commit:'0'.repeat(40)}));
for(const change of [{draft:true},{prerelease:true},{published_at:null},{tag_name:'v2.6.0-beta'},{tag_name:'../evil'}]){
 assert.throws(()=>release({...raw,...change}));
}
for(const path of ['.openai/hosting.json','worker/../test.js','client/.env','scripts/site-release.mjs','drizzle/0001.sql','data/local.db'])assert(!allowed(path));
const root=resolve('.'),files=new Map();
const collect=dir=>{
 for(const f of readdirSync(dir,{withFileTypes:true})){
  const path=join(dir,f.name);
  if(f.isDirectory())collect(path);
  else{
   assert(f.isFile());
   const name=relative(root,path).replaceAll('\\','/');
   assert(allowed(name));
   files.set(name,readFileSync(path));
  }
 }
};
collect('client');collect('worker');files.set('scripts/build.mjs',readFileSync('scripts/build.mjs'));
const stamp='web-deployment.json';
const before=existsSync(stamp)?readFileSync(stamp,'utf8'):null;
await withScratch(async scratch=>{
 const trial=join(scratch,'candidate');mkdirSync(trial);
 const html=files.get('client/home.html').toString().replace('</body>','<i id="release-test-only"></i></body>');
 files.set('client/home.html',html);
 const worker=files.get('worker/index.js').toString().replace("if(path==='/api/web-version')","if(path==='/simulated-backend')return json({ok:true});\n    if(path==='/api/web-version')");
 files.set('worker/index.js',worker);
 testCandidate(root,trial,files,next);
 const site=(await import(pathToFileURL(join(trial,'dist/server/index.js')))).default;
 const request=path=>site.fetch(new Request('https://test.invalid'+path));
 assert.equal((await(await request('/api/web-version')).json()).commit,next.commit);
 assert((await(await request('/')).text()).includes('id="release-test-only"'));
 assert.equal((await(await request('/simulated-backend')).json()).ok,true);
 assert((await(await request('/admin')).text()).includes('2.5.0'));
 const {spawnSync}=await import('node:child_process');
 // Verify the exact same checked build rejects incomplete worker inputs.
 writeFileSync(join(trial,'client/sw.js'),'');
 const result=spawnSync(process.execPath,['--permission','--allow-fs-read=.','--allow-fs-write=dist','scripts/build.mjs'],{cwd:trial,encoding:'utf8'});
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/Invalid web version/);
});
assert.equal(existsSync(stamp)?readFileSync(stamp,'utf8'):null,before);
console.log('PASS isolated frontend and backend upgrade, new version, bad build rejected, unchanged source and no downgrade');
