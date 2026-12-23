# labs/infra/verify.ps1: run a lab's verify.sh inside WSL 2 from PowerShell on Windows.
#
# Each lab's own verify.ps1 calls this script and passes its arguments on, so from
# PowerShell you run, in the lab folder:
#   PS> .\verify.ps1              (or .\verify.ps1 solution, for labs that take an argument)
# It finds the lab folder (the folder of the calling verify.ps1, or the current folder
# when you run this script directly), turns it into a Linux path, runs
#   bash ./verify.sh ARGS
# there with `wsl.exe -e bash -lc` (a login shell, so ~/.local/bin is on PATH), and exits
# with verify.sh's exit code: 0 for PASS, 1 for FAIL, 2 if something needed is missing.
# A folder under \\wsl.localhost\<distro>\ or \\wsl$\<distro>\ runs in that distribution;
# a Windows folder (C:\...) runs in your default WSL distribution through /mnt/c.
#
# If PowerShell refuses to run scripts, run this once in the same window:
#   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
# (it lasts only until the window closes).
$ErrorActionPreference = 'Stop'

if (-not (Get-Command wsl.exe -ErrorAction SilentlyContinue)) {
    Write-Host 'verify.ps1: wsl.exe was not found. Install WSL 2 first: wsl --install -d Ubuntu-26.04'
    exit 2
}

$caller = $MyInvocation.PSCommandPath
if ($caller) {
    $labDir = Split-Path -Parent $caller
} else {
    $labDir = (Get-Location).ProviderPath
}
if (-not (Test-Path -LiteralPath (Join-Path $labDir 'verify.sh'))) {
    Write-Host "verify.ps1: there is no verify.sh in $labDir. Run this from a lab folder."
    exit 2
}

$distroArgs = @()
if ($labDir -match '^\\\\wsl(\.localhost|\$)\\([^\\]+)(\\.*)?$') {
    # \\wsl.localhost\Ubuntu-26.04\home\purvam\... -> /home/purvam/... in that distribution
    $distroArgs = @('-d', $Matches[2])
    $rest = $Matches[3]
    if (-not $rest) { $rest = '\' }
    $linuxDir = $rest -replace '\\', '/'
} else {
    $linuxDir = (& wsl.exe -e wslpath -a ($labDir -replace '\\', '/'))
    if ($LASTEXITCODE -ne 0 -or -not $linuxDir) {
        Write-Host "verify.ps1: wslpath could not translate $labDir to a Linux path."
        exit 2
    }
    $linuxDir = "$linuxDir".Trim()
}

function ConvertTo-BashWord([string]$s) {
    return "'" + ($s -replace "'", "'\''") + "'"
}
$quotedArgs = ($args | ForEach-Object { ConvertTo-BashWord "$_" }) -join ' '
$command = 'cd ' + (ConvertTo-BashWord $linuxDir) + ' && bash ./verify.sh ' + $quotedArgs

Write-Host "verify.ps1: running verify.sh in WSL: $linuxDir"
& wsl.exe @distroArgs -e bash -lc $command
exit $LASTEXITCODE
