"""Shwann public web reader. The browser has no direct transport or desktop cookies."""
import asyncio, http.client, socket, ssl, re, time, json, math, zlib
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urlunsplit, unquote, quote, parse_qsl, urlencode
from urllib.robotparser import RobotFileParser
from email.utils import parsedate_to_datetime
from harvest_dns import Blocked, Retry, check, endpoints, resolve

ROOT = Path(__file__).resolve().parents[1]
UA = "ShwannCollector/1.0"
SECRET = re.compile(r'pass(word)?|pwd|secret|token|auth|cookie|session|api.?key|sign(ature)?|credential|ticket|^key$|^code$|^access[_-]', re.I)
KINDS = ["标题","文章","图片","视频信息","表格","文档","链接","网页","自定义"]
FORMATS = ["xlsx","csv","txt","json","md","html"]
DEFAULTS = dict(mode="单页", kinds=["标题","文章","图片"], pages=1, depth=1, interval=3,
                concurrency=2, retries=2, timeout=30, scroll=0, wait="", next="", follow=False,
                domains="", container="", detail="", fields=[], files=15, save=False, saveVideo=False, format="xlsx",
                layout="任务", naming="标题", delay=650, model="")
def normalized(raw):
    s = str(raw).strip()
    check(0<len(s)<=4096 and not re.search(r'[\s\\\x00-\x1f]',s),"网址格式不正确")
    try:
        u = urlsplit(s)
        host = (u.hostname or "").rstrip(".").encode("idna").decode().lower()
        check(host and u.scheme in ("http","https") and u.username is None and
              u.port in (None,80,443) and re.fullmatch(r'[a-z0-9.:-]+',host),"只接受无账号的 HTTP(S) 公开网址和标准端口")
        check(not any(SECRET.search(k) for k,v in parse_qsl(u.query,keep_blank_values=True)),"网址含敏感参数，请改用不含凭据的公开页面地址")
        if ':' in host: host = '['+host+']'
        if u.port and u.port != (443 if u.scheme=='https' else 80): host+=':'+str(u.port)
        return urlunsplit((u.scheme, host,quote(u.path or "/",safe="/:@!$&'()*+,;=-._~%"),quote(u.query,safe="/?:@!$&'()*+,;=-._~%"),""))
    except Blocked: raise
    except (ValueError,UnicodeError): raise Blocked("网址无效")

def split_urls(lines):
    check(isinstance(lines,list) and len(lines)<=5000,"每次最多导入 5000 行")
    seen, errors, dup = {}, [], 0
    for i,s in enumerate(lines,1):
        s=str(s).strip()
        if not s: continue
        # Only user-supplied seed lines may omit HTTPS. Never guess schemes
        # for subresources, redirect locations or relative page links.
        if re.match(r'^(?:[^\W_][\w-]*\.)+(?:[^\W\d_]{2,}|xn--[a-z\d-]+)(?:[/?#]|$)',s,re.I):
            s='https://'+s
        try: url=normalized(s)
        except Blocked as e:
            errors.append({"行号":i,"原因":str(e)})
            continue
        if url in seen: dup+=1
        seen[url]=1
    return dict(urls=list(seen),duplicates=dup,errors=errors)

def domains(s):
    return {normalized("https://"+a).split('/')[2] for a in re.split(r'[,，\s]+',s.strip()) if a}

