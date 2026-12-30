# Phase 4 checkpoint verification for PowerShell (run it in the checkpoint folder): the harness tests, the replay of
# recorded chat inputs through v12, v13 and your v14, the cost gate, the worst-case replay of the attacks, the evidence
# runs and the grader. Ends with PASS or FAIL.
# Usage: ./verify.ps1 [-Starter] [-Live]
#   -Starter   grade your starter/ instead of the reference in solution/
#   -Live      the model calls your prompt or fixes need and no recording has, through Ollama, into out/model-calls.jsonl
param([switch]$Starter, [switch]$Live)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Write-Output "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
    Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "$pkg/fixes.py")) {
    Write-Output "$pkg/fixes.py is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
    Write-Output "FAIL"; exit 1
}
foreach ($d in @("../data/pravah/attacks/incident-m12", "../shared/pravah_api", "../m02-llmkit/solution",
                 "../m05-pravah-mitra-v0", "../m06-pravah-mitra-v1", "../m07-booking-agent", "../m10-eval-gate",
                 "../m11-break-and-defend")) {
    if (-not (Test-Path $d)) {
        Write-Output "$d is missing: keep this folder next to data/, shared/ and labs 2, 5, 6, 7, 10 and 11, as in the repository"
        Write-Output "FAIL"; exit 1
    }
}
$env:PYTHONDONTWRITEBYTECODE = "1"
$extra = @()
if ($Live) { $extra += "--live" }
$status = 0

Write-Output "Checkpoint verification, step 1 of 5: the harness tests (no model, no server)"
uv run --quiet python -m pytest -q
if ($LASTEXITCODE -ne 0) { $status = 1 }
Write-Output ""
Write-Output "Checkpoint verification, step 2 of 5: recorded chat inputs replayed through v12, v13 and $pkg/'s v14"
uv run --quiet python -m checkpoint.replay --pkg $pkg
if ($LASTEXITCODE -ne 0) { $status = 1 }
Write-Output ""
Write-Output "Checkpoint verification, step 3 of 5: compromised trajectories through the incident build and $pkg/'s fixes"
uv run --quiet python -m checkpoint.hijacked --pkg $pkg
if ($LASTEXITCODE -ne 0) { $status = 1 }
Write-Output ""
Write-Output "Checkpoint verification, step 4 of 5: the evidence runs, before (v13) and after ($pkg/)"
foreach ($f in @("out/evidence.json", "out/evidence.md")) { if (Test-Path $f) { Remove-Item -Force $f } }
$lines = uv run --quiet python -m checkpoint.evidence --pkg $pkg @extra
$inTable = $false
foreach ($line in $lines) {
    if ($line -like "| Measure*") { $inTable = $true }
    if ($line -like "## Replay*") { $inTable = $false }
    if ($inTable) { Write-Output $line }
}
$gate = uv run --quiet python -m checkpoint.costgate --pkg $pkg
$gate | Select-Object -Last 1
Write-Output ""
Write-Output "Checkpoint verification, step 5 of 5: the success criteria"
$grade = uv run --quiet python -m checkpoint.grade --pkg $pkg
if ($LASTEXITCODE -ne 0) { $status = 1 }
$grade | Where-Object { $_ -ne "PASS" -and $_ -ne "FAIL" }
if ($status -eq 0) { Write-Output "PASS" } else { Write-Output "FAIL" }
exit $status
