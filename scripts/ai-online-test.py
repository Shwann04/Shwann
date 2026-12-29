"""Use a local preview server and isolated browser. --live sends only test fixture data."""
import sys,os,re,json,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from urllib.parse import urlparse
out=Path(os.environ.get('SHWANN_AI_QA','dist/qa')).resolve()
out.mkdir(exist_ok=True,parents=True)
web='http://127.0.0.1:18222/app#ai'
live='--live' in sys.argv
replay='--replay' in sys.argv
webkit='--webkit' in sys.argv
fixture=Path(os.environ.get('SHWANN_AI_FIXTURE',out.parent/'lab'))
sample=Path(os.environ.get('SHWANN_TEST_IMAGE','../Shwann-AI/runtime/scene.png')).resolve()
def exercise(br,width,manual=False):
 p=br.new_page(viewport={'width':width,'height':844},is_mobile=width<700,has_touch=width<700,service_workers='block')
 p.set_default_timeout(7500)
 issues=[];calls=[];errors=[]
 p.on('pageerror',lambda e:issues.append(str(e)[:150]))
 if webkit:p.add_init_script("document.addEventListener('securitypolicyviolation',e=>console.info('Style source',e.sourceFile,e.lineNumber,e.violatedDirective))")
 p.on('requestfailed',lambda r:errors.append((urlparse(r.url).hostname,r.failure)))
 p.on('request',lambda r:calls.append((urlparse(r.url).hostname,r.method)) if '.hf.space/' in r.url else None)
 p.on('console',lambda e:print(e.text[:170]) if e.text.startswith('Style source') else None)
 granted=False
 def status(route):route.fulfill(json={'allowed':granted,'locked':True,'paused':False})
 p.route('**/api/access',status)
 p.route('**/api/invite',lambda r:r.fulfill(json={'ok':True}))
 p.route('https://api.github.com/**',lambda r:r.fulfill(json={'tag_name':'v2.4.5'}))
 def fake(route):
  req=route.request
  uri=urlparse(req.url)
  if not uri.hostname.endswith('.hf.space'):return route.continue_()
  cors={'Access-Control-Allow-Origin':'*'}
  if req.method=='POST':
   body=req.post_data_json['data']
   if uri.path.endswith('/run_router'):
    assert body[2].startswith('data:image/jpeg;base64,') and '柠檬' not in body[1]
   if error=='quota':return route.fulfill(status=429,json={},headers=cors)
   return route.fulfill(json={'event_id':'a'*32},headers=cors)
  if 'file=' in uri.path:return route.fulfill(path=str(fixture/'inference.png' if replay else out/'network.png'),headers=cors,content_type='image/png')
  result=['柠檬'+'清新的风景'*300]
  if '/generate/' in uri.path:result=[[{'image':{'url':'https://'+('bad.invalid' if error=='foreign' else uri.hostname)+'/gradio_api/file=/tmp/gradio/'+'a'*64+'/image.png'}}],'12',12]
  if '/run_router/' in uri.path:result=['水彩柠檬静物画。']
  if replay and not error:
   f={'generate':'Tongyi-MAI-Z-Image-Turbo','enhance':'hugging-apps-qwen-image-2-1-prompt-enhancer','run_router':'prithivMLmods-Qwen3-VL-Outpost'}[uri.path.split('/')[-2]]
   result=json.loads((fixture/(f+'.out')).read_text('utf8'))
  return route.fulfill(content_type='text/event-stream',headers=cors,body='event: heartbeat\ndata: null\n\nevent: generating\ndata: ["interim"]\n\nevent: complete\ndata: '+json.dumps(result)+'\n\n')
 error=''
 if not manual:
  p.route('https://*.hf.space/**',fake)
  def block(route):
   issues.append('foreign host');route.abort()
  p.route('https://bad.invalid/**',block)
 h=p.locator('#shwann24')
 def at(q):return h.locator(q).first
 def click(q):at(q).click()
 def tab(name):click('[data-ai='+name+']')
 def shot(name):
  p.wait_for_timeout(160)
  p.screenshot(path=out/f'{width}-{name}.png')
  for sel in ['#area','#aiStudio','dialog[open]']:
   if at(sel).is_visible():assert at(sel).evaluate('e=>e.scrollWidth<=e.clientWidth+2'),(sel,name)
 def submit():
  click('#aiRun');expect(at('#aiApprove')).to_be_visible();click('#aiApprove')
  p.wait_for_function("()=> {const h=document.querySelector('#shwann24').shadowRoot;return !h.querySelector('#aiBusy')?.textContent && !h.querySelector('#modal').open}",timeout=160000)
  p.wait_for_timeout(350)
 try:
  if not manual and not replay:
   import base64
   (out/'network.png').write_bytes(base64.b64decode(p.evaluate("""()=>{const c=document.createElement('canvas');c.width=896;c.height=1152;const g=c.getContext('2d');g.fillStyle='orange';g.fillRect(0,0,896,1152);return c.toDataURL().split(',')[1]}""")))
  p.goto(web)
  expect(at('#aiConnect')).to_contain_text('在线')
  click('#aiExample')
  if not manual:
   click('#aiRun')
   p.wait_for_url('**/app#start')
   expect(p.locator('#inviteCode')).to_be_visible()
   assert not calls
   p.wait_for_timeout(350)
   p.locator('#inviteCode').fill('TEST-ONLY')
   expect(p.locator('#inviteCode')).to_have_value('TEST-ONLY')
   granted=True
   p.locator('#unlock').click()
   p.wait_for_timeout(500)
   if not p.url.endswith('#ai'):print('state',p.url,p.locator('#gateError').text_content(),p.locator('#join').is_visible(),p.locator('#unlock').is_enabled(),flush=True)
   p.wait_for_url('**/app#ai')
   expect(at('#aiIdea')).to_have_value(re.compile('柠檬'))
  granted=True
  shot('start')
  click('#aiRun')
  expect(at('#aiApprove')).to_be_visible()
  shot('confirm')
  assert not calls
  click('#aiDecline')
  assert not calls
  click('#aiSwitch')
  submit()
  if manual and at('#aiResult').inner_text().startswith('免费额度'):
   assert at('#aiIdea').input_value()
   print('Live service quota reached. No successful live browser inference claimed.')
   return
  print(width,'optimize',at('#aiResult').inner_text()[:75],calls[-2:],flush=True)
  assert len(at('#aiText').input_value())>32
  click('#aiApply')
  if not manual:
   assert len(at('#aiIdea').input_value())>1200
  else:
   click('#aiExample')
  if not replay:click('[data-ratio="4:5"]')
  if not manual:
   error='foreign';submit()
   expect(at('#aiResult')).to_contain_text('没有收到')
   error='quota';submit()
   expect(at('#aiResult')).to_contain_text('额度')
   error=''
  submit()
  print(width,'draw',at('#aiResult').inner_text()[:70],calls[-3:],flush=True)
  expect(at('#aiPicture')).to_be_visible()
  assert at('#aiPicture').evaluate('e=>e.naturalWidth===1024 && e.naturalHeight===1024' if replay else 'e=>e.naturalWidth===896 && e.naturalHeight===1120')
  shot('draw')
  with p.expect_download() as d:click('#aiDownload')
  d.value.save_as(out/f'drawn-{width}.jpg')
  tab('reverse')
  before=len(calls)
  at('#aiFile').set_input_files(sample)
  expect(at('#aiDrop img')).to_be_visible()
  click('#aiRun')
  expect(at('#aiApprove')).to_be_visible()
  shot('picture-review')
  click('#aiDecline')
  assert len(calls)==before
  submit()
  print(width,'reverse',at('#aiResult').inner_text()[:90],flush=True)
  expect(at('#aiText')).to_have_value(re.compile('柠檬'))
  shot('reverse')
  tab('history')
  expect(h.locator('[data-record]')).to_have_count(3)
  p.reload()
  tab('history')
  expect(h.locator('[data-record]')).to_have_count(3)
  shot('history')
  click('#aiConnect');click('#aiUseLocal')
  tab('optimize')
  before=len(calls)
  click('#aiExample');click('#aiRun')
  expect(at('#aiText')).to_be_visible()
  assert len(calls)==before
  click('#aiGallery')
  expect(h.locator('[data-prompt]')).to_have_count(12)
  click('[data-prompt]');click('#pgAI')
  expect(at('#aiIdea')).to_have_value(re.compile('.+'))
  click('[data-view=saved]')
  click('#savedGallery')
  click('#galleryBack')
  expect(at('#line')).to_be_visible()
  assert not issues,issues
  print(width,'online consent, inference, retry, history, offline pass',flush=True)
 except Exception:
  print('issues',issues,errors[-4:],'recent calls',calls[-4:],p.url,flush=True)
  p.screenshot(path=out/'online-failure.png')
  raise
 finally:p.close()
with sync_playwright() as pw:
 b=pw.webkit.launch(headless=True) if webkit else pw.chromium.launch(channel='msedge',headless=True)
 for w in ([393] if webkit else [390] if live or replay else [320,430,1366]):exercise(b,w,live)
 b.close()
