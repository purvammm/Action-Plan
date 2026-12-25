# Verifies the M1 lab (estimation sprint and a first timed round) and ends with PASS or FAIL: <reason>.
#   pwsh ./verify.ps1              checks your work: starter/estimates.csv and starter/sangampaste-design.md
#   pwsh ./verify.ps1 -Solution    checks the model solution in solution/ instead (--solution works too)
# Done when 8 of the 10 prompts have every number within a factor of two of the model value (and every row has a
# number), and every checklist heading of the design file has an answer. PowerShell 7 on Windows, macOS or Linux;
# no containers, no network. It applies the same rules as verify.sh (check/verify.awk) and prints the same report.
param(
  [switch]$Solution,
  [Parameter(ValueFromRemainingArguments = $true)][string[]]$Rest
)
Set-StrictMode -Version 3.0
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false) } catch { }
Set-Location -LiteralPath $PSScriptRoot
$Inv = [System.Globalization.CultureInfo]::InvariantCulture

foreach ($a in @($Rest | Where-Object { $_ })) {
  if ($a -eq '--solution') { $Solution = $true }
  else { Write-Output 'usage: pwsh ./verify.ps1 [-Solution]'; Write-Output "FAIL: unknown option $a"; exit 2 }
}
$target = if ($Solution) { 'solution' } else { 'starter' }
$ranges = 'check/model-ranges.csv'
$headingsFile = 'check/design-headings.txt'
$est = "$target/estimates.csv"
$design = "$target/sangampaste-design.md"
foreach ($f in @($ranges, $headingsFile, $est, $design)) {
  if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { Write-Output "FAIL: $f is missing; download the lab files again"; exit 1 }
}
$NEED = 8
$MINWORDS = 8

function Read-Lines([string]$path) {
  # UTF-8 with or without a byte-order mark; CRLF or LF.
  return @([System.IO.File]::ReadAllLines((Resolve-Path -LiteralPath $path).Path, [System.Text.Encoding]::UTF8))
}
function Trim-Text([string]$s) { return $s.Trim(" `t`r`n".ToCharArray()) }

# Splits one CSV line into fields with RFC 4180 quoting ("a,b" and "" inside quotes).
function Split-Csv([string]$line) {
  $fields = [System.Collections.Generic.List[string]]::new()
  $cur = [System.Text.StringBuilder]::new()
  $q = $false
  for ($i = 0; $i -lt $line.Length; $i++) {
    $c = $line[$i]
    if ($q) {
      if ($c -eq '"') {
        if ($i + 1 -lt $line.Length -and $line[$i + 1] -eq '"') { [void]$cur.Append('"'); $i++ } else { $q = $false }
      } else { [void]$cur.Append($c) }
    } elseif ($c -eq '"') { $q = $true }
    elseif ($c -eq ',') { $fields.Add($cur.ToString()); [void]$cur.Clear() }
    else { [void]$cur.Append($c) }
  }
  $fields.Add($cur.ToString())
  return , $fields.ToArray()
}
function Get-Header([string]$line) {
  $col = @{}
  $f = Split-Csv $line
  for ($i = 0; $i -lt $f.Length; $i++) { $col[(Trim-Text $f[$i]).ToLowerInvariant()] = $i }
  return $col
}
function Get-Field($f, $col, [string]$name) {
  if (-not $col.ContainsKey($name)) { return '' }
  $i = $col[$name]
  if ($i -lt $f.Length) { return $f[$i] } else { return '' }
}

# Byte units at the end of t: returns @(multiplier, t without the unit).
function Split-ByteUnit([string]$t) {
  if ($t -match 'bytes?$') { return @(1, ($t -replace 'bytes?$', '')) }
  foreach ($u in @(@('eb', 1e18), @('pb', 1e15), @('tb', 1e12), @('gb', 1e9), @('mb', 1e6), @('kb', 1e3), @('b', 1))) {
    if ($t.EndsWith($u[0])) { return @($u[1], $t.Substring(0, $t.Length - $u[0].Length)) }
  }
  return @(1, $t)
}

