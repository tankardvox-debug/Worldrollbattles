@echo off
rem Saves the link (or id) of your YouTube broadcast in %APPDATA%\wrb-live\stream.env as WRB_VIDEO_ID, OUTSIDE the project folder. START-STREAM.bat reads the chat of that broadcast.
rem YouTube gives each broadcast its own link: run this again when you make a new one (or make one broadcast you reuse).
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node.js is not installed. Run:  winget install OpenJS.NodeJS.LTS & pause & exit /b 1)
node live\stream\supervisor-win.mjs --set-video-id
pause
