@echo off
rem Measures whether the sound lines up with the picture on this PC (about a minute). Follow what it prints, then run it again until it says PASS.
rem To try a delay it suggests:  SYNC-CHECK.bat --audio-delay 0.2     (or --video-delay 0.2)
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node.js is not installed. Run:  winget install OpenJS.NodeJS.LTS & pause & exit /b 1)
node live\tools\sync-check.mjs --path win %*
pause
