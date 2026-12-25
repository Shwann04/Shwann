"""Build an unsigned APK with Android SDK 35 and a local JDK, without reading signing keys."""
import os, pathlib, shutil, subprocess, sys, tempfile, zipfile
P = pathlib.Path
root = P(__file__).resolve().parent
sdk = P(os.environ['ANDROID_HOME'])
tools = sdk / 'build-tools' / os.getenv('SHWANN_BUILD_TOOLS', '35.0.0')
platform = sdk / 'platforms/android-35/android.jar'
jdk = P(os.environ['JAVA_HOME']) / 'bin'
ext = '.exe' if os.name == 'nt' else ''
out = root / 'out'
out.mkdir(exist_ok=True)
def run(*args):
    subprocess.run(list(map(str, args)), check=True)
run(sys.executable, root.parent / 'prepare.py')
with tempfile.TemporaryDirectory() as tmp:
    d = P(tmp)
    (d/'res/drawable').mkdir(parents=True)
    (d/'classes').mkdir()
    shutil.copyfile(root/'assets/icon192.png', d/'res/drawable/launcher.png')
    aapt = tools/('aapt2'+ext)
    run(aapt,'compile','--dir',d/'res','-o',d/'resources.zip')
    # aapt2 on Windows cannot reliably open absolute paths with non-ASCII characters.
    shutil.copyfile(platform, d/'android.jar')
    shutil.copyfile(root/'AndroidManifest.xml', d/'AndroidManifest.xml')
    shutil.copytree(root/'assets', d/'assets')
    subprocess.run([str(aapt),'link','-o','app.apk','-I','android.jar','--manifest','AndroidManifest.xml','-A','assets','resources.zip'],cwd=d,check=True)
    run(jdk/('javac'+ext),'-encoding','UTF-8','--release','8','-classpath',platform,'-d',d/'classes',root/'src/MainActivity.java')
    run(jdk/('java'+ext),'-cp',tools/'lib/d8.jar','com.android.tools.r8.D8','--lib',platform,'--min-api','29','--output',d,*(d/'classes').rglob('*.class'))
    with zipfile.ZipFile(d/'app.apk','a',zipfile.ZIP_DEFLATED) as z:
        z.write(d/'classes.dex','classes.dex')
    run(tools/('zipalign'+ext),'-f','4',d/'app.apk',out/'Shwann-unsigned.apk')
print(out/'Shwann-unsigned.apk')
