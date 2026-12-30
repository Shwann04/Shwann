"""Run with embedded x64 Python. No external sockets: only replace the final byte transport."""
import asyncio, csv, datetime as dt, io, json, os, sys, tempfile, time, unittest, threading
from pathlib import Path
from unittest.mock import patch
here=Path(__file__).resolve().parents[1]
payload=Path(os.environ.get('HARVEST_PAYLOAD',here))
sys.path[:0]=[str(here/'app'),str(payload/'harvest-lib')]
import harvest_net as n
import harvest as h
import harvest_files as f
from openpyxl import load_workbook, Workbook
from PIL import Image
n.ROOT=payload
BASE='https://quotes.toscrape.com/'
HTML="""<!doctype html><meta charset="utf-8"><title>测试网页</title>
<article><h1>山间的灵感</h1><p>黄昏的山谷里有一条弯弯的小径，藏着星星。</p>
<img src="/x.png"><img src="/y.png"><a href="/a.pdf">下载文件</a>
<table><tr><td>编号</td><td>记录</td></tr><tr><td>000001</td><td>=1+2</td></tr></table></article>
<ul><li><a href="/d">一</a><small>A</small></li><li><a href="/d">二</a></li><li><a href="/d">三</a><small>C</small></li></ul>
<script>document.body.dataset.ready="ok"</script>"""
def http(url,*args):
    u=n.urlsplit(url)
    if u.path=='/robots.txt':return 404,{},b''
    if u.hostname=='quotes.toscrape.com':
        src=Path(os.environ.get('HARVEST_FIXTURES','missing'))/(u.path[1:].replace('/','_') or 'home')
        if src.is_file():return 200,{'content-type':'application/javascript' if u.path.endswith('.js') else 'text/html'},src.read_bytes()
        return 404,{},b''
    if u.path=='/bad':return 403,{},b''
    if u.path=='/d':return 200,{'content-type':'text/html'},b'<h2>ok</h2>'
    if u.path.endswith('.png'):
        b=io.BytesIO();Image.new('RGB',(8,5),'navy').save(b,'PNG')
        return 200,{},b.getvalue()
    if u.path.endswith('.pdf'):return 200,{},b'%PDF-1.7\n%%EOF'
    if u.path=='/click':return 200,{},b'<title>button</title><p>A</p><button onclick="document.querySelector(\'p\').innerText=\'B\';this.disabled=true">Next</button>'
    return 200,{'content-type':'text/html'},HTML.encode()

def field(k,selector,detail=False):
    return dict(name=k,attr='text',many=False,selector=selector,detail=detail)

