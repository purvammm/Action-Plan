@echo off
rem ReachDesk launcher for Windows.
rem   reachdesk.bat            start your desk (http://127.0.0.1:8765) and the simulation sender
rem   reachdesk.bat demo       fictional demo in %USERPROFILE%\.reachdesk-demo (http://127.0.0.1:8766)
rem   reachdesk.bat open       reopen the running app in your browser
rem   reachdesk.bat COMMAND    any other command: find, connectors, pause, backup, sender status, report ...
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo ReachDesk is not installed yet. In PowerShell, run this in this folder:
  echo     powershell -ExecutionPolicy Bypass -File .\install.ps1
  pause
  exit /b 1
)
if "%~1"=="" goto serve
if /i "%~1"=="demo" goto demo
".venv\Scripts\python.exe" -m reachdesk %*
exit /b %ERRORLEVEL%

:serve
echo Starting ReachDesk. Keep this window open while you use it. Press Ctrl+C here to stop.
".venv\Scripts\python.exe" -m reachdesk serve
exit /b %ERRORLEVEL%

:demo
".venv\Scripts\python.exe" -m reachdesk --home "%USERPROFILE%\.reachdesk-demo" demo %2
if errorlevel 1 exit /b 1
echo Starting the demo. Keep this window open. Press Ctrl+C here to stop.
".venv\Scripts\python.exe" -m reachdesk --home "%USERPROFILE%\.reachdesk-demo" serve --no-sender --port 8766
exit /b %ERRORLEVEL%
