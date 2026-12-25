# Checks the estimation sprint: every row of starter/estimates.csv has an estimate. Ends with PASS or FAIL.
Set-Location $PSScriptRoot
$rows = Import-Csv starter/estimates.csv
for ($i = 0; $i -lt $rows.Count; $i++) {
  if (-not $rows[$i].estimate) { Write-Output "FAIL: row $($i + 1) is empty"; exit 1 }
}
Write-Output "PASS"
