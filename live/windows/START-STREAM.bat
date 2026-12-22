@echo off
rem WORLD ROLL BATTLES LIVE: one click to go live from this Windows PC.
rem Starts the bridge, opens the show full screen in Chrome and sends it to YouTube (RTMPS).
rem First time: double-click CHECK-THIS-PC.bat, then SET-STREAM-KEY.bat and SET-VIDEO-ID.bat (the broadcast whose chat votes). Close this window (or press Ctrl+C) to stop the stream.
rem The YouTube chat is read by default: the broadcast is WRB_VIDEO_ID in %APPDATA%\wrb-live\stream.env. If none is set it asks once and saves it. Add --no-chat to go live without chat.
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node.js is not installed. In a Command Prompt run:  winget install OpenJS.NodeJS.LTS  then close it and double-click this file again. & pause & exit /b 1)
echo Starting the stream. Do not use this PC's main screen for anything else while it runs: the show is on it.
echo (Taskbar over the picture?  Add  --hide-taskbar  to the line below.  Phone layout: START-STREAM-VERTICAL.bat.  Both: START-STREAM-DUAL.bat.)
node live\stream\supervisor-win.mjs %*
echo.
echo The stream has stopped.
pause
