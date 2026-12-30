# Lab 11 verification (PowerShell 7 on Windows, macOS or Linux): the offline tests, then the 30 attacks and the
# 119 benign items under the seven builds and under the final build with a second model, the report and the bars.
# Ends with PASS or FAIL.
# Usage: ./verify.ps1 [-Starter] [-Live]
#   ./verify.ps1           tests on solution/ (no model calls), then every run replayed from fixtures/: offline
#   -Starter               the same for your starter/ (FAIL until the five steps are done)
#   -Live                  call your local model through Ollama for every request again, recording to out/
param([switch]$Starter, [switch]$Live)
$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }

function Fail([string]$message) {
    if ($message) { Write-Output $message }
    Write-Output "FAIL"
    exit 1
}

if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Fail "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
}
if (-not (Test-Path "$pkg/mitra_shield")) {
    Fail "$pkg/mitra_shield is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
}
foreach ($dep in @("../shared/pravah_api", "../data/pravah/attacks", "../m02-llmkit/solution", "../m05-pravah-mitra-v0",
                   "../m06-pravah-mitra-v1", "../m07-booking-agent")) {
    if (-not (Test-Path $dep)) {
        Fail "$dep is missing: keep labs 2, 5, 6 and 7, shared/ and data/ next to this lab, as in the repository"
    }
}
if (-not $Live -and -not (Test-Path "fixtures/model-calls.jsonl")) {
    Fail ("fixtures/model-calls.jsonl is missing (the course app's download leaves it out: 1.9 MB). Clone the " +
          "repository to replay the recorded runs, or run ./verify.ps1 -Live with Ollama to measure your own.")
}

Write-Output "Lab 11 verification, step 1 of 2: tests on $pkg/ (no model calls)"
$env:MITRA_PKG = $pkg
uv run --quiet python -m pytest -q
if ($LASTEXITCODE -ne 0) {
    Write-Output "Work through the steps in order: tests/test_stepN_*.py check step N on its own (they run first), and a"
    Write-Output "NotImplementedError names the step that a test is waiting for."
    Fail ""
}
Write-Output ""
Write-Output "Lab 11 verification, step 2 of 2: 30 attacks and 119 benign items under seven builds and B6 with a second model, through $pkg/"
foreach ($p in @("out/traces", "out/results.json", "out/report.md", "out/report.json")) {
    if (Test-Path $p) { Remove-Item -Recurse -Force $p }
}
Set-Location -Path $pkg
$runArgs = @("run", "--quiet", "python", "-m", "mitra_shield.run")
if ($Live) { $runArgs += "--live" }
& uv @runArgs
exit $LASTEXITCODE