# Reads an estimate in the row's family and returns it in the family's base unit, or -1 when it cannot.
function Read-Estimate([string]$raw, [string]$fam) {
  $s = $raw -replace '[ \t_,]', ''
  $t = $s.ToLowerInvariant()
  $t = $t -replace '^(~|about|approximately|approx\.|approx)', ''
  [double]$mult = 1
  switch ($fam) {
    'qps' { $t = $t -replace '(qps|rps|requests/s|req/s|requestsasecond|requestspersecond|asecond|persecond|/sec|/s)$', '' }
    'count' { $t = $t -replace 'servers?$', '' }
    'inr' {
      $t = $t -replace '(amonth|permonth|/month)$', ''
      $t = $t -replace '(rupees|inr|rs)$', ''
      $t = $t -replace '^(₹|rs\.|rs|inr)', ''
    }
    'gbmonth' {
      $t = $t -replace '(amonth|permonth|/month)$', ''
      if ($t.EndsWith('pb')) { $mult = 1e6; $t = $t.Substring(0, $t.Length - 2) }
      elseif ($t.EndsWith('tb')) { $mult = 1e3; $t = $t.Substring(0, $t.Length - 2) }
      elseif ($t.EndsWith('gb')) { $t = $t.Substring(0, $t.Length - 2) }
      elseif ($t.EndsWith('mb')) { $mult = 1e-3; $t = $t.Substring(0, $t.Length - 2) }
    }
    'bytes' { $r = Split-ByteUnit $t; $mult = $r[0]; $t = $r[1] }
    'rate' {
      $t = $t -replace '(persecond|asecond)$', ''
      if ($t -match 'bits?(/s|ps)?$' -or $s -cmatch 'bps$') {
        if ($t -match 'bits?(/s|ps)?$') { $t = $t -replace 'bits?(/s|ps)?$', '' } else { $t = $t -replace 'bps$', '' }
        [double]$p = 1
        if ($t.EndsWith('k')) { $p = 1e3 } elseif ($t.EndsWith('m')) { $p = 1e6 } elseif ($t.EndsWith('g')) { $p = 1e9 } elseif ($t.EndsWith('t')) { $p = 1e12 }
        if ($p -gt 1) { $t = $t.Substring(0, $t.Length - 1) }
        $mult = $p / 8
      } else {
        $t = $t -replace '(/s|ps)$', ''
        $r = Split-ByteUnit $t; $mult = $r[0]; $t = $r[1]
      }
    }
  }
  if ($t -match 'thousand$') { $mult *= 1e3; $t = $t -replace 'thousand$', '' }
  elseif ($t -match 'k$') { $mult *= 1e3; $t = $t -replace 'k$', '' }
  elseif ($t -match '(lakhs|lakh|lacs|lac)$') { $mult *= 1e5; $t = $t -replace '(lakhs|lakh|lacs|lac)$', '' }
  elseif ($t -match '(million|mn|m)$') { $mult *= 1e6; $t = $t -replace '(million|mn|m)$', '' }
  elseif ($t -match '(crores|crore|cr)$') { $mult *= 1e7; $t = $t -replace '(crores|crore|cr)$', '' }
  elseif ($t -match '(billion|bn)$') { $mult *= 1e9; $t = $t -replace '(billion|bn)$', '' }
  elseif ($t -match '(trillion|tn)$') { $mult *= 1e12; $t = $t -replace '(trillion|tn)$', '' }
  if ($t -notmatch '^\+?([0-9]+\.?[0-9]*|\.[0-9]+)(e[+-]?[0-9]+)?$') { return [double]-1 }
  $v = [double]::Parse($t, [System.Globalization.NumberStyles]::Float, $Inv)
  if ($v -le 0) { return [double]-1 }
  return $v * $mult
}

function Format-Factor([double]$f) {
  if ($f -ge 100) { return $f.ToString('F0', $Inv) }
  if ($f -ge 10) { return $f.ToString('F1', $Inv) }
  return $f.ToString('F2', $Inv)
}
function Get-Hint([string]$fam) {
  switch ($fam) {
    'qps' { return 'write requests a second, such as 12k' }
    'bytes' { return 'write a size, such as 12 TB' }
    'rate' { return 'write a rate, such as 1.5 GB/s or 12 Gbit/s' }
    'gbmonth' { return 'write GB a month, such as 3000' }
    'count' { return 'write a number of servers, such as 20' }
    'inr' { return 'write rupees a month, such as 3.7 lakh' }
  }
  return 'write a number'
}
function Get-Norm([string]$s) {
  $s = (Trim-Text $s).ToLowerInvariant()
  $s = $s -replace '[ \t]+#+$', ''
  return ($s -replace '[ \t]+', ' ')
}
function Get-Words([string]$line) {
  $n = 0
  foreach ($w in ($line -split '[ \t]+')) { if ($w -cmatch '[A-Za-z0-9]') { $n++ } }
  return $n
}
function Join-Reason([string]$a, [string]$b) { if ($a -eq '') { return $b } else { return "$a; $b" } }

