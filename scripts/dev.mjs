import {localDatabase} from './local-db.mjs';
const {env}=localDatabase();
delete env.SHWANN_OFFLINE_TEST;
import http from 'node:http';
import {Readable} from 'node:stream';
import worker from '../dist/server/index.js';
const server=http.createServer(async(req,res)=>{
 try{
  const r=await worker.fetch(new Request('http://127.0.0.1:18222'+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})}),env);
  res.writeHead(r.status,Object.fromEntries(r.headers));if(r.body)Readable.fromWeb(r.body).pipe(res);else res.end();
 }catch(e){res.writeHead(500);res.end('Failed')}
});
server.listen(18222,'127.0.0.1',()=>console.log('http://127.0.0.1:18222/'));
process.on('SIGINT',()=>{server.close();process.exit(0)});
