"""Run after building the site and offline-phone.mjs, with scripts/dev.mjs running."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
shots = root / 'dist' / 'qa'
shots.mkdir(parents=True, exist_ok=True)
web = 'http://127.0.0.1:18222/app'
offline = (root / 'dist' / 'phone.html').as_uri()


def check(p, width, url):
    errors = []
    p.on('pageerror', lambda err: errors.append(str(err)[:180]))
    p.set_default_timeout(4000)
    p.goto(url)
    hub = p.locator('#shwann24')

    def el(css):
        return hub.locator(css).first

    def tab(name):
        el('[data-view="' + name + '"]').click()

    def find(text):
        box = el('#needle')
        box.fill(text)
        box.press('Enter')

    def fits():
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        assert el('#area').evaluate('a => a.hidden || a.scrollWidth <= a.clientWidth+1')

    if width >= 1000:
        el('#quickFind').click()
    else:
        p.locator('#findTools').click()
    expect(el('#needle')).to_be_focused()
    el('#needle').press('ArrowDown')
    expect(el('.hit.current')).to_have_attribute('data-run', '1')
    find('剪辑')
    p.locator('#studio').wait_for()
    p.locator('#homeTools').click()
    p.locator('#start').wait_for()
    # Reordering images must preserve the caption, layout and per-photo duration.
    for mode in ('story','collage'):
        p.locator('#quickStudio .tool-'+mode).click()
        p.locator('#deskBody input[type=file]').first.evaluate("""async input => {
          const files=new DataTransfer();
          for (const color of ['red','blue']) {
            const c=document.createElement('canvas'), ctx=c.getContext('2d');
            ctx.fillStyle=color;ctx.fillRect(0,0,300,150);
            const image=await new Promise(r=>c.toBlob(r));
            files.items.add(new File([image],color+'.png',{type:'image/png'}));
          }
          input.files=files.files;input.dispatchEvent(new Event('change',{bubbles:true}))
        }""")
        numbers = p.locator('#deskBody input[type=number]').first
        caption = p.locator('#deskBody input[type=text]').first
        labels = p.locator('#deskBody .photo-order button')
        expect(labels).to_have_count(2)
        numbers.fill('3')
        if mode=='story':
            caption.fill('归途')
        else:
            p.locator('#deskBody select').first.select_option('row')
        labels.first.click()
        expect(p.locator('#deskBody .arrange-actions')).to_be_visible()
        labels.last.click()
        expect(p.locator('#deskBody .arrange-actions')).to_be_hidden()
        labels.last.click()
        labels.last.click()
        expect(labels).to_have_count(2)
        labels.first.click()
        p.locator('#deskBody .arrange-actions button').nth(1).click()
        expect(labels).to_have_count(2)
        tab('shelf')
        el('#import').wait_for()
        tab('media')
        expect(labels.first).to_be_visible()
        expect(numbers).to_have_value('3')
        if mode=='story':
            expect(caption).to_have_value('归途')
        else:
            expect(p.locator('#deskBody select').first).to_have_value('row')
            p.locator('#deskBody button').filter(has_text='生成拼图').click()
            expect(p.locator('#deskBody .output-box img')).to_be_visible()
        fits()
        p.locator('#homeTools').click()
        p.locator('#start').wait_for()
    tab('shelf')
    expect(el('#import')).to_be_visible()
    assert p.url.endswith('#books')
    fits()
    tab('saved')
    expect(el('[data-target="create"]')).to_be_visible()
    p.go_back()
    expect(el('#import')).to_be_visible()
    assert p.url.endswith('#books')
    p.reload()
    el('[data-read]').click()
    excerpt = el('#article p').evaluate("""node => {
      const r=document.createRange(), s=window.getSelection();
      r.selectNodeContents(node);s.removeAllRanges();s.addRange(r);
      node.dispatchEvent(new Event('pointerup', {bubbles:true}));
      return s.toString().trim().slice(0,54)
    }""")
    assert excerpt
    el('#quoteAction').click()
    expect(el('#line')).to_have_value(excerpt)
    assert el('#by').input_value()
    el('#card').evaluate("""c => {
      const ctx=c.getContext('2d'), draw=ctx.fillText.bind(ctx);
      c.rows=[];ctx.fillText=(...args)=>{c.rows.push(args[0]);draw(...args)}
    }""")
    el('#line').fill('今日的\n小确幸')
    assert el('#card').evaluate("c=>c.rows.includes('今日的')&&c.rows.includes('小确幸')")
    el('#earlier').click()
    expect(el('#line')).to_have_value(excerpt)
    el('#again').click()
    expect(el('#line')).to_have_value('今日的\n小确幸')
    el('[data-format="1:1"]').click()
    el('#earlier').click()
    expect(el('[data-format="4:5"]')).to_have_attribute('aria-pressed','true')
    el('#again').click()
    el('#art').evaluate("""async node => {
      const c=document.createElement('canvas'), files=new DataTransfer();
      c.getContext('2d').fillRect(0,0,300,150);
      const photo=await new Promise(r=>c.toBlob(r));
      files.items.add(new File([photo],'photo.png',{type:'image/png'}));
      node.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:files}))
    }""")
    expect(el('#undoPic')).to_be_visible()
    el('#earlier').click()
    expect(el('#undoPic')).to_be_hidden()
    el('#again').click()
    expect(el('#undoPic')).to_be_visible()
    expect(el('#export')).to_be_enabled()
    el('#art').press('Enter')
    expect(el('#largeCard')).to_be_visible()
    assert el('#largeCard').evaluate('c => c.width===c.height && c.width>0')
    with p.expect_download() as event:
        el('#savePNG').click()
    assert event.value.path().read_bytes()[:4] == b'\x89PNG'
    p.keyboard.press('Control+s')
    expect(el('#pinArt')).to_have_text('更新作品')
    fits()
    if width >= 1000:
        p.keyboard.press('Alt+4')
    else:
        tab('saved')
    expect(el('[data-work]')).to_be_visible()
    p.keyboard.press('Control+k')
    find('小确幸')
    expect(el('#line')).to_have_value('今日的\n小确幸')
    tab('me')
    el('#appearance').click()
    expect(hub).to_have_attribute('night','')
    el('#language').click()
    expect(el('#appearance')).to_have_text('Use light mode')
    fits()
    assert not errors, errors
    print(width, 'offline' if url == offline else 'web', 'passed')


with sync_playwright() as pw:
    b = pw.chromium.launch(channel='msedge', headless=True)
    for width, height, url in [(1366,850,web), (390,844,web), (320,680,offline), (768,1024,web)]:
        phone = width < 600
        agent = {'user_agent':pw.devices['Pixel 5']['user_agent']} if phone else {}
        p = b.new_page(viewport=dict(width=width,height=height), service_workers='block',
                       is_mobile=phone, has_touch=phone, offline=url==offline,
                       reduced_motion='reduce' if width==768 else 'no-preference', **agent)
        try:
            check(p, width, url)
        except Exception:
            p.screenshot(path=shots / 'interaction-failure.png')
            raise
        finally:
            p.close()
    b.close()