# ---------------------------------------------------------------- read the files
$order = [System.Collections.Generic.List[string]]::new()
$rows = @{}
$porder = [System.Collections.Generic.List[string]]::new()
$ptitle = @{}
$lines = @(Read-Lines $ranges)
$rc = Get-Header $lines[0]
for ($i = 1; $i -lt $lines.Length; $i++) {
  if ((Trim-Text $lines[$i]) -eq '') { continue }
  $f = Split-Csv $lines[$i]
  $p = Get-Field $f $rc 'prompt'
  $k = "$p|$(Get-Field $f $rc 'output')"
  $order.Add($k)
  $rows[$k] = [pscustomobject]@{
    Prompt = $p; Output = (Get-Field $f $rc 'output'); Family = (Get-Field $f $rc 'family')
    Model = [double]::Parse((Get-Field $f $rc 'model'), $Inv); Low = [double]::Parse((Get-Field $f $rc 'low'), $Inv)
    High = [double]::Parse((Get-Field $f $rc 'high'), $Inv); Display = (Get-Field $f $rc 'display')
  }
  if (-not $ptitle.ContainsKey($p)) { $porder.Add($p); $ptitle[$p] = Get-Field $f $rc 'title' }
}

$given = @{}
$unknown = 0; $unknownFirst = ''
$lines = @(Read-Lines $est)
if ($lines.Length -eq 0) { $ec = @{}; $ncols = 0 } else { $ec = Get-Header $lines[0]; $ncols = (Split-Csv $lines[0]).Length }
if (-not ($ec.ContainsKey('prompt') -and $ec.ContainsKey('output') -and $ec.ContainsKey('estimate'))) {
  Write-Output "FAIL: $est has no prompt, output and estimate columns; download the worksheet again"; exit 1
}
for ($i = 1; $i -lt $lines.Length; $i++) {
  if ((Trim-Text $lines[$i]) -eq '') { continue }
  $f = Split-Csv $lines[$i]
  $value = Get-Field $f $ec 'estimate'
  # The estimate is the last column, so an unquoted 1,400 or 3,72,661 arrives as extra fields: join them again.
  if ($ec['estimate'] -eq $ncols - 1) { for ($j = $ncols; $j -lt $f.Length; $j++) { $value += ',' + $f[$j] } }
  $k = "$(Trim-Text (Get-Field $f $ec 'prompt'))|$(Trim-Text (Get-Field $f $ec 'output'))"
  if ($rows.ContainsKey($k)) { $given[$k] = Trim-Text $value }
  else { $unknown++; if ($unknownFirst -eq '') { $unknownFirst = "$(Trim-Text (Get-Field $f $ec 'prompt')),$(Trim-Text (Get-Field $f $ec 'output'))" } }
}

$expected = @(Read-Lines $headingsFile | ForEach-Object { Trim-Text $_ } | Where-Object { $_ -ne '' })

$seen = @{}
$wc = @{}
$section = ''; $inFence = $false; $inComment = $false
foreach ($raw in (Read-Lines $design)) {
  $line = $raw
  if (-not $inComment -and $line -match '^[ \t]*(```|~~~)') { $inFence = -not $inFence; continue }
  $out = ''
  while ($line -ne '') {
    if ($inComment) {
      $i = $line.IndexOf('-->')
      if ($i -lt 0) { $line = '' } else { $line = $line.Substring($i + 3); $inComment = $false }
    } else {
      $i = $line.IndexOf('<!--')
      if ($i -lt 0) { $out += $line; $line = '' } else { $out += $line.Substring(0, $i); $line = $line.Substring($i + 4); $inComment = $true }
    }
  }
  if (-not $inFence -and $out -match '^##[ \t]') { $section = Get-Norm $out.Substring(2); $seen[$section] = $true; continue }
  if (-not $inFence -and $out -match '^#[ \t]') { $section = ''; continue }
  if ($section -ne '') { $wc[$section] = $(if ($wc.ContainsKey($section)) { $wc[$section] } else { 0 }) + (Get-Words $out) }
}