class Suite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp=tempfile.TemporaryDirectory(prefix='智能采集验收_')
        cls.d=Path(cls.temp.name)
        cls.net=patch.object(n,'transfer',http);cls.net.start()
        cls.srv=h.service=h.Service(cls.d)
        cls.s=cls.srv.store(1);cls.s.allowed.add(str(cls.d))
    @classmethod
    def tearDownClass(cls):
        cls.srv.close();cls.net.stop();cls.temp.cleanup()
    def call(self,op,**params):return h.dispatch(self.s,op,params)
    def job(self,urls,cfg=None):
        p=dict(title='本地验收',cfg=n.rules(cfg or {}),urls=urls,folder=str(self.d),nonce=f.key())
        k=self.call('create',**p)['id']
        self.assertEqual(k,self.call('create',**p)['id'])
        return k
    def wait(self,k,expect='已完成'):
        for _ in range(1000):
            t=self.s.status(k)
            if t['state'] not in h.ACTIVE:break
            time.sleep(.1)
        print(t['state'],t['total'],t['records'],t['files'],[x['msg'] for x in t['logs'][:3]],flush=True)
        self.assertEqual(t['state'],expect)
        return t
    def test_01_safety(self):
        for u in ('file:///a','https://x:pw@x.org','https://x/?token=secret','http://[bad','javascript:x'):
            with self.assertRaises(n.Blocked):n.normalized(u)
        for ip in ['127.0.0.1','169.254.169.254','10.0.0.1','::1','fd00::1','198.19.86.28','::ffff:192.168.0.1']:
            with self.assertRaises(n.Blocked):n.resolve(ip,80)
        for rel in ('../../else','/abs','C:\\bad','\\\\evil\\dir','a/../b'):
            with self.assertRaises(n.Blocked):f.within(self.d,rel)
        self.assertNotIn('/',f.name('../CON/:*'))
        self.assertNotIn(b'<script>',f.export([{'x':'<script>1</script>'}],'html'))
        with self.assertRaises(n.Blocked):h.template(dict(version=1,title='模板',cfg={'wait':'javascript:alert(1)'}))
        x=n.split_urls(['https://example.org','https://example.org/#x','hello','https://example.org/a?i=2'])
        self.assertEqual((len(x['urls']),x['duplicates'],x['errors'][0]['行号']),(2,1,3))
        wb=Workbook();wb.active.append(['地址']);wb.active.append(['=1+1']);wb.active.append([BASE]);buf=io.BytesIO();wb.save(buf)
        self.assertEqual(f.sheet_input(buf.getvalue(),'Sheet')['lines'],['','[公式已忽略]',BASE])
        self.assertTrue(f.export([{'v':'=1+1'}],'csv').decode('utf-8-sig').splitlines()[1].startswith("'"))
    def test_02_export(self):
        cfg=dict(mode='自定义',container='ul li',fields=[field('题','a'),field('写者','.//small'),field('详情','h2',True)],detail='a',kinds=['标题','自定义'],pages=2,interval=1,delay=100)
        k=self.job(['https://example.org/a'],cfg);self.wait(k)
        with self.assertRaises(n.Blocked):self.srv.store(2).job(k)
        rows=self.s.results(k)['items'];self.assertEqual(len(rows),3)
        self.assertEqual([x['字段']['写者'] for x in rows],['A','','C'])
        self.assertEqual(rows[0]['字段']['详情'],'ok')
        for fmt in n.FORMATS:
            fn=self.s.export_results(k,fmt);self.assertTrue(fn.is_file())
            if fmt=='xlsx':self.assertEqual(len(list(load_workbook(fn).active.values)),4)
            else:
                content=fn.read_text('utf-8-sig');self.assertIn('写者',content)
                if fmt=='json':self.assertEqual(len(json.loads(content)),3)
                if fmt=='csv':self.assertEqual(len(list(csv.reader(io.StringIO(content)))),4)
        self.assertNotEqual(self.s.export_results(k,'xlsx'),self.s.export_results(k,'xlsx'))
    def test_03_files(self):
        k=self.job(['https://example.org/a'],dict(save=True,kinds=n.KINDS[:-1],delay=50,interval=1))
        t=self.wait(k);folder=Path(t['folder'])
        man=json.loads((folder/'采集结果.json').read_text())
        self.assertEqual(len(list((folder/'图片').glob('*'))),1)
        self.assertEqual(len(man['resources']),self.s.library({'job':k})['total'])
        rows=self.s.library({'kind':'文章','job':k})['items'];x=rows[0];rid=x['id']
        original=f.verified(x);self.call('edit',id=rid,star=True,edited='改写段落',tags='自然')
        self.assertEqual(f.verified(x),original)
        meta=self.call('backup')
        again=h.Store(self.d/'harvest',1);self.assertEqual(again.resource(rid)['edited'],'改写段落')
        self.call('hide',job=k);self.call('clear');self.assertTrue(Path(x['file']).exists())
        self.assertEqual(self.call('copy',ids=[rid],folder=str(self.d))['failed'],[])
        self.call('remove',ids=[rid]);self.assertTrue(Path(x['file']).exists())
        self.s.import_manifest(folder);self.assertEqual(self.s.resource(rid)['star'],1)
        self.call('restore',meta=meta);self.assertEqual(self.s.resource(rid)['edited'],'改写段落')
        with patch('harvest_store.write',side_effect=OSError('disk')):
            self.assertEqual(self.call('move',ids=[rid],folder=str(self.d))['failed'],[rid])
        self.assertEqual(f.verified(x),original)
        self.assertFalse(self.call('move',ids=[rid],folder=str(self.d))['failed'])
        self.assertEqual(f.verified(self.s.resource(rid)),original)
    @unittest.skipUnless(os.getenv('HARVEST_FIXTURES'),'local sample not supplied')
    def test_04_quotes(self):
        cfg=n.rules(dict(mode='多页',pages=2,depth=3,delay=150,interval=1,container='.quote',fields=[field('引文','.text'),field('署名','.author')]))
        for url in [BASE,BASE+'js/']:
            p=self.call('preview',url=url,cfg=cfg)
            self.assertEqual(p['counts']['署名'],10)
            k=self.job([url],cfg);t=self.wait(k);self.assertEqual((t['total'],t['records']),(2,20))
            r=self.s.results(k,direction='asc')['items'][0]
            self.assertIn('world',r['字段']['引文']);self.assertEqual(r['字段']['署名'],'Albert Einstein')
            print(r['最终网址'],r['字段']['署名'],r['字段']['引文'][:42])
    def test_05_controls(self):
        urls=['https://example.org/'+str(i) for i in range(2)]
        c=dict(mode='批量',concurrency=1,delay=400,interval=1)
        k=self.job(urls,c);self.call('pause',job=k);t=self.wait(k,'已暂停')
        time.sleep(.2);self.call('resume',job=k);self.wait(k)
        for i in range(3):
            k=self.job(urls,c);time.sleep(1.5);self.call('stop',job=k);self.wait(k,'已停止')
        k=self.job([urls[0],'https://example.org/bad'],c);self.wait(k,'部分失败')
        time.sleep(.2)
        with patch.object(n,'transfer',lambda url,*a:http(url.replace('/bad','/recover'),*a)):
            self.call('retry',job=k);t=self.wait(k);self.assertEqual(t['total'],2)
    def test_06_restart(self):
        urls=['https://example.org/1','https://example.org/2']
        k=self.s.create('重启',dict(mode='批量',interval=1,delay=100),urls,str(self.d),f.key())
        q=self.s.take(k);p=n.extract(HTML,urls[0],n.rules({}))
        self.s.commit(self.s.job(k),q,p,f.make_files(p,{}),[])
        self.s.take(k);self.s.update(k,'采集中','中断')
        again=h.Store(self.d/'harvest',1)
        self.assertEqual(again.job(k)['state'],'已中断')
        h.dispatch(again,'resume',dict(job=k));t=self.wait(k);self.assertEqual(t['counts']['成功'],2)
        self.assertEqual(t['records'],1)
    def test_07_schedule(self):
        after=dt.datetime.now()+dt.timedelta(seconds=3)
        self.call('schedule',time=after.isoformat(),repeat='一次',title='定时',cfg={'delay':50},urls=['https://example.org/timer'],folder=str(self.d))
        time.sleep(6)
        ks=self.s.rows("SELECT id FROM jobs WHERE title='定时'");self.assertEqual(len(ks),1);self.wait(ks[0]['id'])
    def test_08_click(self):
        k=self.job(['https://example.org/click'],dict(mode='多页',pages=3,depth=2,next='button',delay=70,interval=1))
        self.assertEqual(self.wait(k)['records'],2)
    def test_09_network(self):
        def redirect(url,*a):
            if url.endswith('robots.txt'):return 404,{},b''
            if url.endswith('/wait'):return 429,{'retry-after':'120'},b''
            return 302,{'location':'http://127.0.0.1/private'},b''
        async def controlled():
            with patch.object(n,'transfer',redirect):
                with self.assertRaises(n.Blocked):
                    await n.Transport().fetch('https://example.org/start',scope={'example.org'})
                with self.assertRaises(n.Retry) as e:
                    await n.Transport().fetch('https://example.org/wait')
                self.assertEqual(e.exception.delay,120)
            with patch.object(n,'transfer',side_effect=TimeoutError()):
                with self.assertRaises(n.Retry):
                    await n.Transport().fetch('https://example.org/time')
        asyncio.run(controlled())
        with patch.object(n,'browser_exe',return_value=None):
            with self.assertRaises(n.Blocked):
                asyncio.run(n.crawl(n.Transport(),BASE,n.rules({}),{'quotes.toscrape.com'}))
    def test_10_local_and_rebuild(self):
        p=dict(title='离线',cfg={'kinds':['文章','网页','表格']},nonce=f.key(),url=BASE,html=HTML,folder=str(self.d))
        with patch.object(n,'transfer',side_effect=AssertionError('no network')):
            k=self.call('local',**p)['id']
            self.assertEqual(k,self.call('local',**p)['id'])
        t=self.s.status(k);self.assertEqual(t['state'],'已完成')
        folder=Path(t['folder'])
        self.assertNotIn('<script',next((folder/'网页文件').glob('*.html')).read_text('utf8'))
        x=self.s.library({'kind':'文章','job':k})['items'][0];rid=x['id']
        self.call('edit',id=rid,star=True,tags='示范',edited='摘录')
        backup=self.call('backup')
        recovered=h.Store(self.d/'backup',1)
        self.assertGreater(recovered.import_manifest(folder),0)
        self.assertEqual(recovered.import_manifest(folder),0)
        h.dispatch(recovered,'restore',dict(meta=backup))
        self.assertEqual(recovered.resource(rid)['edited'],'摘录')
        self.assertEqual(recovered.resource(rid)['star'],1)
        m=json.loads((folder/'采集结果.json').read_text())
        m['resources'][0]['path']='../outside.md'
        other=self.d/'invalid';other.mkdir();(other/'采集结果.json').write_text(f.j(m))
        with self.assertRaises(n.Blocked):recovered.import_manifest(other)
        self.assertEqual(f.file_state(dict(x,folder=str(self.d/'missing'))),'位置不可用')
        self.assertEqual(f.file_state(dict(x,file=str(self.d/'missing.md'))),'文件缺失')
        with patch('harvest_files.shutil.disk_usage',return_value=type('Disk',(),dict(free=10))):
            with self.assertRaises(OSError):f.free(folder)
        with patch('harvest_store.write',side_effect=PermissionError()):
            with self.assertRaises(PermissionError):self.s.export_results(k,'xlsx')
        self.assertTrue(f.verified(x))
    def test_11_template(self):
        obj={'version':1,'title':'归档','cfg':n.rules({'interval':1})}
        self.call('template',template=obj,save=True)
        t=self.s.templates()[0]
        k=self.s.create('快照',t['cfg'],[BASE],str(self.d),f.key())
        obj['cfg']['interval']=12;self.call('template',template=obj,id=t['id'],save=True)
        self.assertEqual(self.s.status(k)['cfg']['interval'],1)
        self.s.update(k,'已停止','测试结束')
        p=self.srv.store(3)
        p.run("INSERT INTO plans VALUES('old','test','','','','每天','2000-01-01T00:00:01',1,0)")
        again=h.Store(self.d/'harvest',3)
        self.assertEqual(again.one('SELECT enabled,missed FROM plans'),{'enabled':0,'missed':1})
    def test_12_more_boundaries(self):
        cfg=n.rules(dict(mode='多页',pages=2,depth=5,follow=True,delay=60,interval=1))
        def loop(url,*args):
            if url.endswith('/robots.txt'):return 404,{},b''
            i=int(url[-1]);nxt=(i+1)%3
            return 200,{'content-type':'text/html'},f'<title>Page {i}</title><article><a href="/{nxt}">Next</a><a href="/0">Home</a></article>'.encode()
        with patch.object(n,'transfer',loop):
            k=self.job(['https://example.org/0'],cfg);t=self.wait(k);self.assertEqual(t['total'],2)
        with patch('harvest.free',side_effect=OSError('disk')):
            k=self.job(['https://example.org/1'],{'delay':50,'interval':1})
            self.wait(k,'已暂停')
        time.sleep(.2);self.call('resume',job=k);self.wait(k)
        self.assertEqual(self.s.status(k)['records'],1)
if __name__=='__main__':unittest.main(verbosity=2)
