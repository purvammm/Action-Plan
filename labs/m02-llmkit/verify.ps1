# Lab 2 verification for Windows PowerShell (the course recommends running labs inside WSL 2 with verify.sh).
# Usage: ./verify.ps1 [-Starter] [-Live]
param([switch]$Starter, [switch]$Live)
Set-Location -Path $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
$hostUrl = if ($env:OLLAMA_HOST) { $env:OLLAMA_HOST } else { "http://127.0.0.1:11434" }
if ($hostUrl -notmatch "://") { $hostUrl = "http://$hostUrl" }
$model = if ($env:LLMKIT_TEST_MODEL) { $env:LLMKIT_TEST_MODEL } else { "qwen3.5:0.8b" }
try { Invoke-RestMethod -Uri "$hostUrl/api/version" -TimeoutSec 5 | Out-Null }
catch { Write-Output "FAIL: Ollama is not reachable at $hostUrl. Start it and run: ollama pull $model"; exit 1 }
$env:PYTHONPATH = "$pkg/src"; $env:OLLAMA_HOST = $hostUrl; $env:LLMKIT_TEST_MODEL = $model
Write-Output "llmkit from $pkg/, local model $model at $hostUrl"
$pytestArgs = @("tests", "-q", "-p", "no:cacheprovider")
if ($Live) { $pytestArgs += "--live" }
uv run --quiet python -m pytest @pytestArgs
if ($LASTEXITCODE -eq 0) { Write-Output "PASS ($pkg)" } else { Write-Output "FAIL ($pkg): fix the first failing test above; its name tells you the step"; exit 1 }
