"""End-to-end smoke test with real local models and two isolated browser contexts.
The second listener emulates the phone endpoint on loopback, without exposing a LAN port.
"""
import json
import re
import threading
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import station as s
from PIL import Image

OUT=s.ROOT/'dist/qa'
OUT.mkdir(exist_ok=True,parents=True)
errors=[]
class Phone(s.Handler):
    def valid(self):
        valid=super().valid()
        self.local=False
        return valid

def serve(cls):
    server=s.ThreadingHTTPServer(('127.0.0.1',0),cls)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return 'http://127.0.0.1:%d/' % server.server_port

def browser(br,url,width):
    p=br.new_page(viewport={'width':width,'height':850},is_mobile=width<700,has_touch=width<700,service_workers='block')
    p.on('pageerror',lambda e:errors.append(str(e)[:220]))
    p.on('request',lambda req: errors.append('external') if req.url.startswith('https://') else None)
    p.set_default_timeout(8000)
    p.goto(url)
    return p

def at(p,sel):
    return p.locator('#shwann24').locator(sel).first

def click(p,sel):
    at(p,sel).click()

def tab(p,name):
    click(p,'[data-ai="'+name+'"]')

def shot(p,name):
    p.wait_for_timeout(240)
    p.screenshot(path=OUT/('ai-'+name+'.png'),animations='disabled')
    for sel in ('#area','#aiStudio','dialog[open]'):
        item=at(p,sel)
        if item.is_visible():
            assert item.evaluate('e=>e.scrollWidth<=e.clientWidth+2'),(name,sel)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')

def offline(br):
    for path,w in [('dist/phone.html',320),('native/common/index.html',390)]:
        p=browser(br,(s.ROOT/path).as_uri()+'#create',w)
        try:
            shot(p,'home'+str(w))
            click(p,'#openGallery')
            click(p,'[data-prompt]')
            click(p,'#pgAI')
            assert len(at(p,'#aiIdea').input_value())>6
            click(p,'#aiRun')
            expect(at(p,'#modal')).to_be_visible()
            p.keyboard.press('Escape')
            tab(p,'optimize')
            click(p,'#aiRun')
            expect(at(p,'#aiText')).to_be_visible()
            shot(p,'offline'+str(w))
            tab(p,'reverse')
            at(p,'#aiFile').set_input_files(s.SAMPLE)
            expect(at(p,'#aiDrop img')).to_be_visible()
            click(p,'#aiRun')
            expect(at(p,'#aiText')).to_have_value(re.compile('#[0-9a-f]{6}'))
            tab(p,'history')
            expect(p.locator('[data-record]')).to_have_count(2)
            p.reload()
            tab(p,'history')
            expect(p.locator('[data-record]')).to_have_count(2)
            print(path,'standalone template, palette, gallery, persistence pass',flush=True)
        except Exception:
            shot(p,'offline-error')
            raise
        finally:
            p.close()

