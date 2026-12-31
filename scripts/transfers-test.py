"""Local task/gallery regression. Run with dev.mjs and prepared native assets.
All API/item requests are intercepted. No external URLs or real downloads.
"""
from pathlib import Path
import os
from zipfile import ZipFile
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
home = os.environ.get('SHWANN_TRANSFER_URL', 'http://127.0.0.1:18222/app')
native = Path(os.environ.get('SHWANN_TRANSFER_NATIVE', str(root/'native/common')))
shotdir = os.environ.get('SHWANN_TRANSFER_SHOTS')
sample = 'https://v.kuaishou.com/ExampleTest/'
other = 'https://v.douyin.com/AnotherTest/'
images = ['https://sns-img-qc.xhscdn.com/image'+str(i) for i in range(6)]
photo = (root/'client/icon192.png').read_bytes()
album = dict(title='公开分享图集 · 山河拾光，海边的黄昏和冬天的第一场雪 ' * 3, image_list=images, platform='快手')
errors = []

def shot(p, name):
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    if shotdir:
        p.screenshot(path=Path(shotdir)/(name+'.png'), animations='disabled')

def page(browser, width):
    p = browser.new_page(viewport=dict(width=width, height=844), is_mobile=width < 600,
                         has_touch=width < 600, service_workers='block', accept_downloads=True)
    p.set_default_timeout(5500)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.add_init_script("""window.changes={};
    window.addEventListener('shwann:transfers',e=>window.changes=e.detail);
    window.nativeSaves=[];
    Object.defineProperty(navigator,'canShare',{value:()=>false});""")
    p.route('https://**/*', lambda r:r.abort())
    p.route('https://sns-img-qc.xhscdn.com/*',lambda r:r.fulfill(body=photo,content_type='image/png'))
    p.route('**/api/access',lambda r:r.fulfill(json={'allowed':True,'locked':False,'paused':False}))
    p.route('**/api/parse',lambda r:r.fulfill(json=album))
    return p

def parse(p):
    p.locator('#share').fill('公开文案 '+sample)
    p.locator('#parse').click()
    expect(p.locator('#results .sxTile')).to_have_count(len(images))

def web(browser,width):
    p = page(browser,width)
    request_ids = []
    def media(route):
        i = route.request.post_data_json['index']
        request_ids.append(i)
        if i==1 and request_ids.count(1)==1:
            route.fulfill(status=503,json={'error':'network'})
        else:
            route.fulfill(body=photo,content_type='image/png')
    p.route('**/api/download',media)
    p.goto(home)
    parse(p)
    q=p.locator
    q('#results .sxTools').scroll_into_view_if_needed()
    shot(p,'gallery-'+str(width))
    q('.sxExpand').click()
    expect(q('.sxExpand')).to_have_attribute('aria-expanded','true')
    q('.sxExpand').click()
    q('.sxThumb').first.click()
    expect(q('#sxViewer')).to_be_visible()
    q('.sxViewNav button').last.click()
    expect(q('.sxStage')).to_have_class('sxStage sxPanning')
    q('.sxViewNav button').last.click()
    p.keyboard.press('ArrowRight')
    expect(q('.sxViewNav span')).to_have_text('2 / 6')
    box=q('.sxStage').bounding_box()
    x,y=box['x']+box['width']/2,box['y']+box['height']/2
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x-72,y,steps=4)
    p.mouse.up()
    expect(q('.sxViewNav span')).to_have_text('3 / 6')
    p.keyboard.press('ArrowLeft')
    q('.sxViewer .sxActions button').first.click()
    p.keyboard.press('Escape')
    expect(q('.sxThumb').first).to_be_focused()
    expect(q('.sxTick input').nth(1)).to_be_checked()
    q('.sxTick input').first.click()
    q('.sxBatch').click()
    expect(q('.sxTask small')).to_have_count(2)
    expect(q('.sxTask small').first).to_have_text('待保存')
    expect(q('.sxTask .sxError')).to_have_count(1)
    updates=p.evaluate('window.changes')
    assert (updates['active'],updates['failed'],updates['ready'])==(0,1,1)
    assert request_ids==[0,1]
    shot(p,'failed-'+str(width))
    q('[data-sx-focus="retry"]').click()
    expect(q('.sxTask small')).to_have_text(['待保存','待保存'])
    updates=p.evaluate('window.changes')
    assert (updates['active'],updates['failed'],updates['ready'])==(0,0,2)
    assert request_ids==[0,1,1]
    with p.expect_download() as received:
        q('.sxPanel .sxActions button.primary').click()
    with ZipFile(received.value.path()) as bundle:
        assert len(bundle.namelist())==2 and bundle.testzip() is None
        assert all(bundle.read(name)==photo for name in bundle.namelist())
    q('.sxPanel [data-sx-focus="close"]').click()
    q('#language').click()
    expect(q('.sxBatch')).to_have_text('Save selected (2)')
    q('#language').click()
    q('.sxTools button').click()
    expect(q('.sxTick input:checked')).to_have_count(6)
    q('.sxTools button').click()
    expect(q('.sxTick input:checked')).to_have_count(0)
    q('.sxCollect').click()
    expect(q('.sxCollect')).to_have_text('查看收藏')
    q('.sxTick input').nth(2).click()
    q('.sxTick input').nth(3).click()
    q('.sxBatch').click()
    expect(q('.sxTask small')).to_have_text(['已提交系统','已提交系统','待保存','待保存'])
    q('.sxKeep').click()
    expect(q('.sxTask small')).to_have_text(['已提交系统','已提交系统','已放入收藏','已放入收藏'])
    assert p.evaluate('changes.ready')==0
    saved=p.evaluate('async()=> (await ShwannCollect.recent()).map(x=>[x.url,x.size||0])')
    assert sorted(saved)==[[sample,0],[sample,len(photo)]],saved
    q('.sxPanel [data-sx-focus="close"]').click()
    p.close()
    print(width, 'preview, swipe, zoom, multi-selection, language, retry only failed, ZIP contents, collect original and deduplicate files OK')

