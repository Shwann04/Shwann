// Isolated SQLite for local previews and integration tests. Never bundled.
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
export function localDatabase({locked=true}={}){
 const db=new DatabaseSync(':memory:');
 for(const name of fs.readdirSync('dist/drizzle').filter(n=>n.endsWith('.sql')).sort()){
  db.exec(fs.readFileSync('dist/drizzle/'+name,'utf8'));
 }
 const DB={
  prepare(sql){
   if(sql.trim().replace(/;$/,'').includes(';'))throw Error('one statement per query');
   const stmt=db.prepare(sql);let params=[];
   return {bind(...p){params=p;return this},run(){return stmt.run(...params)},first(){return stmt.get(...params)??null},all(){return {results:stmt.all(...params)}}}
  },
  batch(qs){
   db.exec('BEGIN');
   try{const results=qs.map(q=>q.run());db.exec('COMMIT');return results}
   catch(err){db.exec('ROLLBACK');throw err}
  }
 };
 if(!locked)db.exec('INSERT INTO access_settings(id,locked) VALUES(1,0)');
 const hash=x=>createHash('sha256').update(x).digest('hex');
 const code=randomBytes(10).toString('hex').toUpperCase(),owner=randomBytes(32).toString('base64url');
 const env={DB,SHWANN_OFFLINE_TEST:true,SHWANN_ADMIN_DIGEST:hash(owner),SHWANN_INVITE_DIGEST:hash(code)};
 return {db,env,owner,code};
}
