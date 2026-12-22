@echo off
rem WORLD ROLL BATTLES LIVE, both at once: the 16:9 show on the MAIN monitor (your normal stream key) and the 9:16 phone view on the monitor to its RIGHT (the second key, SET-VERTICAL-KEY.bat).
rem One show, one sound, two pictures: both come from the same engine, so they cannot disagree. Needs two monitors side by side, both at 100% scaling, the main one on the left.
rem Monitor sizes other than 1920x1080:  START-STREAM-DUAL.bat --monitor-size 2560x1440      Second monitor somewhere else:  --v-offset-x 1920 (its left edge on the Windows desktop)
rem Chat is read from ONE broadcast (the one in SET-VIDEO-ID.bat). If the 9:16 stream is a different broadcast its viewers can still play in the chat of the first one.
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node.js is not installed. In a Command Prompt run:  winget install OpenJS.NodeJS.LTS  then close it and double-click this file again. & pause & exit /b 1)
echo Starting both streams. Do not use either monitor for anything else while it runs: the show is on them.
node live\stream\supervisor-win.mjs --layout dual --hide-taskbar %*
echo.
echo The streams have stopped.
pause
