import fs from 'node:fs';
import http from 'node:http';
import {Readable} from 'node:stream';
import {localDatabase} from './local-db.mjs';
const port=18233,origin='http://127.0.0.1:'+port;
const {env}=localDatabase();
let stamp=0,worker;
const server=http.createServer(async(req,res)=>{
 try{
  let now=fs.statSync('dist/server/index.js').mtimeMs;
  if(stamp!==now){worker=(await import('../dist/server/index.js?'+now)).default;stamp=now}
  if(req.url==='/qa.js'){
   const suffix=fs.statSync('scripts/mobile-qa.js').mtimeMs+'-'+Date.now();
   const script=fs.readFileSync('client/pocket.js','utf8').replace("'shwann-pocket'","'vault-qa-"+suffix+"'")+'\n'+fs.readFileSync('scripts/mobile-qa.js','utf8');
   res.writeHead(200,{'Content-Type':'application/javascript'});res.end(script);return
  }
  if(req.url.startsWith('/native/')){
   const name=req.url.slice(8);
   if(!/^[a-z0-9]+\.(?:js|css|html|svg|png)$/.test(name)){res.writeHead(404);res.end();return}
   const type={js:'application/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',html:'text/html; charset=utf-8'}[name.split('.')[1]];
   res.writeHead(200,{'Content-Type':type});
   res.end(fs.readFileSync('native/android/assets/'+name));return
  }
  if(req.url==='/offline'){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fs.readFileSync('dist/phone.html'));return;
  }
  const qa=req.url==='/qa',app=qa?'/app':req.url;
  const r=await worker.fetch(new Request(origin+app,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})}),env);
  res.writeHead(r.status,Object.fromEntries(r.headers));
  if(qa){
   res.end((await r.text()).replace(/<script src="[^"]*(pocket|studio)\.js"><\/script>/g,'').replace('</body>','<script src="/qa.js"></script></body>'));return
  }
  if(r.body)Readable.fromWeb(r.body).pipe(res);else res.end();
 }catch{res.writeHead(500);res.end('Preview error')}
});
server.listen(port,'127.0.0.1',()=>console.log(origin+'/app'));
process.on('SIGINT',()=>{server.close();process.exit(0)});
