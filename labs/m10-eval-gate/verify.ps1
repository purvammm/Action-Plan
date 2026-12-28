# Lab 10 verification for PowerShell (run it in the lab folder): the offline tests, then the gate exactly as CI runs
# it, twice: on the release's prompt, which must pass, and on the rush hotfix, which must fail. Ends with PASS or FAIL.
# It calls the same commands as `make gate`, so it needs uv but not make.
# Usage: ./verify.ps1 [-Starter] [-Live]
#   -Starter   test and gate your starter/ instead of solution/
#   -Live      let the gate send unrecorded calls to Ollama (for example after you change a prompt)
param([switch]$Starter, [switch]$Live)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Write-Output "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
    Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "$pkg/evalgate")) {
    Write-Output "$pkg/evalgate is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
    Write-Output "FAIL"; exit 1
}
foreach ($dep in @("../m06-pravah-mitra-v1", "../m05-pravah-mitra-v0", "../m02-llmkit/solution", "../data/pravah")) {
    if (-not (Test-Path $dep)) {
        Write-Output "$dep is missing: keep labs 2, 5 and 6 and data/ next to this lab, as in the repository"
        Write-Output "FAIL"; exit 1
    }
}
$offline = @()
if (-not $Live) { $offline = @("--offline") }

function Invoke-Gate([string[]]$extra) {
    # make gate: the suite, then the rules as tests; the exit code is pytest's (or the suite's, if it could not run)
    Push-Location $pkg
    try {
        uv run --quiet python -m evalgate.run --set smoke @offline @extra | Out-Host
        $code = $LASTEXITCODE
    } finally {
        Pop-Location
    }
    if ($code -ne 0) { return $code }
    $previous, $columns = $env:GATE_PKG, $env:COLUMNS
    $env:GATE_PKG, $env:COLUMNS = $pkg, "160"
    try {
        uv run --quiet python -m pytest gate -q --tb=no -rf --junitxml=out/eval-report.xml | Out-Host
        return $LASTEXITCODE
    } finally {
        $env:GATE_PKG, $env:COLUMNS = $previous, $columns
    }
}

Write-Output "Lab 10 verification, step 1 of 3: tests on $pkg/ (no model calls)"
$previous = $env:GATE_PKG
$env:GATE_PKG = $pkg
try {
    uv run --quiet python -m pytest -q
    $tests = $LASTEXITCODE
} finally {
    $env:GATE_PKG = $previous
}
if ($tests -ne 0) {
    Write-Output "The first failing test above names the step to fix (test_step2_... is step 2)."
    Write-Output "FAIL"; exit 1
}
Write-Output ""
Write-Output "Lab 10 verification, step 2 of 3: the gate as CI runs it (make gate), on the release's prompt"
$current = Invoke-Gate @()
Write-Output "exit code $current (0 = the gate passes)"
Write-Output ""
Write-Output "Lab 10 verification, step 3 of 3: the same gate on the rush hotfix (make gate PROMPT=mitra-answer-hotfix.v1)"
$hotfix = Invoke-Gate @("--prompt", "mitra-answer-hotfix.v1")
Write-Output "exit code $hotfix (non-zero = the gate fails, which is what blocks the merge)"
Write-Output ""
Write-Output "The judge's calibration (make calibrate)"
Push-Location $pkg
try { uv run --quiet python -m evalgate.calibrate } finally { Pop-Location }
Write-Output ""
$failed = (Test-Path "out/report.md") -and (Select-String -Path "out/report.md" -Pattern "FAIL" -Quiet)
if (($current -eq 0) -and ($hotfix -ne 0) -and (Test-Path "out/eval-report.xml") -and $failed) {
    Write-Output "check: the release's prompt passes the gate and the hotfix fails it, on the same 40 golden items"
    Write-Output "PASS"
} else {
    Write-Output "check: expected the release's prompt to pass (exit 0, got $current) and the hotfix to fail (got $hotfix)"
    Write-Output "FAIL"; exit 1
}
