@echo off
setlocal EnableExtensions
cd /d "%~dp0"
set "PLAYWRIGHT_BROWSERS_PATH=%CD%\runtime\browsers"
where node >nul 2>nul || (echo Install Node.js 22 LTS or newer first. & pause & exit /b 1)
if not exist "node_modules\playwright\package.json" (
  call npm ci --no-fund --no-audit || (pause & exit /b 1)
)
if not exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" if not exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" (
  call npx playwright install chromium || (pause & exit /b 1)
)
echo XYZ GOVT JOBS PORTAL
echo 1. Safe preview - public sources, no upload
echo 2. Preview sources enabled in admin
echo 3. Publish enabled sources
echo 4. Clean expired jobs only
choice /C 1234 /N /M "Choose an option: "
set "opt=%ERRORLEVEL%"
if "%opt%"=="1" node bot.js
if "%opt%"=="2" node bot.js --remote
if "%opt%"=="3" node bot.js --publish
if "%opt%"=="4" node bot.js --cleanup
pause
endlocal
