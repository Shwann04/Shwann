$compiler="$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /win32icon:studio.ico /reference:SDK/lib/net462/Microsoft.Web.WebView2.Core.dll /reference:SDK/lib/net462/Microsoft.Web.WebView2.WinForms.dll /out:Shwann.exe Desktop.cs
if ($LASTEXITCODE -ne 0){throw "Desktop build failed"}
