"""File naming, portable manifests, tabular data and recovery operations."""
import base64, csv, ctypes, datetime as dt, hashlib, html, io, json, os, re, secrets, shutil, tempfile, zipfile
import subprocess
from pathlib import Path
from urllib.parse import urlsplit
from harvest_net import check, Blocked, FORMATS, KINDS, normalized

def now():return dt.datetime.now().isoformat(timespec='seconds')
def key():return secrets.token_hex(12)
def j(v):return json.dumps(v,ensure_ascii=False,separators=(',',':'))
def pretty(v):return json.dumps(v,ensure_ascii=False,indent=2)
def sha(b):return hashlib.sha256(b).hexdigest()
def name(s):
    s=re.sub(r'[\\/:*?"<>|\x00-\x1f]','_',str(s))[:48].strip(' .')
    if not s or re.match(r'(?i)^(con|nul|prn|aux|com\d|lpt\d)(\.|$)',s):s='资料_'+s
    return s

def documents():
    buf=ctypes.create_unicode_buffer(32768)
    if os.name=='nt' and not ctypes.windll.shell32.SHGetFolderPathW(None,5,None,0,buf):
        return Path(buf.value)/'Shwann'/'智能采集'
    return Path.home()/'Documents'/'Shwann'/'智能采集'

def within(folder,rel):
    base=Path(folder).resolve()
    check(isinstance(rel,str) and rel and ':' not in rel and not Path(rel).is_absolute()
          and not any(x in ('.','..','') or x.endswith(('.',' ')) for x in re.split(r'[/\\]',rel)),"文件路径无效")
    p=base/rel
    check(p.resolve().is_relative_to(base) and not p.is_symlink(),"文件越出任务目录")
    return p

def free(path,amount=0):
    if not Path(path).is_dir() or shutil.disk_usage(path).free < amount+32*1024**2:
        raise OSError("目录断开或空间不足")

def writable(path):
    path.mkdir(parents=True,exist_ok=True)
    free(path)
    with tempfile.TemporaryFile(dir=path):pass

def write(folder,filename,blob,replace=False):
    folder=Path(folder)
    free(folder,len(blob))
    target=within(folder,filename)
    target.parent.mkdir(exist_ok=True,parents=True)
    tmp=target.parent/('.shwann-'+key()+'.part')
    try:
        with tmp.open('xb') as f:
            f.write(blob);f.flush();os.fsync(f.fileno())
        if replace:
            os.replace(tmp,target)
            return target
        for i in range(10000):
            dest=target.with_name(target.stem+(' ('+str(i)+')' if i else '')+target.suffix)
            try:
                if os.name=='nt':os.rename(tmp,dest)
                else:os.link(tmp,dest)
                return dest
            except FileExistsError:continue
        raise OSError("文件重名过多")
    finally:tmp.unlink(missing_ok=True)

def sheet_input(blob,sheet='',col='A',head=True):
    from openpyxl import load_workbook
    from openpyxl.utils.cell import column_index_from_string
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        check(len(z.infolist())<1000 and sum(i.file_size for i in z.infolist())<35*1024**2 and
              not any('vba' in i.lower() for i in z.namelist()),"仅支持无宏且解压后小于 35 MB 的工作簿")
    wb=load_workbook(io.BytesIO(blob),read_only=True,data_only=False,keep_links=False)
    try:
        if not sheet:return {'sheets':wb.sheetnames}
        check(sheet in wb.sheetnames and re.fullmatch('[A-Za-z]{1,3}',col),"请检查工作表及网址列")
        i=column_index_from_string(col.upper())
        values=[]
        for n,(cell,) in enumerate(wb[sheet].iter_rows(min_col=i,max_col=i),1):
            check(n<=5000,"工作表超过 5000 行")
            values.append('' if (n==1 and head) or cell.value is None else ('[公式已忽略]' if cell.data_type=='f' else str(cell.value)))
        return {'lines':values}
    finally:wb.close()

def text(v):
    return j(v) if isinstance(v,(list,dict)) else str(v if v is not None else '')
