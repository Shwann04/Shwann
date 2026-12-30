// Run from repo root after build.mjs. Loopback only, disposable DB unrelated to the public website.
import {localDatabase} from './local-db.mjs';
import {Readable} from 'node:stream';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const port=18245,origin='http://127.0.0.1:'+port;
const {env}=localDatabase({locked:false});
let rev,worker;
const meta=JSON.parse(fs.readFileSync('releases.json','utf8').replace(/^\uFEFF/,''));
const version=meta.android.name.match(/^Shwann-(\d+\.\d+\.\d+)-Android\.apk$/)?.[1];
if(!version)throw Error('Invalid local release manifest');
const dir=path.resolve('../Shwann-'+version+'-本机体验');
function artifact(key){
 const entry=Object.entries(meta).find(([os,f])=>key==='release/'+version+'/'+os+'/'+f.sha256);
 if(!entry)return null;
 const name=entry[1].name;
 if(!name.startsWith('Shwann-'+version+'-')||!/^Shwann-[\d.]+-[\w-]+\.(exe|dmg)$/.test(name))return null;
 const file=path.join(dir,name);
 if(!fs.existsSync(file)||fs.statSync(file).size!==entry[1].size)throw Error('Local package unavailable');
 return {file,size:entry[1].size}
}
env.BUCKET={head:artifact,get(key,options){
 const f=artifact(key);if(!f)return null;
 const r=options?.range;
 return {size:f.size,body:Readable.toWeb(fs.createReadStream(f.file,r?{start:r.offset,end:r.offset+r.length-1}:{}))}
}};
http.createServer(async(req,res)=>{
 try{
  if(req.headers.host!=='127.0.0.1:'+port||req.headers.origin&&req.headers.origin!==origin){res.writeHead(403);return res.end()}
  const stamp=fs.statSync('dist/server/index.js').mtimeMs;
  if(rev!==stamp){worker=(await import('../dist/server/index.js?build='+stamp)).default;rev=stamp}
  const r=await worker.fetch(new Request(origin+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})}),env);
  res.writeHead(r.status,Object.fromEntries(r.headers));if(r.body)Readable.fromWeb(r.body).pipe(res);else res.end();
 }catch{res.writeHead(500);res.end('Local preview unavailable')}
}).listen(port,'127.0.0.1',()=>console.log(origin+'/app#canvas'));
