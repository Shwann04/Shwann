"""Local Prompt Gallery QA. Run after build, native/prepare.py and offline-phone with dev.mjs."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import json,re

root=Path(__file__).resolve().parents[1]
out=root/'dist'/'qa'
out.mkdir(exist_ok=True,parents=True)
web='http://127.0.0.1:18222/app'
def exercise(b,kind,w,h):
    phone=w<700
    p=b.new_page(viewport={'width':w,'height':h},has_touch=phone,is_mobile=phone,offline=kind in ['native','file'],service_workers='block')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:150]))
    p.set_default_timeout(4800)
    p.route('https://api.github.com/**',lambda r:r.fulfill(json={'tag_name':'v2.4.3'}))
    p.add_init_script("""Object.defineProperty(navigator,'clipboard',{value:{readText:async()=>'自用的摄影提示词',writeText:async text=>window.written=text}})""")
    url=web
    if kind=='native':
        url=(root/'native/common/index.html').as_uri()
        p.add_init_script('window.Mobile={}')
    elif kind=='file':
        url=(root/'dist/phone.html').as_uri()
    host=p.locator('#shwann24')
    def item(css):return host.locator(css).first
    def shot(name):
        p.wait_for_timeout(220)
        p.screenshot(path=out/f'gal-{name}-{kind}-{w}.png',animations='disabled')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        for selector in ('#area','dialog[open]'):
            if item(selector).is_visible():
                assert item(selector).evaluate('e=>e.scrollWidth<=e.clientWidth+2'),(selector,name)
    def click(css):item(css).click()
    def tab(name):click('[data-view="'+name+'"]')
    def ids():return host.locator('[data-prompt]').evaluate_all('nodes=>nodes.map(n=>n.dataset.prompt)')
    try:
        p.goto(url+'#create')
        item('#line').fill('清晨微风')
        shot('entry')
        click('#openGallery')
        expect(host.locator('[data-prompt]')).to_have_count(12)
        shot('gallery')
        item('#pgFind').fill('青山 / 旅行')
        click('#browseGarden')
        shot('browse')
        expect(host.locator('.pgCategories a')).to_have_count(9)
        assert item('.pgJump a').evaluate('a=>new URL(a.href).searchParams.get("q")')=='青山 / 旅行'
        assert item('.pgCategories a').evaluate('a=>new URL(a.href).searchParams.get("cat")')=='人物写真'
        assert item('a.pgSource').get_attribute('href')=='https://prompt.qqsrc.com/gallery?seed=5622029109'
        click('#fromSource')
        expect(item('#pgText')).to_have_value('自用的摄影提示词')
        p.keyboard.press('Escape')
        item('#pgFind').fill('')
        assert item('.pgArt').evaluate("""async el=>{
          const i=new Image();i.src=getComputedStyle(el,'::after').backgroundImage.slice(5,-2);
          await i.decode();return i.naturalWidth>1000
        }""")
        click('[data-topic=art]')
        expect(host.locator('[data-prompt]')).to_have_count(4)
        click('[data-sub="0"]')
        expect(host.locator('[data-prompt]')).to_have_count(1)
        click('[data-topic=all]')
        item('#pgFind').fill('不存在的内容')
        click('#resetGallery')
        click('#pgShuffle')
        sequence=ids()
        click('[data-prompt=S002]')
        expect(item('#promptText')).to_have_value(re.compile('.*夜空.*'))
        shot('detail')
        click('#heartPrompt')
        expect(item('#heartPrompt')).to_have_attribute('aria-pressed','true')
        click('#copyPrompt')
        assert '白帆' in p.evaluate('window.written')
        p.keyboard.press('Escape')
        assert ids()==sequence
        click('#pgFav')
        assert ids()==['S002']
        click('#pgFav')
        item('#pgFind').fill('S002')
        assert ids()==['S002']
        click('[data-prompt=S002]')
        click('#makeCard')
        expect(item('#line')).to_have_value('清晨微风')
        expect(item('#drafts')).to_contain_text('1')
        p.wait_for_timeout(310)
        shot('card')
        click('#pinArt')
        expect(item('#pinArt')).to_have_text('更新作品')
        tab('saved')
        click('[data-show=prompts]')
        expect(item('[data-saved-prompt=S002]')).to_be_visible()
        click('#savedGallery')
        click('#addPrompt')
        item('#pgName').fill('海角风声')
        item('#pgText').fill('原创描述 <img src=x onerror=fail()> & 暮色青山')
        item('#pgTags').fill('风景 电影')
        click('#pgSubmit')
        expect(host.locator('[data-prompt]')).to_have_count(1)
        click('[data-heart]')
        expect(item('[data-heart]')).to_have_attribute('aria-pressed','true')
        p.reload()
        expect(host.locator('[data-prompt]')).to_have_count(13)
        click('#pgFav')
        expect(host.locator('[data-prompt]')).to_have_count(2)
        click('[data-topic=mine]')
        click('[data-prompt]')
        expect(item('#promptText')).to_have_value('原创描述 <img src=x onerror=fail()> & 暮色青山')
        assert not host.locator('#modal img').count()
        p.keyboard.press('Escape')
        if kind=='web':
            tab('me')
            with p.expect_download() as event:click('#backup')
            data=json.loads(event.value.path().read_text('utf8'))
            assert data['gallery']['items'][0]['title']=='海角风声'
            assert data['works'][0]['photo'].startswith('data:image/jpeg;base64,')
            assert len(data['gallery']['favorites'])==2
            item('#json').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
            p.wait_for_timeout(350)
            click('#appearance')
            click('#language')
            p.wait_for_timeout(320)
            tab('create');click('#openGallery')
            click('[data-topic=all]')
            click('#pgFav')
            expect(host.locator('[data-prompt]')).to_have_count(13)
            shot('night')
        assert not errors,errors
        print(kind,w,'gallery, sorting, tags, copy, favorites, card, add, backup, reload OK',flush=True)
    except Exception:
        print('errors',errors,flush=True)
        p.screenshot(path=out/'gal-error.png')
        raise
    finally:p.close()

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='msedge',headless=True)
    for kind,w,h in [('web',390,844),('web',1366,890),('native',360,760),('file',320,670)]:
        exercise(b,kind,w,h)
    b.close()
