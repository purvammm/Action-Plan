# verify.ps1 for lab03 "Run SeatSaathi with Compose".
# Runs this folder's verify.sh inside WSL 2 and passes its exit code back.
#
#   .\verify.ps1             checks .\work
#   .\verify.ps1 solution    checks the reference solution
$ErrorActionPreference = 'Stop'
$shared = Join-Path $PSScriptRoot '..\infra\verify.ps1'
Push-Location $PSScriptRoot
try {
    if (Test-Path $shared) {
        & $shared @args
        $code = $LASTEXITCODE
    }
    else {
        # Fallback when this folder was downloaded on its own: call WSL directly.
        $wslPath = (& wsl.exe -e wslpath -a ($PSScriptRoot -replace '\\', '/')).Trim()
        $quoted = ($args | ForEach-Object { "'" + ($_ -replace "'", "'\''") + "'" }) -join ' '
        & wsl.exe -e bash -lc "cd '$wslPath' && bash ./verify.sh $quoted"
        $code = $LASTEXITCODE
    }
}
finally {
    Pop-Location
}
exit $code
