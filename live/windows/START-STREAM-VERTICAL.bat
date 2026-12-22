@echo off
rem WORLD ROLL BATTLES LIVE, 9:16 only: the phone view (1080 x 1920 layout, sent as 720 x 1280) goes out on your normal stream key. The 16:9 START-STREAM.bat is not changed and still works on its own.
rem The Windows taskbar is set to auto-hide while this runs and put back when it stops (RESTORE-TASKBAR.bat puts it back if the window was killed).
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node.js is not installed. In a Command Prompt run:  winget install OpenJS.NodeJS.LTS  then close it and double-click this file again. & pause & exit /b 1)
echo Starting the 9:16 stream. The show sits in the top-left corner of the main monitor. Do not use that corner for anything else while it runs.
node live\stream\supervisor-win.mjs --layout vertical --hide-taskbar %*
echo.
echo The stream has stopped.
pause
