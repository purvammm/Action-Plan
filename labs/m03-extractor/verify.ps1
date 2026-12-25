# Lab 3 verification for PowerShell 7 (the course runs labs in WSL 2 with verify.sh; use this on native Windows).
# Usage: ./verify.ps1 [-Starter] [-Live]
#   ./verify.ps1           offline: the test suite on solution/, then a replay of extractor.v3 over the 57 scored emails
#   ./verify.ps1 -Starter  the test suite on your starter/; if it passes, a live run on the 20 test emails with your
#                          local model (about 12 minutes at 35 s per email on 8 CPU cores, up to twice that on a laptop)
#   ./verify.ps1 -Live     after the tests, a hosted run on the 20 test emails with LIVE_MODEL (its key in .env)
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
$prompt = if ($env:PROMPT) { $env:PROMPT } else { "v3" }
$model = if ($env:MODEL) { $env:MODEL } else { "qwen3.5:4b" }
$liveModel = if ($env:LIVE_MODEL) { $env:LIVE_MODEL } else { "gemini:gemini-3.5-flash-lite" }
$hostUrl = if ($env:OLLAMA_HOST) { $env:OLLAMA_HOST } else { "http://127.0.0.1:11434" }
if ($hostUrl -notmatch "://") { $hostUrl = "http://$hostUrl" }
$env:OLLAMA_HOST = $hostUrl

if (-not (Get-Command uv -ErrorAction SilentlyContinue)) { Write-Output "FAIL: uv is not installed (see the lab page's set-up)"; exit 1 }
if (-not (Test-Path "$pkg/extractor")) { Write-Output "FAIL: $pkg/extractor is missing; clone the course repository (downloads leave out solution/)"; exit 1 }
if (-not (Test-Path "../m02-llmkit/solution")) { Write-Output "FAIL: ../m02-llmkit/solution is missing; keep lab 2 next to this lab"; exit 1 }

Write-Output "Lab 3 verification: tests on $pkg/ (offline, no model calls)"
$env:EXTRACTOR_PKG = $pkg
uv run --quiet python -m pytest -q
if ($LASTEXITCODE -ne 0) { Write-Output "FAIL ($pkg): fix the first failing test above; its name and message give the step"; exit 1 }

$env:PYTHONPATH = $pkg
if ($Live) {
  Write-Output "Hosted run: extractor.$prompt on the 20 test emails with $liveModel (synthetic emails only)"
  uv run --quiet python -m extractor.evaluate --out out --prompt $prompt --split test --model $liveModel --min-accuracy 0.85
  $label = "$pkg, live"
} elseif ($Starter) {
  try { Invoke-RestMethod -Uri "$hostUrl/api/version" -TimeoutSec 5 | Out-Null }
  catch { Write-Output "FAIL: Ollama is not reachable at $hostUrl. Start it and run: ollama pull $model"; exit 1 }
  $tags = Invoke-RestMethod -Uri "$hostUrl/api/tags" -TimeoutSec 5
  if (-not ($tags.models | Where-Object { $_.name -eq $model })) { Write-Output "FAIL: $model is not pulled. Run: ollama pull $model"; exit 1 }
  Write-Output "Live run: your extractor.$prompt on the 20 test emails with $model (about 12 minutes at 35 s per email on 8 CPU cores)"
  uv run --quiet python -m extractor.evaluate --out out --prompt $prompt --split test --model $model --min-accuracy 0.85
  $label = "starter"
} else {
  Write-Output "Replay of the recorded run in fixtures/responses.jsonl (no model calls)"
  uv run --quiet python -m extractor.evaluate --out out --split all --replay fixtures/responses.jsonl --quiet --min-accuracy 0.90
  $label = "solution"
}
if ($LASTEXITCODE -eq 0) { Write-Output "PASS ($label)" } else { Write-Output "FAIL ($label)"; exit 1 }
