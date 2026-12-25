# Verifies the M2 lab (see the wire and the machine) and ends with PASS or FAIL: <reason>.
#   pwsh ./verify.ps1              checks your work: starter/bench and starter/results.md
#   pwsh ./verify.ps1 -Solution    checks the model solution in solution/ instead (--solution works too)
# It builds the Java benchmarks and runs their tests (mvnw -q -B clean verify), runs them once in quick mode, and
# checks that every row of results.md has a number and a one-sentence explanation of at least six words.
# PowerShell 7 on Windows (mvnw.cmd), macOS or Linux (sh mvnw), with Java 25 on PATH. It starts no containers and
# sends no requests to the endpoints that wire.sh measures. The same rules as verify.sh.
param(
  [switch]$Solution,
  [Parameter(ValueFromRemainingArguments = $true)][string[]]$Rest
)
Set-StrictMode -Version 3.0
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false) } catch { }
Set-Location -LiteralPath $PSScriptRoot

foreach ($a in @($Rest | Where-Object { $_ })) {
  if ($a -eq '--solution') { $Solution = $true }
  else { Write-Output 'usage: pwsh ./verify.ps1 [-Solution]'; Write-Output "FAIL: unknown option $a"; exit 2 }
}
$target = if ($Solution) { 'solution' } else { 'starter' }
$proj = "$target/bench"
$results = "$target/results.md"
$ROWS = 21
$MINWORDS = 6
$reasons = [System.Collections.Generic.List[string]]::new()

foreach ($f in @("$proj/pom.xml", "$proj/mvnw", $results)) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { Write-Output "FAIL: $f is missing; download the lab files again"; exit 1 }
}

# Runs a native command and returns @(exit code, output lines), stdout and stderr together.
function Invoke-Tool([string]$exe, [string[]]$arguments) {
  $old = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { $out = @(& $exe @arguments 2>&1 | ForEach-Object { "$_" }); $code = $LASTEXITCODE }
  finally { $ErrorActionPreference = $old }
  return @($code, $out)
}

# ------------------------------------------------------------------ Java 25
if (-not (Get-Command java -CommandType Application -ErrorAction SilentlyContinue)) {
  Write-Output 'FAIL: java is not on PATH; install JDK 25 (lab set-up)'; exit 1
}
$r = Invoke-Tool 'java' @('-XshowSettings:properties', '-version')
$spec = ''
foreach ($l in $r[1]) { if ($l -match 'java\.specification\.version = (\S+)') { $spec = $Matches[1] } }
$first = (Invoke-Tool 'java' @('-version'))[1] | Select-Object -First 1
Write-Output "Java: $first (specification $(if ($spec) { $spec } else { 'unknown' }))"
$major = 0
if ($spec -match '^(\d+)') { $major = [int]$Matches[1] }
if ($major -lt 25) { Write-Output "FAIL: Java $(if ($spec) { $spec } else { 'unknown' }) found; the benchmarks need Java 25 or later (lab set-up)"; exit 1 }

# ------------------------------------------------------------------ build and tests
Write-Output ''
$wrapper = if ($IsWindows) { 'mvnw.cmd' } else { 'sh mvnw' }
Write-Output "Build and tests: $proj ($wrapper -q -B clean verify)"
Push-Location -LiteralPath $proj
try {
  if ($IsWindows) { $b = Invoke-Tool (Join-Path (Get-Location) 'mvnw.cmd') @('-q', '-B', 'clean', 'verify') }
  else { $b = Invoke-Tool 'sh' @('./mvnw', '-q', '-B', 'clean', 'verify') }
} finally { Pop-Location }
$built = $b[0]; $buildLog = @($b[1])
$reports = "$proj/target/surefire-reports"
$testsOk = $false
$txt = @(Get-ChildItem -Path $reports -Filter '*.txt' -ErrorAction SilentlyContinue)
if ($txt.Count -gt 0) {
  $lines = @($txt | ForEach-Object { Get-Content -LiteralPath $_.FullName })
  $t = 0; $fl = 0; $er = 0; $sk = 0; $failing = [System.Collections.Generic.List[string]]::new()
  foreach ($l in $lines) {
    if ($l -match '^Tests run: (\d+), Failures: (\d+), Errors: (\d+), Skipped: (\d+)') {
      $t += [int]$Matches[1]; $fl += [int]$Matches[2]; $er += [int]$Matches[3]; $sk += [int]$Matches[4]
    } elseif ($l -match '<<< (FAILURE|ERROR)!') {
      $failing.Add((($l -split '\s+')[0] -replace '^example\.sangam\.machine\.', ''))
    }
  }
  Write-Output "  Tests run: $t, Failures: $fl, Errors: $er, Skipped: $sk"
  if ($failing.Count) { Write-Output "  failing: $($failing -join ', ')" }
  if ($built -eq 0 -and $fl -eq 0 -and $er -eq 0 -and $t -gt 0) { $testsOk = $true }
  else { $reasons.Add("$($fl + $er) of $t benchmark tests fail in $proj (finish lab step 5; the test names above say what is missing)") }
} elseif ($buildLog -match 'COMPILATION ERROR') {
  $buildLog | Where-Object { $_ -match '^\[ERROR\] .*\.java:\[' } | Select-Object -First 10 | ForEach-Object { Write-Output "  $_" }
  $reasons.Add("$proj does not compile (the compiler errors are above)")
} else {
  $buildLog | Select-Object -Last 20 | ForEach-Object { Write-Output "  $_" }
  $reasons.Add("the build of $proj stopped before the tests (its last lines are above; the first run needs Maven Central)")
}

