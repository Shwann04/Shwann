"""Exercise the actual composed UI, isolated browsers only. Run against dev.mjs."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import os,sys
root=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('SHWANN_FLOW_ART',root/'dist/qa/collection'))
out.mkdir(exist_ok=True,parents=True)
web=os.environ.get('SHWANN_FLOW_URL','http://127.0.0.1:18222/app')
def check(b,name,w,h):
 mobile=w<700
 page=b.new_page(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,service_workers='block')
 page.set_default_timeout(5500)
 errors=[]
 page.on('pageerror',lambda err:errors.append(str(err)[:170]))
 page.route('https://**/*',lambda r:r.abort())
 page.route('**/api/access',lambda r:r.fulfill(json={'locked':False,'allowed':True,'paused':False}))
 loc=page.locator
 dlg=loc('#swCollect')
 def tap(q):
  q.tap() if mobile else q.click()
 def btn(text):
  tap(dlg.get_by_role('button',name=text,exact=True))
 def snap(s):
  page.wait_for_timeout(240)
  page.screenshot(path=out/(name+'-'+s+'.png'),animations='disabled')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  if dlg.count():
   assert dlg.evaluate('e=>[e,...e.querySelectorAll(".scBar,.scInner,.scFilters,.scRows")].every(x=>x.scrollWidth<=x.clientWidth+2)')
 url=web
 if name=='offline':url=(root/'dist/phone.html').as_uri()
 if name=='android':
  url=(root/'native/common/index.html').as_uri()
  page.add_init_script('window.Mobile={}')
 try:
  page.goto(url)
  loc('#wbHome .wbProject').first.wait_for()
  expect(loc('.wbHeading h2')).to_have_text('灵感模板')
  snap('start')
  if name!='offline':
   tap(loc('#transferTasks'))
   expect(loc('dialog[open]').last).to_contain_text('任务')
   page.keyboard.press('Escape')
   loc('#share').fill('笔记 · 旅行路上看见的灯塔 https://example.org/posts/sunset')
   tap(loc('#wbSaveText'))
   expect(dlg.get_by_label('原始网址')).to_have_value('https://example.org/posts/sunset')
   dlg.get_by_label('标题').fill('海边的黄昏')
   dlg.get_by_label('标签').fill('摄影 蓝调')
   btn('保存收藏')
   expect(dlg.locator('.scMsg')).to_contain_text('已保存')
   btn('关闭')
   loc('#share').fill('')
  data=page.evaluate("""async()=>{
    for(const row of [{title:'两亿长焦实拍手记',url:'https://example.org/posts/camera',tags:['摄影','手机'],note:'弱光拍摄，对比人像与夜景'},{title:'写给明天的自己',note:'夜里有风，明晨有海',tags:['书摘']}] ) await ShwannCollect.add(row);
    const image=new Image();image.src=document.querySelector('#wbHome .wbPicture img').src;await image.decode();
    const c=document.createElement('canvas');c.width=420;c.height=270;
    for(const [i,title] of [[0,'夏日海岸'],[5,'蓝调雨巷'],[4,'夏天的花']]){
      c.getContext('2d').drawImage(image,(i%3)*640,Math.floor(i/3)*410,640,409,0,0,420,270);
      const file=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));
      await ShwannCollect.add({blob:file,title,tags:['摄影'],source:'我的旅行相册'});
    }
    return (await ShwannCollect.recent()).length;
  }""")
  assert data>=5
  page.reload()
  expect(loc('.wbHeading h2')).to_have_text('最近项目')
  expect(loc('.wbTemplates')).to_be_visible()
  snap('home')
  tap(loc('#wbHome .wb-collect'))
  expect(dlg.locator('.scItem').first).to_be_visible()
  snap('all')
  q=dlg.locator('input[type=search]')
  q.fill('夜景 长焦 #摄影')
  expect(dlg.locator('.scItem')).to_have_count(1)
  expect(dlg.locator('.scItem')).to_contain_text('两亿长焦')
  snap('find')
  q.fill('蓝调雨巷')
  tap(dlg.locator('.scItem').first)
  btn('送入画布')
  expect(dlg).to_have_count(0)
  expect(loc('#shwann24 #muEditor')).to_be_visible()
  expect(loc('#shwann24 #muLayers')).to_contain_text('蓝调雨巷')
  snap('canvas')
  tap(loc('#shwann24 [data-view=saved]'))
  tap(loc('#shwann24 #collectionOpen'))
  expect(dlg.locator('.scItem').first).to_be_visible()
  q.fill('蓝调雨巷')
  expect(dlg.locator('.scItem')).to_have_count(1)
  btn('关闭')
  tap(loc('#shwann24 [data-view=media]'))
  tap(loc('#language'))
  expect(loc('#wbHome .wb-collect')).to_have_text('Saved')
  snap('en')
  tap(loc('#wbHome .wb-collect'))
  expect(dlg.locator('h2')).to_have_text('Collections')
  snap('enSearch')
  assert not errors,errors
  print('PASS',name,w,'saved draft, search, thumbnail, reload, canvas handoff, personal and template sections, EN',flush=True)
 except Exception:
  print('FAIL',name,errors,flush=True)
  page.screenshot(path=out/(name+'-failed.png'));raise
 finally:page.close()
with sync_playwright() as pw:
 for engine,runs in [('edge',[('phone',390,844),('small',320,740),('wide',1366,890),('android',360,800),('offline',375,812)]),('webkit',[('webkit',393,852)])]:
  runs=[r for r in runs if len(sys.argv)==1 or r[0] in sys.argv[1:]]
  if not runs:continue
  b=pw.chromium.launch(channel='msedge',headless=True) if engine=='edge' else pw.webkit.launch(headless=True)
  for args in runs:check(b,*args)
  b.close()
