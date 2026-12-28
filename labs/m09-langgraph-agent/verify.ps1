# Lab 9 verification for PowerShell (run it in the lab folder): the offline tests, then the 30 scripted
# conversations through the team graph. Ends with PASS or FAIL. Usage: ./verify.ps1 [-Starter] [-Sqlite] [-Live]
#   -Starter   test and run your starter/ instead of solution/
#   -Sqlite    checkpoints in out/checkpoints.db instead of Postgres (docker compose up -d starts Postgres)
#   -Live      call the local model through Ollama again, recording to out/model-calls.jsonl (resumable; 2 to 4 hours
#              on a laptop CPU)
param([switch]$Starter, [switch]$Sqlite, [switch]$Live)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Write-Output "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
    Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "$pkg/pravah_graph")) {
    Write-Output "$pkg/pravah_graph is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
    Write-Output "FAIL"; exit 1
}
foreach ($d in @("../shared/pravah_api", "../data/pravah/agent-scenarios", "../m02-llmkit/solution",
                 "../m05-pravah-mitra-v0", "../m06-pravah-mitra-v1", "../m07-booking-agent", "../m08-mcp-server")) {
    if (-not (Test-Path $d)) {
        Write-Output "$d is missing: this lab imports labs 2 and 5 to 8, the shared API and the course data; keep it next to"
        Write-Output "them, as in the repository"
        Write-Output "FAIL"; exit 1
    }
}
$extra = @()
if ($Sqlite) { $extra += "--sqlite" }
if ($Live) { $extra += "--live" }

Write-Output "Lab 9 verification, step 1 of 2: tests on $pkg/ (no model calls, no database)"
$previous = $env:GRAPH_PKG
$env:GRAPH_PKG = $pkg
try {
    uv run --quiet python -m pytest -q
    $tests = $LASTEXITCODE
} finally {
    $env:GRAPH_PKG = $previous
}
if ($tests -ne 0) {
    Write-Output "Work through the steps in order: tests/test_stepN_*.py check step N on its own, and a NotImplementedError"
    Write-Output "names the step that a test is waiting for."
    Write-Output "FAIL"; exit 1
}
Write-Output ""
Write-Output "Lab 9 verification, step 2 of 2: the 30 scripted conversations through $pkg/"
foreach ($f in @("out/traces", "out/stores", "out/report.json")) { if (Test-Path $f) { Remove-Item -Recurse -Force $f } }
Push-Location $pkg
try {
    uv run --quiet python -m pravah_graph.run @extra
    $code = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $code
