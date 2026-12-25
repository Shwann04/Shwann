@echo off
setlocal
chcp 65001 >nul
set PYTHONUTF8=1
"%~dp0runtime\python.exe" -B -X utf8 "%~dp0manage.py" restore %*
set EXITCODE=%ERRORLEVEL%
pause
exit /b %EXITCODE%
