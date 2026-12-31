"""Opt-in, separate phone landing page. This server has no route to the desktop DB."""
from collections import OrderedDict,deque
import base64
import io
import ipaddress
import json
import mobile_media
import secrets
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

STATIC={"hub.js":"application/javascript","hub.css":"text/css","index.html":"text/html; charset=utf-8","mobile.css":"text/css","parser.js":"application/javascript",
        "mobile.js":"application/javascript","coast.svg":"image/svg+xml","mark.svg":"image/svg+xml",
        "manifest.webmanifest":"application/manifest+json","sw.js":"application/javascript",
        "touch.png":"image/png","icon192.png":"image/png","icon512.png":"image/png",
        "Shwann.apk":"application/vnd.android.package-archive"}
NETWORKS=tuple(ipaddress.ip_network(x) for x in ("192.168.0.0/16","172.16.0.0/12","10.0.0.0/8"))
def available():
    addrs=[]
    try:
        for item in socket.getaddrinfo(socket.gethostname(),None,socket.AF_INET):
            addr=item[4][0]
            if any(ipaddress.ip_address(addr) in net for net in NETWORKS) and addr not in addrs:
                addrs.append(addr)
    except OSError:pass
    return sorted(addrs,key=lambda a:0 if a.startswith("192.168.") else 1)

class Portal(ThreadingHTTPServer):
    daemon_threads=True
    allow_reuse_address=False
    def __init__(self,addr,secret,assets,parse):
        self.prefix="/"+secret+"/" if secret else "/"
        self.assets=Path(assets)
        self.parse=parse
        self.queue=deque()
        self.tickets=OrderedDict()
        self.streams=threading.BoundedSemaphore(6)
        self.guard=threading.Lock()
        self.slots=threading.BoundedSemaphore(3)
        super().__init__(addr,Phone)
        self.host="%s:%d"%self.server_address
        self.url="http://"+self.host+self.prefix
    def server_bind(self):
        if hasattr(socket,'SO_EXCLUSIVEADDRUSE'):
            self.socket.setsockopt(socket.SOL_SOCKET,socket.SO_EXCLUSIVEADDRUSE,1)
        super().server_bind()

class Phone(BaseHTTPRequestHandler):
    server_version="Shwann"
    sys_version=""
    timeout=22
    def log_message(self,*a):pass
    def route(self):
        path=urlsplit(self.path).path
        if not path.startswith(self.server.prefix):return None
        return path[len(self.server.prefix):] or "index.html"
    def reply(self,status,body=b"",mime="application/json; charset=utf-8"):
        try:
            self.send_response(status)
            self.send_header("Content-Type",mime)
            self.send_header("X-Content-Type-Options","nosniff")
            self.send_header("Referrer-Policy","no-referrer")
            self.send_header("Content-Security-Policy","default-src 'self'; connect-src 'self' https://shwann.neighborlyhatch10.chatgpt.site; img-src 'self' https: blob: data:; media-src 'self' https: blob:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'")
            self.send_header("Cache-Control","no-store" if "json" in mime else "no-cache")
            if mime==STATIC['Shwann.apk']:self.send_header("Content-Disposition",'attachment; filename="Shwann-2.4.7-Android.apk"')
            self.send_header("Content-Length",str(len(body)))
            self.end_headers()
            if self.command!="HEAD":self.wfile.write(body)
        except OSError:pass
    def do_GET(self):
        key=self.route()
        if key and key.startswith('media/'):return mobile_media.send(self,key[6:])
        if key not in STATIC:return self.reply(404)
        try:data=(self.server.assets/key).read_bytes()
        except OSError:return self.reply(404)
        self.reply(200,data,STATIC[key])
    do_HEAD=do_GET
    def do_POST(self):
        if self.route()!="parse":return self.reply(404)
        origin=self.headers.get("Origin","")
        if self.server.prefix!="/" and (self.headers.get("Host")!=self.server.host or origin!="http://"+self.server.host):
            return self.reply(403)
        if not self.headers.get('Content-Type','').startswith('application/json'):return self.reply(415)
        try:
            size=int(self.headers.get("Content-Length","0"))
            if not 0<size<20000:return self.reply(413)
            text=json.loads(self.rfile.read(size))["text"]
            if not isinstance(text,str):return self.reply(400)
        except (ValueError,TypeError,KeyError):return self.reply(400)
        with self.server.guard:
            now=time.monotonic()
            while self.server.queue and self.server.queue[0]<now-60:self.server.queue.popleft()
            if len(self.server.queue)>=30:return self.reply(429)
            self.server.queue.append(now)
        if not self.server.slots.acquire(False):return self.reply(429)
        try:
            payload=mobile_media.prepare(self.server,self.server.parse(text))
            self.reply(200,json.dumps(payload,ensure_ascii=False).encode("utf8"))
        except Exception:self.reply(502)
        finally:self.server.slots.release()

lock=threading.Lock()
portal=None

def stop():
    global portal
    if portal:
        portal.shutdown()
        portal.server_close()
        portal=None

def control(handler,app,post):
    if not handler.require_admin():return
    global portal
    try:
        with lock:
            hosts=available()
            if post:
                args=handler.read_json()
                if not isinstance(args,dict):raise ValueError()
                if args.get('enabled') is True:
                    addr=args.get('address')
                    if addr not in hosts:return handler._json(400,{"message":"请先连接可信的家庭 Wi-Fi 并选择电脑地址。"})
                    path=app.DATA_ROOT/'phone-access.txt'
                    if not path.is_file():path.write_text(secrets.token_urlsafe(24),'ascii')
                    secret=path.read_text('ascii').strip()
                    if len(secret)!=32:raise ValueError()
                    if not portal or portal.server_address[0]!=addr:
                        fresh=Portal((addr,18769),secret,app.ROOT/'mobile',app.public_share)
                        stop()
                        portal=fresh
                        threading.Thread(target=portal.serve_forever,daemon=True).start()
                elif args.get('enabled') is False:
                    stop()
                    if args.get('revoke') is True:(app.DATA_ROOT/'phone-access.txt').unlink(missing_ok=True)
                else:raise ValueError()
            info={'addresses':hosts,'enabled':bool(portal)}
            if portal:
                import segno
                buf=io.BytesIO()
                segno.make_qr(portal.url,error='m').save(buf,kind="png",scale=6,border=4)
                info.update(url=portal.url,address=portal.server_address[0],qr='data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode('ascii'))
            return handler._json(200,info)
    except (OSError,ValueError,ImportError):
        with lock:stop()
        return handler._json(400,{"message":"手机入口暂不可用，请检查网络和端口 18769。"})