def rules(raw):
    check(isinstance(raw,dict) and not set(raw)-DEFAULTS.keys(),"模板包含未知设置")
    c={**DEFAULTS,**raw}
    for k,lo,hi in [('pages',1,5000),('depth',0,8),('interval',1,120),('concurrency',1,2),('retries',0,4),
                    ('timeout',5,90),('scroll',0,30),('delay',0,10000),('files',0,300)]:
        title={'pages':'最大页数','depth':'深度','interval':'间隔','concurrency':'并发','retries':'重试','timeout':'超时','scroll':'滚动次数','delay':'加载等待','files':'附件上限'}[k]
        check(type(c[k]) is int and lo<=c[k]<=hi,f"{title}的取值范围是 {lo} 到 {hi}")
    for k,vals in [('mode',['单页','批量','多页','自定义']),('layout',['任务','日期','站点']),('format',FORMATS+['']),('naming',['标题','编号'])]:
        check(c[k] in vals,"不支持的模式或输出选项")
    check(all(type(c[k]) is bool for k in ('save','saveVideo','follow')),"开关格式有误")
    check(isinstance(c['kinds'],list) and 0<len(c['kinds'])<=len(KINDS) and all(x in KINDS for x in c['kinds']),"请勾选采集内容")
    check(not c['saveVideo'] or '视频信息' in c['kinds'],"保存视频需要同时勾选视频信息")
    check(not (c['save'] or c['saveVideo']) or c['files']>0,"下载原件时附件上限须大于 0")
    def valid(s):
        check(isinstance(s,str) and len(s)<400 and not re.search(r'(?i)[\\\x00-\x1f]|[a-z]:/|(?:javascript|file|data):|<script|://|(?:token|passw|cookie|secret|credential|authorization|api[_-]?key)|/(?:users|home|etc)/',s),"模板不能包含脚本、凭据或私有路径")
    for k in ['wait','container','detail','next','domains','model']: valid(c[k])
    check(re.fullmatch(r'[\w.-]*(:[\w.-]+)?',c['model']),"本地模型名有误")
    check(isinstance(c["fields"],list) and len(c["fields"])<=30,"最多设 30 个字段")
    keys=set()
    for f in c["fields"]:
        check(isinstance(f,dict) and set(f)=={'name','selector','attr','many','detail'} and type(f['many']) is bool and type(f['detail']) is bool,"字段结构错误")
        for k in ('name','selector','attr'):valid(f[k])
        check(f['name'].strip() and f['name'] not in keys and f['name'] not in ['__proto__','constructor','prototype'] and f['selector'] and re.fullmatch(r'[\w:-]+',f['attr']),"字段名须唯一，选择器和属性不能为空")
        keys.add(f['name'])
    domains(c['domains'])
    check('自定义' not in c['kinds'] or c['fields'] or c['container'],"请在高级设置添加自定义字段或重复容器")
    return c

def unpack_body(buf,encoding,limit):
    # Some CDNs apply gzip despite Accept-Encoding: identity.
    coding=encoding.lower().strip()
    if coding in ('','identity') and buf.startswith(b'\x1f\x8b\x08'):
        coding='gzip'
    if coding in ('','identity'):return buf
    check(coding in ('gzip','x-gzip','deflate'),"网站使用了暂不支持的压缩格式")
    try:
        dec=zlib.decompressobj(15 if coding=='deflate' else 31)
        data=dec.decompress(buf,limit+1)
    except zlib.error:raise Blocked("网页压缩数据损坏")
    check(len(data)<=limit and not dec.unconsumed_tail,"解压后内容超过单文件限制")
    check(dec.eof and not dec.unused_data,"压缩响应不完整或包含额外数据")
    return data

def utf8_page(buf,charset=None):
    if not charset:
        tag=re.search(br'<meta\b[^>]{0,512}?\bcharset\s*=\s*["\x27]?\s*([a-zA-Z0-9_-]+)',buf[:8192],re.I)
        charset=tag[1].decode('ascii') if tag else ''
    enc=charset.lower().strip()
    if enc in ('gb2312','gb_2312-80','x-gbk','gbk','gb18030','cp936'):enc='gb18030'
    if enc in ('gb18030','big5','shift_jis','iso-8859-1','windows-1252','utf-16'):
        if enc in ('iso-8859-1','windows-1252'):
            try:buf.decode('utf-8');return buf
            except UnicodeDecodeError:pass
        return buf.decode(enc,'replace').encode('utf8')
    return buf

