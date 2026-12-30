# Lab 15b verification for PowerShell 7 (the course runs labs in WSL 2 with verify.sh; use this on native Windows).
# Offline: this lab calls no model. Ends with PASS or FAIL.
# Usage: ./verify.ps1 [-Starter | -Round] [-Scores PATH] [-Live]
#   ./verify.ps1           the reference: score.py's tests, the solution passes the interviewer's tests, the shipped
#                          starter fails them without crashing, and the sample score file gives the illustrative
#                          scorecard in examples/ byte for byte
#   ./verify.ps1 -Starter  yours: score.py's tests, your coding round and scores/mine.toml (or -Scores PATH)
#   ./verify.ps1 -Round    only your coding round's tests: run it at minute 23 of the round
#   -Live                  accepted for the course's convention; nothing here calls a model
param([switch]$Starter, [switch]$Round, [string]$Scores = "", [switch]$Live)
Set-Location -Path $PSScriptRoot
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
  Write-Output "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; Write-Output "FAIL"; exit 1
}
$env:PYTHONDONTWRITEBYTECODE = "1"
$env:PYTHONUTF8 = "1"
$passOn = @()
if ($Starter) { $passOn += "--starter" }
if ($Round) { $passOn += "--round" }
if ($Scores) { $passOn += @("--scores", $Scores) }
if ($Live) { $passOn += "--live" }
uv run --quiet python verify.py @passOn
$status = $LASTEXITCODE
if ($status -gt 1) { Write-Output "FAIL (verify.py did not run to the end: exit $status)" }
exit $status
