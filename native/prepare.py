from pathlib import Path
import shutil,subprocess,sys
here=Path(__file__).resolve().parent
assets=here/'android/assets'
assets.mkdir(exist_ok=True,parents=True)
for name in ['hub.js','hub.css','studio.js','studio.css','cut.js','pocket.js']:
 shutil.copyfile(here.parent/'client'/name,here/'common'/name)
for name in ['hub.js','hub.css']:
 shutil.copyfile(here.parent/'client'/name,here.parent/'desktop'/'app'/name)
 for folder in [here/'windows'/'lan',here.parent/'desktop'/'app'/'mobile']:
  shutil.copyfile(here.parent/'client'/name,folder/name)
for f in (here/'common').iterdir():
 if f.is_file():
  shutil.copyfile(f,assets/f.name)
  shutil.copyfile(f,here/'mac-common'/f.name)
for f in ['hub.js','links.js','mobile.js','library.js','parser.js','cut.js','pocket.js','studio.js']:
 subprocess.run(['node','--check',here/'common'/f],check=True)
subprocess.run(['node',here/'smoke.cjs'],check=True)
print('Shwann 2.4.1 assets ready')
