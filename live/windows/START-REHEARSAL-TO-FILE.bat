@echo off
rem Records the show to a file instead of going live (to check the picture and sound before the real thing).
rem Records for as long as this window is open: the file is %USERPROFILE%\Videos\wrb-rehearsal.flv. Press Ctrl+C to stop.
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node.js is not installed. Run:  winget install OpenJS.NodeJS.LTS & pause & exit /b 1)
node live\stream\supervisor-win.mjs --sink "file:%USERPROFILE%\Videos\wrb-rehearsal.flv" --host-query "crowd=3" %*
pause
