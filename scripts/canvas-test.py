"""Local 2.4.6 release checks. Run against scripts/dev.mjs with Playwright and FFmpeg."""
import sys,os,subprocess,json,tempfile,struct
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

out=Path(os.environ.get('SHWANN_CANVAS_QA','dist/qa')).resolve()
out.mkdir(parents=True,exist_ok=True)
url=os.environ.get('SHWANN_CANVAS_URL','http://127.0.0.1:18222/app')
video=out/'sample-245.mp4'
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','lavfi','-i','testsrc2=size=480x270:rate=12','-t','4','-c:v','libx264','-pix_fmt','yuv420p',str(video)],check=True)

def run(br,w,webkit=False):
 p=br.new_page(viewport={'width':w,'height':846},has_touch=w<600,is_mobile=w<600,service_workers='block',accept_downloads=True)
 errors=[];posts=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:180]))
 p.on('request',lambda r:posts.append(r.method) if '.hf.space/' in r.url else None)
 p.set_default_timeout(6000)
 h=p.locator('#shwann24')
 def el(q):return h.locator(q).first
 def action(k):el('[data-mu="'+k+'"]').click()
 def goto(k):
  p.goto(url+'#'+k,wait_until='domcontentloaded');p.wait_for_timeout(280)
 def check():
  for q in ('#area','.muWork','#muInspector','#muBuddy','#muMemory'):
   if el(q).is_visible():assert el(q).evaluate('e=>e.scrollWidth<=e.clientWidth+2'),(q,w)
  assert not errors,errors
 try:
  goto('canvas');expect(el('#muStage')).to_be_visible();check()
  for i in (1,2,0):el('[data-scene="'+str(i)+'"]').click()
  assert len(set(el('.muPaint button').evaluate('e=>Array.from(e.parentNode.children).slice(0,5).map(t=>getComputedStyle(t).backgroundColor)')))==5
  el('#muWords').fill('星光落进雨夜')
  el('#muName').fill('我的画布')
  action('words');action('undo');expect(el('#muWords')).to_have_value('星光落进雨夜')
  action('redo');action('remove')
  pic=el('#muStage');pic.scroll_into_view_if_needed();box=pic.bounding_box()
  x=box['x']+box['width']*.48;y=box['y']+box['height']*.74
  p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+15,y-42,steps=7);p.mouse.up()
  for shape in ['9:16','1:1','4:5','16:9']:
   el('[data-ratio="'+shape+'"]').click();check()
  action('lock');expect(el('#muWords')).to_have_count(0);action('lock')
  action('save');p.wait_for_timeout(770);p.reload()
  expect(el('#muWords')).to_have_value('星光落进雨夜')
  with p.expect_download() as file:action('project')
  data=json.loads(file.value.path().read_text('utf-8-sig'))
  assert data['board']['layers'][0]['y']<.72,data['board']['layers'][0]['y']
  with p.expect_download() as png:action('export')
  assert struct.unpack('>II',png.value.path().read_bytes()[16:24])==(1920,1080)
  action('new');el('#muProject').set_input_files({'name':'project.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
  expect(el('#muWords')).to_have_value('星光落进雨夜')
  el('#muProject').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"shwannCanvas":1,"board":{"title":"bad","layers":[{"kind":"image","src":"http://test.invalid/other"}],"ratio":"1:1"}}'})
  expect(el('#toast')).to_contain_text('不是可用')
  expect(el('#muWords')).to_have_value('星光落进雨夜')
  action('memory');expect(el('[data-star]')).to_be_visible();el('[data-star]').click();check()
  el('[data-recall]').click();expect(el('#muStage')).to_be_visible()
  action('partner');el('[data-task="2"]').click();el('[data-scene="2"]').click();check()
  expect(el('#muBrief')).to_have_value(__import__('re').compile('雨夜'))
  action('draw');expect(el('#aiIdea')).to_have_value(__import__('re').compile('雨夜'));check()
  goto('books');el('[data-read]').click();action('illustrate');expect(el('#aiIdea')).to_have_value(__import__('re').compile('插画'))
  goto('books');el('[data-read]').click();action('excerpt');expect(el('#muBy')).not_to_be_empty();check()
  el('#muPhoto').set_input_files(str(Path('client/icon192.png').resolve()))
  expect(el('[data-mu=fill]')).to_be_visible();action('fill')
  action('source');expect(el('[data-source]')).to_be_visible();el('[data-close]').click()
  action('ai');expect(el('#muIdea')).not_to_be_empty();el('[data-close]').click()
  if not webkit:
   goto('start')
   p.locator('#muFilmInput').set_input_files(str(video))
   if not el('#muStage').is_visible() and not p.url.endswith('canvas'):goto('canvas')
   if not el('[data-mu=auto]').is_visible():el('#muClip').set_input_files(str(video))
   expect(el('[data-mu=auto]')).to_be_visible();action('auto')
   expect(el('#toast')).to_contain_text('较清晰',timeout=15000)
   action('play');p.wait_for_timeout(400);action('play');p.wait_for_timeout(180)
   action('freeze');expect(el('#muLayers')).to_contain_text('电影截帧');check()
  assert not posts,posts
  print(w,'WebKit' if webkit else 'Edge','PASS drag, undo, ratio, roundtrip, export, books, memory, partner, media, no AI transmissions',flush=True)
 except Exception:
  print('Exceptions',errors,p.url,flush=True)
  p.screenshot(path=out/('failed-'+str(w)+'.png'))
  raise
 finally:p.close()
with sync_playwright() as pw:
 for engine,widths in [('edge',[390,1366,320]),('webkit',[393])]:
  b=pw.webkit.launch(headless=True) if engine=='webkit' else pw.chromium.launch(channel='msedge',headless=True)
  for w in widths:run(b,w,engine=='webkit')
  b.close()