# ------------------------------------------------------------------ the benchmarks run
Write-Output ''
if ($testsOk) {
  Write-Output "Benchmarks: java -cp $proj/target/classes example.sangam.machine.Main --quick"
  $m = Invoke-Tool 'java' @('-cp', "$proj/target/classes", 'example.sangam.machine.Main', '--quick', '--dir', "$proj/target")
  $benchOut = @($m[1])
  $rowsSeen = @($benchOut | Where-Object { $_ -match '^\[(17|18|19|20|21)\] ' }).Count
  if ($m[0] -eq 0 -and $rowsSeen -eq 5) {
    $benchOut | ForEach-Object { Write-Output "  $_" }
    Write-Output '  (a quick run with fewer tasks and writes: results.md takes its numbers from the full run in lab step 6)'
  } else {
    $benchOut | Select-Object -Last 20 | ForEach-Object { Write-Output "  $_" }
    $reasons.Add('the benchmarks did not finish their quick run (the output is above)')
  }
} else {
  Write-Output 'Benchmarks: not run, because the tests do not pass yet'
}

# ------------------------------------------------------------------ results.md
Write-Output ''
Write-Output "Results table: $results"
function Trim-Text([string]$s) { return $s.Trim(" `t`r".ToCharArray()) }
function Get-Words([string]$s) { $n = 0; foreach ($w in ($s -split '[ \t]+')) { if ($w -cmatch '[A-Za-z0-9]') { $n++ } }; return $n }
$seen = @{}; $label = @{}; $num = @{}; $unit = @{}; $expl = @{}; $cols = @{}
foreach ($raw in [System.IO.File]::ReadAllLines((Resolve-Path -LiteralPath $results).Path, [System.Text.Encoding]::UTF8)) {
  if ($raw -notmatch '^[ \t]*\|[ \t]*[0-9]+[ \t]*\|') { continue }
  $line = Trim-Text $raw
  if ($line.StartsWith('|')) { $line = $line.Substring(1) }
  if ($line.EndsWith('|')) { $line = $line.Substring(0, $line.Length - 1) }
  $c = $line -split '\|'
  $row = [int](Trim-Text $c[0])
  $seen[$row] = 1 + $(if ($seen.ContainsKey($row)) { $seen[$row] } else { 0 })
  $label[$row] = Trim-Text $c[1]
  $num[$row] = if ($c.Length -ge 3) { Trim-Text $c[2] } else { '' }
  $unit[$row] = if ($c.Length -ge 4) { Trim-Text $c[3] } else { '' }
  $expl[$row] = if ($c.Length -ge 5) { Trim-Text ($c[4..($c.Length - 1)] -join '|') } else { '' }
  $cols[$row] = $c.Length
}
$ok = 0; $bad = 0; $firstBad = 0
for ($row = 1; $row -le $ROWS; $row++) {
  $problem = ''
  if (-not $seen.ContainsKey($row)) { $problem = "the row is missing (keep all $ROWS rows)" }
  elseif ($seen[$row] -gt 1) { $problem = "the row appears $($seen[$row]) times" }
  elseif ($cols[$row] -lt 5) { $problem = "the row has $($cols[$row]) columns, 5 needed" }
  else {
    $v = $num[$row]; $u = $unit[$row].ToLowerInvariant(); $lv = $v.ToLowerInvariant()
    if ($u -ne '' -and $lv.Length -gt $u.Length -and $lv.EndsWith($u)) { $v = Trim-Text $v.Substring(0, $v.Length - $u.Length) }
    $v = $v -replace '^(~|about)[ \t]*', ''
    $words = Get-Words $expl[$row]
    if ($num[$row] -eq '') { $problem = 'no number yet' }
    elseif ($v -notmatch '^[0-9][0-9,]*(\.[0-9]+)?$' -and $v -notmatch '^\.[0-9]+$') { $problem = "`"$($num[$row])`" is not a plain number (write it without words; the unit column has the unit)" }
    elseif ($expl[$row] -eq '') { $problem = 'no explanation yet' }
    elseif ($words -lt $MINWORDS) { $problem = "the explanation has $words words, $MINWORDS needed" }
    elseif ($expl[$row] -cmatch '[.!?]["'')]*[ \t]+[A-Z]') { $problem = 'the explanation looks like more than one sentence' }
  }
  if ($problem -eq '') { $ok++; Write-Output ('  ok    {0,2}  {1} {2}  {3}' -f $row, $v, $unit[$row], $label[$row]) }
  else {
    $bad++; if (-not $firstBad) { $firstBad = $row }
    $name = if ($label.ContainsKey($row)) { $label[$row] } else { "row $row" }
    Write-Output ('  todo  {0,2}  {1}: {2}' -f $row, $name, $problem)
  }
}
Write-Output "Rows with a number and a one-sentence explanation: $ok of $ROWS"
if ($ok -eq 0) { $reasons.Add("no rows of $results are filled in yet (0 of $ROWS)") }
elseif ($bad -gt 0) { $reasons.Add("$bad of $ROWS rows of $results still need a number or a one-sentence explanation (first: row $firstBad)") }

Write-Output ''
if ($reasons.Count -eq 0) { Write-Output 'PASS'; exit 0 }
Write-Output "FAIL: $($reasons -join '; ')"
exit 1
