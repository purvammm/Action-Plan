# Lab 4 verification for PowerShell (run it in the lab folder): runs the reference solution (or your starter with
# -Starter), then checks out/. Needs PostgreSQL with pgvector and Qdrant (docker compose up -d); Ollama only for
# texts that fixtures/ lacks. Usage: ./verify.ps1 [-Starter] [-Reembed] [-Live]
param([switch]$Starter, [switch]$Reembed, [switch]$Live)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    Write-Output "FAIL: uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
    exit 1
}
$target = if ($Starter) { "starter/search_bench.py" } else { "solution/search_bench.py" }
if (-not (Test-Path $target)) {
    Write-Output "FAIL: $target is missing (the course app's download has no solution/: use -Starter, or clone the repository)"
    exit 1
}
$extra = @()
if ($Reembed) { $extra += "--reembed" }
if ($Live) { $extra += "--live" }
if (Test-Path out) { Remove-Item -Recurse -Force out }
uv run --quiet python $target @extra
if ($LASTEXITCODE -ne 0) {
    Write-Output "FAIL: $target did not finish (see the message above)"
    exit 1
}
uv run --quiet python tools/check_results.py
exit $LASTEXITCODE
