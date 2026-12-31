"""Sync shared UI sources, or verify the checked-in copies with --check."""
from argparse import ArgumentParser
from pathlib import Path
import base64
import subprocess

here = Path(__file__).resolve().parent
project = here.parent
client = project / 'client'
common = here / 'common'
android = here / 'android' / 'assets'
desktop = project / 'desktop' / 'app'
shared = ('hub.js', 'hub.css', 'studio.js', 'studio.css', 'cut.js',
          'pocket.js', 'links.js', 'library.js')


def resources():
    yield client / 'workbench.css', desktop / 'workbench.css'
    # Copy to common first so native packaging also sees newly introduced files.
    for name in shared:
        yield client / name, common / name
    for name in ('hub.js', 'hub.css'):
        for folder in (desktop, desktop / 'mobile', here / 'windows' / 'lan'):
            yield client / name, folder / name
    for src in common.iterdir():
        if src.is_file():
            yield src, here / 'mac-common' / src.name
            yield src, android / src.name


def sync(check=False):
    stale = []
    # Web and native parsing must agree on source selection before packaging.
    parser = (project / 'worker' / 'parser.js').read_text('utf-8')
    if parser not in (common / 'parser.js').read_text('utf-8'):
        stale.append('native/common/parser.js (worker parser mismatch)')
    core = parser.split('// Only use public video', 1)[0]
    for folder in (desktop / 'mobile', here / 'windows' / 'lan'):
        if core not in (folder / 'parser.js').read_text('utf-8'):
            stale.append(str(folder.relative_to(project)) + '/parser.js (source selection mismatch)')
    # Native clients load a self-contained script, including in file:// WebViews.
    art = base64.b64encode((client / 'gallery.webp').read_bytes())
    gallery = (client / 'gallery.js').read_bytes().replace(b"'/gallery.webp'", b"'data:image/webp;base64," + art + b"'")
    hub = (client / 'hub.js').read_bytes().replace(b'// GALLERY_MODULE', gallery)
    hub = hub.replace(b'// AI_MODULE', (client / 'ai.js').read_bytes().replace(b'// AI_ONLINE_MODULE', (client / 'ai-online.js').read_bytes()))
    hub = hub.replace(b'// MUSE_MODULE', (client / 'muse.js').read_bytes())
    art = base64.b64encode((client / 'workbench.webp').read_bytes())
    hub = hub.replace(b'// WORKBENCH_MODULE', (client / 'workbench.js').read_bytes().replace(b'WORKBENCH_ART',art))
    hub = hub.replace(b'// COLLECT_BRIDGE', (client / 'collect-bridge.js').read_bytes())
    combined = b'\n;'.join([(client / 'local-similarity.js').read_bytes(), (client / 'collect.js').read_bytes(), hub])
    collect_css = (client / 'collect.css').read_bytes()
    count = 0
    for src, dest in resources():
        # Android assets are generated locally and absent on a clean checkout.
        if check and dest.parent == android and not android.exists():
            continue
        count += 1
        expected = combined if src == client / 'hub.js' else src.read_bytes()
        if src == client / 'links.js':
            expected = expected.replace(b'// TRANSFERS_MODULE', (client / 'transfers.js').read_bytes())
        if src == client / 'studio.css':
            expected += b'\n' + (client / 'workbench.css').read_bytes()
            expected += b'\n' + (client / 'transfers.css').read_bytes() + b'\n' + collect_css
        if src == client / 'workbench.css':
            expected += b'\n' + collect_css
        if src == client / 'hub.js' and dest.parent in (desktop / 'mobile', here / 'windows' / 'lan'):
            # Legacy LAN viewer has neither a private collection vault nor a studio sheet.
            expected = hub
        if dest == desktop / 'hub.js':
            bridge = (desktop / 'harvest_bridge.js').read_bytes()
            assert b'function cinema(){' in expected
            expected = expected.replace(b'function cinema(){', bridge+b'\n function cinema(){', 1)
        if dest.is_file() and expected == dest.read_bytes():
            continue
        if check:
            stale.append(str(dest.relative_to(project)))
        else:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(expected)
    if stale:
        raise SystemExit('Run python native/prepare.py to update these copies\n' + '\n'.join(stale))
    for js in sorted(common.glob('*.js')):
        subprocess.run(['node', '--check', js], check=True)
    subprocess.run(['node', here / 'smoke.cjs'], check=True)
    print(f'Shwann shared assets verified ({count} files)')


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Read-only verification of platform copies')
    sync(parser.parse_args().check)
