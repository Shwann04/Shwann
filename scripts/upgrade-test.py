"""Run against scripts/dev.mjs. Uses synthetic data in a temporary browser profile."""
import json
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:18222/app'
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge', headless=True)
    for width in (390, 1280):
        page = browser.new_page(viewport={'width': width, 'height': 855}, service_workers='block',
                                has_touch=width < 600, is_mobile=width < 600)
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(BASE)
        host = page.locator('#shwann24')
        def el(s):
            return host.locator(s).first

        def tab(name):
            el('[data-view="'+name+'"]').click()
            page.wait_for_timeout(200)

        def merge(mark):
            book = dict(key='same-book', name='Moon', author='A', marks=[mark],
                        chapters=[dict(title='One', body='Text'), dict(title='Two', body='Second')],
                        pos=mark)
            data = json.dumps(dict(shwann=24, books=[book], works=[])).encode()
            el('#json').set_input_files(dict(name='example.json', mimeType='application/json', buffer=data))
            page.wait_for_timeout(350)

        page.locator('#openInvite').wait_for()
        assert not page.locator('#join').is_visible()
        page.locator('#openInvite').click()
        assert page.locator('#join').is_visible()
        page.locator('#openInvite').click()
        # Seed an old workspace without a revision, with an existing draft.
        page.evaluate("""async()=>new Promise((ok,fail)=>{
          let r=indexedDB.open('ShwannWorkspace24',1);
          r.onupgradeneeded=()=>r.result.createObjectStore('workspaces');
          r.onsuccess=()=>{let d=r.result,t=d.transaction('workspaces','readwrite');
          t.objectStore('workspaces').put({books:[],works:[],draft:{line:'Old draft',by:'old',tone:2}},'local');
          t.oncomplete=()=>{d.close();ok()};t.onabort=fail}
        })""")
        page.goto(BASE+'#create')
        assert el('#line').input_value() == 'Old draft'
        el('#line').fill('My first card')
        for ratio, dims in [('1:1',[1080,1080]),('9:16',[900,1600]),('16:9',[1600,900]),('4:5',[900,1125])]:
            el('[data-format="'+ratio+'"]').click()
            assert el('#card').evaluate('e=>[e.width,e.height]') == dims
        el('#pinArt').click()
        page.wait_for_timeout(350)
        el('#clearDraft').click()
        el('#line').fill('In progress')
        page.wait_for_timeout(820)
        page.reload()
        assert el('#line').input_value() == 'In progress'
        tab('saved')
        el('[data-work]').click()
        page.wait_for_timeout(500)
        page.reload()
        el('#drafts').click()
        el('[data-draft]').click()
        assert el('#line').input_value() == 'In progress'
        tab('me')
        merge(0)
        merge(1)
        merge(1)
        tab('saved')
        assert host.locator('[data-bookmark]').count() == 2
        el('#findSaved').fill('Moon')
        assert not el('[data-work]').is_visible()
        el('#findSaved').fill('')
        el('[data-remove]').click()
        el('#deleteCard').click()
        page.wait_for_timeout(280)
        assert host.locator('[data-work]').count() == 0
        el('#trash').click()
        el('[data-revive]').click()
        el('[data-work]').wait_for()
        el('[data-bookmark]').click()
        el('#leading').click()
        page.keyboard.press('ArrowRight')
        assert 'Second' in el('#article').inner_text()
        el('#back').click()
        page.wait_for_timeout(300)
        tab('create')
        page.evaluate("""()=>{
          const ui=document.querySelector('#shwann24').shadowRoot;
          window.testMessages=[];window.blockWrites=true;window.writes=[];
          new MutationObserver(()=>testMessages.push(ui.getElementById('toast').textContent))
            .observe(ui.getElementById('toast'),{childList:true});
          const put=IDBObjectStore.prototype.put;
          IDBObjectStore.prototype.put=function(...args){
            if(this.name==='workspaces'){
              writes.push(Object.hasOwn(args[0],'books'));
              if(blockWrites)throw new DOMException('Simulated full storage','QuotaExceededError')
            }
            return put.apply(this,args)
          }
        }""")
        el('#line').fill('Retry example')
        el('#pinArt').click()
        el('#retrySave').wait_for()
        assert not any('已保存' in s for s in page.evaluate('testMessages'))
        page.evaluate('window.blockWrites=false')
        el('#retrySave').click()
        page.wait_for_timeout(500)
        page.evaluate('window.writes=[]')
        el('#line').fill('Edits only')
        page.wait_for_timeout(800)
        assert page.evaluate('writes') == [False]
        page.reload()
        assert el('#line').input_value() == 'Edits only'
        tab('saved')
        assert 'Retry example' in el('[data-work]').inner_text()
        assert host.locator('[data-bookmark]').count() == 2
        assert not errors, errors
        print(width, 'upgrade, draft recovery, ratios, merge, search, trash, reading, quota, retry and light writes passed')
        page.close()
    browser.close()
