"""Stage the tested local preview outside the source tree. Never alters releases."""
from pathlib import Path
import shutil

HERE=Path(__file__).resolve().parent
PROJECT=HERE.parent
DEST=PROJECT.parent/'Shwann-AI'
assert (DEST/'runtime').is_dir(), 'Install the model runtime first'
for sub in ('app','dist'):
    (DEST/sub).mkdir(exist_ok=True)
for file in ['station.py','runtime_check.py','runtime.json','engine.py']:
    shutil.copyfile(HERE/file,DEST/'app'/file)
shutil.copyfile(PROJECT/'dist/phone.html',DEST/'dist/phone.html')
shutil.copyfile(HERE/'README.md',DEST/'使用说明.md')
for name,arg in [('启动 AI 创作中心',''),('手机联动','--lan')]:
    contents = r'''@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "SHWANN_RUNTIME=%~dp0runtime"
set "PY=%LOCALAPPDATA%\Programs\Python\Python310\python.exe"
if not exist "%PY%" set "PY=python"
set "CHECK="
if /I "%~1"=="--check" set "CHECK=--check"
"%PY%" -B -X utf8 "app\station.py" MODE %CHECK%
if errorlevel 1 (
  if not defined CHECK pause
  exit /b 1
)
exit /b 0
'''.replace(' MODE ', ' '+arg+' ')
    (DEST/(name+'.cmd')).write_text(contents,encoding='ascii',newline='\r\n')
print('Local preview ready',DEST)
