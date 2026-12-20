# ReachDesk installer for Windows. Works in Windows PowerShell 5.1 and PowerShell 7. Safe to re-run.
# Run it from the ReachDesk folder:
#     powershell -ExecutionPolicy Bypass -File .\install.ps1
# It creates .venv in this folder, installs the pinned dependencies, then creates your private data folder
# (%USERPROFILE%\.reachdesk unless REACHDESK_HOME is set), the signing keys and the starter employer registry.

# Native tools (pip) write warnings to stderr; check exit codes instead of treating stderr as failure.
$ErrorActionPreference = "Continue"
Set-Location -Path $PSScriptRoot

function Fail([string]$Message) {
  Write-Host ""
  Write-Host $Message -ForegroundColor Red
  exit 1
}

function Test-Python([string]$Exe, [string[]]$Pre) {
  if (-not (Get-Command $Exe -ErrorAction SilentlyContinue)) { return $false }
  try {
    $global:LASTEXITCODE = 1
    & $Exe @Pre -c "import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)" 2>&1 | Out-Null
    return ($LASTEXITCODE -eq 0)
  } catch {
    return $false
  }
}

Write-Host "ReachDesk installer"
Write-Host "Folder: $PSScriptRoot"

# 1. Find Python 3.10 or newer (prefer 3.13/3.12 through the py launcher).
$candidates = @(
  @{ Exe = "py"; Pre = @("-3.13") }, @{ Exe = "py"; Pre = @("-3.12") }, @{ Exe = "py"; Pre = @("-3.11") },
  @{ Exe = "py"; Pre = @("-3.10") }, @{ Exe = "py"; Pre = @("-3") },
  @{ Exe = "python"; Pre = @() }, @{ Exe = "python3"; Pre = @() }
)
$found = $null
foreach ($c in $candidates) {
  if (Test-Python $c.Exe $c.Pre) { $found = $c; break }
}
if (-not $found) {
  Fail ("Python 3.10 or newer was not found.`n" +
        "Install Python 3.12 or 3.13 (64-bit) from https://www.python.org/downloads/windows/ and tick " +
        "'Add python.exe to PATH',`nor run:  winget install -e --id Python.Python.3.12`n" +
        "Then open a NEW PowerShell window and run this installer again.")
}
$version = & $found.Exe @($found.Pre) -c "import sys; print('%d.%d.%d' % sys.version_info[:3])"
Write-Host "Using Python $version ($($found.Exe) $($found.Pre -join ' '))"

# 2. Virtual environment in .venv
$venvPy = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
if ($PSVersionTable.PSEdition -eq "Core" -and -not $IsWindows) {
  $venvPy = Join-Path $PSScriptRoot ".venv/bin/python"   # lets this script be tested on macOS/Linux
}
if (-not (Test-Path $venvPy)) {
  Write-Host "Creating the virtual environment (.venv)..."
  & $found.Exe @($found.Pre) -m venv .venv
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path $venvPy)) { Fail "Could not create the virtual environment in .venv" }
}

# 3. Dependencies (exact versions from requirements.txt)
Write-Host "Installing dependencies (1-3 minutes)..."
& $venvPy -m pip install --disable-pip-version-check --upgrade pip
if ($LASTEXITCODE -ne 0) { Write-Host "pip could not upgrade itself; continuing with the bundled pip." -ForegroundColor Yellow }
& $venvPy -m pip install --disable-pip-version-check -r requirements.txt
if ($LASTEXITCODE -ne 0) { Fail "Installing dependencies failed. Check your internet connection and the messages above." }

# 4. Private data folder, signing keys, starter registry
& $venvPy -m reachdesk setup
if ($LASTEXITCODE -ne 0) { Fail "ReachDesk setup failed (see the messages above)." }

Write-Host ""
Write-Host "Installed. ReachDesk starts in SIMULATION mode with Gmail disconnected." -ForegroundColor Green
Write-Host "  Safe demo with fictional data:  .\reachdesk.bat demo"
Write-Host "  Your desk:                      .\reachdesk.bat"
Write-Host "  Reopen the browser later:       .\reachdesk.bat open"
Write-Host "  Pause all sending:              .\reachdesk.bat pause"
Write-Host "  Windows guide:                  docs\WINDOWS.md"
