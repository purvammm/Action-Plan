# Lab 6 verification for PowerShell (run it in the lab folder): the offline tests, then the evaluation (what
# `make eval` runs). Ends with PASS or FAIL. Needs PostgreSQL with pgvector (docker compose up -d); Ollama only for
# texts whose vectors are not recorded, and for -Live. Usage: ./verify.ps1 [-Starter] [-Live] [-Reembed]
#   -Starter   test and evaluate your starter/ instead of solution/
#   -Live      v0 and v1 answers and the judge's verdicts again with LIVE_MODEL into out/ (resumable; hours on a CPU)
#   -Reembed   embed every text again with your Ollama instead of using the recorded vectors
param([switch]$Starter, [switch]$Live, [switch]$Reembed)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Write-Output "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
    Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "$pkg/mitra_v1")) {
    Write-Output "$pkg/mitra_v1 is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
    Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "../m05-pravah-mitra-v0") -or -not (Test-Path "../m02-llmkit/solution")) {
    Write-Output "../m05-pravah-mitra-v0 or ../m02-llmkit/solution is missing: keep labs 2 and 5 next to this lab, as in the repository"
    Write-Output "FAIL"; exit 1
}
$extra = @()
if ($Live) { $extra += "--live" }
if ($Reembed) { $extra += "--reembed" }

Write-Output "Lab 6 verification, step 1 of 2: tests on $pkg/ (no model calls)"
$previous = $env:MITRA_PKG
$env:MITRA_PKG = $pkg
try {
    uv run --quiet python -m pytest -q
    $tests = $LASTEXITCODE
} finally {
    $env:MITRA_PKG = $previous
}
if ($tests -ne 0) {
    Write-Output "The first failing test above names the step to fix (test_step1_... is step 1)."
    Write-Output "FAIL"; exit 1
}
Write-Output ""
Write-Output "Lab 6 verification, step 2 of 2: the evaluation of $pkg/ (make eval)"
foreach ($f in @("out/report.md", "out/report.json")) { if (Test-Path $f) { Remove-Item -Force $f } }
Push-Location $pkg
try {
    uv run --quiet python -m mitra_v1.evaluate @extra
    $code = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $code