def transfer(url,timeout,limit):
    u=urlsplit(normalized(url))
    port=u.port or (443 if u.scheme=="https" else 80)
    addresses=endpoints(u.hostname,port,timeout)
    link=(http.client.HTTPSConnection if u.scheme=="https" else http.client.HTTPConnection)(u.hostname,port,timeout=timeout)
    # Use the verified numeric endpoint while retaining hostname for SNI and certificate verification.
    def connect(_addr,*args,**kwargs):
        deadline=time.monotonic()+timeout
        for i,ip in enumerate(addresses[:4]):
            try:
                remaining=max(.1,deadline-time.monotonic())
                sock=socket.create_connection((ip,port),timeout=min(5,remaining) if i+1<len(addresses) else remaining)
                sock.settimeout(timeout)
                return sock
            except OSError:
                if i+1>=min(4,len(addresses)) or time.monotonic()>=deadline:raise
    link._create_connection=connect
    try:
        link.request("GET",u.path+("?"+u.query if u.query else ""),headers={"User-Agent":UA,"Accept":"*/*","Accept-Encoding":"identity","Connection":"close"})
        resp=link.getresponse()
        check(not resp.length or resp.length<=limit,"内容超过单文件限制")
        expected=resp.length
        buf=resp.read(limit+1)
        check(len(buf)<=limit,"内容超过单文件限制")
        if expected is not None and len(buf)!=expected:raise Retry("服务器传输中断，未保存残缺文件")
        headers={k.lower():v for k,v in resp.getheaders()}
        if resp.status==200 and buf:
            buf=unpack_body(buf,headers.get('content-encoding',''),limit)
            if resp.headers.get_content_type() in ('text/html','application/xhtml+xml','text/plain'):
                buf=utf8_page(buf,resp.headers.get_content_charset())
                check(len(buf)<=limit,"转码后内容超过单文件限制")
        return resp.status,headers,buf
    except ssl.SSLError: raise Blocked("网站证书校验失败，请检查网址或系统时间")
    except (OSError,http.client.HTTPException):raise Retry("网络不可用或连接超时")
    finally:link.close()

def retry_wait(s):
    try:return max(1,int(s))
    except (ValueError,TypeError):
        try:return max(1,math.ceil(parsedate_to_datetime(s).timestamp()-time.time()))
        except Exception:return 60

class Transport:
    def __init__(self):
        self.locks={};self.ready={};self.robots={}
    async def fetch(self,url,timeout=20,limit=6*1024**2,interval=1,scope=None,sub=False):
        for _ in range(7):
            url=normalized(url);u=urlsplit(url);origin=u.scheme+'://'+u.netloc
            if scope:check(u.netloc in scope,"跳转或详情超出允许域名")
            async with self.locks.setdefault(u.hostname,asyncio.Lock()):
                async def get(target,cap):
                    await asyncio.sleep(max(0,self.ready.get(u.hostname,0)-time.monotonic()))
                    try:
                        code,h,b=await asyncio.to_thread(transfer,target,timeout,cap)
                    except (socket.gaierror,OSError):raise Retry("域名解析或连接失败")
                    self.ready[u.hostname]=time.monotonic()+(.15 if sub else interval)
                    if code==429:
                        wait=retry_wait(h.get('retry-after'))
                        self.ready[u.hostname]=time.monotonic()+wait
                        raise Retry(f"网站限流，请至少等待 {wait} 秒",wait)
                    if code in [408,425,500,502,503,504]:raise Retry(f"网站临时错误 HTTP {code}")
                    return code,h,b
                if self.robots.get(origin,(0,))[0]<time.monotonic():
                    rules_url=origin+'/robots.txt'
                    for hop in range(4):
                        code,h,b=await get(rules_url,512*1024)
                        if code not in (301,302,303,307,308):break
                        rules_url=normalized(urljoin(rules_url,h.get('location','')))
                        target=urlsplit(rules_url)
                        check(target.scheme+'://'+target.netloc==origin,"robots.txt 跨站跳转，无法核实采集权限")
                    check(code in (200,204,404,410),"无法确认 robots.txt 访问规则，已停止")
                    rob=RobotFileParser()
                    rob.parse(b.decode('utf8','replace').splitlines() if code==200 else [])
                    self.robots[origin]=(time.monotonic()+1800,rob)
                rob=self.robots[origin][1]
                check(rob.can_fetch(UA,url),"网站 robots.txt 不允许采集此路径")
                delay=rob.crawl_delay(UA) or 0
                if delay:self.ready[u.hostname]=max(self.ready.get(u.hostname,0),time.monotonic()+delay)
                code,h,b=await get(url,limit)
            if code in (301,302,303,307,308):
                url=urljoin(url,h.get('location',''))
                try:url=normalized(url)
                except Blocked as e:
                    if '敏感参数' in str(e):raise Blocked("网站跳转附带敏感参数，已停止。可在原站查看或改用不含凭据的公开页面")
                    raise
                continue
            check(code not in (401,403,407,451),"网站要求登录或拒绝访问，已停止")
            check(code==200,f"网页或文件不是完整响应 HTTP {code}")
            return url,h.get('content-type','').split(';')[0].strip().lower(),b
        raise Blocked("重定向次数过多")

