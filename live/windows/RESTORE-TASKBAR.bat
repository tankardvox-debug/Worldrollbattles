@echo off
rem Puts the Windows taskbar back to the setting it had before a stream hid it (START-STREAM-VERTICAL.bat and START-STREAM-DUAL.bat set it to "automatically hide" while they run and restore it when they stop).
rem Use this only if a stream window was killed instead of closed and the taskbar is still hidden. You can also switch it in Settings > Personalisation > Taskbar > Taskbar behaviours > Automatically hide the taskbar.
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node.js is not installed. Run:  winget install OpenJS.NodeJS.LTS & pause & exit /b 1)
node live\stream\supervisor-win.mjs --restore-taskbar
pause
