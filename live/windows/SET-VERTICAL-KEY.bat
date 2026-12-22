@echo off
rem Saves the SECOND YouTube stream key (for the 9:16 phone stream) in %APPDATA%\wrb-live\stream.env as YT_STREAM_KEY_VERTICAL, OUTSIDE the project folder, like the first key.
rem Only needed for START-STREAM-DUAL.bat (the 16:9 and the 9:16 stream at the same time). YouTube allows one stream key per live stream: make a second broadcast (or a second stream key) in YouTube Studio for it.
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node.js is not installed. Run:  winget install OpenJS.NodeJS.LTS & pause & exit /b 1)
node live\stream\supervisor-win.mjs --set-key-vertical
pause
