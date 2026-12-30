"""Run after build.mjs with dev.mjs running. Requires FFmpeg and Playwright Edge."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import subprocess
root = Path(__file__).resolve().parents[1]
out = root / 'dist' / 'qa'
out.mkdir(parents=True, exist_ok=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi', '-i',
                'testsrc2=size=480x270:rate=12', '-t', '6', '-c:v', 'libx264',
                '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out/'trim-demo242.mp4')], check=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge',headless=True)
 for w,h in [(375,812),(1280,846),(320,650)]:
  p=b.new_page(viewport={'width':w,'height':h},is_mobile=w<550,has_touch=w<550,service_workers='block')
  p.set_default_timeout(4000)
  errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)[:130]))
  p.route('https://api.github.com/**',lambda r:r.fulfill(json={'tag_name':'v2.4.6'}))
  p.goto("http://127.0.0.1:18222/app")
  def el(s):return p.locator(s).first
  def shot(name):
   p.wait_for_timeout(200)
   p.screenshot(path=out/f'after-{name}-{w}.png',animations='disabled')
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
  el('#quickStudio .tool-clip').click()
  shot('clip')
  with p.expect_file_chooser() as chooser:
   if w<550:el('.pickIntro').tap()
   else:el('.pickIntro').press('Enter')
  chooser.value.set_files(out/'trim-demo242.mp4')
  el('.trimInfo').wait_for()
  el('#deskBody details summary').click()
  el('#deskBody details input[type=text]').fill('第一行')
  el('#deskBody details button').click()
  el('#deskBody select').select_option('2')
  nums=p.locator('#deskBody input[type=number]')
  if w==1280:
   rail=el('.trimRail')
   rail.scroll_into_view_if_needed()
   rect=rail.bounding_box()
   x,y=rect['x'],rect['y']+rect['height']/2
   p.mouse.move(x,y)
   p.mouse.down()
   p.mouse.move(x+rect['width']/6,y,steps=6)
   p.mouse.up()
   assert .8 < float(nums.nth(0).input_value()) < 1.2
  nums.nth(0).fill('1')
  nums.nth(1).fill('5')
  nums.nth(1).blur()
  assert '00:00:02,000' in el('textarea[aria-label=SRT]').input_value()
  el('#deskBody details summary').click()
  el('#deskBody video').evaluate("e=>e.scrollIntoView({block:'start'})")
  shot('trim')
  nums.nth(1).fill('.75')
  expect(el('#deskBody [data-needs-range]')).to_be_disabled()
  nums.nth(1).fill('5')
  el('#deskBody input[type=file]').set_input_files({'name':'bad.mp4','mimeType':'video/mp4','buffer':b'bad'})
  el('.pickError').wait_for()
  expect(nums.nth(0)).to_have_value('1')
  if w==375:
   el('#deskBody input[type=checkbox]').check()
   p.evaluate('''() => {
     window.locks=0;
     Object.defineProperty(navigator,"wakeLock",{value:{request:async()=>{
       window.locks++;
       return {release:async()=>{window.locks--}}
     }}});
   }''')
   p.locator('#deskBody [data-needs-range]').last.click()
   el('.output-box progress').wait_for()
   p.wait_for_timeout(400)
   assert p.evaluate('window.locks')==1
   p.evaluate('''() => {
     Object.defineProperty(document,'hidden',{value:true,configurable:true});
     document.dispatchEvent(new Event('visibilitychange'));
     delete document.hidden;
     document.dispatchEvent(new Event('visibilitychange'))
   }''')
   expect(el('.retryExport')).to_be_visible()
   expect(el('.output-box p')).to_contain_text('导出中断')
   expect(p.locator('.output-box video')).to_have_count(0)
   expect(nums.nth(0)).to_have_value('1')
   expect(nums.nth(1)).to_have_value('5')
   assert p.evaluate('window.locks')==0
   shot('interrupt')
   el('.retryExport').tap()
   el('.output-box video').wait_for(timeout=14000)
   assert p.evaluate('window.locks')==0
   shot('ready')
   expect(el('.output-box p')).to_contain_text('已生成')
   el('.output-box video').evaluate("e=>e.pause()")
  el('#homeTools').click()
  el('.jumpList button').click()
  el('#grid .libraryBlank').wait_for()
  shot('lib')
  el('#files').set_input_files([out/'trim-demo242.mp4',root/'client'/'icon192.png'])
  expect(p.locator('#grid .mediaItem')).to_have_count(2)
  el('[data-kind=video]').click()
  expect(p.locator('#grid .mediaItem')).to_have_count(1)
  el('#fav').click()
  expect(el('.libraryBlank')).to_be_visible()
  el('.libraryBlank button').click()
  expect(p.locator('#grid .mediaItem')).to_have_count(2)
  shot('files')
  el('#grid [title="trim-demo242.mp4"]').click()
  el('.mediaSheet video').wait_for()
  shot('sheet')
  el('.mediaSheet .editMedia').click()
  el('.trimInfo').wait_for()
  expect(el('#deskName')).to_contain_text('视频剪辑')
  el('#homeTools').click()
  el('.jumpList button').click()
  el('#grid [title="icon192.png"]').click()
  el('.mediaSheet .editMedia').click()
  expect(el('#preview')).to_be_visible()
  expect(el('#meta')).to_contain_text('192 × 192')
  p.goto("http://127.0.0.1:18222/app#library")
  el('#files').set_input_files([
   {'name':'empty.png','mimeType':'image/png','buffer':b''},
   {'name':'notes.txt','mimeType':'text/plain','buffer':b'ignored'},
   {'name':'test.png','mimeType':'image/png','buffer':(root/'client'/'icon192.png').read_bytes()}
  ])
  expect(el('#importReport')).to_contain_text('1 / 3')
  expect(el('#importReport')).to_contain_text('格式不支持')
  expect(p.locator('#grid .mediaItem')).to_have_count(3)
  assert not errors,errors
  print(w, 'clip, subtitles, invalid replacement, media filters OK',flush=True)
  p.close()
 b.close()
