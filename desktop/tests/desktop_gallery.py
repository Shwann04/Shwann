"""Isolated Shwann desktop gallery regression. No public network or user database."""
import os
from pathlib import Path
import secrets
import subprocess
import tempfile
import threading
from urllib.parse import parse_qs, urlparse
import zipfile

from playwright.sync_api import expect, sync_playwright

repo = Path(__file__).resolve().parents[2]
root = Path(os.environ.get("SHWANN_WINDOWS_STAGE", repo / "desktop")).resolve()
server = """
import os, sys, threading
sys.path.insert(0,'app')
import server
server.init_db(initial_admin_password=os.environ.pop('SW_GALLERY_PASS'))
server.studio.start()
web=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
print(web.server_port,flush=True)
threading.Thread(target=web.serve_forever,daemon=True).start()
sys.stdin.readline()
web.shutdown()
server.studio.shutdown()
"""
original = "https://v.kuaishou.com/example/"
again = "https://v.douyin.com/other/"
third = "https://v.kuaishou.com/next/"
title = "影像测试 · 蓝色灯塔与海岸边的落日 / 光影旅行记录"
png = (repo / "client/icon192.png").read_bytes()


def inspect(browser, url, password):
    ctx = browser.new_context(viewport={"width": 1366, "height": 860}, accept_downloads=True)
    errors, calls, files = [], [], []
    requests, captured, held = [], [], []
    ctx.route("https://**/*", lambda r: r.abort())
    headers = {"Origin": url, "Sec-Fetch-Site": "same-origin"}
    login = ctx.request.post(url + "/api/login", data={"name": "管理员", "password": password}, headers=headers)
    assert login.ok, login.status
    album_id = ctx.request.post(url + "/api/albums", data={"name": "日落", "visibility":"private"},
                                headers=headers).json()["id"]
    upload = ctx.request.post(url + "/api/albums/upload", headers=headers, multipart={
        "album_id": str(album_id), "file": {"name":"海边.png","mimeType":"image/png","buffer":png}})
    assert upload.ok and upload.json()["saved"] == 1
    page = ctx.new_page()
    page.set_default_timeout(7000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("download", lambda d: captured.append(d.suggested_filename))

    def parse(route):
        link = route.request.post_data_json["text"]
        calls.append(link)
        if link == again and calls.count(again) == 1:
            route.fulfill(status=503, json={"message": "临时不可用"})
        else:
            route.fulfill(json={"data": {"title": title, "platform": "快手", "author": "测试",
                             "image_list": ["https://example.org/" + str(i) for i in range(1, 7)]}})

    def media(route):
        i = int(parse_qs(urlparse(route.request.url).query)["url"][0].split("/")[-1])
        if route.request.resource_type == "fetch":
            files.append(i)
            if i == 4 and files.count(4) == 1:
                held.append(route)
                return
            if i == 2 and files.count(2) == 1:
                route.fulfill(status=503, json={"message": "test"})
                return
        route.fulfill(content_type="image/png", body=png)

    page.route("**/api/parse", parse)
    page.route("**/api/file?*", media)
    def album(route):
        requests.append(route.request.post_data_json["items"])
        route.fulfill(json={"saved": len(requests[-1])})
    page.route("**/api/albums/import", album)
    page.goto(url)
    loc = page.locator
    loc("#hero-url").wait_for()
    assert page.evaluate("!!window.ShwannCollect?.add"), "Refresh shared UI first"
    loc("#hero-url").fill(original + " " + again + " " + original)
    loc("#hero-form .primary").click()
    loc(".post-failed").wait_for()
    assert calls == [original, again]
    assert loc(".desk-images .desk-open").count() == 6
    loc(".post-failed .primary").click()
    expect(loc(".post-failed")).to_have_count(0)
    assert calls == [original, again, again]
    card = loc(".share-card").first
    expect(card.locator("a.sub").first).to_have_attribute("href", original)
    card.locator(".collect-post").click()
    expect(card.locator(".collect-post")).to_have_text("已加入万物收藏")
    assert page.evaluate("async()=> (await ShwannCollect.recent())[0].url") == original
    card.locator(".collect-post").click()
    expect(card.locator(".collect-post")).to_have_text("已在万物收藏")
    card.locator(".desk-open").first.click()
    page.keyboard.press("ArrowRight")
    expect(loc(".desk-caption")).to_contain_text("2 / 6")
    loc(".desk-light button[aria-pressed]").click()
    page.keyboard.press("Escape")
    expect(card.locator(".desk-open").first).to_be_focused()
    checks = card.locator("input[type=checkbox]")
    expect(checks.nth(1)).to_be_checked()
    checks.nth(0).check()
    checks.nth(2).check()
    expect(card.locator(".desk-select .primary")).to_contain_text("ZIP")
    card.locator(".file-actions select+button").click()
    expect(card.locator(".file-actions select+button")).to_contain_text("3")
    assert [item["url"] for item in requests[0]] == ["https://example.org/" + str(i) for i in (1, 2, 3)]
    page.click("#lang-en")
    expect(card.locator(".desk-select .primary")).to_have_text("Download ZIP")
    page.click("#lang-zh")
    expect(card.locator(".desk-select .primary")).to_have_text("下载所选 ZIP")
    if os.getenv("SW_GALLERY_SCREEN"):
        page.screenshot(path=os.environ["SW_GALLERY_SCREEN"])
    with page.expect_download() as download:
        card.locator(".desk-select .primary").click()
    group = loc(".desk-download").first
    expect(group).to_contain_text("#2")
    archive = download.value
    assert archive.suggested_filename.endswith(".zip")
    with zipfile.ZipFile(archive.path()) as pack:
        assert pack.namelist() == ["01.png", "03.png"]
        assert all(pack.read(k) == png for k in pack.namelist())
    loc("#link-text").fill(third)
    loc("#go").click()
    expect(loc(".share-card")).to_have_count(1)
    with page.expect_download() as retry:
        group.locator("[data-retry]").click()
    assert retry.value.path().read_bytes() == png
    assert retry.value.suggested_filename.endswith("02.png")
    assert files == [1, 2, 3, 2], files
    expect(group).to_contain_text("3 / 3")
    # A new parse must not kill the in-flight fetch. Explicit cancellation
    # should leave the original gallery retriable, including after navigation.
    card.locator("input[type=checkbox]").nth(3).check()
    with page.expect_request(lambda r: "/api/file?" in r.url and r.resource_type == "fetch"):
        card.locator(".desk-select .primary").click()
    loc("#link-text").fill(again)
    loc("#go").click()
    expect(card.locator("a.sub").first).to_have_attribute("href", again)
    expect(group).to_contain_text("下载中")
    group.locator(".sub").first.click()
    expect(group).to_contain_text("已取消")
    assert len(held) == 1 and len(captured) == 2
    held.pop().abort()
    with page.expect_download() as resumed:
        group.locator("[data-retry]").click()
    assert resumed.value.suggested_filename.endswith("04.png")
    assert files == [1, 2, 3, 2, 4, 4]
    page.keyboard.press("Control+k")
    loc("#look").fill("蓝色灯塔")
    loc("#find-collection").click()
    expect(loc("#swCollect .scSearch input")).to_have_value("蓝色灯塔")
    expect(loc("#swCollect .scGrid")).to_contain_text("光影旅行记录")
    page.keyboard.press("Escape")
    loc("#rail [data-go=library]").first.click()
    loc("#assets [data-asset]").first.click()
    loc("#tag-edit").fill("风景，测试")
    loc("#note-edit").fill("这是一段中文备注")
    loc("#collect-asset").click()
    expect(loc("#collect-asset")).to_have_text("已加入万物收藏")
    saved = page.evaluate("async()=> (await ShwannCollect.recent()).find(x=>x.kind==='image')")
    assert saved["size"] == len(png) and saved["note"] == "这是一段中文备注"
    assert saved["tags"] == ["风景", "测试"]
    page.keyboard.press("Escape")
    loc("#rail [data-go=link]").first.click()
    page.set_viewport_size({"width": 390, "height": 844})
    loc(".desk-images .desk-open").first.click()
    assert loc(".desk-light").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    page.keyboard.press("Escape")
    assert not errors, errors
    print("Windows gallery, ZIP, cancellation, retries, original post, dedup, album upload, "
          "Ctrl+K collection search, asset, locale, narrow preview OK")
    ctx.close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        password = secrets.token_hex(14)
        env = dict(os.environ, WANWAN_DATA_DIR=temp, SW_GALLERY_PASS=password)
        proc = subprocess.Popen([str(root / "runtime/python.exe"), "-B", "-X", "utf8", "-c", server],
                                cwd=root, env=env, stdout=subprocess.PIPE, stdin=subprocess.PIPE)
        try:
            url = "http://127.0.0.1:" + str(int(proc.stdout.readline()))
            threading.Thread(target=proc.stdout.read, daemon=True).start()
            with sync_playwright() as pw:
                browser = pw.chromium.launch(channel="msedge", headless=True)
                try:
                    inspect(browser, url, password)
                finally:
                    browser.close()
        finally:
            proc.stdin.close()
            proc.wait(timeout=12)
