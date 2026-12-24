# verify.ps1 for lab07 "SeatSaathi's workloads on kind".
# Runs this folder's verify.sh inside WSL through the shared wrapper and passes
# its exit code back. From PowerShell:  .\verify.ps1
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    & (Join-Path $PSScriptRoot '..\infra\verify.ps1') @args
    $code = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $code
