// Access checks for network functions. All policy is evaluated on the server.
// No URLs, input text, credentials or raw addresses are included in site_totals.
const HOUR=3600000, PASS_TIME=30*24*HOUR;
const PASS_COOKIE='__Host-shwann-device';
const fingerprint=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
function passCookie(req){
 return (req.headers.get('Cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(PASS_COOKIE+'='))?.slice(PASS_COOKIE.length+1)||'';
}
function deviceReply(data,token=''){
 const res=json(data);
 res.headers.append('Set-Cookie',PASS_COOKIE+'='+token+'; Path=/; Max-Age='+(token?PASS_TIME/1000:0)+'; Secure; HttpOnly; SameSite=Lax');
 return res;
}
const statement=(db,sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
function countSQL(db,event,now){
 return statement(db,'INSERT INTO site_totals(hour,event,hits,last_seen) VALUES(?,?,1,?) ON CONFLICT(hour,event) DO UPDATE SET hits=hits+1,last_seen=MAX(last_seen,excluded.last_seen)',Math.floor(now/HOUR),event,now);
}
let nextHousekeeping=0;
async function sweep(db,now,force=false){
 for(const [k,r] of recent)if(r.until<=now)recent.delete(k);
 for(const [k,r] of limits)if(r.until<=now)limits.delete(k);
 if(!force&&nextHousekeeping>now)return;
 await db.batch([
  statement(db,'DELETE FROM traffic_windows WHERE expires<=?',now),
  statement(db,'DELETE FROM site_totals WHERE hour<=?',Math.floor(now/HOUR)-168),
  statement(db,'DELETE FROM device_pass WHERE expires<=? OR epoch < COALESCE((SELECT epoch FROM access_settings WHERE id=1),1)',now)
 ]);
 nextHousekeeping=now+15*60000;
}
async function policy(db){
 return await db.prepare('SELECT locked,paused,epoch,revision,code_hash FROM access_settings WHERE id=1').first()||{locked:1,paused:0,epoch:1,revision:0,code_hash:''};
}
function viewPolicy(p,ok){
 return {locked:!!p.locked,paused:!!p.paused,allowed:!p.paused&&(!p.locked||ok)};
}
async function accepted(req,db,p,now){
 if(!p.locked)return true;
 const token=passCookie(req);
 if(!/^[a-f0-9]{64}$/.test(token))return false;
 return !!await statement(db,'SELECT 1 AS ok FROM device_pass WHERE digest=? AND epoch=? AND expires>?',await fingerprint(token),p.epoch,now).first();
}
function validPost(req,form=false){
 return req.method==='POST'&&req.headers.get('Origin')===new URL(req.url).origin&&req.headers.get('Content-Type')?.split(';')[0].trim()===(form?'application/x-www-form-urlencoded':'application/json');
}
async function input(req){
 const body=JSON.parse(await bounded(req,2048,5000));
 if(!body||Array.isArray(body)||typeof body!=='object')throw Error('invalid');
 return body;
}
async function limit(db,id,category,max,seconds,now){
 const duration=seconds*1000,slot=Math.floor(now/duration);
 const key=category+':'+slot+':'+id;
 const hit=await statement(db,'INSERT INTO traffic_windows(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',key,(slot+1)*duration).first();
 if(hit.hits<=max)return null;
 if(hit.hits===max+1)await countSQL(db,'limited_'+category,now).run();
 const r=json({error:'wait'},429);r.headers.set('Retry-After',String(Math.max(1,Math.ceil(((slot+1)*duration-now)/1000))));return r;
}
const cleanCode=x=>typeof x==='string'?x.toUpperCase().replace(/[\s-]/g,''):'';
// Existing 20-digit invitations remain valid until an authenticated rotation.
// A stored short code verifier is keyed and cannot be checked from a database export alone.
const validInvitation=code=>/^[A-Z0-9]{6,32}$/.test(code);
async function inviteVerifier(code,env){
 const utf8=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',utf8.encode(env.SHWANN_INVITE_DIGEST),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const mac=await crypto.subtle.sign('HMAC',key,utf8.encode('shwann/invite/v2/'+code));
 return 'v2.'+Array.from(new Uint8Array(mac),n=>n.toString(16).padStart(2,'0')).join('')
}
async function invite(req,db,env,p,id,now,form=false){
 if(p.paused)return json({error:'paused'},503);
 const throttle=await limit(db,id,'invite',8,600,now);
 if(throttle)return throttle;
 let data;
 try{
  if(form){
   const fields=new URLSearchParams(await bounded(req,2048,5000));
   if(fields.getAll('code').length!==1)throw Error('invalid');
   data={code:fields.get('code')};
  }else data=await input(req);
 }catch{return json({error:'invalid'},400)}
 const code=cleanCode(data.code);
 const expected=p.code_hash||env.SHWANN_INVITE_DIGEST;
 const valid=expected.startsWith('v2.')?validInvitation(code)&&await inviteVerifier(code,env)===expected:
   /^[0-9A-F]{20}$/.test(code)&&await fingerprint(code)===expected;
 if(!valid){
  await countSQL(db,'bad_invite',now).run();
  return json({error:'incorrect'},403);
 }
 const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
 const digest=await fingerprint(token);
 const old=passCookie(req);
 const statements=[statement(db,'INSERT INTO device_pass(digest,epoch,expires) VALUES(?,?,?)',digest,p.epoch,now+PASS_TIME),countSQL(db,'joined',now)];
 if(/^[a-f0-9]{64}$/.test(old))statements.push(statement(db,'DELETE FROM device_pass WHERE digest=?',await fingerprint(old)));
 await db.batch(statements);
 return deviceReply(viewPolicy(p,true),token);
}
async function control(req,db,env,id,now){
 const secret=req.headers.get('X-Shwann-Owner')||'';
 if(!/^[a-zA-Z0-9_-]{43}$/.test(secret)||await fingerprint(secret)!==env.SHWANN_ADMIN_DIGEST){
  const throttle=await limit(db,id,'owner',5,600,now);
  if(throttle)return throttle;
  await countSQL(db,'bad_owner',now).run();
  return json({error:'denied'},403);
 }
 let data;
 try{data=await input(req)}catch{return json({error:'invalid'},400)}
 const op=data.action;
 if(!['status','pause','resume','lock','open','rotate','cleanup'].includes(op))return json({error:'invalid'},400);
 if(op==='cleanup')await sweep(db,now,true);
 else if(op!=='status'){
  await db.prepare('INSERT OR IGNORE INTO access_settings(id) VALUES(1)').run();
  const old=await policy(db);
  if(!Number.isInteger(data.revision)||data.revision!==old.revision)return json({error:'stale'},409);
  const code=cleanCode(data.code);
  if(op==='rotate'&&!validInvitation(code))return json({error:'invalid'},400);
  const digest=op==='rotate'?await inviteVerifier(code,env):old.code_hash;
  const revoke=['lock','open','rotate'].includes(op);
  const locked=op==='open'?0:['lock','rotate'].includes(op)?1:old.locked;
  const paused=op==='pause'?1:op==='resume'?0:old.paused;
  const changed=await statement(db,'UPDATE access_settings SET locked=?,paused=?,code_hash=?,epoch=epoch+?,revision=revision+1 WHERE id=1 AND revision=? RETURNING revision',locked,paused,digest,revoke?1:0,old.revision).first();
  if(!changed)return json({error:'stale'},409);
  if(revoke||paused)recent.clear();
  if(revoke)await sweep(db,now,true);
  await countSQL(db,'admin_'+op,now).run();
 }
 const p=await policy(db);
 const devices=await statement(db,'SELECT COUNT(*) AS n FROM device_pass WHERE epoch=? AND expires>?',p.epoch,now).first();
 const rows=await statement(db,'SELECT hour,event,hits,last_seen FROM site_totals WHERE hour>? ORDER BY hour DESC,last_seen DESC',Math.floor(now/HOUR)-168).all();
 return json({now,locked:!!p.locked,paused:!!p.paused,revision:p.revision,devices:devices.n,rows:rows.results});
}
async function secureEndpoint(req,env,path){
 const db=env?.DB,now=Date.now();
 const info=path==='/api/access',file=path.startsWith('/download/'),form=path==='/android';
 if(file&&!Object.hasOwn(releases,path.slice(10)))return json({error:'not_found'},404);
 if((file||info)?!['GET','HEAD'].includes(req.method):req.method!=='POST')return json({error:'method'},405);
 if(!file&&!info&&!validPost(req,form))return json({error:'origin'},403);
 if(!db||!env.SHWANN_ADMIN_DIGEST||!env.SHWANN_INVITE_DIGEST)return json({error:'unavailable'},503);
 // Status checks never depend on write availability or scheduled cleanup.
 if(info){
  const p=await policy(db);
  return json(viewPolicy(p,await accepted(req,db,p,now)));
 }
 await sweep(db,now);
 const address=req.headers.get('CF-Connecting-IP')||'shared';
 const id=await fingerprint('rate|'+env.SHWANN_ADMIN_DIGEST+'|'+Math.floor(now/(24*HOUR))+'|'+address);
 if(path==='/api/control')return control(req,db,env,id,now);
 if(path==='/api/forget'){
  const token=passCookie(req);
  if(/^[a-f0-9]{64}$/.test(token))await statement(db,'DELETE FROM device_pass WHERE digest=?',await fingerprint(token)).run();
  return deviceReply({ok:true});
 }
 const p=await policy(db);
 if(path==='/api/invite'||form)return invite(req,db,env,p,id,now,form);
 const allowed=await accepted(req,db,p,now);
 if(p.paused)return file?noticePage('paused',503):json({error:'paused'},503);
 if(!allowed){
  const throttle=await limit(db,id,'denied',30,60,now);
  if(throttle)return throttle;
  await countSQL(db,'denied',now).run();
  return file?noticePage('invite',401,path==='/download/android'):json({error:'invite'},401);
 }
 const part=file&&req.headers.has('Range');
 const kind=file?(part?'range':'package'):path==='/api/parse'?'parse':'media';
 const cap={parse:[25,60],media:[40,60],package:[12,600],range:[90,600]}[kind];
 const throttle=await limit(db,id,kind,...cap,now);
 if(throttle)return throttle;
 if(path==='/api/permit'){
  await countSQL(db,'direct_media',now).run();
  return json({ok:true});
 }
 const r=file?await releaseFile(req,env,path.slice(10)):await api(req,path,id);
 const event=r.status===429?'limited_all':file?((r.ok||r.status===302)?(req.method==='HEAD'?'head':part?'range':path.slice(10)):'download_error'):kind+(r.ok?'':'_error');
 await countSQL(db,event,now).run();
 return r;
}
function noticePage(kind,status,android=false){
 const msg=kind==='paused'?'云端服务已暂停，请稍后再试。':'请在下载中心选择对应设备，输入好友邀请码后继续下载。';
 return new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shwann</title><link rel="stylesheet" href="/mobile.css"><body><main class="card"><h1>Shwann · 小帅子</h1><p>'+msg+'</p>'+(android?'<a href="/android">验证并下载安卓版</a> · ':'')+'<a href="/#downloads">打开下载中心</a></main></body></html>',{status,headers:{...sec,'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"}});
}
