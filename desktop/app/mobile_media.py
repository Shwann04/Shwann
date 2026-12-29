"""Temporary download URLs for media returned by the mobile public-post parser."""
import ipaddress
import re
import secrets
import socket
import time
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from urllib.error import HTTPError

CDN=re.compile(r"v5-dy-ov-experiment\.zjcdn\.com|(?:[\w-]+\.)*(?:douyinpic|douyinvod|douyin|iesdouyin|snssdk|bytecdn|byteimg|ixigua|365yg|xhscdn|xiaohongshu|kwimgs|yximgs|gifshow|kuaishou|kwai|ksapisrv|kwaicdn|kwaivideo|kspkg|douyincdn|bytevcloud|douyinstatic)\.(?:com|net|cn)",re.ASCII)
PAGE=re.compile(r"(?:[a-z0-9-]+\.)*(?:douyin|iesdouyin|kuaishou|gifshow|chenzhongtech|xiaohongshu|xhslink|rednote)\.com",re.ASCII)
TYPES={'video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm',
       'image/jpeg':'jpg','image/png':'png','image/gif':'gif','image/webp':'webp','image/avif':'avif','image/heic':'heic'}
MAX=256*1024*1024
PLAYBACK_MIRROR=re.compile(r'vbbhbguhvujhid\.jspcdn\.cn')

def allowed(url,pattern=CDN):
    parts=urlsplit(url)
    if (parts.scheme!='https' or parts.username is not None or (parts.port not in (None,443) and not (pattern is PLAYBACK_MIRROR and parts.port == 20443))
            or not pattern.fullmatch(parts.hostname or '') or '\\' in url or len(url)>16384):
        raise ValueError()
    return parts.hostname

def check(url,pattern=CDN):
    host=allowed(url,pattern)
    for address in socket.getaddrinfo(host,urlsplit(url).port or 443,type=socket.SOCK_STREAM):
        ip=ipaddress.ip_address(address[4][0])
        if not ip.is_global or ip.is_multicast:raise ValueError()
    return url

def redirect_rule(previous, destination, pattern):
    parent = urlsplit(previous).hostname or ''
    target = urlsplit(destination)
    if (pattern is CDN and re.fullmatch(r'[a-z0-9-]+\.douyinvod\.com', parent)
            and target.hostname == 'vbbhbguhvujhid.jspcdn.cn' and target.path.startswith('/'+parent+'/')):
        return PLAYBACK_MIRROR
    return pattern

class Guard(HTTPRedirectHandler):
    pattern=CDN
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if newurl.startswith('http://'):newurl='https://'+newurl[7:]
        return super().redirect_request(req,fp,code,msg,headers,check(newurl,redirect_rule(req.full_url,newurl,self.pattern)))
class PageGuard(Guard):
    pattern=PAGE

def prepare(server,result):
    """Keep links in RAM only, scoped to this instance, for up to 15 minutes."""
    if not isinstance(result,dict):raise ValueError()
    result=dict(result)
    def save(url):
        if not url:return ''
        if url.startswith('http://'):url='https://'+url[7:]
        try:allowed(url)
        except ValueError:return url if url.startswith('https://') else ''
        key=secrets.token_urlsafe(24)
        with server.guard:
            while len(server.tickets)>=512:server.tickets.popitem(last=False)
            server.tickets[key]=(url,time.monotonic()+900)
        return 'media/'+key
    if 'video_url' in result:result['video_url']=save(result['video_url'])
    if 'image_list' in result:result['image_list']=[save(v) for v in result['image_list'][:120]]
    return result

def send(handler,key):
    server=handler.server
    with server.guard:
        entry=server.tickets.get(key)
    if not entry or entry[1]<time.monotonic():return handler.reply(404)
    target=entry[0]
    requested=handler.headers.get('Range')
    if requested and not re.fullmatch(r'bytes=(?:\d{1,12}-\d{0,12}|-\d{1,12})',requested):
        return handler.reply(416)
    if not server.streams.acquire(timeout=4):return handler.reply(429)
    started=False
    try:
        check(target)
        h=urlsplit(target).hostname
        ref='xiaohongshu' if 'xhscdn' in h or 'xiaohongshu' in h else 'kuaishou' if any(x in h for x in ('imgs','kwai','kuaishou','gifshow')) else 'douyin'
        headers={'Referer':'https://www.'+ref+'.com/','User-Agent':'Mozilla/5.0 AppleWebKit/537.36 Chrome/122.0.0.0 Safari/537.36','Accept-Encoding':'identity'}
        if requested:headers['Range']=requested
        with build_opener(Guard).open(Request(target,headers=headers),timeout=18) as upstream:
            if upstream.status not in (200,206):return handler.reply(502)
            size=int(upstream.headers.get('Content-Length',-1))
            cr=upstream.headers.get('Content-Range','')
            if upstream.status==206:
                match=re.fullmatch(r'bytes (\d+)-(\d+)/(\d+)',cr)
                if not match or int(match[3])>MAX:return handler.reply(416)
                size=int(match[2])-int(match[1])+1
            if size<=0 or size>MAX:return handler.reply(413)
            mime=upstream.headers.get_content_type()
            first=upstream.read(min(32,size))
            if mime=='application/octet-stream' and first[4:8]==b'ftyp':mime='video/mp4'
            if mime not in TYPES or not first:return handler.reply(502)
            started=True
            handler.send_response(upstream.status)
            handler.send_header('X-Content-Type-Options','nosniff')
            handler.send_header('Content-Security-Policy',"default-src 'none'; sandbox")
            handler.send_header('Cache-Control','private, no-store')
            handler.send_header('Content-Type',mime)
            handler.send_header('Content-Length',str(size))
            handler.send_header('Accept-Ranges','bytes')
            if upstream.status==206:handler.send_header('Content-Range',cr)
            if urlsplit(handler.path).query=='download':
                handler.send_header('Content-Disposition','attachment; filename="Shwann-'+key[:8]+'.'+TYPES[mime]+'"')
            handler.end_headers()
            if handler.command=='HEAD':return
            handler.wfile.write(first)
            left=size-len(first)
            while left>0:
                chunk=upstream.read(min(65536,left))
                if not chunk:break
                handler.wfile.write(chunk)
                left-=len(chunk)
    except HTTPError as err:
        err.close()
        if not started:handler.reply(502)
    except Exception:
        if not started:handler.reply(502)
    finally:
        server.streams.release()
