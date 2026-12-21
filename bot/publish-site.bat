@echo off
cd /d "%~dp0"
robocopy ".." "D:\netlify-live-site" /MIR /XD "bot" ".git" "node_modules" ".netlify" > nul
cd /d "D:\netlify-live-site"
call netlify deploy --prod --dir=.
cd /d "%~dp0"
