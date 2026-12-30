"""Extracted installer with temporary data. --live keeps the packaged network stack."""
import os, pathlib, subprocess, sys, secrets, tempfile, json, threading
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve()
out=pathlib.Path(sys.argv[2]).resolve()
live='--live' in sys.argv
server_code="""
import os,sys,pathlib
sys.path.insert(0,'app')
import server,harvest_net
if os.environ['HARVEST_UI_LIVE']=='0':
    sys.path.insert(1,os.environ['HARVEST_TEST_PATH'])
    import test_harvest
    harvest_net.transfer=test_harvest.http
else:
    assert harvest_net.transfer.__module__=='harvest_net' and 'test_harvest' not in sys.modules
server.init_db(initial_admin_password=os.environ.pop('QA_PASSWORD'))
server.studio.start()
server.harvest.startup(server.DATA_ROOT)
store=server.harvest.service.store(1)
store.run("INSERT INTO prefs VALUES('base',?)",(str(server.DATA_ROOT/'采集样本'),))
web=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
print(web.server_port,flush=True)
import threading
threading.Thread(target=web.serve_forever,daemon=True).start()
sys.stdin.readline()
web.shutdown()
server.harvest.shutdown()
server.studio.shutdown()
"""
with tempfile.TemporaryDirectory(dir=out) as temp:
 secret=secrets.token_hex(32);password=secrets.token_hex(14)
 env=dict(os.environ,SHWANN_DESKTOP='1',SHWANN_COLLECT_SESSION=secret,WANWAN_DATA_DIR=temp,QA_PASSWORD=password,
          HARVEST_UI_LIVE=str(int(live)))
 if not live:
    env.update(HARVEST_PAYLOAD=str(root),HARVEST_FIXTURES=str(out/'fixtures'),HARVEST_TEST_PATH=str(pathlib.Path(__file__).resolve().parent))
 proc=subprocess.Popen([str(root/'runtime/python.exe'),'-B','-X','utf8','-c',server_code],cwd=root,env=env,stdout=subprocess.PIPE,stdin=subprocess.PIPE)
 try:
    home='http://127.0.0.1:'+str(int(proc.stdout.readline()))
    threading.Thread(target=proc.stdout.read,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='msedge',headless=True)
        ctx=browser.new_context(viewport={'width':1370,'height':950})
        ctx.route('https://**/*',lambda route:route.abort())
        def request(op,data,**headers):
            return ctx.request.post(home+op,headers={'Origin':home,'Sec-Fetch-Site':'same-origin','X-Shwann-Request':'collector','X-Shwann-Desktop':secret,**headers},data=data)
        api='/api/harvest/'
        assert request(api+'check',{}).status==401
        login=request('/api/login',{'name':'管理员','password':password})
        assert login.status==200,login.status
        assert request(api+'check',{},**{'X-Shwann-Desktop':'invalid'}).status==403
        assert request(api+'check',{},**{'Origin':'https://example.org'}).status==403
        assert request(api+'check',{},**{'X-Forwarded-For':'198.51.100.8'}).status==403
        print('Session, desktop and origin checks OK')
        p=ctx.new_page();p.set_default_timeout(6200)
        p.on('pageerror',lambda e:print('PAGE_ERROR',str(e)[:140]))
        p.on('dialog',lambda d:d.accept())
        p.goto(home)
        p.wait_for_selector('#rail [data-go=home]');p.wait_for_timeout(400)
        assert p.locator('[data-go=harvest]').count()==0
        p.route(home+api+'*',lambda rt:rt.continue_(headers={**rt.request.headers,'x-shwann-desktop':secret}))
        p.reload()
        def snap(n):
            p.wait_for_timeout(200);p.screenshot(path=str(out/('ui-'+n+'.png')))
            assert p.locator('body').evaluate('(e)=>e.scrollWidth<=innerWidth+2')
        def click(s):p.locator(s).first.click()
        def action(s):click('[data-hv="'+s+'"]')
        def tab(i):click('[data-hv=tab][data-id="'+str(i)+'"]')
        try:
            click('#rail [data-go=harvest]')
            p.wait_for_selector('[name=urls]');snap('start')
            p.fill('[name=urls]','quotes.toscrape.com/js/' if live else 'https://quotes.toscrape.com/js/')
            action('preview')
            p.wait_for_selector('#hvSample .hpre',timeout=60000)
            assert 'world' in p.locator('#hvSample').inner_text()
            if live:
                p.locator('[name=urls]').press('Control+Enter')
            else:
                action('create')
            p.wait_for_selector('#hvState',timeout=6000)
            p.wait_for_function("document.querySelector('#hvState')?.innerText.includes('已完成')",timeout=90000)
            snap('job');action('result');p.wait_for_selector('[data-hv=record]')
            action('export')
            p.wait_for_function("document.querySelector('.herror')?.textContent.includes('已导出')")
            tab(4);p.wait_for_selector('[data-hv=detail]');snap('library')
            action('detail');p.wait_for_selector('[data-hv=book]');action('editBody')
            p.fill('[name=editor]','这是一个本机编辑副本，摘录后送入画布。');action('saveText')
            p.wait_for_selector('[name=editor]',state='detached')
            action('book');p.wait_for_selector('#shwann24 #confirm');click('#shwann24 #confirm')
            p.wait_for_timeout(400);snap('book')
            click('#shwann24 [data-view=media]')
            p.wait_for_selector('[data-hv=canvas]');action('canvas');p.wait_for_timeout(650);snap('canvas')
            click('#shwann24 [data-view=media]')
            for i in [0,1,2,3,4,5,6,7]:
                tab(i);p.wait_for_timeout(250)
                assert not p.locator('.herror').inner_text()
            snap('settings')
            p.set_viewport_size({'width':1060,'height':750});tab(0);snap('narrow')
            if live:
                p.fill('[name=urls]','quotes.toscrape.com\nhttps://quotes.toscrape.com/#a\nbooks.toscrape.com')
                assert p.locator('[name=mode]').input_value()=='批量'
                action('checkUrls')
                p.wait_for_function("document.querySelector('#hvCount')?.innerText.includes('重复 1')")
                action('create')
                p.wait_for_function("document.querySelector('#hvState')?.innerText.includes('已完成')",timeout=90000)
            else:
                p.fill('[name=urls]','https://quotes.toscrape.com/')
                with p.expect_file_chooser() as pick:
                    action('local')
                pick.value.set_files({'name':'已保存的网页.html','mimeType':'text/html','buffer':(out/'fixtures/home').read_bytes()})
                p.wait_for_function("document.querySelector('#hvState')?.innerText.includes('本地 HTML 导入完成')")
            action('result');p.wait_for_selector('[data-hv=record]')
            assert '成功' in p.locator('.hresult').first.inner_text()
            if live:
                assert p.locator('[data-hv=record]').count()==2
                print('Live dynamic preview, Ctrl+Enter, automatic batch mode and deduplication OK')
                if '--media' in sys.argv:
                    tab(0)
                    click('[data-hv=preset][data-id="视频采集"]')
                    assert not p.locator('[name=saveVideo]').is_checked()
                    p.fill('[name=urls]','https://meeting.tencent.com/')
                    action('preview')
                    p.wait_for_selector('#hvSample .hpre',timeout=55000)
                    assert 'NTM0MzhjYmYtMjI4MC00ODM4LWEyMTctZTVlODFmYjc3Y2Fm.mp4' in p.locator('#hvSample').inner_text()
                    assert not list(pathlib.Path(temp).rglob('*.mp4'))
                    p.locator('[name=saveVideo]').check()
                    assert p.locator('[name=files]').input_value()=='1'
                    snap('video')
                    action('create')
                    p.wait_for_function("document.querySelector('#hvState')?.innerText.includes('视频原件 × 1')",timeout=80000)
                    snap('saved')
                    assert len(list(pathlib.Path(temp).rglob('*.mp4')))==1
                    action('resources')
                    p.locator('[name=kind]').select_option('视频')
                    action('filter')
                    p.wait_for_function("document.querySelectorAll('[data-hv=detail]').length===1")
                    action('detail')
                    p.wait_for_selector('[data-hv=openRes]')
                    assert '.mp4' in p.locator('.hv').inner_text()
                    print('Media preview, single download, file count and filtered library entry OK')
            else:
                print('Local HTML offline import and results OK')
            print('UI preview, job, export, library, edited copy, book, canvas and eight sections OK')
        except Exception:
            snap('error')
            print('VIEW',p.locator('body').inner_text()[-480:]);raise
        finally:browser.close()
 finally:
    proc.stdin.close()
    try:proc.wait(timeout=20)
    except subprocess.TimeoutExpired:
        proc.terminate();proc.wait();raise