def browser_exe():
    return next((ROOT/'harvest-browser').glob('chromium_headless_shell-*/**/*headless*shell.exe'),None)

def urlvalue(base,v):
    try:return normalized(urljoin(base,v.strip())) if v and not v.startswith(('#','data:')) else ''
    except (ValueError,AttributeError):return ''

def uniq(items):return list(dict.fromkeys(x for x in items if x))

ARTICLE_ROOTS='#UCAP-CONTENT,#content_with_keyword,#detailContent,#js_content,#article_content,.article-intro,.doc-article-content,.TRS_Editor,.trs_editor_view,.article-content,.article_content,.rich_media_content,.post-content,[itemprop=articleBody],[id="7d"].c7d'
VIDEO_EXT=('.mp4','.webm')
IMAGE_EXT=('.jpg','.jpeg','.webp','.png','.avif','.gif','.bmp')

def primary(soup):
    for selector in (ARTICLE_ROOTS,'article','main,[role=main]'):
        nodes=soup.select(selector,limit=12)
        if nodes and (len(nodes)==1 or selector==ARTICLE_ROOTS):
            return max(nodes,key=lambda n:len(n.get_text(strip=True)))
    return soup.body or soup

def page_images(soup,root,base):
    # Prefer images inside the actual article or its gallery. Do not fill a
    # download quota with navigation, footer or social sharing controls.
    area=root.find_parent(class_='langduDetail') or root
    found=[]
    def srcset(s):
        if not s or 'data:' in s:return ''
        entries=[]
        for part in s.split(',')[:32]:
            pieces=part.strip().split()
            if not pieces:continue
            try:quality=float(pieces[1].rstrip('wx')) if len(pieces)>1 else 1
            except ValueError:continue
            entries.append((quality,pieces[0]))
        return max(entries,default=(0,''))[1]
    for im in area.select('img',limit=1000):
        if im.find_parent(['nav','footer','aside','button']):continue
        if im.find_parent(class_=re.compile(r'^(?:x-)?(?:header|footer|share|navbar|qrcode|toolbar)(?:-|$)',re.I)):continue
        if im.get('width') in ('0','1') or im.get('height') in ('0','1'):continue
        picture=im.find_parent('picture')
        variants=picture.select('source[srcset]') if picture else []
        choices=[im.get(k) for k in ('data-original','data-actualsrc','data-src','data-lazy-src','data-echo','data-cbcn-src')]
        choices+=[srcset(im.get('data-srcset')),srcset(im.get('srcset'))]
        choices+=[srcset(n.get('srcset')) for n in variants]+[im.get('src')]
        for v in choices:
            url=urlvalue(base,v)
            if not url:continue
            path=urlsplit(url).path.lower()
            if path.endswith('.svg') or re.search(r'/(?:spacer|blank|loading|transparent|placeholder|tryitimg)\.\w+$',path):continue
            found.append(url)
            break
    return uniq(found)[:300]

def page_videos(soup,base,title):
    found={}
    poster=soup.select_one('meta[property="og:image"][content]')
    default=urlvalue(base,poster.get('content')) if poster else ''
    def add(v,cover=''):
        url=urlvalue(base,v)
        if url and url not in found and len(found)<50:
            path=urlsplit(url).path.lower()
            kind=('直链' if path.endswith(VIDEO_EXT) else '分段流' if path.endswith(('.m3u8','.mpd','.m4s','.ts'))
                  else '播放器页面' if path.endswith(('.html','.htm','.swf')) else '待核实')
            found[url]=dict(标题=title,地址=url,封面=urlvalue(base,cover) or default,类型=kind)
    for node in soup.select('video',limit=100):
        cover=node.get('poster') or node.get('data-poster')
        sources=[node,*node.select('source',limit=10)]
        variants=uniq(urlvalue(base,tag.get(a)) for tag in sources for a in ('src','data-src','data-cbcn-src','data-original'))
        # Use one playable source per player rather than downloading all encodings.
        if variants:
            add(next((v for v in variants if urlsplit(v).path.lower().endswith(VIDEO_EXT)),variants[0]),cover)
    for node in soup.select('meta[property="og:video"],meta[property="og:video:url"],meta[property="og:video:secure_url"],meta[itemprop="contentUrl"]',limit=50):
        if node.get('itemprop') and not urlsplit(urlvalue(base,node.get('content'))).path.lower().endswith(VIDEO_EXT):continue
        add(node.get('content'))
    for node in soup.select('a[href]',limit=800):
        url=urlvalue(base,node.get('href'))
        if url and urlsplit(url).path.lower().endswith(VIDEO_EXT):add(url)
    return list(found.values())

