@echo off
rem Checks that this PC has everything the stream needs (Node, Chrome, ffmpeg, the stream key) and says what to install.
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node.js is not installed. In a Command Prompt run:  winget install OpenJS.NodeJS.LTS & pause & exit /b 1)
node live\stream\supervisor-win.mjs --doctor
pause
