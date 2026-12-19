@echo off
rem ReachDesk launcher (Windows).  reachdesk.bat | reachdesk.bat demo | reachdesk.bat <command>
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Run install.ps1 first.
  exit /b 1
)
if "%~1"=="" (
  ".venv\Scripts\python.exe" -m reachdesk serve
) else if "%~1"=="demo" (
  ".venv\Scripts\python.exe" -m reachdesk --home "%USERPROFILE%\.reachdesk-demo" demo
  ".venv\Scripts\python.exe" -m reachdesk --home "%USERPROFILE%\.reachdesk-demo" serve --no-sender --port 8766
) else (
  ".venv\Scripts\python.exe" -m reachdesk %*
)