def extract(markup,base,c,is_detail=False):
    from lxml import html, etree
    from bs4 import BeautifulSoup
    from soupsieve.util import SelectorSyntaxError
    doc=html.fromstring(markup,parser=html.HTMLParser(no_network=True,recover=True))
    for node in doc.xpath('//script|//style|//noscript|//iframe|//form|//object|//embed|//template|//input|//svg|//canvas'):node.drop_tree()
    def clean(n):
        if isinstance(n,str):return n.strip()
        return ' '.join(n.text_content().split())
    def first(x):return next((clean(s) for s in doc.xpath(x) if clean(s)),'')[:400]
    title=first('//meta[@property="og:title"]/@content') or first('//title') or first('//h1')
    if re.fullmatch(r'(?:[\w-]+\.)+[a-z]{2,}',title,re.I):title=first('//title') or title
    check(not re.search(r'验证码|访问受限|登录后访问|just a moment|captcha|access denied|sign in to continue|^登录[ _-]',title,re.I),"网站要求验证或登录，已停止")
    author=first('//meta[@name="author"]/@content|//*[@rel="author"]|//*[@itemprop="author"]|//*[contains(concat(" ",@class," ")," author ")]')
    date=first('//meta[@property="article:published_time" or translate(@name,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz")="pubdate" or @name="firstpublishedtime" or @name="publishdate"]/@content|//time/@datetime') or first('//time')
    date=re.sub(r'^(\d{4}-\d\d-\d\d)-(?=\d\d:)',r'\1 ',date)
    # Several publishing systems append the article after a premature </html>.
    # Keep all top-level fragments, not just the header parsed as the first root.
    fragments=[doc,*(x for x in doc.itersiblings() if isinstance(x.tag,str))]
    raw=''.join(html.tostring(x,encoding='unicode') for x in fragments)
    soup=BeautifulSoup(raw,'html.parser' if len(fragments)>1 else 'lxml')
    def select(n,s):
        try:
            if s.startswith(('/','./','xpath=')):
                expr=s.removeprefix('xpath=')
                if n is not soup and expr.startswith('//'):expr='.'+expr
                return html.fromstring(str(n)).xpath(expr)[:1000]
            return n.select(s,limit=1000)
        except (SelectorSyntaxError,etree.Error,ValueError,AttributeError,TypeError):
            raise Blocked("CSS 或 XPath 选择器有误，请检查字段设置")
    def values(n,s,a):
        out=[]
        for x in select(n,s):
            if isinstance(x,str):v=str(x)
            elif a=='text':v=clean(x) if hasattr(x,'tag') and isinstance(x.tag,str) else x.get_text(' ',strip=True)
            else:v=x.get(a,'')
            if isinstance(v,list):v=' '.join(v)
            if a in ['href','src','poster','data-src'] or s.endswith(('/@href','/@src')):v=urlvalue(base,v)
            if v:out.append(str(v)[:20000])
        return out
    kinds=c['kinds']; data={}
    root=primary(soup)
    if '标题' in kinds:data['标题']=title
    if '文章' in kinds or '网页' in kinds:
        main=BeautifulSoup(str(root),'lxml')
        for x in main.select('nav,footer,aside,button,header[role=banner],.sidebar,.footer,.navbar,.share-bar,.article-share,.comment-list,.breadcrumb,[aria-hidden=true]'):x.decompose()
        # Crawl4AI's bundled converter is loaded without its LLM backend.
        from harvest_reader import markdown
        body=markdown(str(main),base)[:500000]
        if '文章' in kinds:data.update(正文=body,作者=author,发布日期=date)
        if '网页' in kinds:data['网页']=body
    links=uniq(urlvalue(base,x) for x in doc.xpath('//a/@href'))[:800]
    if '链接' in kinds:data['链接']=links
    if '图片' in kinds:
        data['图片']=page_images(soup,root,base)
    if '视频信息' in kinds:
        data['视频信息']=page_videos(soup,base,title)
    if '表格' in kinds:
        data['表格']=[[[clean(td)[:2000] for td in tr.xpath('./td|./th')[:80]] for tr in table.xpath('.//tr')[:1000]] for table in doc.xpath('//table')[:20]]
    if '文档' in kinds:data['文档']=[x for x in links if re.search(r'\.(pdf|docx?|xlsx?|pptx?)$',urlsplit(x).path,re.I)][:200]
    rows=[];details=[];counts={}
    if c['fields'] or c['container'] or c['detail']:
        nodes=select(soup,c['container']) if c['container'] and not is_detail else [soup]
        for n in nodes:
            if isinstance(n,str):raise Blocked("重复记录容器必须选择元素")
            if not hasattr(n,'select'):n=BeautifulSoup(html.tostring(n,encoding='unicode'),'lxml').body.find()
            row={}
            for f in c['fields']:
                if f['detail']!=is_detail:continue
                vs=values(n,f['selector'],f['attr'])
                counts[f['name']]=counts.get(f['name'],0)+len(vs)
                row[f['name']]=vs if f['many'] else next(iter(vs),'')
            if c['detail'] and not is_detail:
                dest=next(iter(values(n,c['detail'],'href')),'')
                row['详情网址']=dest
                if dest:details.append(dest)
            if not c['fields'] and not row:row['文本']=n.get_text(' ',strip=True)
            rows.append(row)
        data['自定义']=rows
    following=[]
    if c['mode'] in ('多页','自定义') and not is_detail:
        selector=c['next'] or 'a[rel~=next],li.next a,a.next'
        following=uniq(values(soup,selector,'href'))[:1]
        if c['follow']:following=uniq(following+links)
    check(len(json.dumps(data,ensure_ascii=False))<2500000,"单页内容过大，请缩小选择器范围")
    return dict(title=title,data=data,counts=counts,links=following,details=uniq(details),final=base)

