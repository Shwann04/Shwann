from pathlib import Path
import subprocess,os,plistlib,struct,sys,shutil,hashlib
here=Path(__file__).resolve().parent
toolroot=Path(os.getenv('SHWANN_CROSS_TOOLS',here.parent)).resolve()
tools=toolroot/'mac-tools'
mac=here/'mac-source'
build=here/'darwin'
build.mkdir(exist_ok=True)
os.chdir(build)
sys.path.insert(0,str(tools))
import pydmg
from macholib.MachO import MachO
def txt(f):return f.read_text('utf-8-sig')
def put(f,t):Path(f).write_text(t,encoding='utf8')
for name in ['Mac.h','Shwann.m']:shutil.copyfile(mac/name,build/name)
z=toolroot/'ios-tools/ziglang/zig.exe'
ld=toolroot/'ios-tools/rust-lld.exe'
defs=txt(mac/'frameworks.py')
Path('Toolchain').mkdir(exist_ok=True)
fat=bytearray(struct.pack('>II',0xcafebabe,2)+bytes(40))
for i,(arch,cpu,sub) in enumerate([('x86_64',0x1000007,3),('arm64',0x100000c,0)]):
 exec(defs.replace('arm64-macos',arch+'-macos'))
 subprocess.run([z,'clang','-target',arch+'-apple-macos11.0','-Os','-fobjc-arc','-fblocks','-c','Shwann.m','-o',arch+'.o'],check=True)
 subprocess.run([ld,'-flavor','darwin','-arch',arch,'-platform_version','macos','11.0','14.0','-pie','-dead_strip','-adhoc_codesign','-o',arch,arch+'.o',*libs],check=True)
 data=Path(arch).read_bytes()
 fat+=bytes(-len(fat)%16384)
 struct.pack_into('>IIIII',fat,8+i*20,cpu,sub,len(fat),len(data),14)
 fat+=data
rc=next((tools/'rc').rglob('rcodesign.exe'))
root=Path('Shwann 2.4.6')
app=root/'Shwann.app'
p=app/'Contents'
exe=p/'MacOS/Shwann'
exe.parent.mkdir(exist_ok=True,parents=True)
exe.write_bytes(fat)
res=p/'Resources'
shutil.copytree(here/'mac-common',res,dirs_exist_ok=True)
icon=(res/'icon512.png').read_bytes()
(res/'Shwann.icns').write_bytes(struct.pack('>4sI4sI',b'icns',len(icon)+16,b'ic09',len(icon)+8)+icon)
(p/'Info.plist').write_bytes(plistlib.dumps(dict(CFBundleName='Shwann',CFBundleDisplayName='Shwann',CFBundleIdentifier='studio.shwann.mac',CFBundleExecutable='Shwann',CFBundleIconFile='Shwann.icns',CFBundleShortVersionString='2.4.6',CFBundleVersion='20406',CFBundleInfoDictionaryVersion='6.0',CFBundlePackageType='APPL',LSMinimumSystemVersion='11.0',NSHighResolutionCapable=True,NSPrincipalClass='NSApplication',CFBundleDevelopmentRegion='zh_CN',CFBundleLocalizations=['zh_CN','en'])))
subprocess.run([rc,'sign',app],check=True)
assert (p/'_CodeSignature/CodeResources').exists()
# Ad hoc signatures have no CMS certificate. Check included CodeDirectory hashes directly.
sealed=(p/'_CodeSignature/CodeResources').read_bytes()
entries=plistlib.loads(sealed)['files2']
for f in res.rglob('*'):
 if f.is_file():assert entries[f.relative_to(p).as_posix()]['hash2']==hashlib.sha256(f.read_bytes()).digest(),f

archs=MachO(str(exe)).headers
assert len(archs)==2 and {h.header.cputype for h in archs}=={0x01000007,0x0100000c}
for h in archs:
 assert any(c[0].cmd==0x1d for c in h.commands)
 assert any(c[0].cmd==0x32 and c[1].platform==1 for c in h.commands)
 code=exe.read_bytes()[h.offset:h.offset+h.size]
 sig=next(c[1] for c in h.commands if c[0].cmd==0x1d)
 blob=code[sig.dataoff:sig.dataoff+sig.datasize]
 magic,length,count=struct.unpack_from('>III',blob)
 assert magic==0xfade0cc0
 off=next(v for k,v in [struct.unpack_from('>II',blob,12+i*8) for i in range(count)] if k==0)
 cd=blob[off:]
 magic,total,ver,flags,base,ident,special,n,limit,sz,kind,_,bits=struct.unpack_from('>9I4B',cd)
 assert magic==0xfade0c02 and kind==2 and sz==32 and flags&2 and limit==sig.dataoff and special>=3
 block=1<<bits
 assert n==(limit+block-1)//block
 for i in range(n):
  assert hashlib.sha256(code[i*block:min(limit,(i+1)*block)]).digest()==cd[base+i*sz:base+(i+1)*sz]
 for idx,data in [(1,(p/'Info.plist').read_bytes()),(3,sealed)]:
  assert hashlib.sha256(data).digest()==cd[base-idx*sz:base-(idx-1)*sz]
 print('Mach-O CPU' ,h.header.cputype,'size',h.size)
put(root/'Install.txt','''Shwann 小帅子 2.4.6 · macOS 11+ · Apple silicon / Intel
将 Shwann.app 拖到“应用程序”文件夹，然后推出磁盘映像。
测试版采用本地签名，未经 Apple 开发者身份签名和公证。若 macOS 阻止启动，请使用网页版。
Drag Shwann.app to Applications and eject this disk image.
This ad-hoc build has no Developer ID or Apple notarization. If macOS blocks it, use the web version.
https://shwann.neighborlyhatch10.chatgpt.site/
''')
(here/'releases').mkdir(exist_ok=True)
dmg=here/'releases/Shwann-2.4.6-macOS-Universal.dmg'
put(root/'Applications','/Applications')
subprocess.run([tools/'make-shwann-dmg.exe',root,dmg],check=True)
assert pydmg.verify_data_checksum(dmg)
print('entries',pydmg.list_apple_entries(dmg,'/')[:1])
for f in root.rglob('*'):
 if f.is_file():
  path='/'+f.relative_to(root).as_posix()
  assert f.read_bytes()==pydmg.read_apple_file(dmg,path),f
print(dmg.name,dmg.stat().st_size,'verified',hashlib.sha256(dmg.read_bytes()).hexdigest())
