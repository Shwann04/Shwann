'use strict';
// Device-local profiles. The password derives an in-memory key, never a server credential.
const Pocket=(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder(),limit=80*1024*1024;
 const random=n=>crypto.getRandomValues(new Uint8Array(n));
 let user=null,session=null,opened,writing=Promise.resolve();
 function dbOpen(){
  return opened||(opened=new Promise((ok,bad)=>{
   const req=indexedDB.open('shwann-pocket',1);
   req.onupgradeneeded=()=>{for(const n of ['people','entries','items','bodies','events'])req.result.createObjectStore(n,{autoIncrement:n==='events'})};
   req.onsuccess=()=>ok(req.result);req.onerror=()=>bad(Error('storage'));
  }));
 }
 async function tx(store,fn,mode='readonly'){
  const db=await dbOpen();
  return new Promise((ok,bad)=>{
   const tr=db.transaction(store,mode),r=fn(tr.objectStore(store));
   tr.oncomplete=()=>ok(r&&r.result);tr.onabort=()=>bad(Error(tr.error?.name==='ConstraintError'?'taken':'storage'));
  });
 }
 const read=(store,key)=>tx(store,s=>s.get(key));
 const write=(store,key,v)=>tx(store,s=>s.put(v,key),'readwrite');
 const range=id=>IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);
 async function derive(pw,salt){
  if(!crypto.subtle)throw Error('secure');
  const m=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},m,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 async function seal(key,value,label){
  const iv=random(12);
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(label)},key,value);
  return {iv,data};
 }
 function unseal(key,obj,label){return crypto.subtle.decrypt({name:'AES-GCM',iv:obj.iv,additionalData:enc.encode(label)},key,obj.data)}
 const alive=u=>{if(user!==u)throw Error('cancel')};
 async function login(name,pw,create){
  name=name.trim().normalize('NFC');
  if(!name||name.length>24||pw.length<8||pw.length>128)throw Error('password');
  const keyname=name.toLowerCase(),old=await read('people',keyname);
  if(create&&old)throw Error('taken');
  if(!create&&!old)throw Error('login');
  const salt=old?old.salt:random(16),key=await derive(pw,salt);
  if(create){
   const proof=await seal(key,enc.encode('Shwann'),keyname);
   await tx('people',s=>{
    const count=s.count();count.onsuccess=()=>s.add({keyname,name,salt,proof,owner:count.result===0},keyname);
   },'readwrite');
  }else{
   try{await unseal(key,old.proof,keyname)}catch{throw Error('login')}
  }
  user=await read('people',keyname);session=key;
  window.dispatchEvent(new Event('shwann:account'));
  await log(create?'signup':'signin');
 }
 async function get(k,empty){
  const u=user,key=session,id=[u?u.keyname:'',k],v=await read('entries',id);alive(u);
  if(v===undefined)return empty;
  return u?JSON.parse(dec.decode(await unseal(key,v,JSON.stringify(id)))):v;
 }
 async function put(k,v){
  const u=user,key=session,id=[u?u.keyname:'',k];
  const data=u?await seal(key,enc.encode(JSON.stringify(v)),JSON.stringify(id)):v;
  alive(u);return write('entries',id,data);
 }
 function log(kind,success=true){
  const u=user;
  writing=writing.catch(()=>{}).then(async()=>{
   if(u!==user)return;
   const time=Date.now();
   const rows=await get('history',[]);alive(u);
   await put('history',[{time,kind,success},...rows].slice(0,100));
   await tx('events',s=>{
    const id=s.add({time,kind,success});
    id.onsuccess=()=>{if(id.result>200)s.delete(IDBKeyRange.upperBound(id.result-200))};
   },'readwrite');
  }).catch(()=>{});
  return writing;
 }
 async function files(method,arg){
  const u=user,key=session;
  if(!u)throw Error('login');
  const id=u.keyname;
  if(method==='getAll'){
   const rows=await tx('items',s=>s.getAll(range(id)));
   const result=[];
   for(const r of rows){
    alive(u);
    const meta=JSON.parse(dec.decode(await unseal(key,r.meta,id+'|meta|'+r.id)));
    // Read only metadata until an original is opened.
    result.push({...meta,id:r.id,vault:true,disk:true,blob:{type:meta.type,size:meta.size}});
   }
   return result;
  }
  if(method==='delete'){
   const d=await dbOpen();
   return new Promise((ok,bad)=>{
    const tr=d.transaction(['items','bodies'],'readwrite');
    for(const store of ['items','bodies'])tr.objectStore(store).delete([id,arg]);
    tr.oncomplete=()=>ok();tr.onabort=()=>bad(Error('storage'));
   });
  }
  const f=arg.blob;
  if(f.size>limit)throw Error('size');
  const n=method==='add'?Date.now()*1024+(random(2)[0]*4):arg.id;
  const meta=await seal(key,enc.encode(JSON.stringify({name:arg.name,fav:arg.fav,type:f.type,size:f.size,savedAt:arg.savedAt})),id+'|meta|'+n);
  if(method==='put'){alive(u);await write('items',[id,n],{id:n,meta});return n}
  const body=await seal(key,await f.arrayBuffer(),id+'|body|'+n);
  const d=await dbOpen();alive(u);
  await new Promise((ok,bad)=>{
   const tr=d.transaction(['items','bodies'],'readwrite');
   tr.objectStore('items').add({id:n,meta},[id,n]);tr.objectStore('bodies').add(body,[id,n]);
   tr.oncomplete=()=>ok();tr.onabort=()=>bad(Error('storage'));
  });return n;
 }
 async function blob(row){
  if(!row.vault)return row.disk?readLocalBlob(row):row.blob;
  const u=user,secret=session,r=await read('bodies',[u.keyname,row.id]);
  const bytes=await unseal(secret,r,u.keyname+'|body|'+row.id);alive(u);
  return new Blob([bytes],{type:row.type});
 }
 async function admin(){
  if(!user?.owner)throw Error('login');
  return {count:await tx('people',s=>s.count()),rows:(await tx('events',s=>s.getAll())).reverse()};
 }
 return {login,get,put,files,blob,admin,log,get user(){return user},async logout(){await log('logout');user=null;session=null;window.dispatchEvent(new Event('shwann:account'))}};
})();
