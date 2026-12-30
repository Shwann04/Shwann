"""Isolated SQLite queue. All SQL is scoped by the owning user's database."""
from contextlib import contextmanager
import sqlite3, json, threading, datetime as dt, re, os, shutil, time
from pathlib import Path
from urllib.parse import urlsplit
from harvest_net import rules, split_urls, normalized, check, Blocked, KINDS
from harvest_files import (within, free, write, writable, documents, j, pretty, now, key,
                           name, sha, save_item, file_state, verified, export, EXTENSIONS)

ACTIVE=('排队中','采集中','暂停中','停止中')
SCHEMA="""
CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, title, cfg, seeds, folder, stamp, state, note, hidden DEFAULT 0, plan DEFAULT '', nonce UNIQUE);
CREATE TABLE IF NOT EXISTS queue(job, url, step INTEGER, depth INTEGER, detail INTEGER, state, attempts INTEGER DEFAULT 0, error DEFAULT '', fingerprint DEFAULT '', final DEFAULT '', stamp DEFAULT '', PRIMARY KEY(job,url,step));
CREATE INDEX IF NOT EXISTS pending ON queue(job,state);
CREATE TABLE IF NOT EXISTS results(id TEXT PRIMARY KEY,job,url,step,final,stamp,fields);
CREATE TABLE IF NOT EXISTS resources(id TEXT PRIMARY KEY,job,kind,title,body,source,stamp,folder,file,size,digest,star DEFAULT 0,tags DEFAULT '',edited DEFAULT '',removed DEFAULT 0,owned DEFAULT 1);
CREATE INDEX IF NOT EXISTS lookup ON resources(job);
CREATE TABLE IF NOT EXISTS logs(job,stamp,msg);
CREATE TABLE IF NOT EXISTS prefs(k TEXT PRIMARY KEY,v);
CREATE TABLE IF NOT EXISTS templates(id TEXT PRIMARY KEY,title,cfg);
CREATE TABLE IF NOT EXISTS plans(id TEXT PRIMARY KEY,title,cfg,seeds,folder,repeat,next,enabled,missed DEFAULT 0);
"""

