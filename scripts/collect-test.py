"""Collection acceptance tests. Mock origin, no live links, persisted user data or dev server."""
from pathlib import Path
from base64 import b64encode
import json
import sys
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1] / 'client'
url = 'http://127.0.0.1:17471/'
fixture = '''<!doctype html><html lang="zh-CN" class="wb">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/mobile.css"><link rel="stylesheet" href="/workbench.css">
<link rel="stylesheet" href="/collect.css">
<body><button id="launch">收藏</button><script src="/pocket.js"></script>
<script src="/local-similarity.js"></script><script src="/collect.js"></script>
<script src="/mock.js"></script></body></html>'''
mock = '''
window.who='local';
window.ShwannCollectBridge={
 scope:()=>who,
 sources:async()=>[
  {id:'book-94',kind:'book',title:'出发前夜',note:'山海之间的航海日志',source:'日落时分',tags:['书签'],open:()=>window.visited=true},
  {id:'market',kind:'link',title:'<svg onload=alert(1)>',url:'javascript:alert(1)',thumbnail:'https://untrusted.invalid/image'},
  {id:'photo',kind:'image',title:'桌面一角',source:'素材库',blob:async()=>await mockPhoto(0).then(row=>row.blob)}
 ],
 canvas:async blob=>{window.toCanvas=blob.type;return true}
};
async function mockPhoto(n){
 const c=document.createElement('canvas');c.width=120+n;c.height=80;
 const ctx=c.getContext('2d');ctx.fillStyle='#6954d8';ctx.fillRect(0,0,c.width,c.height);
 ctx.fillStyle='#89aef2';ctx.fillRect(30,20,80,60);
 return {title:'旅行相册 '+n,source:'周末摄影',tags:['风景','旅行'],url:'https://example.org/one',
   blob:await new Promise(resolve=>c.toBlob(resolve))};
}
document.getElementById('launch').onclick=()=>ShwannCollect.open();
'''
def run(browser,width,height):
    mobile = width < 720
    page = browser.new_page(viewport={'width':width,'height':height},has_touch=mobile,is_mobile=mobile,
                            reduced_motion='reduce',service_workers='block')
    page.set_default_timeout(4000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        path=r.request.url[len(url):]
        if r.request.url==url:
            r.fulfill(content_type='text/html; charset=utf-8',body=fixture)
        elif path=='mock.js':
            r.fulfill(content_type='text/javascript',body=mock)
        elif path in ['collect.css','mobile.css','workbench.css','pocket.js','local-similarity.js','collect.js']:
            r.fulfill(path=root/path)
        else:
            errors.append('Unexpected request '+r.request.url[:40]);r.abort()
    page.route('**/*',route)
    page.goto(url)
    page.wait_for_function('!!window.ShwannCollectBridge')
    view=page.locator('#swCollect')
    def click(el):
        el.tap() if mobile else el.click()
    def tap(label):click(view.get_by_role('button',name=label,exact=True))
    def row(label):click(view.locator('.scItem').filter(has_text=label).first)
    def check_bounds():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert view.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        bad=view.evaluate("el=>[...el.querySelectorAll('.scInner,.scRows,.scBar,.scBatch,.scFilters')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>[x.className,x.scrollWidth,x.clientWidth])")
        assert not bad,bad
    try:
        click(page.locator('#launch'))
        expect(view.locator('.scItem')).to_have_count(3)
        check_bounds()
        tap('添加')
        view.get_by_label('标题').fill('两亿长焦 · 人像和风景的记录')
        view.get_by_label('原始网址').fill('javascript:alert(1)')
        tap('保存收藏')
        expect(view.locator('.scWarning')).to_contain_text('网址')
        expect(view.get_by_label('标题')).to_have_value('两亿长焦 · 人像和风景的记录')
        view.get_by_label('原始网址').fill('https://example.org/camera?utm_source=a')
        view.get_by_label('标签').fill('摄影 夜景')
        view.locator('textarea').fill('演唱会，适合低光下的旅途。')
        tap('保存收藏')
        expect(view.locator('.scMsg')).to_contain_text('已保存')
        check_bounds()
        tap('关闭')
        expect(page.locator('#launch')).to_be_focused()
        result=page.evaluate("()=>ShwannCollect.add({url:'https://example.org/camera?utm_source=b'})")
        assert result['duplicate']
        results=page.evaluate("""async()=>{
           const photos=await Promise.all([mockPhoto(0),mockPhoto(1),mockPhoto(0)]);
           return Promise.all(photos.map(p=>ShwannCollect.add(p)))
        }""")
        assert sum(1 for r in results if r['duplicate'])==1
        assert len(page.evaluate('()=>ShwannCollect.recent()'))==3
        click(page.locator('#launch'))
        expect(view.locator('.scItem')).to_have_count(6)
        if '--snapshot' in sys.argv:
            print('SHOT '+b64encode(page.screenshot()).decode(),flush=True)
        search=view.locator('input[type=search]')
        search.fill('两亿　演唱会 #摄影')
        expect(view.locator('.scItem')).to_have_count(1)
        row('两亿长焦')
        tap('编辑')
        view.locator('textarea').fill('两亿长焦，适合夜间摄影。')
        tap('保存修改')
        expect(view.locator('.scMsg')).to_contain_text('修改已保存')
        expect(view.locator('.scEmpty')).to_be_visible()
        tap('清除筛选')
        search.fill('航海')
        row('出发前夜')
        tap('打开原项目')
        assert page.evaluate('window.visited')
        click(page.locator('#launch'))
        row('旅行相册 0')
        tap('找相似图片')
        expect(view.locator('.scItem')).to_have_count(1)
        row('旅行相册 1')
        tap('送入画布')
        expect(view).to_have_count(0)
        assert page.evaluate('window.toCanvas')=='image/png'
        page.reload()
        click(page.locator('#launch'))
        tap('我的收藏')
        expect(view.locator('.scItem')).to_have_count(3)
        view.get_by_label('按类型').select_option('image')
        expect(view.locator('.scItem')).to_have_count(2)
        tap('多选');tap('全选')
        check_bounds()
        tap('加标签')
        view.get_by_label('给 2 项添加标签').fill('备选')
        tap('应用标签')
        expect(view.locator('.scMsg')).to_contain_text('已更新')
        view.get_by_label('按标签').select_option('备选')
        tap('多选');tap('全选');tap('移入回收站')
        expect(view.locator('.scMsg')).to_contain_text('回收站')
        tap('回收站')
        expect(view.locator('.scItem')).to_have_count(2)
        tap('多选');tap('全选');tap('恢复')
        expect(view.locator('.scMsg')).to_contain_text('已恢复')
        tap('我的收藏');tap('收藏管理')
        with page.expect_download() as dl:
            tap('导出含附件备份')
        backup=dl.value.path().read_bytes()
        assert len(json.loads(backup)['items'])==3
        tap('返回')
        tap('关闭')
        page.evaluate("window.who='windows/isolated'")
        assert not page.evaluate('()=>ShwannCollect.recent()')
        click(page.locator('#launch'));tap('收藏管理')
        for n in range(2):
            view.locator('input[accept=".json,application/json"]').set_input_files({'name':'Shwann-Collection.json','mimeType':'application/json','buffer':backup})
            expect(view.locator('.scMsg')).to_contain_text('已导入 '+str(0 if n else 3)+' 项')
            expect(view.locator('.scItem')).to_have_count(3)
            if not n:tap('收藏管理')
        tap('关闭')
        page.evaluate("document.documentElement.lang='en';window.who='windows/B'")
        click(page.locator('#launch'));tap('Saved')
        expect(view.locator('.scEmpty')).to_contain_text('Save your first idea')
        check_bounds()
        tap('Add')
        view.get_by_label('Title',exact=True).fill('Short note')
        tap('Save item')
        expect(view.locator('.scItem')).to_have_count(1)
        tap('Workspace')
        row('出发前夜')
        tap('Save a copy')
        expect(view.locator('.scMsg')).to_contain_text('Saved')
        row('出发前夜')
        tap('Open original')
        assert page.evaluate('window.visited')
        click(page.locator('#launch'));tap('Saved');tap('Manage collection')
        with page.expect_download() as dl:
            tap('Include files')
        refs_backup=dl.value.path().read_bytes()
        assert b'book-94' not in refs_backup
        tap('Back');tap('Close')
        page.evaluate("window.who='windows/C'")
        click(page.locator('#launch'));tap('Manage collection')
        view.locator('input[accept=".json,application/json"]').set_input_files({'name':'Shwann-Collection.json','mimeType':'application/json','buffer':refs_backup})
        expect(view.locator('.scMsg')).to_contain_text('Imported 2')
        row('出发前夜')
        expect(view.get_by_role('button',name='Open original')).to_have_count(0)
        tap('Back');tap('Close')
        if not mobile:
            # Larger than a Base64-expanded 32 MiB backup. No untrusted suffix is used on export.
            page.evaluate("""async()=>{
             window.who='windows/export-test';
             const bytes=new Uint8Array(25*1024*1024);bytes[0]=13;bytes[bytes.length-1]=29;
             await ShwannCollect.add({title:'Large document',name:'notes.pdf',url:'https://example.org/article',
               blob:new Blob([bytes],{type:'application/pdf'})});
             window.Mobile={};
             Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('unavailable')}}});
            }""")
            click(page.locator('#launch'));row('Large document')
            tap('Copy link')
            expect(view.locator('.scManualLink')).to_have_value('https://example.org/article')
            with page.expect_download() as dl:tap('Save file')
            assert dl.value.suggested_filename.endswith('.bin')
            payload=dl.value.path().read_bytes()
            assert len(payload)==25*1024*1024 and payload[0]==13 and payload[-1]==29 and not any(payload[1:-1])
            tap('Back');tap('Close')
            page.evaluate("delete window.Mobile;delete navigator.clipboard")
        page.evaluate("window.who='windows/B'")
        if not mobile:
            page.evaluate("""async()=>{
             await Pocket.login('QA account','test-only-password',true);
             window.who='pocket/'+Pocket.user.keyname;
             await ShwannCollect.add(await mockPhoto(1));
             await Pocket.logout();window.who='windows/B';
            }""")
            assert any(r['title']=='Short note' for r in page.evaluate('()=>ShwannCollect.recent()'))
            page.evaluate("""async()=>{
             await Pocket.login('QA account','test-only-password',false);
             window.who='pocket/'+Pocket.user.keyname;
             await ShwannCollect.open();
            }""")
            row('旅行相册 1')
            expect(view.locator('.scFeature>img')).to_be_visible()
        assert not errors,errors
        print(f'{width}x{height}: collect, duplicate detection, CJK search, batch, canvas, restore, backup, isolated accounts OK')
    finally:page.close()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge',headless=True)
    for w,h in [(390,844),(320,680),(1280,820)]:run(browser,w,h)
    browser.close()