def online(br):
    sys.path.append(str(s.engine.RUNTIME/'lib'))
    s.PAGE=s.make_page()
    local=serve(s.Handler)
    phone=serve(Phone)
    s.LAN=[phone]
    p=browser(br,local,1366)
    m=browser(br,phone,390)
    try:
        expect(at(p,'#aiConnect')).to_have_class('online')
        shot(p,'desktop')
        shot(m,'phone')
        req=m.request
        assert req.get(phone+'runtime/scene.png').status==404
        assert req.post(phone+'ai/status',data={},headers={'Origin':phone[:-1]}).status==401
        assert req.post(phone+'ai/pair',data={},headers={'Origin':local[:-1]}).status==403
        assert req.post(phone+'ai/start',data={'kind':'draw'},headers={'Origin':phone[:-1],'X-Shwann':s.PC}).status==401
        assert s.PC not in req.get(phone).text()
        click(p,'#aiConnect')
        click(p,'#aiLink')
        expect(at(p,'#aiPairMsg')).to_contain_text('5 分钟')
        pin=re.search(r'\b\d{8}\b',at(p,'#aiPairMsg').inner_text()).group()
        if (s.engine.RUNTIME/'lib/qrcode').exists():
            expect(at(p,'#aiPairMsg img')).to_be_visible()
        p.keyboard.press('Escape')
        click(m,'#aiConnect')
        at(m,'#aiPair').fill(pin)
        click(m,'#aiLink')
        expect(at(m,'#aiConnect')).to_have_class('online')
        assert req.post(phone+'ai/pair',data={'code':pin},headers={'Origin':phone[:-1]}).status==403
        owner={'Origin':local[:-1],'X-Shwann':s.PC}
        for bad in [{'kind':'invalid'},{'kind':'draw','ratio':'9999:9999','text':'example'},
                    {'kind':'draw','text':'abc','seed':-1},{'kind':'reverse','image':'data:text/html,hi'},
                    {'kind':'optimize','text':'x'*1201}]:
            assert p.request.post(local+'ai/start',headers=owner,data=bad).status==400
        # Check rejection on Content-Length before any large upload begins.
        import http.client
        conn=http.client.HTTPConnection(local.split('/')[2],timeout=5)
        conn.request('POST','/ai/start',headers={**owner,'Content-Type':'application/json','Content-Length':'2100001'})
        assert conn.getresponse().status==413
        conn.close()
        print('Pairing, one-use PIN, origin, local isolation and allowlist passed',flush=True)
        if '--quick' in sys.argv:
            return
        tab(p,'optimize')
        at(p,'#aiIdea').fill('水彩静物，一只蓝色陶碗中装有三颗黄色柠檬，旁边两片绿叶')
        click(p,'#aiRun')
        expect(at(p,'#aiText')).to_have_value(re.compile('柠檬'),timeout=120000)
        print('Real optimization:',at(p,'#aiText').input_value()[:115],flush=True)
        click(p,'#aiApply')
        assert '柠檬' in at(p,'#aiIdea').input_value()
        click(p,'[data-ratio="4:5"]')
        click(p,'#aiStudio summary')
        at(p,'#aiSeed').fill('58')
        click(p,'#aiRun')
        expect(at(p,'#aiPicture')).to_be_visible(timeout=260000)
        shot(p,'generated')
        dest=OUT/'ai-output.jpg'
        with p.expect_download() as download:
            click(p,'#aiDownload')
        download.value.save_as(dest)
        with Image.open(dest) as img:
            assert img.size==(768,960)
        print('Real portrait image + download pass',flush=True)
        click(p,'#aiCard')
        expect(at(p,'#card')).to_be_visible()
        tab(m,'reverse')
        at(m,'#aiFile').set_input_files(s.SAMPLE)
        expect(at(m,'#aiDrop img')).to_be_visible()
        click(m,'#aiRun')
        expect(at(m,'#aiText')).to_have_value(re.compile('柠檬'),timeout=120000)
        shot(m,'vision')
        print('Phone reverse:',at(m,'#aiText').input_value()[:110],flush=True)
        click(m,'#aiApply')
        assert '柠檬' in at(m,'#aiIdea').input_value()
        tab(p,'history')
        tab(m,'history')
        for sender,recipient in [(p,m),(m,p)]:
            click(sender,'#aiTransfer')
            click(sender,'#aiSend')
            expect(at(sender,'#aiMsg')).to_contain_text('领取码')
            code=re.search(r'\d{8}',at(sender,'#aiMsg').inner_text()).group()
            sender.keyboard.press('Escape')
            click(recipient,'#aiTransfer')
            at(recipient,'#aiCode').fill(code)
            click(recipient,'#aiReceive')
            expect(recipient.locator('[data-record]')).to_have_count(3)
            assert code not in s.TRANSFERS
        click(p,'[data-view=me]')
        with p.expect_download() as bk:
            click(p,'#backup')
        pkg=json.loads(bk.value.path().read_text('utf8'))
        assert len(pkg['ai'])==3
        assert all(not r.get('photo') for r in pkg['ai'] if r['kind']!='draw')
        pkg['ai'] += [{'kind':'draw','photo':'data:text/html,unsafe','text':'unsafe','time':1,'id':'0'*24}]
        pkg['ai'][0]['text']='<img src=x onerror=alert(1)>柠檬'
        restored=browser(br,local+'#me',320)
        at(restored,'#json').set_input_files({'name':'workspace.json','mimeType':'application/json','buffer':json.dumps(pkg).encode()})
        expect(at(restored,'#toast')).to_contain_text('AI')
        click(restored,'[data-view=create]')
        tab(restored,'history')
        expect(restored.locator('[data-record]')).to_have_count(3)
        expect(restored.locator('#aiRecords img')).to_have_count(1)
        restored.close()
        print('Backup import, rejection of non-JPEG & escaped text passed',flush=True)
        click(p,'[data-view=create]')
        tab(p,'history')
        m.reload()
        tab(m,'history')
        expect(m.locator('[data-record]')).to_have_count(3)
        shot(m,'records')
        at(m,'#aiSearch').fill('柠檬')
        expect(m.locator('[data-record]')).to_have_count(3)
        click(m,'.aiDelete')
        click(m,'#aiConfirm')
        expect(m.locator('[data-record]')).to_have_count(2)
        expect(p.locator('[data-record]')).to_have_count(3)
        click(m,'.aiRecall')
        click(m,'#aiApply')
        click(m,'#aiRun')
        expect(at(m,'#aiBusy')).to_have_class('running')
        m.wait_for_timeout(1000)
        click(m,'#aiRun')
        expect(at(m,'#aiBusy')).to_be_empty()
        click(p,'#aiConnect')
        click(p,'#aiRevoke')
        expect(at(p,'#aiPairMsg')).to_contain_text('断开')
        m.reload()
        expect(at(m,'#aiRun')).to_contain_text('配对')
        print('Card handoff, bidirectional merge, reload, search, delete, cancellation and revoke pass',flush=True)
    except Exception:
        shot(p,'error')
        shot(m,'phone-error')
        print(errors,at(p,'#aiBody').inner_text()[:200] if at(p,'#aiBody').count() else p.locator('body').inner_text()[:150],flush=True)
        raise
    finally:
        p.close()
        m.close()
        for job in s.JOBS.values():
            job['stop'].set()

if __name__=='__main__':
    with sync_playwright() as pw:
        br=pw.chromium.launch(channel='msedge',headless=True)
        try:
            online(br)
            offline(br)
            assert not errors,errors
            print('AI CENTER OK')
        finally:
            br.close()
