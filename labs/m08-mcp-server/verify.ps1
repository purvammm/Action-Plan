# Lab 8 verification for PowerShell (run it in the lab folder): the offline tests, lab 7's agent through the
# server, then MCP Inspector's CLI. Ends with PASS or FAIL. Usage: ./verify.ps1 [-Starter] [-Live] [-NoInspector]
#   -Starter       test and run your starter/ instead of solution/
#   -Live          call the local model through Ollama again for lab 7's agent, recording to out/model-calls.jsonl
#                  (resumable; 10 to 25 minutes on a laptop CPU)
#   -NoInspector   skip the MCP Inspector step (it needs Node.js and npx)
param([switch]$Starter, [switch]$Live, [switch]$NoInspector)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$pkg = if ($Starter) { "starter" } else { "solution" }
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Write-Output "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
    Write-Output "FAIL"; exit 1
}
if (-not (Test-Path "$pkg/pravah_mcp")) {
    Write-Output "$pkg/pravah_mcp is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
    Write-Output "FAIL"; exit 1
}
foreach ($need in @("../shared/pravah_api", "../data/pravah/docs", "../m07-booking-agent", "../m05-pravah-mitra-v0/fixtures")) {
    if (-not (Test-Path $need)) {
        Write-Output "$need is missing: keep this lab next to shared/, data/, m05-pravah-mitra-v0/ and m07-booking-agent/, as in the repository"
        Write-Output "FAIL"; exit 1
    }
}
$extra = @()
if ($Live) { $extra += "--live" }

Write-Output "Lab 8 verification, step 1 of 3: tests on $pkg/ (no model calls; real stdio and HTTP server processes)"
$previous = $env:MCP_PKG
$env:MCP_PKG = $pkg
try {
    uv run --quiet python -m pytest -q
    $tests = $LASTEXITCODE
} finally {
    $env:MCP_PKG = $previous
}
if ($tests -ne 0) {
    Write-Output "Work through the steps in order: tests/test_stepN_*.py check step N on its own (they run first), and a"
    Write-Output "NotImplementedError names the step that a test is waiting for."
    Write-Output "FAIL"; exit 1
}
Write-Output ""
Write-Output "Lab 8 verification, step 2 of 3: lab 7's agent through $pkg/ over stdio and Streamable HTTP"
foreach ($f in @("out/traces", "out/stores")) { if (Test-Path $f) { Remove-Item -Recurse -Force $f } }
Push-Location $pkg
try {
    uv run --quiet python -m pravah_mcp.agent_run @extra
    $run = $LASTEXITCODE
} finally {
    Pop-Location
}
if ($run -ne 0) { Write-Output "FAIL"; exit 1 }
Write-Output ""
Write-Output "Lab 8 verification, step 3 of 3: MCP Inspector's CLI against the real servers"
if ($NoInspector) {
    Write-Output "skipped (-NoInspector)"
} elseif (-not ((Get-Command npx -ErrorAction SilentlyContinue) -or (Get-Command npx.cmd -ErrorAction SilentlyContinue))) {
    Write-Output "skipped: npx was not found (install Node.js 22.23.4+, 24.22.1+ or 26.12.1+ to run MCP Inspector)"
} else {
    Push-Location $pkg
    try {
        uv run --quiet python -m pravah_mcp.inspect_run
        $inspect = $LASTEXITCODE
    } finally {
        Pop-Location
    }
    if ($inspect -ne 0) { Write-Output "FAIL"; exit 1 }
}
Write-Output "PASS"
