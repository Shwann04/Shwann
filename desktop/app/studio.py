"""Shwann Studio 2 — per-account media, background jobs and a two-person journal."""
import contextlib
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil
import sqlite3
import subprocess
import threading
import time
from datetime import datetime
from urllib.parse import parse_qs, urlparse

def main():
    import sys
    return sys.modules.get("server") or sys.modules["__main__"]


@contextlib.contextmanager
def database():
    app = main()
    with app.DB_LOCK, contextlib.closing(app.connect()) as db, db:
        yield db


def migrate(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS asset_meta(
        id INTEGER PRIMARY KEY, tags TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
        favorite INTEGER NOT NULL DEFAULT 0, digest TEXT DEFAULT '');
    CREATE INDEX IF NOT EXISTS assets_user ON album_items(user_id, id);
    CREATE INDEX IF NOT EXISTS album_items_parent ON album_items(album_id, id);
    CREATE TABLE IF NOT EXISTS studio_jobs(
        id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, created TEXT, name TEXT,
        mode TEXT, source TEXT, state TEXT, result INTEGER, error TEXT DEFAULT '', size INTEGER,
        dest INTEGER, source_id INTEGER DEFAULT 0, start REAL DEFAULT 0, stop REAL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS studio_prefs(uid INTEGER PRIMARY KEY, theme TEXT, pins TEXT);
    CREATE TRIGGER IF NOT EXISTS rm_studio_prefs AFTER DELETE ON users BEGIN
        DELETE FROM studio_prefs WHERE uid=OLD.id;
    END;
    CREATE TABLE IF NOT EXISTS queue_state(uid INTEGER PRIMARY KEY, paused INTEGER);
    CREATE TABLE IF NOT EXISTS duo(id INTEGER PRIMARY KEY AUTOINCREMENT, sender INTEGER,
        receiver INTEGER, accepted INTEGER DEFAULT 0, created TEXT);
    CREATE TABLE IF NOT EXISTS moments(id INTEGER PRIMARY KEY AUTOINCREMENT, pair INTEGER,
        uid INTEGER, kind TEXT, entry TEXT, day TEXT, asset INTEGER, done INTEGER DEFAULT 0);
    CREATE TRIGGER IF NOT EXISTS rm_meta AFTER DELETE ON album_items BEGIN
        DELETE FROM asset_meta WHERE id=OLD.id;
        UPDATE moments SET asset=0 WHERE asset=OLD.id;
    END;
    CREATE TRIGGER IF NOT EXISTS rm_duo AFTER DELETE ON duo BEGIN
        DELETE FROM moments WHERE pair=OLD.id;
    END;
    CREATE TRIGGER IF NOT EXISTS rm_studio_user AFTER DELETE ON users BEGIN
        DELETE FROM duo WHERE sender=OLD.id OR receiver=OLD.id;
        DELETE FROM studio_jobs WHERE uid=OLD.id;
        DELETE FROM queue_state WHERE uid=OLD.id;
        DELETE FROM couples WHERE user_id=OLD.id;
    END;
    """)
    db.execute("UPDATE studio_jobs SET state='queued' WHERE state='running'")


def need(ok, message):
    if not ok:
        raise ValueError(message)


def num(value):
    return max(0,min(int(value or 0),2**63-1))


def album_path(row):
    return main().ALBUM_ROOT / str(row["user_id"]) / Path(row["stored"]).name


def choose_album(db, uid, name):
    row = db.execute("SELECT id FROM albums WHERE user_id=? AND visibility='private' AND name=? ORDER BY id LIMIT 1",(uid,name)).fetchone()
    if row:
        return row[0]
    need(db.execute("SELECT count(*) FROM albums WHERE user_id=?",(uid,)).fetchone()[0]<40,"相册已满，请先整理相册")
    return db.execute("INSERT INTO albums(user_id,name,visibility,created_at) VALUES(?,?,'private',?)",
                      (uid,name,main().now())).lastrowid


def owned(db, uid, item):
    row = db.execute("SELECT * FROM album_items WHERE id=? AND user_id=?",(item,uid)).fetchone()
    need(row,"素材不存在或不可访问")
    return row


def pair_for(db, uid):
    return db.execute("""SELECT d.*,u.name AS partner FROM duo d JOIN users u
      ON u.id=CASE WHEN sender=? THEN receiver ELSE sender END
      WHERE (sender=? OR receiver=?) AND u.disabled=0
      ORDER BY accepted DESC, (sender=?) DESC,id DESC LIMIT 1""",(uid,uid,uid,uid)).fetchone()


def joint(db, user, action, data):
    uid=user["id"]
    row=pair_for(db,uid)
    if action=="journal":
        if not row:
            return {"pair":None, "entries":[]}
        entries=[]
        if row["accepted"]:
            entries=[dict(r) for r in db.execute("""SELECT m.*,u.name AS author,i.kind AS media
                FROM moments m JOIN users u ON u.id=m.uid LEFT JOIN album_items i ON m.asset=i.id
                WHERE m.pair=? ORDER BY m.day DESC,m.id DESC LIMIT 300""",(row["id"],))]
        return {"pair":dict(row),"entries":entries}
    if action=="invite":
        need(not row,"已有邀请或绑定，请先处理")
        other=db.execute("SELECT id FROM users WHERE name=? AND disabled=0",(str(data.get("name","")).strip(),)).fetchone()
        need(other and other[0]!=uid and not pair_for(db,other[0]),"对方不存在、不可用或已有邀请")
        db.execute("INSERT INTO duo(sender,receiver,created) VALUES(?,?,?)",(uid,other[0],main().now()))
    else:
        need(row and row["id"]==num(data.get("pair")),"关系已经变化，请刷新")
        pid=row["id"]
        if action=="accept":
            need(not row["accepted"] and row["receiver"]==uid,"邀请已失效")
            db.execute("UPDATE duo SET accepted=1 WHERE id=?",(pid,))
        elif action=="unlink":
            db.execute("DELETE FROM duo WHERE id=?",(pid,))
        else:
            need(row["accepted"],"需对方先接受邀请")
            if action=="entry":
                text=str(data.get("text","")).strip()
                kind=data.get("kind")
                day=data.get("day")
                asset=num(data.get("asset"))
                need(kind in ("wish","memory","date") and 0<len(text)<=320,"请填写 1 到 320 字")
                need(isinstance(day,str) and main().parse_day(day),"请选择有效日期")
                if asset:
                    owned(db,uid,asset)
                db.execute("INSERT INTO moments(pair,uid,kind,entry,day,asset) VALUES(?,?,?,?,?,?)",
                           (pid,uid,kind,text,day,asset))
            elif action=="done":
                db.execute("UPDATE moments SET done=1-done WHERE pair=? AND id=? AND kind='wish'",(pid,num(data.get("id"))))
            elif action=="forget":
                db.execute("DELETE FROM moments WHERE pair=? AND uid=? AND id=?",(pid,uid,num(data.get("id"))))
            else:
                raise ValueError("操作无效")
    main().write_log(db,user["name"],"双人空间",action)
    return {"ok":True}


PRESETS={
    "video":("mp4",["-vf","scale='min(1280,trunc(iw/2)*2)':-2","-pix_fmt","yuv420p","-c:v","libx264","-preset","veryfast","-crf","25","-c:a","aac","-movflags","+faststart"]),
    "keep":("mp4",["-vf","scale=trunc(iw/2)*2:trunc(ih/2)*2","-pix_fmt","yuv420p","-c:v","libx264","-preset","fast","-crf","19","-c:a","aac","-movflags","+faststart"]),
    "audio":("mp3",["-vn","-c:a","libmp3lame","-b:a","192k"]),
    "wav":("wav",["-vn","-ar","44100","-c:a","pcm_s16le"]),
    "gif":("gif",["-vf","fps=10,scale='min(520,iw)':-1","-an","-t","12"]),
    "jpg":("jpg",["-frames:v","1","-q:v","3"]),
    "png":("png",["-frames:v","1"]),
    "webp":("webp",["-frames:v","1","-quality","84"]),
    "fit":("jpg",["-frames:v","1","-vf","scale='min(1600,iw)':-2","-q:v","5"]),
}
progress={}
wake=threading.Event()
stopping=threading.Event()
worker=None
start_lock=threading.Lock()


def spool():
    p=main().DATA_ROOT/"queue"
    p.mkdir(exist_ok=True,parents=True)
    return p


def start():
    global worker
    with start_lock:
        if not worker or not worker.is_alive():
            stopping.clear()
            worker=threading.Thread(target=process_queue,daemon=True,name="studio-queue")
            worker.start()
    wake.set()


def shutdown():
    stopping.set()
    wake.set()
    if worker:
        worker.join(6)


def process_queue():
    while not stopping.is_set():
        try:
            with database() as db:
                row=db.execute("""SELECT j.*,u.name AS owner FROM studio_jobs j JOIN users u ON u.id=j.uid
                    LEFT JOIN queue_state q ON q.uid=j.uid
                    WHERE j.state='queued' AND u.disabled=0 AND COALESCE(q.paused,0)=0
                    ORDER BY j.id LIMIT 1""").fetchone()
                if row:
                    db.execute("UPDATE studio_jobs SET state='running' WHERE id=?",(row["id"],))
            if not row:
                wake.wait(20)
                wake.clear()
                continue
            run_job(row)
        except Exception:
            main().LOG.exception("任务队列异常")
            stopping.wait(2)


def run_job(row):
    app=main()
    jid,uid=row["id"],row["uid"]
    ext,options=PRESETS[row["mode"]]
    filename=app.safe_name(Path(row["name"]).stem)[:60]+"."+ext
    src=spool()/row["source"]
    dst=spool()/("render-%d.%s"%(jid,ext))
    proc=None
    progress[jid]=1
    try:
        if row["source_id"]:
            with database() as db:
                src=album_path(owned(db,uid,row["source_id"]))
        need(src.is_file(),"源文件已移除，请重新添加")
        dur=0
        if ext not in ("jpg","png","webp"):
            probe=subprocess.run(["ffprobe","-v","error","-protocol_whitelist","file,pipe","-show_entries","format=duration",
                                  "-of","csv=p=0",str(src)],capture_output=True,timeout=12,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
            try:
                dur=float(probe.stdout)
            except ValueError:
                pass
            if dur:
                need(row["start"]<dur,"开始时间超过素材时长")
            dur=(row["stop"] or dur)-row["start"]
            if ext=="gif":
                dur=min(dur,12)
        cmd=["ffmpeg","-y","-nostdin","-loglevel","error","-progress","pipe:1","-nostats","-protocol_whitelist","file,pipe"]
        if row["start"]:
            cmd+=["-ss",str(row["start"])]
        cmd+=["-i",str(src)]
        if row["stop"]:
            length=row["stop"]-row["start"]
            if ext=="gif":
                options=options[:-2]
                length=min(length,12)
            cmd+=["-t",str(length)]
        cmd+=options+["-threads","3",str(dst)]
        proc=subprocess.Popen(cmd,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
        def read_progress():
            with proc.stdout:
                for line in proc.stdout:
                    if line.startswith(b"out_time_us=") and dur>0:
                        with contextlib.suppress(ValueError):
                            progress[jid]=max(1,min(99,int(int(line[12:])/10000/dur)))
        reader=threading.Thread(target=read_progress,daemon=True)
        reader.start()
        begin=time.monotonic()
        while proc.poll() is None:
            if stopping.wait(.25):
                return
            with database() as db:
                if not db.execute("SELECT id FROM studio_jobs WHERE id=? AND state='running'",(jid,)).fetchone():
                    return
            need(time.monotonic()-begin<1800,"处理超时，请先裁剪素材")
            need(not dst.exists() or dst.stat().st_size<=app.ALBUM_FILE_LIMIT,"成品超过 80 MB，请缩短片段或选择压缩")
        reader.join(1)
        need(proc.returncode==0 and dst.exists() and dst.stat().st_size,"无法处理该格式，请检查素材和转换选项")
        size=dst.stat().st_size
        need(size<=app.ALBUM_FILE_LIMIT,"成品超过 80 MB，请选择压缩或缩短片段")
        with database() as db:
            if not db.execute("SELECT id FROM studio_jobs WHERE id=? AND state='running'",(jid,)).fetchone():
                return
            album=choose_album(db,uid,"工作台成品")
            folder=app.ALBUM_ROOT/str(uid)
            folder.mkdir(exist_ok=True,parents=True)
            stored=secrets.token_hex(12)+"."+ext
            dest=folder/stored
            dst.rename(dest)
            try:
                kind="image" if ext in ("png","webp","jpg","gif") else "audio" if ext in ("wav","mp3") else "video"
                asset=db.execute("INSERT INTO album_items(album_id,user_id,created_at,name,kind,stored) VALUES(?,?,?,?,?,?)",
                                 (album,uid,app.now(),filename,kind,stored)).lastrowid
                db.execute("UPDATE studio_jobs SET state='done',result=?,dest=? WHERE id=?",(asset,size,jid))
                app.write_log(db,row["owner"],"批量处理完成",row["mode"])
                db.commit()
            except Exception:
                dest.unlink(missing_ok=True)
                raise
        if not row["source_id"]:
            src.unlink(missing_ok=True)
    except Exception as exc:
        error=str(exc) if isinstance(exc,ValueError) else "处理失败，请检查文件与磁盘空间"
        with database() as db:
            db.execute("UPDATE studio_jobs SET state='failed',error=? WHERE id=? AND state='running'",(error[:110],jid))
            app.write_log(db,row["owner"],"批量处理失败",row["mode"])
    finally:
        if proc and proc.poll() is None:
            proc.kill()
            proc.wait()
        progress.pop(jid,None)
        dst.unlink(missing_ok=True)


def submit(handler,user):
    import math
    app=main()
    uid=user["id"]
    limit=200*1024*1024
    form=handler.read_form(limit+1000000)
    source_id=num(form.getfirst("source_id"))
    mode=form.getfirst("mode")
    need(mode in PRESETS,"请选择输出格式")
    t0=float(form.getfirst("start") or 0)
    t1=float(form.getfirst("stop") or 0)
    need(0<=t0<86400 and (t1==0 or t0<t1<=86400) and math.isfinite(t0),"时间范围无效")
    key=secrets.token_hex(16)
    tmp=spool()/key
    if not source_id:
        part=form["file"] if "file" in form else None
        need(getattr(part,"filename",None),"缺少文件")
        name=app.safe_name(part.filename)
        size=part.file.seek(0,2)
        need(0<size<=limit,"单个文件限制 200 MB")
        need(shutil.disk_usage(tmp.parent).free>size+100*1024**2,"本机空间不足")
        part.file.seek(0)
    try:
        if not source_id:
            with tmp.open("xb") as out:
                shutil.copyfileobj(part.file,out,1024*1024)
        with database() as db:
            if source_id:
                row=owned(db,uid,source_id)
                name,size=row["name"],album_path(row).stat().st_size
            need(db.execute("SELECT count(*) FROM studio_jobs WHERE uid=? AND state IN ('running','queued')",(uid,)).fetchone()[0]<50,"队列已满，请稍后添加")
            need(db.execute("SELECT coalesce(sum(size),0) FROM studio_jobs WHERE uid=? AND state!='done' AND source_id=0",(uid,)).fetchone()[0]+(0 if source_id else size)<=4*1024**3,"待处理文件超过 4 GB，请清理已取消和失败的任务")
            jid=db.execute("""INSERT INTO studio_jobs(uid,created,name,mode,source,state,size,source_id,start,stop)
                VALUES(?,?,?,?,?,'queued',?,?,?,?)""",(uid,app.now(),name,mode,key,size,source_id,t0,t1)).lastrowid
            app.write_log(db,user["name"],"加入本地队列",mode)
    except Exception:
        tmp.unlink(missing_ok=True)
        raise
    start()
    return {"id":jid}


def list_jobs(db,uid):
    rows=db.execute("""SELECT j.id,j.name,j.state,j.created,j.mode,j.size,j.dest,j.error,i.id AS result
        FROM studio_jobs j LEFT JOIN album_items i ON i.id=j.result WHERE j.uid=?
        ORDER BY CASE j.state WHEN 'running' THEN 0 WHEN 'queued' THEN 1 ELSE 2 END,
        CASE WHEN j.state='queued' THEN j.id ELSE -j.id END LIMIT 150""",(uid,))
    return {"jobs":[dict(r,progress=progress.get(r["id"],0)) for r in rows],
            "paused":bool(db.execute("SELECT 1 FROM queue_state WHERE uid=? AND paused=1",(uid,)).fetchone())}


def control(db,uid,p):
    action=p.get("action")
    if action in ("pause","resume"):
        db.execute("INSERT OR REPLACE INTO queue_state VALUES(?,?)",(uid,int(action=="pause")))
    elif action=="clear":
        for r in db.execute("SELECT source FROM studio_jobs WHERE uid=? AND state IN ('done','cancelled','failed')",(uid,)):
            (spool()/r[0]).unlink(missing_ok=True)
        db.execute("DELETE FROM studio_jobs WHERE uid=? AND state IN ('done','cancelled','failed')",(uid,))
    else:
        jid=num(p.get("id"))
        row=db.execute("SELECT * FROM studio_jobs WHERE uid=? AND id=?",(uid,jid)).fetchone()
        need(row,"找不到任务")
        if action=="cancel" and row["state"] in ("queued","running"):
            db.execute("UPDATE studio_jobs SET state='cancelled' WHERE id=?",(jid,))
        elif action=="retry" and row["state"] in ("failed","cancelled"):
            db.execute("UPDATE studio_jobs SET state='queued',error='' WHERE id=?",(jid,))
        else:
            raise ValueError("任务状态已改变，请刷新")
    wake.set()
    return {"ok":True}


def catalog(db,uid):
    items=db.execute("""SELECT i.id,i.name,i.kind,i.album_id,a.name AS album,i.created_at,
        ifnull(m.tags,'') tags, ifnull(m.note,'') note, ifnull(m.favorite,0) favorite,
        ifnull(m.digest,'') digest FROM album_items i JOIN albums a ON i.album_id=a.id
        LEFT JOIN asset_meta m ON i.id=m.id WHERE i.user_id=? AND a.user_id=? ORDER BY i.id DESC""",(uid,uid))
    return {"items":[dict(r) for r in items]}


def duplicates(uid):
    with database() as db:
        rows=db.execute("""SELECT i.*,m.digest FROM album_items i LEFT JOIN asset_meta m ON m.id=i.id
                            WHERE i.user_id=?""",(uid,)).fetchall()
    done=[]
    for r in rows:
        if not r["digest"]:
            try:
                with album_path(r).open("rb") as f:
                    digest=hashlib.file_digest(f,"sha256").hexdigest()
                done.append((r["id"],digest))
            except OSError:
                continue
    with database() as db:
        db.executemany("""INSERT INTO asset_meta(id,digest) VALUES(?,?)
          ON CONFLICT(id) DO UPDATE SET digest=excluded.digest""",done)
        return catalog(db,uid)


thumb_slots=threading.BoundedSemaphore(2)


def thumbnail(handler,uid,item):
    from PIL import Image,ImageOps
    import io
    with database() as db:
        row=owned(db,uid,item)
    need(row["kind"] in ("image","video"),"没有缩略图")
    with thumb_slots:
        src=album_path(row)
        if row["kind"]=="video":
            result=subprocess.run(["ffmpeg","-nostdin","-loglevel","error","-protocol_whitelist","file,pipe",
                "-i",str(src),"-frames:v","1","-vf","scale=400:-2","-f","image2pipe","-c:v","mjpeg","-"],
                capture_output=True,timeout=12,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
            data=result.stdout
        else:
            buf=io.BytesIO()
            with Image.open(src) as image:
                image.draft("RGB",(480,480))
                image.thumbnail((480,480))
                ImageOps.exif_transpose(image).convert("RGB").save(buf,"JPEG",quality=82)
            data=buf.getvalue()
    need(data,"没有预览")
    handler.send_response(200)
    handler.send_header("Content-Type","image/jpeg")
    handler.send_header("Content-Length",str(len(data)))
    handler.end_headers()
    handler.wfile.write(data)


def diagnostics(db):
    total,used,free=shutil.disk_usage(main().DATA_ROOT)
    return {"counts":dict(db.execute("SELECT state,count(*) FROM studio_jobs GROUP BY state")),
            "free":free,"total":total,"assets":db.execute("SELECT count(*) FROM album_items").fetchone()[0],
            "active":db.execute("SELECT count(distinct user_id) FROM sessions WHERE expires_at>?",(main().now(),)).fetchone()[0],
            "tools":{name:bool(shutil.which(name)) for name in ("ffmpeg","ffprobe","powershell")},
            "version":"2.3"}


def handle(handler,path):
    user=handler.require_user()
    if not user:
        return
    uid=user["id"]
    action=path.split("/")[-1]
    post=handler.command=="POST"
    try:
        if action=="submit" and post:
            return handler._json(200,submit(handler,user))
        if action=="scan" and post:
            return handler._json(200,duplicates(uid))
        p=handler.read_json() if post else {k:v[0] for k,v in parse_qs(urlparse(handler.path).query).items()}
        need(isinstance(p,dict),"请求无效")
        item=num(p.get("id"))
        if action=="thumb" and not post:
            return thumbnail(handler,uid,item)
        if action=="shared" and not post:
            with database() as db:
                pair=pair_for(db,uid)
                need(pair and pair["accepted"],"尚未绑定")
                asset=db.execute("""SELECT i.* FROM album_items i JOIN moments m
                   ON i.id=m.asset AND i.user_id=m.uid WHERE m.id=? AND m.pair=?""",(item,pair["id"])).fetchone()
                need(asset,"不可访问")
                file=album_path(asset)
                need(file.is_file(),"找不到文件")
            return handler.send_local_file(file)
        with database() as db:
            if action=="prefs":
                if post:
                    pins=p.get("pins",[])
                    need(isinstance(pins,list) and len(pins)<=6 and all(isinstance(x,str) and len(x)<=48 and x.replace("-","").isalnum() for x in pins),"无效的常用工具")
                    theme=p.get("theme","light")
                    need(theme in ("light","night"),"无效的主题")
                    db.execute("INSERT OR REPLACE INTO studio_prefs VALUES(?,?,?)",(uid,theme,json.dumps(pins)))
                row=db.execute("SELECT * FROM studio_prefs WHERE uid=?",(uid,)).fetchone()
                out={"theme":row["theme"],"pins":json.loads(row["pins"])} if row else {}
            elif not post and action=="assets":
                out=catalog(db,uid)
            elif not post and action=="jobs":
                out=list_jobs(db,uid)
            elif not post and action=="health":
                need(user["role"]=="admin","仅管理员可用")
                out=diagnostics(db)
            elif post and action=="job":
                out=control(db,uid,p)
            elif post and action=="meta":
                owned(db,uid,item)
                db.execute("INSERT OR IGNORE INTO asset_meta(id) VALUES(?)",(item,))
                for col,limit in (("tags",120),("note",6000),("favorite",1)):
                    if col in p:
                        val=int(bool(p[col])) if col=="favorite" else str(p[col]).strip()[:limit]
                        db.execute("UPDATE asset_meta SET "+col+"=? WHERE id=?",(val,item))
                out={"ok":True}
            elif (not post and action=="journal") or (post and action in ("invite","accept","unlink","entry","done","forget")):
                out=joint(db,user,action,p)
            else:
                raise ValueError("无效操作")
        handler._json(200,out)
    except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):
        pass
    except (TypeError,ValueError,OverflowError,KeyError) as e:
        handler._json(400,{"message":str(e)[:120] or "参数无效"})
    except Exception:
        main().LOG.exception("Studio request failed")
        handler._json(500,{"message":"未能完成操作，请检查素材与磁盘空间"})
