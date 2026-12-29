# Lab 12a verification for Windows PowerShell (run inside the lab folder): the offline tests, then the recorded run
# replayed through your evaluation code, or your own run judged by the syllabus rule. Ends with PASS or FAIL.
# Usage: ./verify.ps1 [-Starter] [-Run DIR [-Kind intake]] [-Live]
#   (no switch)   tests on solution/, then fixtures/ replayed (offline, no model, a few seconds)
#   -Starter      the same for your starter/ (FAIL until the five steps are done)
#   -Run DIR      PASS only when DIR/test-tuned.jsonl beats the few-shot baseline by at least 0.10 macro-F1
#   -Live         re-run the tuned GGUF in Ollama on the 240 test tickets and judge it by the rule
param([switch]$Starter, [string]$Run = "", [string]$Kind = "routing", [switch]$Live)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
  Write-Output "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "$pkg/pravah_router")) {
  Write-Output "$pkg/pravah_router is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
  Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "../data/pravah/tickets")) {
  Write-Output "../data/pravah is missing: keep labs/data/pravah next to this lab, as in the repository"; Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "fixtures/results.json")) {
  Write-Output "fixtures/ is incomplete (results.json missing): clone the repository to replay the recorded run"
  Write-Output "FAIL"; exit 1
}
$replay = @()
if ($Live) { $replay += "--live" }
if ($Run -ne "") {
  if (-not (Test-Path $Run -PathType Container)) { Write-Output "-Run needs an existing folder"; Write-Output "FAIL"; exit 2 }
  $replay += @("--run", (Resolve-Path $Run).Path, "--kind", $Kind)
}

Write-Output "Lab 12a verification, step 1 of 2: tests on $pkg/ (no model, no GPU)"
$env:M12_PKG = $pkg
uv run --quiet python -m pytest -q
if ($LASTEXITCODE -ne 0) {
  Write-Output "Work through the steps in order: tests/test_stepN_*.py check step N on its own (they run first), and a"
  Write-Output "NotImplementedError names the step that a test is waiting for."
  Write-Output "FAIL"; exit 1
}
Write-Output ""
$what = if ($replay.Count -eq 0) { "the recorded run replayed" } else { "your run judged" }
Write-Output "Lab 12a verification, step 2 of 2: $what through $pkg/"
Push-Location $pkg
try {
  uv run --quiet python -m pravah_router.replay @replay
  $code = $LASTEXITCODE
} finally {
  Pop-Location
}
exit $code
