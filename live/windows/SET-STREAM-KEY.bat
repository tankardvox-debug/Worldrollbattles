@echo off
rem Saves your YouTube stream key in %APPDATA%\wrb-live\stream.env, OUTSIDE the project folder (so it never goes into a zip or a backup, and nobody who gets the project gets your key).
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node.js is not installed. Run:  winget install OpenJS.NodeJS.LTS & pause & exit /b 1)
node live\stream\supervisor-win.mjs --set-key
pause