def continuous(browser):
    p=page(browser,390)
    p.add_init_script("""
       Object.defineProperty(navigator,'userAgentData',{value:{platform:'Android'}});
       const original=window.fetch.bind(window);
       window.fetch=(url,init)=>{
         if(url!=='/api/download')return original(url,init);
         return new Promise((ok,bad)=>{
           window.fetchState='waiting';document.body.dataset.transferTest='waiting';
           window.finishTransfer=()=>{window.fetchState='received';ok(new Response(new Uint8Array([1,2,3]),{headers:{'Content-Type':'image/png'}}))};
           init.signal.addEventListener('abort',()=>{window.fetchState='aborted';bad(Error('cancelled'))})
         });
       }""")
    p.goto(home)
    parse(p)
    q=p.locator
    q('.sxDownload').first.click()
    expect(q('body')).to_have_attribute('data-transfer-test','waiting')
    q('#share').fill(other)
    expect(q('.sxTile')).to_have_count(6)
    q('#parse').click()
    expect(q('#shareInfo')).to_contain_text('完成')
    q('#clear').click()
    expect(q('.sxTile')).to_have_count(0)
    assert p.evaluate('window.fetchState')=='waiting'
    p.evaluate('finishTransfer()')
    expect(q('#sxActivity')).to_contain_text('待保存')
    assert p.evaluate('changes.ready')==1
    q('#sxActivity').click()
    q('.sxTask>button').first.click()
    with p.expect_download() as received:
        q('#detail .primary').click()
    assert received.value.path().read_bytes()==bytes([1,2,3])
    assert p.evaluate('changes.ready')==0
    p.close()
    print('second paste, second parse, clearing results and returning to the phone download OK')

def native_bridge(browser,android):
    p=page(browser,390 if android else 1280)
    p.add_init_script("""
      window.Mobile={enqueueDownload:(url,name)=>String(nativeSaves.push({url,name})),downloadUpdates:()=>JSON.stringify({'1':'saved','2':'failed'})};
    """ if android else """
      window.webkit={messageHandlers:{shwann:{postMessage:async r=>{
        if(r.action==='download'){nativeSaves.push(r);return nativeSaves.length>1?'cancelled':'saved'}
        if(r.action==='file')return null;
        return ''
      }}}};
    """)
    p.goto((native/'index.html').as_uri())
    p.evaluate('a=>{const f=bindShareForm({parse:async()=>a});f.paint()}',album)
    parse(p)
    q=p.locator
    q('.sxTick input').first.click()
    q('.sxTick input').nth(1).click()
    q('.sxBatch').click()
    expect(q('.sxTask small').first).to_have_text('已保存')
    if android:
        expect(q('.sxTask .sxError')).to_have_count(1)
    else:
        expect(q('.sxTask small').last).to_have_text('已取消')
    assert p.evaluate('nativeSaves.map(x=>x.url)')==images[:2]
    assert p.evaluate('changes.failed')==int(android)
    assert p.evaluate('changes.active')==0
    p.close()
    print('Android' if android else 'macOS','simulated save bridge states OK')

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='msedge',headless=True)
        for width in (320,390,1280):
            web(b,width)
        continuous(b)
        for android in (True,False):
            native_bridge(b,android)
        b.close()
    assert not errors,errors
