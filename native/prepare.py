from pathlib import Path
import shutil,subprocess,sys
here=Path(__file__).resolve().parent
assets=here/'android/assets'
assets.mkdir(exist_ok=True,parents=True)
for name in ['studio.js','studio.css','cut.js','pocket.js']:
 shutil.copyfile(here.parent/'client'/name,here/'common'/name)
for f in (here/'common').iterdir():
 if f.is_file():shutil.copyfile(f,assets/f.name)
for f in ['links.js','mobile.js','library.js','parser.js','cut.js','pocket.js','studio.js']:
 subprocess.run(['node','--check',here/'common'/f],check=True)
subprocess.run(['node',here/'smoke.cjs'],check=True)
print('Shwann 2.3 assets ready')
