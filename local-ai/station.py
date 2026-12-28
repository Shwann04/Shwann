"""Serve Shwann's local workspace and a bounded, same-origin model queue."""
import argparse
import base64
import io
import sys
import collections
import ipaddress
import json
import re
import secrets
import socket
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import engine

LOCK = threading.RLock()
COMPUTE = threading.Lock()
JOBS = {}
SESSIONS = {}
TRANSFERS = {}
FAILURES = collections.deque(maxlen=12)
PC = secrets.token_urlsafe(32)
PIN = None
PIN_EXPIRES = 0
ROOT = Path(__file__).resolve().parents[1]
SAMPLE = engine.RUNTIME / 'scene.png'
PORT = 18240
now = time.monotonic
def code():
    return str(secrets.randbelow(90_000_000) + 10_000_000)

def private(addr):
    ip = ipaddress.ip_address(addr)
    return any(ip in ipaddress.ip_network(r) for r in ('192.168.0.0/16','10.0.0.0/8','172.16.0.0/12'))

def addresses():
    return sorted({addr for addr in socket.gethostbyname_ex(socket.gethostname())[2] if private(addr)})

def qr(url):
    # The pairing secret stays out of URLs, QR codes and access logs.
    try:
        import qrcode
    except ImportError:
        return ''
    buf = io.BytesIO()
    qrcode.make(url, box_size=6).save(buf, format='PNG')
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()

def worker(job):
    try:
        with COMPUTE:
            if job['stop'].is_set():
                return
            job['state'] = 'working'
            result = (engine.generate if job['kind'] == 'draw' else engine.complete)(job)
            job['result'] = result
            job['state'] = 'done'
    except Exception as ex:
        if job['stop'].is_set():
            return
        job['state'] = 'error'
        print('推理未完成', job['kind'], type(ex).__name__, flush=True)
    finally:
        job.pop('image', None)
        job.pop('text', None)
        job['expires'] = now() + 300

def sweep():
    for table in (JOBS, SESSIONS, TRANSFERS):
        for key, val in list(table.items()):
            if val['expires'] < now():
                if table is JOBS:
                    val['stop'].set()
                del table[key]

def start(data, owner):
    kind = data.get('kind')
    if kind not in ('draw', 'optimize', 'reverse'):
        raise ValueError()
    if not engine.capabilities()['draw' if kind == 'draw' else 'vision']:
        return 503, {}
    if len(JOBS) >= 8 or any(v['owner'] == owner and v['state'] in ('waiting','working') for v in JOBS.values()):
        return 409, {}
    text = data.get('text', '')
    seed, ratio = data.get('seed'), data.get('ratio','1:1')
    if ratio not in engine.SHAPES or seed is not None and (type(seed) is not int or not 0 <= seed < 2**31):
        raise ValueError()
    if not isinstance(text, str) or len(text)>1200 or (kind!='reverse' and not text.strip()) or '\0' in text:
        raise ValueError()
    ticket = secrets.token_hex(16)
    job = dict(owner=owner, state='waiting', stop=threading.Event(), kind=kind,
               expires=now()+360, text=text, ratio=ratio, seed=seed, en=data.get('en') is True)
    if kind == 'reverse':
        job['image'] = engine.reference(data.get('image'))
    JOBS[ticket] = job
    threading.Thread(target=worker, args=(job,), daemon=True).start()
    return 200, {'ticket': ticket}

