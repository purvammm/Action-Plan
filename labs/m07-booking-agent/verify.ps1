# Lab 7 verification for PowerShell (run it in the lab folder): the offline tests, then the 20 scripted
# conversations. Ends with PASS or FAIL. Usage: ./verify.ps1 [-Starter] [-Live]
#   -Starter   test and run your starter/ instead of solution/
#   -Live      call the local model through Ollama again, recording to out/model-calls.jsonl (resumable; 40 to 90
#              minutes on a laptop CPU)
param([switch]$Starter, [switch]$Live)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Write-Output "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
    Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "$pkg/booking_agent")) {
    Write-Output "$pkg/booking_agent is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
    Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "../shared/pravah_api") -or -not (Test-Path "../data/pravah/agent-scenarios")) {
    Write-Output "../shared/pravah_api or ../data/pravah is missing: keep this lab next to shared/ and data/, as in the repository"
    Write-Output "FAIL"; exit 1
}
$extra = @()
if ($Live) { $extra += "--live" }

Write-Output "Lab 7 verification, step 1 of 2: tests on $pkg/ (no model calls)"
$previous = $env:BOOKING_PKG
$env:BOOKING_PKG = $pkg
try {
    uv run --quiet python -m pytest -q
    $tests = $LASTEXITCODE
} finally {
    $env:BOOKING_PKG = $previous
}
if ($tests -ne 0) {
    Write-Output "Work through the steps in order: tests/test_stepN_*.py check step N on its own (they run first), and a"
    Write-Output "NotImplementedError names the step that a test is waiting for."
    Write-Output "FAIL"; exit 1
}
Write-Output ""
Write-Output "Lab 7 verification, step 2 of 2: the 20 scripted conversations through $pkg/"
foreach ($f in @("out/traces", "out/report.json")) { if (Test-Path $f) { Remove-Item -Recurse -Force $f } }
Push-Location $pkg
try {
    uv run --quiet python -m booking_agent.run @extra
    $code = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $code