def safe(v):
    s=re.sub('[\x00-\x08\x0b\x0c\x0e-\x1f]','',text(v))
    return "'"+s if re.match(r'^[\s\ufeff]*[=+\-@＝＋－＠]',s) else s

def export(rows,fmt):
    check(fmt in FORMATS and rows,"当前范围没有可导出的数据")
    if fmt=='json':return pretty(rows).encode()
    fields=list(dict.fromkeys(k for row in rows for k in row))
    if fmt in ('xlsx','csv'):
        matrix=([safe(row.get(k)) for k in fields] for row in rows)
        if fmt=='xlsx':
            from openpyxl import Workbook
            from openpyxl.cell import WriteOnlyCell
            from openpyxl.utils import get_column_letter
            out=io.BytesIO();wb=Workbook(write_only=True);s=wb.create_sheet('智能采集');s.freeze_panes='A2'
            for i in range(len(fields)):s.column_dimensions[get_column_letter(i+1)].width=28
            def emit(line):
                cells=[]
                for v in line:
                    cell=WriteOnlyCell(s,value=v);cell.data_type='s';cell.number_format='@';cells.append(cell)
                s.append(cells)
            emit([safe(k) for k in fields])
            for line in matrix:emit([s[:32767] for s in line])
            wb.save(out);return out.getvalue()
        out=io.StringIO(newline='');writer=csv.writer(out);writer.writerow([safe(k) for k in fields]);writer.writerows(matrix)
        return out.getvalue().encode('utf-8-sig')
    if fmt=='html':
        def esc(v):return html.escape(text(v))
        out='<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src \'none\'"><title>Shwann 采集结果</title><table border="1"><tr>'
        out+=''.join('<th>'+esc(k)+'</th>' for k in fields)+'</tr>'
        out+=''.join('<tr>'+''.join('<td><pre>'+esc(row.get(k))+'</pre></td>' for k in fields)+'</tr>' for row in rows)
        return (out+'</table>').encode()
    body=[]
    for i,row in enumerate(rows,1):
        body.append(('## ' if fmt=='md' else '')+str(i))
        for k,v in row.items():
            val=text(k)+'　'+text(v)
            body.append(html.escape(val) if fmt=='md' else val)
    return '\n\n'.join(body).encode()

def preview_image(b,edge=280):
    from PIL import Image, ImageOps
    with Image.open(io.BytesIO(b)) as im:
        check(im.format in ['JPEG','PNG','WEBP','GIF','BMP','AVIF'] and im.width*im.height<=36000000,"图片过大或格式不支持")
        im.thumbnail((edge,edge))
        out=io.BytesIO();ImageOps.exif_transpose(im).convert('RGB').save(out,'JPEG',quality=86)
        return 'data:image/jpeg;base64,'+base64.b64encode(out.getvalue()).decode()