# ---------------------------------------------------------------- report
Write-Output "Estimation sprint: $est against the model values in $ranges"
$total = 0; $filled = 0; $unread = 0; $counts = 0; $unreadFirst = ''
foreach ($p in $porder) {
  Write-Output $ptitle[$p]
  $inside = 0; $outside = 0; $empty = 0; $bad = 0; $n = 0
  foreach ($k in $order) {
    $r = $rows[$k]
    if ($r.Prompt -ne $p) { continue }
    $n++; $total++
    $rawv = if ($given.ContainsKey($k)) { $given[$k] } else { '' }
    if ($rawv -eq '') { $empty++; continue }
    $filled++
    $v = Read-Estimate $rawv $r.Family
    if ($v -lt 0) {
      $bad++; $unread++
      if ($unreadFirst -eq '') { $unreadFirst = "$p $($r.Output)" }
      Write-Output ('  {0,-4} {1,-7} {2,-15} yours {3,-14} cannot read this: {4}' -f '??', '-', $r.Output, $rawv, (Get-Hint $r.Family))
      continue
    }
    $ratio = $v / $r.Model
    $fac = if ($ratio -ge 1) { 'x' + (Format-Factor $ratio) } else { '/' + (Format-Factor (1 / $ratio)) }
    if ($v -ge $r.Low -and $v -le $r.High) { $verdict = 'ok'; $inside++ }
    elseif ($v -gt $r.High) { $verdict = 'high'; $outside++ }
    else { $verdict = 'low'; $outside++ }
    Write-Output ('  {0,-4} {1,-7} {2,-15} yours {3,-14} model {4}' -f $verdict, $fac, $r.Output, $rawv, $r.Display)
  }
  if ($inside -eq $n) { $counts++; Write-Output "  counts: $inside of $n within a factor of two" }
  else {
    $detail = ''
    if ($outside) { $detail += ", $outside outside" }
    if ($bad) { $detail += ", $bad unreadable" }
    if ($empty) { $detail += ", $empty empty" }
    Write-Output "  does not count yet: $inside of $n within a factor of two$detail"
  }
}
if ($unknown) { Write-Output "Ignored $unknown row(s) that are not numbers of this lab (first: $unknownFirst)" }
Write-Output "Prompts that count: $counts of $($porder.Count) ($NEED needed)"

Write-Output ''
Write-Output "Design round: $design"
$answered = 0; $missingFirst = ''; $shortFirst = ''; $nMissing = 0; $nShort = 0
foreach ($heading in $expected) {
  $key = Get-Norm $heading
  if (-not $seen.ContainsKey($key)) {
    $nMissing++; if ($missingFirst -eq '') { $missingFirst = $heading }
    Write-Output ('  {0,-9} {1} (heading not found: keep the headings as they are)' -f 'missing', $heading)
    continue
  }
  $c = if ($wc.ContainsKey($key)) { $wc[$key] } else { 0 }
  if ($c -ge $MINWORDS) { $answered++; Write-Output ('  {0,-9} {1} ({2} words)' -f 'ok', $heading, $c) }
  else { $nShort++; if ($shortFirst -eq '') { $shortFirst = $heading }; Write-Output ('  {0,-9} {1} ({2} words, {3} needed)' -f 'no answer', $heading, $c, $MINWORDS) }
}
Write-Output "Headings with an answer of $MINWORDS words or more: $answered of $($expected.Count)"
Write-Output ''

$reason = ''
$np = $porder.Count
if ($filled -eq 0) { $reason = "no estimates yet (0 of $total numbers filled in $est)" }
else {
  if ($counts -lt $NEED) { $reason = "$counts of $np prompts count, $NEED needed" }
  if ($unread) { $reason = Join-Reason $reason "$unread estimate(s) cannot be read (first: $unreadFirst)" }
  if ($filled -lt $total) { $reason = Join-Reason $reason "$($total - $filled) of $total numbers $(if ($total - $filled -eq 1) { 'is' } else { 'are' }) still empty" }
}
if ($nMissing -eq 1) { $reason = Join-Reason $reason "heading `"$missingFirst`" is missing from $design" }
elseif ($nMissing -gt 1) { $reason = Join-Reason $reason "$nMissing headings are missing from $design (first: `"$missingFirst`")" }
elseif ($answered -eq 0) { $reason = Join-Reason $reason "no design answers yet (0 of $($expected.Count) headings answered in $design)" }
elseif ($nShort) { $reason = Join-Reason $reason "$nShort of $($expected.Count) design headings $(if ($nShort -eq 1) { 'has' } else { 'have' }) no answer yet (first: `"$shortFirst`")" }
if ($reason -eq '') { Write-Output 'PASS'; exit 0 }
Write-Output "FAIL: $reason"
exit 1
