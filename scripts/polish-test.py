"""Run with dev.mjs, after build.mjs and offline-phone.mjs. No real accounts."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
shots = root / 'dist' / 'qa'
shots.mkdir(parents=True, exist_ok=True)


def walkthrough(browser, width, height, url):
    phone = width < 600
    p = browser.new_page(viewport=dict(width=width, height=height), has_touch=phone,
                         is_mobile=phone, service_workers='block', offline=url.startswith('file:'))
    p.set_default_timeout(4200)
    if phone:
        # Chromium keeps the host Windows platform when only the viewport/touch flags change.
        p.add_init_script("""Object.defineProperty(navigator, 'userAgentData',
                             {value: {platform: 'Android', mobile: true}});""")
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)[:135]))
    p.route('https://api.github.com/**', lambda r: r.fulfill(json={'tag_name':'v2.4.6'}))
    p.goto(url + '#books')
    hub = p.locator('#shwann24')

    def el(css):
        return hub.locator(css).first

    def tab(name):
        el('[data-view="' + name + '"]').click()

    def capture(label):
        p.wait_for_timeout(160)
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        assert el('#area').evaluate('e=>e.scrollWidth <= e.clientWidth + 1')
        p.screenshot(path=shots / f'polish-{label}-{width}.png', animations='disabled')

    try:
        el('[data-filter="done"]').click()
        el('#resetShelf').click()
        el('[data-list]').click()
        el('#onlyMarks').click()
        expect(el('.tocEmpty')).to_be_visible()
        el('#locate').click()
        el('#chapterQuery').fill('雨季')
        expect(el('[data-jump="1"] small')).to_contain_text('雨季')
        capture('contents')
        el('#chapterQuery').press('Enter')
        expect(el('#article mark')).to_have_text('雨季')
        el('#quickMark').click()
        el('#toc').click()
        el('#onlyMarks').click()
        expect(hub.locator('[data-jump]')).to_have_count(1)
        el('#back').click()
        tab('create')
        el('#line').fill('第一束光')
        el('#pinArt').click()
        expect(el('#pinArt')).to_have_text('更新作品')
        el('#line').fill('穿过林间的光')
        el('[data-color="1"]').click()
        tab('shelf')
        tab('create')
        el('#earlier').click()
        expect(el('[data-color="0"]')).to_have_attribute('aria-pressed', 'true')
        el('#again').click()
        el('#copyCard').click()
        expect(el('#copyCard')).to_be_hidden()
        tab('saved')
        expect(hub.locator('[data-work]')).to_have_count(2)
        expect(el('[data-work] canvas')).to_have_js_property('height', 180)
        capture('saved')
        el('[data-show="marks"]').click()
        expect(el('[data-work]')).to_be_hidden()
        expect(el('[data-bookmark]')).to_be_visible()
        el('#findSaved').fill('不存在')
        el('#resetSaved').click()
        expect(el('[data-work]')).to_be_visible()
        tab('me')
        el('[data-stat="cards"]').click()
        expect(el('[data-show="cards"]')).to_have_attribute('aria-pressed','true')
        expect(el('[data-bookmark]')).to_be_hidden()
        tab('me')
        if phone:
            p.evaluate("""() => {
              Object.defineProperty(navigator,'canShare',{value:()=>true});
              Object.defineProperty(navigator,'share',{value:async()=>{throw new DOMException('cancelled','AbortError')}});
            }""")
            el('#backup').click()
            expect(el('#exportStatus')).to_contain_text('已取消')
            expect(el('#backupDate')).to_contain_text('尚未导出')
        else:
            with p.expect_download() as received:
                el('#backup').click()
            import json
            data = json.loads(received.value.path().read_text('utf8'))
            assert len(data['works']) == 2 and 'trash' not in data
            expect(el('#backupDate')).to_contain_text('上次发起导出')
            expect(el('#exportStatus')).to_contain_text('请确认已保存')
        if not url.startswith('file:'):
            p.route('**/sw.js', lambda r: r.fulfill(status=503))
            p.evaluate("window.dispatchEvent(new Event('online'))")
            expect(el('#updateState')).to_contain_text('未能连接')
            p.unroute('**/sw.js')
            el('#checkUpdate').click()
            expect(el('#updateState')).to_contain_text('已是最新')
        capture('profile')
        el('#appearance').click()
        el('#language').click()
        expect(el('#appearance')).to_have_text('Use light mode')
        tab('saved')
        capture('dark')
        p.reload()
        expect(hub.locator('[data-work]')).to_have_count(2)
        assert not errors,errors
        print(width,'reader, history, copies, saved filters, backup cancellation, settings OK', flush=True)
    except Exception:
        p.screenshot(path=shots / 'polish-failure.png')
        print(errors)
        raise
    finally:
        p.close()


with sync_playwright() as pw:
    engine = pw.chromium.launch(channel='msedge', headless=True)
    for w, h in [(375,812),(1280,850),(320,680)]:
        target = (root/'dist'/'phone.html').as_uri() if w == 320 else 'http://127.0.0.1:18222/app'
        walkthrough(engine, w, h, target)
    engine.close()
