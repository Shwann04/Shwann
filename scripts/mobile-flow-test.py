"""Touch flows against dev.mjs. Responses, clipboard and device power state stay local."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
out = root/'dist'/'qa'
out.mkdir(parents=True,exist_ok=True)
origin = 'http://127.0.0.1:18222/app'
sample = 'https://v.douyin.com/ExampleTest/'
other = 'https://v.kuaishou.com/ExampleTest/'
red = 'https://www.xiaohongshu.com/discovery/item/1234567890'


def check(browser, width, height):
    phone = width < 720
    p = browser.new_page(viewport=dict(width=width,height=height),has_touch=phone,
                         is_mobile=phone,service_workers='block')
    p.set_default_timeout(4400)
    issues, calls = [], []
    p.on('pageerror',lambda e:issues.append(str(e)[:165]))
    p.add_init_script("""window.localReads=0;
       Object.defineProperty(navigator,'clipboard',{value:{readText:async()=>{
        localReads++;if(!window.payload)throw Error('denied');return window.payload
       }}})""")
    state = dict(locked=True, allowed=False, paused=False)
    p.route('https://api.github.com/**',lambda r:r.fulfill(json={'tag_name':'v2.4.7'}))
    p.route('**/api/access',lambda r:r.fulfill(json=state))
    def unlock(route):
        state['allowed']=True
        route.fulfill(json={'ok':True})
    def parse(route):
        url=route.request.post_data_json['url']
        calls.append(url)
        if url==other and calls.count(other)==1:
            route.fulfill(status=503,json={'error':'network'})
        else:
            route.fulfill(json=dict(title='本地样例 '+str(len(calls)),platform='demo'))
    p.route('**/api/invite',unlock)
    p.route('**/api/parse',parse)
    def el(css):
        return p.locator(css).first
    def click(css):
        if phone:el(css).tap()
        else:el(css).click()
    def shot(label):
        p.wait_for_timeout(150)
        p.screenshot(path=out/f'phone-{label}-{width}.png',animations='disabled')
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),label
    try:
        p.goto(origin)
        el('#openInvite').wait_for()
        assert p.evaluate('localReads')==0
        shot('home')
        if not phone:
            expect(el('#quickPaste')).to_be_hidden()
            click('#openInvite')
        else:
            p.evaluate('link=>window.payload=link',sample)
            click('#quickPaste')
            expect(el('#share')).to_have_value(sample)
            expect(el('#shareInfo')).to_contain_text('1 条')
            assert not calls
            shot('ready')
            click('#parse')
            el('#inviteCode').wait_for()
            assert not calls
        el('#inviteCode').fill('local-qa-only')
        click('#unlock')
        expect(el('#accessLine')).to_have_attribute('data-mode','member')
        if not phone:el('#share').fill(sample)
        expect(el('#share')).to_have_value(sample)
        if 405<width<720:click('#theme')
        p.evaluate('link=>window.payload=link',other+'\n'+red+'\n'+sample)
        click('#paste')
        expect(el('#shareInfo')).to_contain_text('3 条')
        click('#paste')
        expect(el('#shareInfo')).to_contain_text('已经')
        click('#parse')
        expect(p.locator('#results>.card')).to_have_count(3)
        assert calls==[sample,other,red],calls
        shot('batch')
        click('[data-t=retryLink]')
        expect(p.locator('#results>article')).to_have_count(3)
        assert calls==[sample,other,red,other]
        assert el('#results>article:nth-child(2) b').inner_text()=='本地样例 4'
        click('#clear')
        expect(el('#share')).to_have_value('')
        expect(el('#results>.card')).to_have_count(0)
        p.evaluate('window.payload=null')
        click('#quickPaste' if phone else '#paste')
        expect(el('#share')).to_be_focused()
        expect(el('#shareInfo')).to_contain_text('长按')
        el('#share').fill('\n'.join(sample+str(i) for i in range(11)))
        expect(el('#shareInfo')).to_contain_text('10 条')
        click('#parse')
        assert len(calls)==4
        el('#share').fill(sample)
        # Delayed authorization followed by a second submit and stop must never start a parse.
        p.evaluate("""() => {
          window.realCheck=window.allowCloud;
          window.checks=0;
          window.allowCloud=()=>new Promise(r=>{window.checks++;window.resolveGate=r});
          const f=document.querySelector('#links');
          f.requestSubmit();f.requestSubmit()
        }""")
        assert p.evaluate("window.checks")==1
        click('#stopBatch')
        p.evaluate('window.resolveGate(true);window.allowCloud=window.realCheck')
        expect(el('#shareInfo')).to_contain_text('已停止')
        assert len(calls)==4
        # Delayed transport must never bring cleared results back.
        p.evaluate("""() => {
          const old=window.fetch;
          window.fetch=(url,...rest)=>url==='/api/parse'?new Promise(resolve=>{
             document.body.dataset.delayed='yes';window.late=()=>resolve(Response.json({title:'stale'}))
          }):old(url,...rest);
        }""")
        click('#parse')
        expect(el('body')).to_have_attribute('data-delayed','yes')
        click('#stopBatch')
        click('#clear')
        p.evaluate('window.late()')
        expect(el('#results>.card')).to_have_count(0)
        click('#language')
        expect(el('#language')).to_have_text('中')
        shot('english')
        assert not issues,issues
        print(width,'paste, local recognition, invite, retry, reset, race, English OK',flush=True)
    except Exception:
        print(issues,calls)
        p.screenshot(path=out/'phone-failure.png')
        raise
    finally:
        p.close()


def local_variants(browser):
    for kind in ('offline','android','mac'):
        page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,
                              offline=kind=='offline',service_workers='block')
        issues=[]
        page.on('pageerror',lambda err:issues.append(str(err)[:160]))
        page.set_default_timeout(5000)
        page.route('https://api.github.com/**',lambda r:r.fulfill(json={'tag_name':'v2.4.7'}))
        if kind=='android':
            page.add_init_script('window.Mobile={};')
        if kind=='mac':
            page.add_init_script("""window.disk={index:'[]'};window.webkit={messageHandlers:{shwann:{
                  postMessage:async ({action,key,value})=>{
                    if(action!=='file')throw Error('unexpected action');
                    if(value!==undefined)disk[key]=value;
                    return disk[key]||''
                  }
             }}};""")
        path=root/('dist/phone.html' if kind=='offline' else
                   'native/common/index.html' if kind=='android' else 'native/mac-common/index.html')
        page.goto(path.resolve().as_uri())
        page.locator('.startNow button').first.wait_for()
        if kind=='offline':
            expect(page.locator('#quickPaste')).to_have_count(0)
            expect(page.locator('#offlineIntro')).to_be_visible()
        else:
            expect(page.locator('#quickPaste')).to_be_visible()
            page.evaluate("""text=>Object.defineProperty(navigator,'clipboard',{value:{readText:async()=>text}})&&null""",sample)
            page.locator('#quickPaste').tap()
            expect(page.locator('#shareInfo')).to_contain_text('1 条')
        page.evaluate('window.scrollTo(0,0)')
        page.wait_for_timeout(280)
        page.screenshot(path=out/f'phone-{kind}.png',animations='disabled')
        page.locator('#files').set_input_files(root/'client'/'icon192.png')
        page.locator('.mediaItem').first.tap()
        page.locator('.editMedia').tap()
        expect(page.locator('#preview')).to_be_visible()
        expect(page.locator('#meta')).to_contain_text('192 × 192')
        if kind=='mac':
            assert page.evaluate('JSON.parse(window.disk.index).length===1')
        assert not issues,issues
        print(kind,'home and storage adapter, import to editor OK',flush=True)
        page.close()


def touch_save(browser,platform):
    phone=platform!='Windows'
    p=browser.new_page(viewport={'width':390 if phone else 1280,'height':850},
                       is_mobile=phone,has_touch=True,service_workers='block',accept_downloads=True)
    p.set_default_timeout(6000)
    try:
        p.add_init_script("""Object.defineProperty(navigator,'userAgentData',{value:{platform:'%s'}});
        Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (%s)'});
        Object.defineProperty(navigator,'canShare',{value:()=>true});
        Object.defineProperty(navigator,'share',{value:async({files})=>{window.sharedSize=files[0].size}});"""%(platform,platform))
        p.route('https://**/*',lambda r:r.abort())
        p.route('**/api/access',lambda r:r.fulfill(json={'allowed':True,'locked':False,'paused':False}))
        p.route('**/api/parse',lambda r:r.fulfill(json={'title':'Cover','image_list':['https://sns-img-qc.xhscdn.com/photo']}))
        data=(root/'client/icon192.png').read_bytes()
        p.route('**/api/download',lambda r:r.fulfill(body=data,content_type='image/png'))
        p.goto(origin)
        p.locator('#share').fill(red)
        p.locator('#parse').click()
        img=p.locator('#results .pictures button').first
        img.wait_for()
        with p.expect_download() as dl:
            img.click()
            if phone:
                p.locator('#detail .primary').click()
                assert p.evaluate('window.sharedSize')==len(data)
                p.locator('#directSave').click()
        assert dl.value.path().read_bytes()==data
        if not phone:assert not p.locator('#detail').is_visible()
        print(platform,'touch save and exact download contents OK',flush=True)
    finally:p.close()


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge',headless=True)
    for w,h in [(375,812),(320,660),(430,900),(1280,850)]:
        check(browser,w,h)
    local_variants(browser)
    for platform in ['Windows','iPhone','Android','OpenHarmony']:
        touch_save(browser,platform)
    browser.close()
