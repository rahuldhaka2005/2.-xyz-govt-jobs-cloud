@echo off
cd /d "%~dp0"
if exist "runtime\run.lock" del /f /q "runtime\run.lock"
set "XYZ_CHROME_PATH=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if not exist "%XYZ_CHROME_PATH%" set "XYZ_CHROME_PATH=C:\Program Files\Microsoft\Edge\Application\msedge.exe"
node --dns-result-order=ipv4first bot.js --publish --enrich --show
pause
