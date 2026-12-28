"""Verify the local Station installation against pinned upstream digests."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import zipfile
import tempfile

BASE=Path(__file__).resolve().parent
DEST=Path(os.environ.get('SHWANN_RUNTIME',BASE.parent/'runtime' if BASE.parent.name=='Shwann-AI' else BASE.parents[1]/'Shwann-AI/runtime')).resolve()
MANIFEST=json.loads((BASE/'runtime.json').read_text('utf8'))

def matches(path, expected):
    if not path.is_file():
        return False
    digest=hashlib.sha256()
    with path.open('rb') as src:
        for block in iter(lambda:src.read(4*1024*1024), b''):
            digest.update(block)
    return digest.hexdigest()==expected

def obtain(path,urls,digest,install):
    if matches(path,digest):
        return
    if path.exists():
        raise RuntimeError(f'Unexpected content in {path}. Move it aside and retry.')
    if not install:
        raise FileNotFoundError(path)
    with tempfile.TemporaryDirectory(dir=DEST) as temp:
        part=Path(temp)/'download'
        for url in urls:
            proc=subprocess.run(['curl.exe','--proto','=https','--proto-redir','=https','-fL','--retry','2','--connect-timeout','20',
                                 '--max-time','1800','-o',str(part),url])
            if not proc.returncode and matches(part,digest):
                part.replace(path)
                return
        raise RuntimeError('Download failed verification for '+path.name)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--install',action='store_true',help='Download missing engines and models (about 8.3 GB)')
    args=parser.parse_args()
    if args.install:
        DEST.mkdir(parents=True,exist_ok=True)
    for engine in MANIFEST['engines']:
        name=engine['folder']
        archive=DEST/(name+'.zip')
        obtain(archive,[engine['url']],engine['sha256'],args.install)
        folder=DEST/name
        with zipfile.ZipFile(archive) as z:
            if args.install and not folder.exists():
                z.extractall(folder)
            for f in z.infolist():
                if not f.is_dir() and not matches(folder/f.filename,hashlib.sha256(z.read(f)).hexdigest()):
                    raise RuntimeError('Engine file mismatch: '+f.filename)
        print('OK',name)
    for repo,filename,size,digest in MANIFEST['models']:
        path=DEST/Path(filename).name
        obtain(path,[f'https://modelscope.cn/models/{repo}/resolve/master/{filename}',
                     f'https://huggingface.co/{repo}/resolve/main/{filename}'],digest,args.install)
        assert path.stat().st_size==size
        print('OK',path.name)
if __name__=='__main__':
    main()
