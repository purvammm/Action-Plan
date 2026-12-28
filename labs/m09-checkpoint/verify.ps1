# Phase 3 checkpoint verification for PowerShell (run it in the checkpoint folder): the harness tests, the rehearsal
# build (before), your fix (after), the comparison and the grader. Ends with PASS or FAIL.
# Usage: ./verify.ps1 [-Starter] [-Live]
#   -Starter   grade your starter/ instead of the reference fix in solution/
#   -Live      the model calls your fix needs and no recording has, through Ollama, recorded to out/model-calls.jsonl
param([switch]$Starter, [switch]$Live)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Write-Output "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
    Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "$pkg/booking")) {
    Write-Output "$pkg/booking is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
    Write-Output "FAIL"; exit 1
}
foreach ($d in @("../shared/pravah_api", "../data/pravah/agent-scenarios", "../m07-booking-agent")) {
    if (-not (Test-Path $d)) {
        Write-Output "$d is missing: keep this folder next to shared/, data/ and m07-booking-agent/, as in the repository"
        Write-Output "FAIL"; exit 1
    }
}
$extra = @()
if ($Live) { $extra += "--live" }
$status = 0

Write-Output "Checkpoint verification, step 1 of 4: the harness tests (no model, no server)"
uv run --quiet python -m pytest -q
if ($LASTEXITCODE -ne 0) { $status = 1 }
Write-Output ""
Write-Output "Checkpoint verification, step 2 of 4: before, the rehearsal build (checkpoint/broken), replayed"
foreach ($f in @("out/before", "out/after-$pkg", "out/comparison.md")) { if (Test-Path $f) { Remove-Item -Recurse -Force $f } }
uv run --quiet python -m checkpoint.run before --pkg $pkg
Write-Output ""
Write-Output "Checkpoint verification, step 3 of 4: after, $pkg/ on the same scenarios"
uv run --quiet python -m checkpoint.run after --pkg $pkg @extra
Write-Output ""
Write-Output "Checkpoint verification, step 4 of 4: the comparison (out/comparison.md) and the success criteria"
$table = uv run --quiet python -m checkpoint.run compare --pkg $pkg
$table | Where-Object { $_ -like "|*" }
$grade = uv run --quiet python -m checkpoint.grade --pkg $pkg
if ($LASTEXITCODE -ne 0) { $status = 1 }
$grade | Where-Object { $_ -ne "PASS" -and $_ -ne "FAIL" }
if ($status -eq 0) { Write-Output "PASS" } else { Write-Output "FAIL" }
exit $status
