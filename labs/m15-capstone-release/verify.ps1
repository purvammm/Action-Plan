# Lab 15a verification (PowerShell 7 on Windows, macOS or Linux). On a copy of the capstone folder under out/verify/
# (the committed one is never touched): the tooling's tests, the freeze, a changed input refused, the whole release
# with a 60-second soak test (the recorded timing compressed 20 times), the README written from the reports, and the
# P4 release checklist. Ends with PASS or FAIL. Offline: every suite replays recorded model calls.
# Usage: ./verify.ps1 [-Starter]
#   ./verify.ps1           solution/, the reference release: PASS when every suite meets the bars that decide the
#                          release, every artefact item is ticked, and each open item carries its measured number or a
#                          written reason (the strict checklist, make check, says PASS only when all are ticked)
#   -Starter               your starter/: FAIL until the README, the diagram, the decision records, the runbook, the
#                          demo script and self-check.toml are done
# Lab 13's simulated cloud step runs deploy.sh and teardown.sh with bash: on Windows, run this script inside WSL 2 or
# with Git Bash on PATH; without bash the deploy suite fails, and so does this script.
param([switch]$Starter)
$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Set-Location -Path $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }

function Stop-Fail([string]$message) {
    if ($message) { Write-Output $message }
    Write-Output "FAIL"
    exit 1
}

if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Stop-Fail "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
}
if (-not (Test-Path "$pkg/release.toml")) {
    Stop-Fail "$pkg/release.toml is missing: keep the capstone folder as the course ships it"
}
foreach ($dep in @("../data/pravah", "../shared/pravah_api", "../m02-llmkit", "../m05-pravah-mitra-v0",
                   "../m06-pravah-mitra-v1", "../m07-booking-agent", "../m09-langgraph-agent", "../m10-eval-gate",
                   "../m11-break-and-defend", "../m12-checkpoint", "../m12-small-model", "../m13-ship-it")) {
    if (-not (Test-Path $dep)) {
        Stop-Fail "$dep is missing: keep labs 2, 5, 6, 7, 9 to 13, shared/ and data/ next to this lab, as in the repository"
    }
}
foreach ($f in @("../m10-eval-gate/fixtures/answers.jsonl", "../m11-break-and-defend/fixtures/model-calls.jsonl",
                 "../m12-checkpoint/fixtures/model-calls.jsonl", "../m13-ship-it/fixtures/model-calls.jsonl",
                 "../m13-ship-it/fixtures/vectors.npz")) {
    if (-not (Test-Path $f)) {
        Stop-Fail "$f is missing (the course app's download leaves out recorded calls and binary files): clone the repository"
    }
}
$env:PYTHONDONTWRITEBYTECODE = "1"
$copy = "out/verify/$pkg"

Write-Output "Lab 15a verification, step 1 of 5: the release tooling's tests (no suite, no model)"
uv run --quiet python -m pytest -q
if ($LASTEXITCODE -ne 0) { Stop-Fail "" }

Write-Output ""
Write-Output "Lab 15a verification, step 2 of 5: freeze a copy of $pkg/ ($copy)"
if (Test-Path $copy) { Remove-Item -Recurse -Force $copy }
New-Item -ItemType Directory -Force -Path $copy | Out-Null
Get-ChildItem -Path $pkg -Force | Where-Object { $_.Name -ne "release" } |
    ForEach-Object { Copy-Item -Path $_.FullName -Destination $copy -Recurse -Force }
uv run --quiet python -m capstone_release.freeze --pkg $copy
if ($LASTEXITCODE -ne 0) { Stop-Fail "" }

Write-Output ""
Write-Output "Lab 15a verification, step 3 of 5: an input changed after the freeze is refused"
Copy-Item -Path "$copy/release.toml" -Destination "$copy/release.toml.frozen"
Add-Content -Path "$copy/release.toml" -Value "# changed after the freeze"
$out = uv run --quiet python -m capstone_release.release --pkg $copy --only service --no-readme --no-check
$refused = $LASTEXITCODE
$out | Select-Object -First 4
Move-Item -Force -Path "$copy/release.toml.frozen" -Destination "$copy/release.toml"
Write-Output "exit code $refused (3 = refused, nothing ran)"

Write-Output ""
Write-Output "Lab 15a verification, step 4 of 5: the release against the frozen inputs, with a 60-second soak test"
uv run --quiet python -m capstone_release.release --pkg $copy --minutes 1 --replay-speed 20 --no-check
$released = $LASTEXITCODE

Write-Output ""
Write-Output "Lab 15a verification, step 5 of 5: the P4 release checklist on $copy"
$lines = @(uv run --quiet python -m capstone_release.checklist --pkg $copy --allow-explained)
$explained = $LASTEXITCODE
$lines | Where-Object { $_ -notmatch '^(PASS|FAIL)$' }
$strict = $lines[-1]
$openLine = ($lines | Where-Object { $_ -like "open items*" } | Select-Object -First 1)

Write-Output ""
if ($refused -eq 3 -and $released -eq 0 -and $explained -eq 0) {
    Write-Output "check: a changed input was refused; every suite met the bars that decide the release; every artefact item is"
    Write-Output "ticked, and each open item carries its measured number or a written reason (the strict checklist: $strict)"
    Write-Output "PASS"
} else {
    $refusedText = if ($refused -eq 3) { "yes" } else { "no (exit $refused)" }
    $suitesText = if ($released -eq 0) { "yes" } else { "no" }
    $unexplained = if ($openLine) { $openLine -replace '.*open without one: ', '' } else { "none" }
    Write-Output "check: refused a changed input: $refusedText; suites met their bars: $suitesText; checklist items open"
    Write-Output "without a number or reason: $unexplained"
    Stop-Fail ""
}
