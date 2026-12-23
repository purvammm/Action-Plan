# verify.ps1 for lab01 "A container by hand".
# Run from this folder in PowerShell on Windows 11. It runs verify.sh inside WSL 2, which asks for
# your Linux password because the checks need root, and passes its exit code back.
# Start the box inside WSL first: sudo ./solution/box.sh up (or your starter/box.sh up).
$shared = Join-Path $PSScriptRoot '..\infra\verify.ps1'
if (Test-Path $shared) {
    & $shared @args
    exit $LASTEXITCODE
}
# Fallback when this folder was downloaded on its own: call WSL directly.
$wslPath = (& wsl.exe -e wslpath -a ($PSScriptRoot -replace '\\', '/')).Trim()
& wsl.exe -e bash -lc "cd '$wslPath' && sudo bash ./verify.sh"
exit $LASTEXITCODE
