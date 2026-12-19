# ReachDesk installer for Windows (PowerShell). Safe to re-run.
# Run:  powershell -ExecutionPolicy Bypass -File .\install.ps1
$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot

$py = $null
foreach ($c in @("py -3.13", "py -3.12", "py -3.11", "py -3.10", "python")) {
  try { & cmd /c "$c -c ""import sys; assert sys.version_info >= (3,10)""" 2>$null; if ($LASTEXITCODE -eq 0) { $py = $c; break } } catch {}
}
if (-not $py) { Write-Host "Python 3.10 or newer is required: https://www.python.org/downloads/"; exit 1 }

if (-not (Test-Path ".venv")) { & cmd /c "$py -m venv .venv" }
& .\.venv\Scripts\python.exe -m pip install --upgrade pip | Out-Null
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
& .\.venv\Scripts\python.exe -m reachdesk setup

Write-Host ""
Write-Host "Installed. ReachDesk starts in SIMULATION mode with Gmail disconnected."
Write-Host "  Start the app:      .\reachdesk.bat"
Write-Host "  Safe demo:          .\reachdesk.bat demo"
Write-Host "  Read next:          docs\GUIDE.md"
