from pathlib import Path
import shutil,zipfile,hashlib,re
src=Path('../../desktop').resolve()
Path('../releases').mkdir(exist_ok=True)
shutil.copyfile('../../release-files/Shwann-2.4.1-Android.apk','lan/Shwann.apk')
mobile=['hub.js','hub.css','mark.svg','coast.svg','index.html','mobile.js','mobile.css','parser.js','touch.png','icon192.png','icon512.png','manifest.webmanifest','sw.js']
with zipfile.ZipFile('payload.zip','w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 for name in ['manage.py','Backup.bat','Restore.bat']:
  z.write(src/name,name)
 z.write('Shwann.exe')
 for dll in ['lib/net462/Microsoft.Web.WebView2.Core.dll','lib/net462/Microsoft.Web.WebView2.WinForms.dll','runtimes/win-x64/native/WebView2Loader.dll']:
  z.write('SDK/'+dll,Path(dll).name)
 for doc in ['LICENSE.txt','NOTICE.txt']:
  z.write('SDK/'+doc,'WebView2/'+doc)
 for f in sorted((src/'app/segno').glob('*.py'))+[src/'app/segno/LICENSE.txt']:
  z.write(f,'app/segno/'+f.name)
 for name in mobile+['Shwann.apk']:
  z.write(Path('lan')/name,'app/mobile/'+name)
 for name in ('hub.js','hub.css','phone.py','mobile_media.py','experience.js','experience.css','locale.js','share_parser.py','studio.py','studio.js','studio.css','mark.svg','coast.svg','server.py','codebox.py','code_scenes.py','app.js','admin.html','code.html','index.html','setup.html','share.html','styles.css','transcribe.ps1','dayu.png'):
  f=src/'app'/name
  if name=='dayu.png':z.write(f,'app/'+name);continue
  t=f.read_text('utf-8-sig')
  if name.endswith('.py'):compile(t,name,'exec')
  if name=='index.html': t=re.sub(r'<details>\s*<summary data-i18n="mcpSummary".*?</details>','',t,flags=re.S)
  z.writestr('app/'+name,t.encode('utf8'))
 z.writestr('share-edition','Shwann/小帅子 2.4.1')
 z.write('studio.ico')
 z.write('使用说明.txt')
 for root in ('runtime','media'):
  for f in sorted((src/root).rglob('*')):
   if not f.is_file() or set(f.parts)&{'__pycache__','docs','examples','tests','__pyinstaller'}:continue
   if f.suffix.lower() in ('.log','.env','.db','.pyc','.bak'):continue
   z.write(f,f.relative_to(src).as_posix())
with zipfile.ZipFile('payload.zip') as z:
 assert z.testzip() is None
 assert not any(k.startswith(('data/','app/data/','backups/')) or 'parse-key' in k for k in z.namelist())
 assert not any(k.lower().endswith(('.db','.pyc','.sqlite3','.log','.wav','.dat.bak')) for k in z.namelist())
 for name in ['app/server.py','app/share_parser.py','app/app.js','app/studio.js','manage.py']:
  code=z.read(name).lower()
  assert all(keyword not in code for keyword in (b'wanwan_parse_api_key',b'parse-key.txt',b'x-api-key',b'video.zacao.top')),name
 Path('manifest.txt').write_text('\n'.join(z.namelist()),encoding='utf8')
 print(len(z.namelist()),sum(f.file_size for f in z.infolist()))
Path('sha.txt').write_text(hashlib.sha256(Path('payload.zip').read_bytes()).hexdigest())