def extension(kind,b):
    if kind=='图片':
        from PIL import Image
        with Image.open(io.BytesIO(b)) as im:
            ext={'JPEG':'jpg','PNG':'png','GIF':'gif','BMP':'bmp','WEBP':'webp','AVIF':'avif'}.get(im.format)
            check(ext and im.width*im.height<=36000000,"不支持该图片格式")
            im.verify()
        with Image.open(io.BytesIO(b)) as im:
            im.load()
        return ext
    if kind=='视频':
        if b[4:8]==b'ftyp' and b'moov' in b and b'mdat' in b:ext,demux='mp4','mov'
        elif b.startswith(b'\x1aE\xdf\xa3') and b'webm' in b[:256]:ext,demux='webm','matroska'
        else:raise Blocked("不是有效的 MP4 或 WebM 文件")
        # Only pass bounded bytes over stdin. No playlist, network or filesystem
        # protocols are enabled for the probe, and the URL is never a command.
        probe=Path(__file__).resolve().parents[1]/'media'/'ffprobe.exe'
        check(probe.is_file(),"缺少随包视频检查组件，请重新安装")
        try:
            proc=subprocess.run([str(probe),'-v','error','-max_alloc','67108864',
                '-protocol_whitelist','pipe','-f',demux,'-i','pipe:0','-select_streams','V:0',
                '-show_entries','stream=codec_name,width,height','-of','json'],
                input=b,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=12,
                creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
            info=json.loads(proc.stdout)['streams'][0]
            check(not proc.returncode and info.get('codec_name') and info.get('width',0)>0
                  and info.get('height',0)>0,"未找到可播放的视频画面")
            return ext
        except (OSError,subprocess.TimeoutExpired,ValueError,KeyError,IndexError):
            raise Blocked("视频轨道校验失败，已跳过该文件")
    if b.startswith(b'%PDF-'):return 'pdf'
    if b.startswith(b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'):
        for stream,kind in [('Workbook','xls'),('PowerPoint Document','ppt'),('WordDocument','doc')]:
            if stream.encode('utf-16le') in b:return kind
        raise Blocked("未识别的 Office 格式")
    if b.startswith(b'PK'):
        with zipfile.ZipFile(io.BytesIO(b)) as z:
            check(not any('vba' in f.lower() for f in z.namelist()),"跳过带宏文档")
            for d,e in [('word/','docx'),('xl/','xlsx'),('ppt/','pptx')]:
                if any(f.startswith(d) for f in z.namelist()):return e
    raise Blocked("未识别的文档格式")

def make_files(page,c):
    data=page['data'];title=page['title'] or '未命名';source=page['final']; stamp=now()
    items=[]
    def item(kind,body,ext='',blob=None):
        if body or blob:
            items.append(dict(id=key(),kind=kind,title=title,body=body,source=source,stamp=stamp,ext=ext,blob=blob))
    if data.get('正文'):
        md='# '+html.escape(title)+'\n\n来源　'+source+'\n\n采集时间　'+stamp+'\n\n'+data['正文']
        item('文章',data['正文'],'md',md.encode())
    if data.get('网页'):item('网页',data['网页'],'html',export([{'标题':title,'来源':source,'正文':data['网页']}],'html'))
    for v in data.get('视频信息',[]):item('视频信息',v,'json',pretty({**v,'来源':source}).encode())
    for t in data.get('表格',[]):item('表格',t)
    for v in data.get('链接',[]):item('链接',v)
    for k in ['图片','文档']:
        for v in data.get(k,[]):item(k,v)
    for v in data.get('自定义',[]):item('自定义',v)
    if not items:item('标题',title)
    return items

BUCKET={'文章':'文章正文','图片':'图片','网页':'网页文件','视频信息':'视频信息','视频':'视频原件','文档':'文档附件'}
EXTENSIONS={'.md','.html','.json','.pdf','.doc','.docx','.xlsx','.pptx','.jpg','.png','.webp','.gif','.bmp','.avif','.xls','.ppt','.mp4','.webm'}

def save_item(folder,c,it):
    blob=it.pop('blob');ext=it.pop('ext')
    it.update(file='',size=0,digest='')
    if blob:
        title=name(it['title'] if c['naming']=='标题' else it['id'])
        directory=Path(BUCKET[it['kind']])
        if c['layout']=='站点':directory=Path(name(urlsplit(it['source']).hostname))/directory
        if c['layout']=='日期':directory=Path(it['stamp'][:10])/directory
        dest=write(folder,directory.as_posix()+'/'+title+'.'+ext,blob)
        it.update(file=str(dest),size=len(blob),digest=sha(blob))
    return it

def file_state(r):
    if not r['file']:return '无附件'
    try:
        p=Path(r['file'])
        if not Path(r['folder']).is_dir():return '位置不可用'
        if not p.is_file():return '文件缺失'
        if p.stat().st_size!=r['size']:return '文件变化'
        return '正常'
    except OSError:return '位置不可用'

def verified(row):
    check(file_state(row)=='正常' and row['size']<=25*1024**2,"文件不可用或已发生变化，请重新定位")
    p=Path(row['file'])
    check(p.suffix.lower() in EXTENSIONS and p.resolve().is_relative_to(Path(row['folder']).resolve()) and not p.is_symlink(),"文件路径无效")
    data=p.read_bytes()
    check(sha(data)==row['digest'],"文件校验不一致，已保留原件")
    return data