def api(action, data, token, local):
    global PIN, PIN_EXPIRES
    sweep()
    if action in ('pair','receive') and len(FAILURES)==12 and now()-FAILURES[0]<60:
        return 429, {}
    if action == 'pair':
        if len(SESSIONS)>=6:
            return 429, {}
        if not re.fullmatch('[0-9]{8}',str(data.get('code',''))) or not PIN or now() >= PIN_EXPIRES or not secrets.compare_digest(str(data.get('code','')), PIN):
            FAILURES.append(now())
            return 403, {}
        PIN = None
        token = secrets.token_urlsafe(32)
        SESSIONS[token] = {'expires': now()+8*3600}
        return 200, {'token':token}
    pc = local and secrets.compare_digest(token, PC)
    if not pc and token not in SESSIONS:
        return 401, {}
    if action == 'status':
        return 200, dict(**engine.capabilities(), pc=pc, mobile=bool(LAN))
    if action == 'pin' and pc and LAN:
        PIN, PIN_EXPIRES = code(), now()+300
        return 200, {'code':PIN, 'addresses':LAN, 'codes':[qr(addr) for addr in LAN]}
    if action == 'revoke' and pc:
        PIN = None
        SESSIONS.clear()
        TRANSFERS.clear()
        for j in JOBS.values():
            if j['owner'] != PC:
                j['stop'].set()
        return 200, {}
    if action == 'start':
        return start(data, token)
    if action in ('poll','cancel'):
        ticket = data.get('ticket')
        job = JOBS.get(ticket)
        if not job or job['owner']!=token:
            return 404, {}
        if action=='cancel':
            job['stop'].set()
            del JOBS[ticket]
            return 200, {}
        return 200, {'state':job['state'], 'result':job.get('result')}
    if action == 'send':
        records = data.get('records')
        if not isinstance(records, list) or not 1 <= len(records) <= 30:
            raise ValueError()
        for c, obj in list(TRANSFERS.items()):
            if obj['owner']==token:
                del TRANSFERS[c]
        if len(TRANSFERS)>=3:
            return 409, {}
        c=code()
        while c in TRANSFERS:
            c=code()
        TRANSFERS[c]={'owner':token,'records':records,'expires':now()+300}
        return 200, {'code':c}
    if action == 'receive':
        item = TRANSFERS.pop(data.get('code'), None)
        if not item:
            FAILURES.append(now())
            return 404, {}
        return 200, {'records':item['records']}
    return 404, {}

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def setup(self):
        super().setup()
        self.connection.settimeout(15)
    def reply(self, status, content=None):
        html = isinstance(content, bytes)
        data = content if html else json.dumps(content or {},ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', ('text/html' if html else 'application/json')+'; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.end_headers()
        self.wfile.write(data)
    def valid(self):
        bind, port = self.server.server_address
        self.local = bind == '127.0.0.1' and self.client_address[0]=='127.0.0.1'
        host = f'{bind}:{port}'
        return (self.local or private(self.client_address[0])) and self.headers.get('Host')==host and \
            (self.command=='GET' or self.headers.get('Origin')=='http://'+host)
    def do_GET(self):
        if self.path=='/example.png' and self.valid() and SAMPLE.is_file():
            data=SAMPLE.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type','image/png')
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            return self.wfile.write(data)
        if self.path!='/' or not self.valid():
            return self.reply(404)
        return self.reply(200, PAGE.replace(b'__STATION__',PC.encode() if self.local else b'pair',1))
    def do_POST(self):
        if not self.valid() or not re.fullmatch('/ai/[a-z]+', self.path) or self.headers.get_content_type()!='application/json':
            return self.reply(403)
        token = self.headers.get('X-Shwann','')
        try:
            action = self.path[4:]
            size = int(self.headers.get('Content-Length',0))
            if not 0 < size <= {'send':32_000_000,'start':2_100_000}.get(action,1024):
                return self.reply(413)
            if action!='pair' and not (self.local and token==PC or token in SESSIONS):
                return self.reply(401)
            data=json.loads(self.rfile.read(size))
            if not isinstance(data,dict):
                raise ValueError()
            with LOCK:
                result = api(action,data,token,self.local)
        except (ValueError,TypeError,RecursionError):
            return self.reply(400)
        self.reply(*result)

def make_page():
    src = (ROOT/'dist/phone.html').read_text('utf8')
    assert "connect-src 'none'" in src and 'AI_MODULE' not in src and 'aiCenter' in src
    PAGE = src.replace("connect-src 'none'","connect-src 'self'",1).replace('<head>', '<head><meta name="shwann-ai" content="__STATION__">',1)
    if SAMPLE.is_file():
        PAGE = PAGE.replace("img-src data: blob:", "img-src 'self' data: blob:",1).replace('<head>', '<head><meta name="shwann-example" content="/example.png">',1)
    PAGE = PAGE.replace('</head>',"<script>if(!location.hash)history.replaceState(null,'','#ai')</script></head>",1).encode()
    assert b'__STATION__' in PAGE
    return PAGE

def main():
    global PAGE, LAN
    parser = argparse.ArgumentParser()
    parser.add_argument('--lan', action='store_true')
    parser.add_argument('--no-open', action='store_true')
    parser.add_argument('--check', action='store_true', help='Validate the local bundle without opening a browser or a network port')
    parser.add_argument('--port', type=int, default=PORT)
    args=parser.parse_args()
    PAGE = make_page()
    sys.path.append(str(engine.RUNTIME/'lib'))
    if args.check:
        if not all(engine.capabilities().values()):
            raise SystemExit('模型或引擎文件缺失。')
        print('Shwann AI bundle OK', 'mobile' if args.lan else 'PC', 'QR' if qr('http://127.0.0.1/') else 'no QR')
        return
    try:
        servers=[ThreadingHTTPServer(('127.0.0.1',args.port), Handler)]
    except OSError:
        raise SystemExit(f'无法启动，请先关闭已运行的创作站或检查端口 {args.port}。')
    LAN=[]
    if args.lan:
        try:
            candidates = addresses()
        except OSError:
            candidates = []
        for addr in candidates:
            try:
                servers.append(ThreadingHTTPServer((addr,args.port),Handler))
                LAN.append(f'http://{addr}:{args.port}/')
            except OSError:
                pass
        print('仅在可信的私人网络使用。局域网 HTTP 传输未加密。',flush=True)
        print('手机访问', *(LAN or ['未找到可用的局域网地址']),flush=True)
    for srv in servers:
        threading.Thread(target=srv.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{args.port}/#ai'
    print('Shwann AI 创作中心', url,'\n按 Ctrl+C 停止。',flush=True)
    try:
        if not args.no_open:
            webbrowser.open(url)
        while True:
            time.sleep(10)
            with LOCK:
                sweep()
    except KeyboardInterrupt:
        pass
    finally:
        for srv in servers:
            srv.shutdown()
            srv.server_close()
        for job in JOBS.values():
            job['stop'].set()
        time.sleep(.6)

if __name__=='__main__':
    main()
