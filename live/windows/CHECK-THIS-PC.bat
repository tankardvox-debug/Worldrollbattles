@echo off
rem Checks that this PC has everything the stream needs (Node, Chrome, ffmpeg, the stream key) and says what to install.
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node.js is not installed. In a Command Prompt run:  winget install OpenJS.NodeJS.LTS & pause & exit /b 1)
node live\stream\supervisor-win.mjs --doctor
echo.
echo ---- Three things that caught people out on the first Windows test ----
echo 1. You just installed Node, Chrome or ffmpeg with winget and this window says it is missing?  Windows only hands the new PATH to programs started AFTER a restart of File Explorer.
echo    Fix: Ctrl+Shift+Esc ^> Processes ^> "Windows Explorer" ^> right-click ^> Restart.  (Or sign out of Windows and back in.)  Then double-click the .bat again.
echo 2. YouTube "Auto-stop" ends a broadcast for good when the stream drops once. For testing turn it OFF (YouTube Studio ^> the broadcast ^> Edit ^> Auto-start / Auto-stop). If a broadcast has ended: make a new one and run SET-VIDEO-ID.bat.
echo 3. The Windows taskbar can show over the bottom of the picture. START-STREAM-DUAL.bat and START-STREAM-VERTICAL.bat hide it for you; for START-STREAM.bat add  --hide-taskbar  or set Taskbar ^> Automatically hide.
echo    Two monitors: only the main one is sent (never both joined). See live\windows\README-WINDOWS.md.
echo.
pause