@asynccontextmanager
async def _driver():
    from playwright.async_api import async_playwright
    # A stop click can arrive while Playwright is spawning its pipe reader.
    # Complete the handshake first so there is always a handle to shut down.
    starting=asyncio.create_task(async_playwright().start())
    try:
        client=await asyncio.shield(starting)
    except asyncio.CancelledError:
        client=await starting
        await client.stop()
        raise
    try:
        yield client
    finally:
        stopping=asyncio.create_task(client.stop())
        try:await asyncio.shield(stopping)
        except asyncio.CancelledError:
            await stopping
            raise

async def crawl(net,url,c,scope,step=0,detail=False):
    from playwright.async_api import Error as BrowserError
    exe=browser_exe()
    check(exe,"缺少 Chromium，请重新安装完整采集版")
    final,mime,raw=await net.fetch(url,c['timeout'],interval=c['interval'],scope=scope)
    check(mime in ('text/html','application/xhtml+xml','text/plain',''),"请提供网页链接，附件请从网页勾选保存")
    # Only use server-rendered content if known article markup is complete or
    # a dedicated media query is already satisfied. JS, scrolling, selectors,
    # explicit waits and multi-page discovery retain the browser path.
    if (not step and not detail and c['mode'] in ('单页','批量') and not c['scroll']
        and not c['wait'] and not c['container'] and not c['detail'] and not c['fields']
        and c['delay']==DEFAULTS['delay'] and mime=='text/html'):
        markup=raw.decode('utf8','replace')
        content=set(c['kinds'])-{'标题'}
        article=any(s in markup for s in ('UCAP-CONTENT','TRS_Editor','article-intro','doc-article-content','content_with_keyword','detailContent','class="c7d"'))
        if article or content=={'视频信息'}:
            result=await asyncio.to_thread(extract,markup,final,c,detail)
            data=result['data']
            if content and all(data.get('正文' if k=='文章' else k) for k in content) and (article or data.get('视频信息')):
                result['click']=False
                return result
    # Never permit the browser to resolve destinations or use the current user's network profile.
    async with _driver() as pw:
        browser=await pw.chromium.launch(executable_path=str(exe),headless=True,chromium_sandbox=True,
            proxy={'server':'http://127.0.0.1:1','bypass':'<-loopback>'},
            args=['--disable-background-networking','--disable-quic','--force-webrtc-ip-handling-policy=disable_non_proxied_udp','--disable-extensions'])
        pending=set()
        closing=False
        ctx=None
        try:
            ctx=await browser.new_context(user_agent=UA,accept_downloads=False,service_workers='block',permissions=[])
            await ctx.route_web_socket('**/*',lambda ws:ws.close())
            p=await ctx.new_page()
            p.on('popup',lambda w:asyncio.create_task(w.close()))
            p.on('download',lambda d:asyncio.create_task(d.cancel()))
            first=True;budget=48;problem=[]
            async def route(rt):
                nonlocal first,budget
                req=rt.request
                try:
                    check(not closing,"页面已结束")
                    check(req.method=='GET' and req.resource_type in ['document','script','stylesheet','xhr','fetch','image'] and budget>0,"已限制子请求")
                    check(req.frame==p.main_frame,"禁止嵌套页面")
                    if first and req.resource_type=='document':
                        first=False;typ=mime;body=raw
                    else:
                        budget-=1
                        check(req.resource_type!='image',"预览不加载图片原件")
                        fetch=asyncio.create_task(net.fetch(req.url,c['timeout'],limit=3*1024**2,interval=c['interval'],scope=scope,sub=req.resource_type!='document'))
                        pending.add(fetch)
                        try:
                            dest,typ,body=await fetch
                        except asyncio.CancelledError:
                            if not closing:raise
                            raise Blocked("页面已结束")
                        finally:
                            pending.discard(fetch)
                        check(dest==normalized(req.url),"子资源跨路径跳转已阻止")
                    ct=typ or 'text/html'
                    if ct in ('text/html','text/plain'):ct+='; charset=utf-8'
                    await rt.fulfill(status=200,body=body,headers={'content-type':ct,'content-security-policy':"object-src 'none';frame-src 'none';form-action 'none';base-uri 'none';worker-src 'none'"})
                except Exception as ex:
                    if req.resource_type=='document':problem.append(ex)
                    try:await rt.abort()
                    except BrowserError:pass
            await ctx.route('**/*',route)
            p.set_default_timeout(c['timeout']*1000)
            await p.goto(final,wait_until="domcontentloaded")
            await p.wait_for_timeout(c['delay'])
            if c['wait']:await p.locator(c['wait']).first.wait_for(state='attached')
            def next_button():
                return p.locator(c['next']).first if c['next'] else p.get_by_role("button",name=re.compile("下一页|下页|Next",re.I)).first
            for _ in range(step):
                await next_button().click(timeout=5000);await p.wait_for_timeout(c['delay']+350)
            last=None;same=0
            for _ in range(c['scroll']):
                await p.evaluate('window.scrollTo(0,document.documentElement.scrollHeight)')
                await p.wait_for_timeout(c['delay']+350)
                new=await p.evaluate('[document.body.innerText.length,document.images.length,document.documentElement.scrollHeight]')
                same=same+1 if new==last else 0;last=new
                if same>=2:break
            if problem:raise problem[0]
            base=normalized(p.url);check(urlsplit(base).netloc in scope,"页面超出采集范围")
            markup=await p.content();check(len(markup)<8_000_000,"动态网页内容过大")
            result=await asyncio.to_thread(extract,markup,base,c,detail)
            result['click']=False
            if c['mode'] in ('多页','自定义') and not detail and (c['next'] or not result['links']):
                n=next_button()
                if await n.count() and await n.is_visible() and await n.is_enabled():
                    result['click']=not urlvalue(base,await n.get_attribute('href'))
            return result
        except BrowserError:
            if problem:raise problem[0]
            raise Retry("浏览器加载失败，请检查网络、等待条件或翻页按钮")
        finally:
            # Avoid background requests queued on the same host after capture.
            closing=True
            for task in pending:task.cancel()
            try:
                if ctx:
                    await ctx.close()
                    await ctx.unroute_all(behavior='wait')
            except BrowserError:pass
            finally:await browser.close()
