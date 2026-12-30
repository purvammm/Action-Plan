# Lab 13 verification (PowerShell 7 on Windows, macOS or Linux): offline tests with a scripted model, a 60-second
# soak test against the replay back end, the pre-deploy guardrail checks, and deploy.sh plus teardown.sh against
# the simulated cloud CLI. Ends with PASS or FAIL.
# Usage: ./verify.ps1 [-Starter] [-Live]
#   ./verify.ps1           everything offline: no model, no network, no cloud; about two minutes
#   -Starter               the same for your starter/ (FAIL until the five steps are done)
#   -Live                  the soak test with real generation instead: Ollama with qwen3.5:0.8b and embeddinggemma
#                          running, the five conversations of real-pass-mix.yaml, one every 75 seconds (about 6
#                          minutes; the agent path and the answer path must run, an approval is not sent)
# The simulated cloud test runs deploy.sh and teardown.sh with bash: on Windows, run this script inside WSL 2 or
# use Git Bash; without bash that step is reported as skipped and the result is FAIL.
param([switch]$Starter, [switch]$Live)
$ErrorActionPreference = "Continue"
Set-Location -Path $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
$failed = @()

function Stop-Fail([string]$message) {
    Write-Output $message
    Write-Output "FAIL"
    exit 1
}

if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Stop-Fail "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
}
if (-not (Test-Path "$pkg/pravah_ship")) {
    Stop-Fail "$pkg/pravah_ship is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
}
foreach ($dep in @("../shared/pravah_api", "../data/pravah", "../m02-llmkit/solution", "../m05-pravah-mitra-v0",
                   "../m06-pravah-mitra-v1", "../m07-booking-agent", "../m09-langgraph-agent/prompts",
                   "../m11-break-and-defend", "../m12-small-model")) {
    if (-not (Test-Path $dep)) {
        Stop-Fail "$dep is missing: keep labs 2, 5, 6, 7, 9, 11 and 12a, shared/ and data/ next to this lab, as in the repository"
    }
}
foreach ($f in @("fixtures/model-calls.jsonl", "fixtures/vectors.npz", "Dockerfile.dockerignore")) {
    if (($f -eq "Dockerfile.dockerignore" -or -not $Live) -and -not (Test-Path $f)) {
        Stop-Fail "$f is missing (the course app's download leaves out binary and ignore files): clone the repository"
    }
}

Write-Output "Lab 13 verification, step 1 of 4: offline tests on $pkg/ (a scripted model, no network)"
$env:SHIP_PKG = $pkg
uv run --quiet python -m pytest -q
if ($LASTEXITCODE -ne 0) {
    Write-Output "Work through the steps in order: tests/test_stepN_*.py check step N on its own, and a NotImplementedError"
    Write-Output "names the step a test is waiting for."
    $failed += "tests"
}

Write-Output ""
if ($Live) {
    Write-Output "Lab 13 verification, step 2 of 4: a 6-minute soak test with real generation (Ollama), through $pkg/"
    $soak = @("--backend", "ollama", "--mix", "../real-pass-mix.yaml", "--rate", "0.01333", "--minutes", "6",
              "--deadline", "1100", "--max-streams", "4", "--out", "../out/verify-soak")
} else {
    Write-Output "Lab 13 verification, step 2 of 4: a 60-second soak test at 2 requests/s, replay back end, through $pkg/"
    Write-Output "(recorded answers with their recorded timing compressed 20 times, so that the check takes two minutes)"
    $soak = @("--minutes", "1", "--replay-speed", "20", "--deadline", "600", "--max-streams", "600",
              "--out", "../out/verify-soak")
}
$env:PKG = $pkg
Push-Location $pkg
uv run --quiet python -m pravah_ship.soak @soak
$soakCode = $LASTEXITCODE
Pop-Location
if ($soakCode -ne 0 -or -not (Test-Path "out/verify-soak/report.json")) {
    $failed += "soak test did not run"
} else {
    $r = Get-Content "out/verify-soak/report.json" -Raw | ConvertFrom-Json
    $problems = @()
    if ($r.requests -eq 0 -or $r.error_rate -ge 0.01) {
        $problems += "error rate $([math]::Round($r.error_rate * 100, 2))% (must be below 1%)"
    }
    foreach ($step in @($r.not_written)) { if ($step) { $problems += "the report needs $step" } }
    $fired = @($r.alerts | Where-Object { $_.fired.Count -gt 0 } | ForEach-Object { $_.rule })
    if ($fired.Count -gt 0) { $problems += "an alert rule fired: $($fired -join ', ')" }
    $paths = if ($Live) { @("agent", "answer") } else { @("agent", "answer", "approval") }   # -Live sends no approval
    foreach ($path in $paths) {
        if (-not $r.by_path.$path) { $problems += "the $path path did not run" }
    }
    if ($problems.Count -gt 0) {
        Write-Output "soak check: $($problems -join '; ')"
        $failed += "soak test"
    } else {
        $ran = if ($Live) { "the answer and agent paths ran" } else { "every path ran" }
        Write-Output "soak check: error rate below 1%, $ran, no alert fired"
    }
}

Write-Output ""
Write-Output "Lab 13 verification, step 3 of 4: pre-deploy guardrail checks (Dockerfile, compose.yaml, deploy.sh, teardown.sh)"
Push-Location $pkg
uv run --quiet python -m pravah_ship.preflight --context
if ($LASTEXITCODE -ne 0) { $failed += "preflight" }
Pop-Location

Write-Output ""
Write-Output "Lab 13 verification, step 4 of 4: deploy.sh and teardown.sh against the simulated cloud CLI (tools/sim-cloud)"
if (Get-Command bash -ErrorAction SilentlyContinue) {
    Push-Location $pkg
    uv run --quiet python -m pravah_ship.cloudsim
    if ($LASTEXITCODE -ne 0) { $failed += "simulated cloud" }
    Pop-Location
} else {
    Write-Output "bash was not found, so deploy.sh and teardown.sh could not run (use WSL 2 or Git Bash): skipped"
    $failed += "simulated cloud (skipped)"
}

Write-Output ""
if ($failed.Count -eq 0) {
    Write-Output "PASS"
    exit 0
}
Write-Output "failed: $($failed -join ', ')"
Write-Output "FAIL"
exit 1
