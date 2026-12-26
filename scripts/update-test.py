"""Exercise version checks without contacting external services."""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge', headless=True)
    for w in (390, 1280):
        p = browser.new_page(viewport={'width': w,'height': 840}, service_workers='block')
        p.set_default_timeout(5000)
        p.goto('http://127.0.0.1:18222/app#me')
        btn = p.locator('#shwann24 #checkUpdate')
        btn.click()
        expect(p.locator('#shwann24 #toast')).to_contain_text('已是最新版本')
        p.route('**/sw.js',lambda r:r.fulfill(body="const releaseVersion='2.4.3';"))
        p.evaluate('window.dispatchEvent(new Event("online"))')
        expect(btn).to_have_text('更新至 2.4.3')
        btn.click()
        expect(p.locator('#shwann24 #applyUpdate')).to_be_visible()
        p.keyboard.press('Escape')
        expect(btn).to_be_visible()
        p.close()
        print(w, 'version check + online + cancel OK')
    browser.close()
