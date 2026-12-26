$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$python='..\..\desktop\runtime\python.exe'
& .\desktop.ps1
& $python -B -X utf8 package.py
if ($LASTEXITCODE -ne 0){throw 'package failed'}
$compiler="$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$opts=@('/nologo','/target:winexe','/platform:x64','/optimize+','/win32icon:studio.ico','/reference:System.IO.Compression.dll','/reference:Microsoft.CSharp.dll')
& $compiler @opts /define:REMOVE /resource:manifest.txt,files /out:Uninstall.exe Setup.cs
if ($LASTEXITCODE -ne 0){throw 'uninstaller build failed'}
& $compiler @opts /resource:Uninstall.exe,remove /resource:payload.zip,payload /resource:sha.txt,hash /out:..\releases\Shwann-2.4.2-Setup-x64.exe Setup.cs
if ($LASTEXITCODE -ne 0){throw 'installer build failed'}
