"""Run against an isolated --target wheels directory and a matching --only-shell install."""
from pathlib import Path
from importlib.metadata import distributions
import sys, shutil, json

deps, browsers, dest = map(Path, sys.argv[1:])
allowed = Path(__file__).with_name('harvest.lock').read_text().splitlines()
info = {d.name.lower().replace('-','_'):d for d in distributions(path=[str(deps)])}
out = dest/'harvest-lib'
out.mkdir(exist_ok=False,parents=True)
for pin in allowed:
    package, version = pin.split('==')
    name = package.lower().replace('-','_')
    d = info[name]
    assert d.version == version, (package,d.version)
    for f in d.files:
        path = Path(f)
        if path.is_absolute() or '..' in path.parts or path.suffix in ('.pyc','.pyo'):continue
        if set(path.parts)&{'tests','__pycache__','__pyinstaller'}:continue
        if '.dist-info' in path.parts[0]:
            if not ('license' in str(path).lower() or path.name in ('METADATA','NOTICE','COPYING')):continue
        elif name=='crawl4ai' and path.parts[:2]!=('crawl4ai','html2text'):continue
        elif path.parts[0] not in (name,name+'.py','bs4','lxml.libs'):continue
        target=out/path
        target.parent.mkdir(exist_ok=True,parents=True)
        shutil.copyfile(deps/path,target)
revision=next(x for x in json.loads((deps/'playwright/driver/package/browsers.json').read_text())['browsers'] if x['name']=='chromium-headless-shell')
folder='chromium_headless_shell-'+revision['revision']
shutil.copytree(browsers/folder,dest/'harvest-browser'/folder)
print('Chromium',revision,folder)
