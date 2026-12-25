from pathlib import Path
import io,os,sys,zipfile,json
from playwright.sync_api import sync_playwright
# Run after building and starting scripts/dev.mjs. Requires Playwright + Edge.
app=Path(__file__).resolve().parent.parent
root=app/'dist'/'qa'
root.mkdir(parents=True,exist_ok=True)
txt=(''.join('第'+str(i).translate(str.maketrans('0123456789','〇一二三四五六七八九'))+'回 测试\n'+'山河'*2700+'\n' for i in range(1,121))+'END OF THE PROJECT GUTENBERG').encode()
def epub():
 b=io.BytesIO()
 with zipfile.ZipFile(b,'w',zipfile.ZIP_DEFLATED) as z:
  z.writestr('META-INF/container.xml','<container><rootfiles><rootfile full-path="OPS/root.opf"/></rootfiles></container>')
  z.writestr('OPS/root.opf','<package><metadata><title>Sea</title></metadata><manifest><item id="chapter" href="first.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="chapter"/></spine></package>')
  z.writestr('OPS/first.xhtml','<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Ocean</h1><script>window.bad=true</script><p>Flowers.</p></body></html>')
 return b.getvalue()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge',headless=True)
 for name,w,h in [('web',390,844),('wide',1350,820),('native',360,760),('win',1160,800)]:
  if len(sys.argv)>1 and name not in sys.argv[1:]:continue
  ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,accept_downloads=True,service_workers='block')
  p=ctx.new_page();p.set_default_timeout(4000);errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)[:170]))
  p.on('console',lambda msg:print('console',msg.text[:120]) if msg.type=='error' and 'Failed to load resource' not in msg.text else None)
  p.route('**/books/24264.txt',lambda route:route.fulfill(status=200,body=txt,headers={'access-control-allow-origin':'*','content-type':'text/plain;charset=utf-8'}))
  url='http://127.0.0.1:18222/app'
  if name=='native':
   p.add_init_script("window.Mobile={begin(){},chunk(){},finish(){return true}}")
   url=(app/'native/common/index.html').as_uri()
  if name=='win':
   url='http://127.0.0.1:18222/wintest'
   p.route(url,lambda r:r.fulfill(content_type='text/html',body='<body class="shell2"><div id="app"><span id="who">QA</span></div><script src="/hub.js"></script></body>'))
  p.add_init_script("Object.defineProperty(navigator, 'canShare', { value: undefined })")
  p.goto(url);p.wait_for_timeout(230)
  host=p.locator('#shwann24')
  def el(s):return host.locator(s).first
  def click(s):el(s).click()
  def tab(s):click('[data-view="'+s+'"]');p.wait_for_timeout(130)
  def shot(s):
   print(name,s,errors,flush=True);p.screenshot(path=str(root/(name+'-'+s+'.png')))
   assert not errors
   assert p.evaluate("()=>{let a=document.getElementById('shwann24').shadowRoot.getElementById('area');return a.scrollWidth<=innerWidth+2}")
  def close():click('dialog [data-close]');p.wait_for_timeout(110)
  def add(f,data):
   click('#import');el('#txtFile').set_input_files({'name':f,'mimeType':'text/plain','buffer':data});click('#confirm');p.wait_for_timeout(160)
  try:
   shot('media');tab('shelf');shot('shelf');click('#import');click('#publicBook');el('#confirm').wait_for(state='visible')
   assert '120' in el('dialog').inner_text(),el('dialog').inner_text()[-70:];click('#confirm');p.wait_for_timeout(225)
   add('山海.txt','第一章 启程\n春天来了\n第二章 返回\n雨停了'.encode('gbk'))
   add('sea.epub',epub());click('.books [data-read]');assert 'Flowers.' in el('article').inner_text() and 'window.bad' not in el('article').inner_text()
   click('#mark');click('#theme');click('#plus');click('#back');p.wait_for_timeout(450)
   p.reload();p.wait_for_timeout(260);tab('shelf');shot('books');assert host.locator('.books [data-read]').count()==4
   tab('saved');click('[data-bookmark]');assert 'Flowers.' in el('article').inner_text();click('#back');p.wait_for_timeout(150)
   click('[data-note]');el('#line').fill('风起，旅程开始。');click('[data-color="2"]');click('#pinArt');p.wait_for_timeout(300);shot('create')
   if name!='native':
    with p.expect_download(timeout=5000) as d:click('#export')
    assert d.value.path().read_bytes()[:4]==b'\x89PNG'
   tab('saved');click('[data-work]');assert '旅程' in el('#line').input_value()
   tab('me');shot('me')
   if name!='native':
    with p.expect_download() as d:click('#backup')
    data=d.value.path().read_bytes();assert json.loads(data)['shwann']==24
    el('#json').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':data})
    p.wait_for_timeout(120)
   tab('media')
   if name!='win':
    p.get_by_role("button",name="创作工坊 · 剪辑、拼图、GIF").first.click()
    p.wait_for_timeout(230);assert p.locator('#studio').is_visible()
   if name=='wide':
    for route,id in [('books','import'),('create','line'),('saved','library'),('me','backup')]:
     p.goto(url+'#'+route);p.reload();el('#'+id).wait_for(state='visible')
     print('direct route',route,'ok')
    click('#language');p.wait_for_timeout(420);assert el('[data-view="shelf"]').inner_text().strip()=='Books'
   assert not errors
  except Exception:
   print('ERR',name,errors,p.evaluate("()=>document.getElementById('shwann24')?.shadowRoot?.textContent?.slice(-260)"),flush=True);p.screenshot(path=str(root/'issue.png'));raise
  finally:ctx.close()
 b.close()
