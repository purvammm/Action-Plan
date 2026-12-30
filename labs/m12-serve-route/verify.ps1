# Lab 12b verification for PowerShell (run inside the lab folder): the offline tests, then the recorded run replayed
# through your code (serving percentiles, every routing policy's quality, latency and cost, lab 13's path decision and
# the recommended policy file). Ends with PASS or FAIL.
# Usage: ./verify.ps1 [-Starter] [-Live]
#   (no switch)   tests on solution/, then fixtures/ replayed (offline, no model, about 15 seconds)
#   -Starter      the same for your starter/ (FAIL until the five steps are done)
#   -Live         llama-server with the tuned GGUF and the low tier's stand-in in Ollama (see verify.sh)
param([switch]$Starter, [switch]$Live)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
  Write-Output "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "$pkg/pravah_serve")) {
  Write-Output "$pkg/pravah_serve is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
  Write-Output "FAIL"; exit 1
}
foreach ($dep in @("../data/pravah/tickets", "../m12-small-model/solution/pravah_router", "../m10-eval-gate/solution/evalgate",
                   "../m06-pravah-mitra-v1", "../m05-pravah-mitra-v0", "../m02-llmkit/solution")) {
  if (-not (Test-Path $dep)) {
    Write-Output "$dep is missing: this lab imports labs 2, 5, 6, 10 and 12a and the shared data; keep the course's labs/"
    Write-Output "folder together, as in the repository"; Write-Output "FAIL"; exit 1
  }
}
if (-not (Test-Path "fixtures/results.json")) {
  Write-Output "fixtures/ is incomplete (results.json missing): clone the repository to replay the recorded run"
  Write-Output "FAIL"; exit 1
}
$replay = @()
if ($Live) { $replay += "--live" }

Write-Output "Lab 12b verification, step 1 of 2: tests on $pkg/ (no model, no GPU)"
$env:M12B_PKG = $pkg
uv run --quiet python -m pytest -q
if ($LASTEXITCODE -ne 0) {
  Write-Output "Work through the steps in order: tests/test_stepN_*.py check step N on its own, and a NotImplementedError"
  Write-Output "names the step that a test is waiting for."
  Write-Output "FAIL"; exit 1
}
Write-Output ""
$what = if ($Live) { "llama-server and Ollama, live" } else { "the recorded run replayed" }
Write-Output "Lab 12b verification, step 2 of 2: $what through $pkg/"
Push-Location $pkg
try {
  uv run --quiet python -m pravah_serve.replay @replay
  $code = $LASTEXITCODE
} finally {
  Pop-Location
}
exit $code