class Store:
    def __init__(self,root,uid):
        self.uid=int(uid);self.lock=threading.RLock()
        self.root=Path(root);self.root.mkdir(parents=True,exist_ok=True)
        self.db=self.root/(str(self.uid)+'.sqlite3')
        self.allowed=set()
        with self.tx() as db:
            db.executescript(SCHEMA)
            db.execute("UPDATE jobs SET state='已中断',note='上次未正常结束，请检查文件后继续' WHERE state IN (?,?,?,?)",ACTIVE)
            db.execute("UPDATE queue SET state='待采集' WHERE state='在途'")
            db.execute("UPDATE plans SET missed=1,enabled=0 WHERE next<? AND enabled=1",(now(),))
    @contextmanager
    def tx(self):
        with self.lock:
            db=sqlite3.connect(self.db,timeout=10)
            db.row_factory=sqlite3.Row
            try:
                with db:yield db
            finally:db.close()
    def rows(self,q,args=()):
        with self.tx() as db:return [dict(x) for x in db.execute(q,args)]
    def one(self,q,args=()):
        rows=self.rows(q,args);check(rows,"记录不存在或不属于当前账号")
        return rows[0]
    def run(self,q,args=()):
        with self.tx() as db:return db.execute(q,args).rowcount
    def default(self):
        p=self.rows("SELECT v FROM prefs WHERE k='base'")
        return Path(p[0]['v']) if p else documents()
    def approved(self,path):
        if not path or str(path)==str(self.default()):return self.default()
        check(path in self.allowed,"目录授权已失效，请重新点选择目录")
        return Path(path)
    def log(self,job,msg):
        self.run("INSERT INTO logs VALUES(?,?,?)",(job,now(),msg[:320]))
    def job(self,k):return self.one("SELECT * FROM jobs WHERE id=?",(k,))
    def update(self,k,state,note):
        self.run("UPDATE jobs SET state=?,note=? WHERE id=?",(state,note,k))
        self.log(k,note)
    def templates(self):return [dict(x,cfg=json.loads(x['cfg'])) for x in self.rows('SELECT * FROM templates ORDER BY rowid DESC')]
    def create(self,title,cfg,seeds,folder,nonce,plan='',scheduled=False):
        with self.lock:
            prior=self.rows('SELECT id FROM jobs WHERE nonce=?',(nonce,))
            if prior:return prior[0]['id']
            c=rules(cfg);k=key()
            urls=split_urls(seeds)['urls']
            check(urls,"请输入有效且公开的网址")
            if c['mode']=='单页':
                check(len(urls)==1,"多个网址请选择批量模式");c['pages']=1
            elif c['mode']=='批量':c['pages']=len(urls)
            check(len(urls)<=c['pages'],"网址数量超过最大页数")
            check(len(self.rows("SELECT id FROM jobs WHERE state IN ('排队中','采集中')"))<15,"排队任务过多")
            base=Path(folder) if scheduled else self.approved(folder)
            path=base/f'账号_{self.uid}'/(dt.datetime.now().strftime('%Y-%m-%d_%H%M%S_')+name(title)+'_'+k[:8].upper())
            writable(path)
            with self.tx() as db:
                db.execute("INSERT INTO jobs(id,title,cfg,seeds,folder,stamp,state,note,plan,nonce) VALUES(?,?,?,?,?,?,?,?,?,?)",
                           (k,name(title),j(c),j(urls),str(path),now(),'排队中','等待调度',plan,nonce))
                db.executemany("INSERT INTO queue(job,url,step,depth,detail,state) VALUES(?,?,0,0,0,'待采集')",[(k,u) for u in urls])
            self.log(k,'已加入队列，起始网址 '+str(len(urls))+' 个')
            return k
    def status(self,k):
        job=self.job(k)
        for a in ['cfg','seeds']:job[a]=json.loads(job[a])
        counts={x['state']:x['n'] for x in self.rows('SELECT state,count(*) n FROM queue WHERE job=? GROUP BY state',(k,))}
        job.update(counts=counts,total=sum(counts.values()),logs=self.rows('SELECT rowid,stamp,msg FROM logs WHERE job=? ORDER BY rowid DESC LIMIT 25',(k,)),
                   warnings=self.one("SELECT count(*) n FROM queue WHERE job=? AND state='成功' AND error<>''",(k,))['n'],
                   downloads={x['kind']:x['n'] for x in self.rows("SELECT kind,count(DISTINCT file) n FROM resources WHERE job=? AND kind IN ('图片','文档','视频') AND file<>'' GROUP BY kind",(k,))},
                   records=self.one("SELECT count(*) n FROM results r JOIN queue q ON r.job=q.job AND r.url=q.url AND r.step=q.step WHERE r.job=? AND q.detail=0",(k,))['n'],
                   files=self.one("SELECT count(distinct file) n FROM resources WHERE file<>'' AND job=?",(k,))['n'])
        return job
    def take(self,k):
        with self.tx() as db:
            x=db.execute("SELECT rowid,* FROM queue WHERE job=? AND state='待采集' ORDER BY rowid LIMIT 1",(k,)).fetchone()
            if not x:return
            db.execute("UPDATE queue SET state='在途' WHERE rowid=?",(x['rowid'],))
            return dict(x)
    def attach(self,k,c,items,folder):
        written=[]
        try:
            with self.lock:
                for x in items:
                    blob=x.get('blob')
                    if blob:
                        found=self.rows('SELECT file,size,digest FROM resources WHERE job=? AND digest=? AND file<>? LIMIT 1',(k,sha(blob),''))
                        old=found[0] if found else next((a for a in written if a['digest']==sha(blob)),None)
                        if old and Path(old['file']).is_file():
                            x.pop('blob');x.pop('ext');x.update({a:old[a] for a in ('file','size','digest')});continue
                    save_item(folder,c,x)
                    if blob:written.append(x)
            return written
        except Exception:
            for x in written:Path(x['file']).unlink(missing_ok=True)
            raise
    def commit(self,job,q,page,items,more):
        k=job['id'];c=json.loads(job['cfg']);folder=job['folder']
        base=page['final'];fields=dict(page['data'])
        fingerprint=sha(j(fields).encode())
        with self.lock:
            if self.job(k)['state']=='停止中':return
            free(folder)
            repeat=bool(self.rows('SELECT 1 FROM queue WHERE job=? AND fingerprint=? AND detail=?',(k,fingerprint,q['detail'])))
            rows=fields.pop('自定义',None)
            if rows is None:rows=[{}]
            # Detail fields are stored separately and joined at read time, regardless of completion order.
            if repeat and not q['detail']:rows=[];items=[];more=[]
            added=self.attach(k,c,items,folder)
            try:
                with self.tx() as db:
                    db.execute("UPDATE queue SET state='成功',stamp=?,error=?,final=?,fingerprint=? WHERE rowid=?",(now(),page.get('warning',''),base,fingerprint,q['rowid']))
                    for index,row in enumerate(rows):
                        values={**fields,**row}
                        if c['container'] and len(rows)>1:
                            for field in ['正文','网页','表格','图片','文档','链接','视频信息']:values.pop(field,None)
                        db.execute("INSERT INTO results VALUES(?,?,?,?,?,?,?)",(key(),k,q['url'],q['step'],base,now(),j(values)))
                    for x in items:
                        db.execute("""INSERT INTO resources(id,job,kind,title,body,source,stamp,folder,file,size,digest)
                                    VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
                                   (x['id'],k,x['kind'],x['title'],j(x['body']),base,x['stamp'],folder,x['file'],x['size'],x['digest']))
                    n=db.execute("SELECT count(*) FROM queue WHERE job=?",(k,)).fetchone()[0]
                    for url,step,depth,detail in more:
                        if n>=c['pages']:break
                        n+=db.execute("INSERT OR IGNORE INTO queue(job,url,step,depth,detail,state) VALUES(?,?,?,?,?,'待采集')",(k,url,step,depth,detail)).rowcount
                    db.execute('INSERT INTO logs VALUES(?,?,?)',(k,now(),'内容重复，已停止此分支' if repeat else f'已保存 {len(rows)} 条记录，新增 {len(added)} 个文件'))
            except Exception:
                for x in added:Path(x['file']).unlink(missing_ok=True)
                raise
            self.manifest(k)
    def manifest(self,k):
        job=self.job(k)
        rows=self.rows('SELECT id,kind,title,body,source,stamp,folder,file,size,digest FROM resources WHERE job=?',(k,))
        # A moved file is listed only in its destination manifest. Never persist traversing paths.
        groups={job['folder']:[]}
        for x in rows:
            folder=x.pop('folder');p=x.pop('file');x['body']=json.loads(x['body'])
            x['path']=Path(p).relative_to(folder).as_posix() if p else ''
            groups.setdefault(folder,[]).append(x)
        for folder,rs in groups.items():
            manifest={'version':1,'task':k,'run':k,'title':job['title'],'stamp':job['stamp'],'state':job['state'],'resources':rs}
            existing=within(folder,'采集结果.json')
            if existing.exists():
                if existing.stat().st_size>80*1024**2:raise OSError("已有清单过大")
                try:prior=json.loads(existing.read_text('utf-8-sig'))
                except ValueError:raise OSError("现有清单不是有效的任务清单")
                if not isinstance(prior,dict) or prior.get('run')!=k:raise OSError("拒绝覆盖其他清单")
            write(folder,'采集结果.json',pretty(manifest).encode(),True)
    def results(self,k,search='',status='',start='',direction='desc',page=0,ids=None):
        self.job(k)
        args=[k];cond='q.job=? AND (q.detail=0 OR q.state="失败")'
        if search:cond+=' AND (instr(lower(r.fields),lower(?)) OR instr(lower(q.url),lower(?)))';args.extend([search,search])
        if status:cond+=' AND q.state=?';args.append(status)
        else:cond+=" AND q.state IN ('成功','失败')"
        if start:cond+=' AND q.stamp>=?';args.append(start)
        if ids:cond+=" AND coalesce(r.id,'err'||q.rowid) IN (SELECT value FROM json_each(?))";args.append(j(ids))
        q=""" FROM queue q LEFT JOIN results r ON q.job=r.job AND r.url=q.url AND r.step=q.step WHERE """+cond
        cond2=" AND (r.id IS NOT NULL OR q.state='失败')"
        total=self.one('SELECT count(*) n '+q+cond2,args)['n']
        order=' DESC' if direction=='desc' else ' ASC'
        out=self.rows("SELECT q.rowid qid, q.url,q.final,q.state,q.error,q.stamp,r.fields,r.id"+q+cond2+' ORDER BY q.rowid'+order+', r.rowid'+(' LIMIT 25 OFFSET '+str(25*int(page)) if page>=0 else ''),args)
        details={}
        for r in self.rows("SELECT q.url,q.state,r.fields FROM queue q LEFT JOIN results r ON q.job=r.job AND q.url=r.url AND q.step=r.step WHERE q.job=? AND q.detail=1",(k,)):
            details[r['url']]=r
        links={}
        for x in self.rows("SELECT DISTINCT source,file FROM resources WHERE job=? AND file<>''",(k,)):links.setdefault(x['source'],[]).append(x['file'])
        content=[]
        for x in out:
            data=json.loads(x['fields'] or '{}')
            if '详情网址' in data:
                d=details.get(data['详情网址'])
                data['详情状态']=d['state'] if d else '未找到或超出范围'
                if d and d['fields']:
                    for a,v in json.loads(d['fields']).items():
                        if a not in data:data[a]=v
            content.append(dict(编号=x['id'] or 'err'+str(x['qid']),任务=k,原始网址=x['url'],最终网址=x['final'],采集时间=x['stamp'],状态=x['state'],失败原因=x['error'],附件路径=links.get(x['final'],[]),**{'字段':data}))
        return dict(total=total,items=content)
    def library(self,p):
        terms=['removed=0'];args=[]
        for field in ('job','kind'):
            if p.get(field):
                if p[field]=='收藏':terms.append('star=1')
                else:terms.append(field+'=?');args.append(p[field])
        for col,param in [('tags','tag'),('source','site')]:
            if p.get(param):terms.append('instr(lower('+col+'),lower(?))');args.append(p[param])
        if p.get('date'):terms.append("substr(stamp,1,10)=?");args.append(p['date'])
        if p.get('search'):terms.append('instr(lower(title||body||edited),lower(?))');args.append(p['search'])
        order={'时间':'stamp DESC','名称':'title','大小':'size DESC'}.get(p.get('order'),'stamp DESC')
        qry=' FROM resources WHERE '+' AND '.join(terms)
        page=max(0,int(p.get('page',0)))
        q='SELECT id,job,kind,title,substr(body,1,150) brief,source,stamp,file,folder,size,digest,star,tags'+qry+' ORDER BY '+order+',rowid DESC'
        if p.get('availability'):
            rows=[x for x in self.rows(q,args) if file_state(x)==p['availability']]
            total=len(rows);rows=rows[page*24:page*24+24]
        else:
            total=self.one('SELECT count(*) n'+qry,args)['n'];rows=self.rows(q+' LIMIT 24 OFFSET ?',[*args,page*24])
        for x in rows:x['availability']=file_state(x)
        return dict(items=rows,total=total)
    def resource(self,k):
        x=self.one('SELECT * FROM resources WHERE id=? AND removed=0',(k,))
        x['body']=json.loads(x['body']);x['availability']=file_state(x)
        return x
    def import_manifest(self,folder):
        path=within(folder,'采集结果.json')
        check(path.stat().st_size<=80*1024**2,"清单过大")
        data=json.loads(path.read_text('utf-8-sig'));k=data['run']
        check(data.get('version')==1 and re.fullmatch('[0-9a-f]{24}',k) and isinstance(data['resources'],list),"不支持的采集清单")
        n=0
        with self.tx() as db:
            db.execute("INSERT OR IGNORE INTO jobs(id,title,cfg,seeds,folder,stamp,state,note,hidden,nonce) VALUES(?,?,?,'[]',?,?,'已恢复','清单恢复',1,?)",(k,name(data['title']),j(rules({})),str(folder),now(),key()))
            for x in data['resources']:
                check(re.fullmatch('[0-9a-f]{24}',x['id']) and x['kind'] in [*KINDS,'视频'] and isinstance(x['title'],str),"资源格式无效")
                f=''
                if x['path']:
                    path=within(folder,x['path'])
                    check(path.suffix.lower() in EXTENSIONS and 0<=x['size']<=25*1024**2 and path.stat().st_size==x['size'] and sha(path.read_bytes())==x['digest'],"文件不匹配，未执行导入")
                    f=str(path)
                old=db.execute('SELECT job,digest FROM resources WHERE id=?',(x['id'],)).fetchone()
                if old:
                    check(old['job']==k and old['digest']==x['digest'],"资源编号冲突")
                    db.execute("UPDATE resources SET removed=0,folder=?,file=?,owned=CASE WHEN file=? THEN owned ELSE 0 END WHERE id=?",(str(folder),f,f,x['id']))
                else:
                    db.execute("""INSERT INTO resources(id,job,kind,title,body,source,stamp,folder,file,size,digest,owned) VALUES(?,?,?,?,?,?,?,?,?,?,?,0)""",
                               (x['id'],k,x['kind'],x['title'][:400],j(x['body']),normalized(x['source']),x['stamp'],str(folder),f,x['size'],x['digest']))
                    n+=1
        return n
    def transfer_files(self,ids,folder,move=False):
        out=[];failed=[]
        for rid in ids:
            try:
                with self.lock:
                    x=self.resource(rid);p=Path(x['file'])
                    check(not move or (x['owned'] and self.job(x['job'])['state'] not in ACTIVE),"未托管文件或任务运行中，不能移动")
                    check(not move or x['file'],"无独立文件，请用另存")
                    blob=verified(x) if x['file'] else pretty(x['body']).encode()
                    dest=folder/('Shwann_'+x['job'][:10]) if move else folder
                    writable(dest)
                    copy=write(dest,p.name if x['file'] else name(x['title'])+'.json',blob)
                    check(copy.stat().st_size==len(blob) and sha(copy.read_bytes())==sha(blob),"复制校验失败")
                    if move:
                        self.run('UPDATE resources SET folder=?,file=? WHERE id=?',(str(dest),str(copy),rid))
                        try:self.manifest(x['job'])
                        except Exception:
                            self.run('UPDATE resources SET folder=?,file=? WHERE id=?',(x['folder'],x['file'],rid));raise
                        if not self.rows('SELECT 1 FROM resources WHERE file=?',(str(p),)):
                            verified(x);p.unlink()
                    out.append(copy.name)
            except Exception:failed.append(rid)
        return dict(done=out,failed=failed)
    def remove(self,ids,disk=False):
        with self.lock:
            for rid in ids:
                x=self.resource(rid)
                if disk and x['file']:
                    check(x['owned'] and self.job(x['job'])['state'] not in ACTIVE,"不允许删除外部文件或正在采集的文件")
                    check(not self.rows("SELECT 1 FROM resources WHERE file=? AND id<>? AND removed=0",(x['file'],rid)),"文件还有其他引用，请仅移除索引")
                    verified(x);Path(x['file']).unlink()
                self.run('UPDATE resources SET removed=1 WHERE id=?',(rid,))
                if disk:
                    self.run('UPDATE resources SET file="",size=0,digest="" WHERE id=?',(rid,))
                    self.manifest(x['job'])
    def export_results(self,k,fmt,folder=None,**filters):
        rows=self.results(k,page=-1,**filters)['items']
        result=[]
        for x in rows:
            data=x.pop('字段')
            for a,v in data.items():x[a if a not in x else '字段_'+a]=v
            result.append(x)
        return write(folder or self.job(k)['folder'],'结果导出.'+fmt,export(result,fmt))
