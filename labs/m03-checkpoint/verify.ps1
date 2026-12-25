# M3 checkpoint verification for PowerShell 7 (the course runs labs in WSL 2 with verify.sh; use this on native
# Windows). Usage: ./verify.ps1 [-Starter] [-Live]
#   ./verify.ps1           the reference solution, offline: tests, then a replay of its recorded run, graded
#   ./verify.ps1 -Starter  yours: the contract tests and tests/test_mine.py, then your one test run is graded
#   ./verify.ps1 -Live     after the tests, a hosted run on the 5 dev emails with LIVE_MODEL (its key in .env)
param([switch]$Starter, [switch]$Live)
Set-Location -Path $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
if (Test-Path .env) {
  foreach ($line in Get-Content .env) {
    if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
      Set-Item -Path "env:$($Matches[1])" -Value $Matches[2].Trim().Trim('"')
    }
  }
}
$liveModel = if ($env:LIVE_MODEL) { $env:LIVE_MODEL } else { "gemini:gemini-3.5-flash-lite" }
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) { Write-Output "FAIL: uv is not installed (see lab 2's set-up)"; exit 1 }
if (-not (Test-Path "$pkg/roadside")) { Write-Output "FAIL: $pkg/roadside is missing; clone the course repository (downloads leave out solution/)"; exit 1 }
if (-not (Test-Path "../m02-llmkit/solution")) { Write-Output "FAIL: ../m02-llmkit/solution is missing; keep lab 2 next to this folder"; exit 1 }

Write-Output "M3 checkpoint verification: tests on $pkg/ (offline, no model calls)"
$env:CHECKPOINT_PKG = $pkg
uv run --quiet python -m pytest -q tests "$pkg/tests"
if ($LASTEXITCODE -ne 0) { Write-Output "FAIL ($pkg): fix the first failing test above; its name gives the task"; exit 1 }

$sep = [System.IO.Path]::PathSeparator
$env:PYTHONPATH = ".$sep$pkg"
if ($Live) {
  Write-Output "Hosted run on the 5 dev emails with $liveModel (synthetic emails only)"
  uv run --quiet python -m roadside.evaluate --quiet --check --out out --split dev --model $liveModel
  if ($LASTEXITCODE -eq 0) { Write-Output "PASS ($pkg, live)" } else { Write-Output "FAIL ($pkg, live)"; exit 1 }
} elseif ($Starter) {
  $pred = "out/starter-test.predictions.jsonl"
  if (-not (Test-Path $pred)) {
    Write-Output "FAIL (starter): the tests pass; now run the test split once:"
    Write-Output "  `$env:PYTHONPATH = '.${sep}starter'; uv run python -m roadside.evaluate --split test --record out/starter-answers.jsonl"
    exit 1
  }
  Write-Output "Your test run, graded once ($pred)"
  uv run --quiet python grade.py $pred --split test
  if ($LASTEXITCODE -ne 0) { Write-Output "FAIL (starter): grading failed"; exit 1 }
  $check = "import sys`nfrom roadside.prompt import load`nsys.exit(0 if any(isinstance(c, dict) and c.get('measured') for c in load().changelog) else 1)"
  uv run --quiet python -c $check
  if ($LASTEXITCODE -ne 0) { Write-Output "FAIL (starter): add a 'measured' entry with these results to the changelog in prompts/roadside/1.0.0.yaml"; exit 1 }
  Write-Output "PASS (starter)"
} else {
  foreach ($split in @("dev", "test")) {
    Write-Output "Replay of the reference's recorded run: $split split"
    uv run --quiet python -m roadside.evaluate --quiet --check --out out --split $split --replay solution/fixtures/responses.jsonl
    if ($LASTEXITCODE -ne 0) { Write-Output "FAIL (solution)"; exit 1 }
  }
  Write-Output "PASS (solution)"
}
