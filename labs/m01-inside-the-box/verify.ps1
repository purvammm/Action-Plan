# Lab 1 verification for Windows PowerShell (run inside the lab folder). Usage: ./verify.ps1 [-Starter]
param([switch]$Starter)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$target = if ($Starter) { "starter/inside_the_box.py" } else { "solution/inside_the_box.py" }
if (Test-Path out) { Remove-Item -Recurse -Force out }
uv run --quiet python $target --out out
if ($LASTEXITCODE -ne 0) { Write-Output "FAIL: the script did not run (see the error above)"; exit 1 }
$check = @'
import csv, sys
from pathlib import Path
out = Path("out")
problems = [f"missing out/{n}" for n in ("token_counts.csv", "top10.csv", "sweep.csv", "token_counts.png", "sweep.png") if not (out / n).exists()]
if not problems:
    got = list(csv.DictReader(open(out / "token_counts.csv", encoding="utf-8")))
    want = list(csv.DictReader(open("fixtures/token_counts.expected.csv", encoding="utf-8")))
    for g, w in zip(got, want):
        for k in ("form", "words", "o200k_base", "qwen3.5"):
            if str(g[k]) != str(w[k]):
                problems.append(f"{w['form']}: {k} = {g[k]}, expected {w[k]}")
    if len(list(csv.DictReader(open(out / "sweep.csv", encoding="utf-8")))) != 12:
        problems.append("sweep.csv must hold 12 rows")
if problems:
    print("FAIL"); [print(" -", p) for p in problems]; sys.exit(1)
print("PASS")
'@
$check | uv run --quiet python -
exit $LASTEXITCODE
