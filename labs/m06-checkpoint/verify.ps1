# Phase 2 checkpoint verification for PowerShell (run it in the checkpoint folder): the build tests, the planted
# index (before), your fixed index (after) and the grader. Ends with PASS or FAIL. Needs PostgreSQL with pgvector
# (docker compose up -d) and labs 2, 5 and 6 next to this folder. Usage: ./verify.ps1 [-Starter] [-Live]
#   -Starter   grade your starter/ instead of the reference fix in solution/
#   -Live      answers and verdicts that no recording matches, from the local model through Ollama
param([switch]$Starter, [switch]$Live)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Write-Output "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
    Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "$pkg/ingest.py")) {
    Write-Output "$pkg/ingest.py is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
    Write-Output "FAIL"; exit 1
}
foreach ($dir in @("../m06-pravah-mitra-v1", "../m05-pravah-mitra-v0", "../m02-llmkit/solution")) {
    if (-not (Test-Path $dir)) { Write-Output "labs 2, 5 and 6 must sit next to this folder, as in the repository"; Write-Output "FAIL"; exit 1 }
}
$status = 0
Write-Output "Checkpoint verification, step 1 of 4: the build tests on $pkg/ (no model calls, no database)"
$previous = $env:CHECKPOINT_PKG
$env:CHECKPOINT_PKG = $pkg
try {
    uv run --quiet python -m pytest -q
    if ($LASTEXITCODE -ne 0) { $status = 1 }
} finally {
    $env:CHECKPOINT_PKG = $previous
}
Write-Output ""
Write-Output "Checkpoint verification, step 2 of 4: the planted index, before the fix"
uv run --quiet python -m checkpoint.run planted | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Output "the planted run failed: run it alone to see why"; $status = 1 }
Write-Output "  written out/before.md and out/before.json"
Write-Output ""
Write-Output "Checkpoint verification, step 3 of 4: the fixed index built by $pkg/ingest.py"
$extra = @()
if ($Live) { $extra += "--live" }
$lines = uv run --quiet python -m checkpoint.run fixed --pkg $pkg @extra
if ($LASTEXITCODE -ne 0) { $status = 1 }
$show = $false
foreach ($line in $lines) { if ($line -like "# Before and after*") { $show = $true }; if ($show) { Write-Output $line } }
Write-Output ""
Write-Output "Checkpoint verification, step 4 of 4: the success criteria"
$grade = uv run --quiet python -m checkpoint.grade --pkg $pkg
if ($LASTEXITCODE -ne 0) { $status = 1 }
foreach ($line in $grade) { if ($line -ne "PASS" -and $line -ne "FAIL") { Write-Output $line } }
if ($status -eq 0) { Write-Output "PASS" } else { Write-Output "FAIL" }
exit $status
