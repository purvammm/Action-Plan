# Verifies the M3 lab (balance and cache) and ends with PASS or FAIL: <reason>.
#   pwsh ./verify.ps1              checks your work in starter/
#   pwsh ./verify.ps1 -Solution    checks the model solution in solution/ instead (--solution works too)
# It builds the catalogue and runs its tests (mvnw -q -B clean verify), starts PostgreSQL, Valkey, three
# instances and HAProxy (docker compose up, with your haproxy.cfg), records every scenario with the Java load
# generator (java -jar catalogue.jar record all, about 2 minutes), then checks the "done when" conditions in
# results/results.csv. It stops what it started: docker compose down -v if the containers were not running
# before, otherwise it only starts app2 again (the kill scenario stops it). The same rules as verify.sh.
# PowerShell 7 on Windows (mvnw.cmd), macOS or Linux (sh mvnw), with Java 25 and Docker on PATH.
# With SD_EXTERNAL_SERVICES=true (the course's build sandbox) it uses PGHOST/PGPORT, VALKEY_HOST/VALKEY_PORT
# and HAPROXY_BIN/HAPROXY_PORT/HAPROXY_STATS_PORT from the environment and runs the instances as processes.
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
$proj = "$target/catalogue"
$cfg = "$target/haproxy/haproxy.cfg"
$jar = "$proj/target/catalogue.jar"
$results = "$target/results/results.csv"
$MIN_SPEEDUP = 5
$MIN_AFTER_DOWN = 1000
$external = $env:SD_EXTERNAL_SERVICES -eq 'true'
$work = Join-Path ([System.IO.Path]::GetTempPath()) ("m03-verify-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $work | Out-Null
$reasons = [System.Collections.Generic.List[string]]::new()
$procs = [System.Collections.Generic.List[System.Diagnostics.Process]]::new()
$script:composeUsed = $false
$script:composeStarted = $false
$script:cleaned = $false

# Runs a native command and returns @(exit code, output lines), stdout and stderr together.
function Invoke-Tool([string]$exe, [string[]]$arguments) {
  $old = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { $out = @(& $exe @arguments 2>&1 | ForEach-Object { "$_" }); $code = $LASTEXITCODE }
  finally { $ErrorActionPreference = $old }
  return @($code, $out)
}

# Stops what this script started; returns the line to print about it (or nothing).
function Stop-Lab {
  if ($script:cleaned) { return }
  $script:cleaned = $true
  foreach ($p in $procs) { try { if (-not $p.HasExited) { $p.Kill($true) } } catch { } }
  foreach ($p in $procs) { try { [void]$p.WaitForExit(5000) } catch { } }
  if ($script:composeUsed) {
    if ($script:composeStarted) {
      [void](Invoke-Tool 'docker' @('compose', 'down', '-v'))
      'Clean-up: docker compose down -v'
    } else {
      [void](Invoke-Tool 'docker' @('compose', 'up', '-d', 'app2'))
      'Clean-up: docker compose up -d app2 (the containers were running before, so they stay)'
    }
  }
  Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}

# Stops what this script started first, so PASS or FAIL stays the last line.
function Exit-Lab([int]$code, [string]$line) {
  Stop-Lab | ForEach-Object { Write-Output $_ }
  Write-Output $line
  exit $code
}

# Starts a background process with extra environment variables; its output goes to files in $work.
function Start-Background([string]$name, [string]$exe, [string[]]$arguments, [hashtable]$vars) {
  $saved = @{}
  foreach ($k in $vars.Keys) { $saved[$k] = [Environment]::GetEnvironmentVariable($k); [Environment]::SetEnvironmentVariable($k, $vars[$k]) }
  try {
    $p = Start-Process -FilePath $exe -ArgumentList $arguments -NoNewWindow -PassThru `
      -RedirectStandardOutput (Join-Path $work "$name.log") -RedirectStandardError (Join-Path $work "$name.err")
  } finally {
    foreach ($k in $vars.Keys) { [Environment]::SetEnvironmentVariable($k, $saved[$k]) }
  }
  $procs.Add($p)
}

# Three free TCP ports on 127.0.0.1, chosen by the system and held until all three are known.
function Get-FreePorts([int]$count) {
  $listeners = @(1..$count | ForEach-Object { $l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0); $l.Start(); $l })
  $ports = @($listeners | ForEach-Object { $_.LocalEndpoint.Port })
  $listeners | ForEach-Object { $_.Stop() }
  return $ports
}

try {
  foreach ($f in @("$proj/pom.xml", "$proj/mvnw", $cfg)) {
    if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { Exit-Lab 1 "FAIL: $f is missing; download the lab files again" }
  }

  # ------------------------------------------------------------------ Java 25
  if (-not (Get-Command java -CommandType Application -ErrorAction SilentlyContinue)) {
    Exit-Lab 1 'FAIL: java is not on PATH; install JDK 25 (course set-up)'
  }
  $r = Invoke-Tool 'java' @('-XshowSettings:properties', '-version')
  $spec = ''
  foreach ($l in $r[1]) { if ($l -match 'java\.specification\.version = (\S+)') { $spec = $Matches[1] } }
  $first = (Invoke-Tool 'java' @('-version'))[1] | Select-Object -First 1
  Write-Output "Java: $first (specification $(if ($spec) { $spec } else { 'unknown' }))"
  $major = 0
  if ($spec -match '^(\d+)') { $major = [int]$Matches[1] }
  if ($major -lt 25) { Exit-Lab 1 "FAIL: Java $(if ($spec) { $spec } else { 'unknown' }) found; the catalogue needs Java 25 or later (course set-up)" }

  # ------------------------------------------------------------------ build and tests
  Write-Output ''
  $wrapper = if ($IsWindows) { 'mvnw.cmd' } else { 'sh mvnw' }
  Write-Output "Build and tests: $proj ($wrapper -q -B clean verify)"
  Push-Location -LiteralPath $proj
  try {
    $mvnArgs = @('-q', '-B', 'clean', 'verify', '-Dmaven.test.failure.ignore=true')
    if ($IsWindows) { $b = Invoke-Tool (Join-Path (Get-Location) 'mvnw.cmd') $mvnArgs }
    else { $b = Invoke-Tool 'sh' (@('./mvnw') + $mvnArgs) }
  } finally { Pop-Location }
  $buildLog = @($b[1])
  $txt = @(Get-ChildItem -Path "$proj/target/surefire-reports" -Filter '*.txt' -ErrorAction SilentlyContinue)
  if ($txt.Count -gt 0) {
    $t = 0; $fl = 0; $er = 0; $sk = 0; $failing = [System.Collections.Generic.List[string]]::new()
    foreach ($l in @($txt | ForEach-Object { Get-Content -LiteralPath $_.FullName })) {
      if ($l -match '^Tests run: (\d+), Failures: (\d+), Errors: (\d+), Skipped: (\d+)') {
        $t += [int]$Matches[1]; $fl += [int]$Matches[2]; $er += [int]$Matches[3]; $sk += [int]$Matches[4]
      } elseif ($l -match '<<< (FAILURE|ERROR)!') {
        $failing.Add((($l -split '\s+')[0] -replace '^example\.sangam\.[a-z]+\.', ''))
      }
    }
    Write-Output "  Tests run: $t, Failures: $fl, Errors: $er, Skipped: $sk"
    if ($failing.Count) { Write-Output "  failing: $($failing -join ', ')" }
    if ($fl -gt 0 -or $er -gt 0 -or $t -eq 0) { $reasons.Add("$($fl + $er) of $t tests fail (the test names above say which lab step is missing)") }
  } elseif ($buildLog -match 'COMPILATION ERROR') {
    $buildLog | Where-Object { $_ -match '^\[ERROR\] .*\.java:\[' } | Select-Object -First 10 | ForEach-Object { Write-Output "  $_" }
    Exit-Lab 1 "FAIL: $proj does not compile (the compiler errors are above)"
  } else {
    $buildLog | Select-Object -Last 20 | ForEach-Object { Write-Output "  $_" }
    Exit-Lab 1 "FAIL: the build of $proj stopped before the tests (its last lines are above; the first run needs Maven Central)"
  }
  if (-not (Test-Path -LiteralPath $jar -PathType Leaf)) { Exit-Lab 1 "FAIL: $jar was not built (run $wrapper -B package in $proj to see why)" }

  # ------------------------------------------------------------------ services
  Write-Output ''
  if ($external) {
    foreach ($v in @('PGPORT', 'VALKEY_PORT', 'HAPROXY_BIN', 'HAPROXY_PORT', 'HAPROXY_STATS_PORT')) {
      if (-not [Environment]::GetEnvironmentVariable($v)) { Exit-Lab 1 "FAIL: SD_EXTERNAL_SERVICES=true but $v is not set (run it inside with-services.sh postgres,valkey,haproxy)" }
    }
    $ports = Get-FreePorts 3
    Write-Output "Services: PostgreSQL localhost:$($env:PGPORT), Valkey $(if ($env:VALKEY_HOST) { $env:VALKEY_HOST } else { 'localhost' }):$($env:VALKEY_PORT) (given); three instances and HAProxy started here"
    $hapVars = @{
      APP1_ADDR = "127.0.0.1:$($ports[0])"; APP2_ADDR = "127.0.0.1:$($ports[1])"; APP3_ADDR = "127.0.0.1:$($ports[2])"
      LB_BIND = "127.0.0.1:$($env:HAPROXY_PORT)"; STATS_BIND = "127.0.0.1:$($env:HAPROXY_STATS_PORT)"
    }
    $saved = @{}
    foreach ($k in $hapVars.Keys) { $saved[$k] = [Environment]::GetEnvironmentVariable($k); [Environment]::SetEnvironmentVariable($k, $hapVars[$k]) }
    try { $c = Invoke-Tool $env:HAPROXY_BIN @('-c', '-f', $cfg) }
    finally { foreach ($k in $hapVars.Keys) { [Environment]::SetEnvironmentVariable($k, $saved[$k]) } }
    if ($c[0] -ne 0) {
      @($c[1]) | Where-Object { $_ -match 'ALERT|parsing' } | Select-Object -First 8 | ForEach-Object { Write-Output "  $_" }
      Exit-Lab 1 "FAIL: HAProxy rejects $cfg (the errors above name the line)"
    }
    for ($n = 1; $n -le 3; $n++) {
      Start-Background "app$n" 'java' @('-Xmx128m', '-jar', $jar, 'serve') @{
        INSTANCE = "app$n"; HOST = '127.0.0.1'; PORT = "$($ports[$n - 1])"; PGDATABASE = 'catalogue'; ADMIN_ENABLED = 'true'
      }
    }
    Start-Background 'haproxy' $env:HAPROXY_BIN @('-dR', '-f', $cfg) $hapVars
    $env:LB_URL = "http://127.0.0.1:$($env:HAPROXY_PORT)"
    $env:STATS_URL = "http://127.0.0.1:$($env:HAPROXY_STATS_PORT)/stats;csv"
    $env:APP_URLS = "app1=http://127.0.0.1:$($ports[0]),app2=http://127.0.0.1:$($ports[1]),app3=http://127.0.0.1:$($ports[2])"
  } else {
    if (-not (Get-Command docker -CommandType Application -ErrorAction SilentlyContinue) -or (Invoke-Tool 'docker' @('compose', 'version'))[0] -ne 0) {
      Exit-Lab 1 'FAIL: docker compose does not answer; start Docker Desktop (or the Docker Engine in WSL) and check docker compose version'
    }
    $env:LAB_SIDE = $target
    $script:composeUsed = $true
    $running = (Invoke-Tool 'docker' @('compose', 'ps', '--status', 'running', '--quiet'))[1] | Where-Object { $_ }
    if (-not $running) { $script:composeStarted = $true }
    Write-Output "Services: docker compose with LAB_SIDE=$target (PostgreSQL, Valkey, app1 to app3, HAProxy)"
    $c = Invoke-Tool 'docker' @('compose', 'run', '--rm', '--no-deps', 'haproxy', 'haproxy', '-c', '-f', '/usr/local/etc/haproxy/haproxy.cfg')
    if ($c[0] -ne 0) {
      @($c[1]) | Where-Object { $_ -match 'ALERT|parsing' } | Select-Object -First 8 | ForEach-Object { Write-Output "  $_" }
      Exit-Lab 1 "FAIL: HAProxy rejects $cfg (the errors above name the line)"
    }
    $u1 = Invoke-Tool 'docker' @('compose', 'up', '-d', 'postgres', 'valkey')
    $u2 = if ($u1[0] -eq 0) { Invoke-Tool 'docker' @('compose', 'up', '-d', '--force-recreate', '--no-deps', 'app1', 'app2', 'app3', 'haproxy') } else { $u1 }
    if ($u2[0] -ne 0) {
      @($u1[1]) + @($u2[1]) | Select-Object -Last 15 | ForEach-Object { Write-Output "  $_" }
      Exit-Lab 1 'FAIL: docker compose up did not start the lab (its messages are above)'
    }
  }

  # ------------------------------------------------------------------ record every scenario
  Write-Output ''
  Write-Output "Recording: java -jar catalogue/target/catalogue.jar record all (in $target/, about 2 minutes)"
  Push-Location -LiteralPath $target
  try {
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    & java -jar catalogue/target/catalogue.jar record all --out results 2>&1 | ForEach-Object { Write-Output "  $_" }
    $recorded = $LASTEXITCODE
    $ErrorActionPreference = $old
  } finally { Pop-Location }
  if ($recorded -ne 0 -or -not (Test-Path -LiteralPath $results -PathType Leaf)) {
    if ($external) {
      for ($n = 1; $n -le 3; $n++) { Get-Content -LiteralPath (Join-Path $work "app$n.log") -Tail 3 -ErrorAction SilentlyContinue | ForEach-Object { Write-Output "  app${n}: $_" } }
    } else {
      (Invoke-Tool 'docker' @('compose', 'ps', '-a'))[1] | ForEach-Object { Write-Output "  $_" }
    }
    Exit-Lab 1 'FAIL: the recorder could not run every scenario (its last lines and the services'' state are above)'
  }

  # ------------------------------------------------------------------ the done-when conditions, from results.csv
  Write-Output ''
  Write-Output "Done when, from $results"
  $rows = @{}
  foreach ($row in (Import-Csv -LiteralPath $results)) { $rows[$row.scenario] = $row }
  function Get-Value([string]$scenario, [string]$column) {
    if (-not $rows.ContainsKey($scenario)) { return '' }
    $v = $rows[$scenario].$column
    if ($null -eq $v) { return '' } else { return [string]$v }
  }
  function Get-Number([string]$scenario, [string]$column) {
    $v = Get-Value $scenario $column
    if ($v -eq '') { return 0.0 } else { return [double]::Parse($v, [System.Globalization.CultureInfo]::InvariantCulture) }
  }
  $checks = [System.Collections.Generic.List[object]]::new()
  # 0. the comparison is recorded
  if (-not $rows.ContainsKey('lb-roundrobin') -or -not $rows.ContainsKey('lb-leastconn')) { $checks.Add(@($false, 'round robin and least connections are not both recorded')) }
  elseif ((Get-Value 'lb-leastconn' 'algorithm') -ne 'leastconn') { $checks.Add(@($false, "be_catalogue still balances with $(Get-Value 'lb-leastconn' 'algorithm'), not leastconn (lab step 3)")) }
  else { $checks.Add(@($true, "round robin p95 $(Get-Value 'lb-roundrobin' 'p95_ms') ms against least connections p95 $(Get-Value 'lb-leastconn' 'p95_ms') ms with app3 slow")) }
  # 1. no request fails after the health-check interval
  if (-not $rows.ContainsKey('kill')) { $checks.Add(@($false, 'the kill scenario is not recorded')) }
  elseif ((Get-Value 'kill' 'down_at_s') -eq '') { $checks.Add(@($false, "HAProxy never marked the killed app2 DOWN, and $(Get-Value 'kill' 'errors_after_down') requests failed after the kill (add the health checks, lab step 4)")) }
  elseif ((Get-Number 'kill' 'errors_after_down') -gt 0) { $checks.Add(@($false, "$(Get-Value 'kill' 'errors_after_down') requests failed after HAProxy marked app2 DOWN")) }
  elseif ((Get-Number 'kill' 'requests_after_down') -lt $MIN_AFTER_DOWN) { $checks.Add(@($false, "app2 went DOWN only at $(Get-Value 'kill' 'down_at_s') s, leaving $(Get-Value 'kill' 'requests_after_down') requests after it ($MIN_AFTER_DOWN needed: check faster, inter 1s fall 2)")) }
  else { $checks.Add(@($true, "no request failed after app2 went DOWN: killed at $(Get-Value 'kill' 'killed_at_s') s, DOWN at $(Get-Value 'kill' 'down_at_s') s, 0 errors in the $(Get-Value 'kill' 'requests_after_down') requests after ($(Get-Value 'kill' 'errors_in_window') in between)")) }
  # 2. cached p95 at least 5 times lower
  if (-not $rows.ContainsKey('nocache') -or -not $rows.ContainsKey('cached')) { $checks.Add(@($false, 'the cache scenarios are not both recorded')) }
  elseif ((Get-Number 'nocache' 'errors') -gt 0 -or (Get-Number 'cached' 'errors') -gt 0) { $checks.Add(@($false, "the cache scenarios had errors ($(Get-Value 'nocache' 'errors') without the cache, $(Get-Value 'cached' 'errors') with it)")) }
  else {
    $n = Get-Number 'nocache' 'p95_ms'; $c = Get-Number 'cached' 'p95_ms'
    $ratio = if ($c -gt 0) { $n / $c } else { 0 }
    $text = [string]::Format([System.Globalization.CultureInfo]::InvariantCulture, 'cached p95 {0:0.0} ms against {1:0.0} ms without the cache', $c, $n)
    if ($ratio -ge $MIN_SPEEDUP) { $checks.Add(@($true, ($text + [string]::Format([System.Globalization.CultureInfo]::InvariantCulture, ': {0:0.0} times lower', $ratio)))) }
    else { $checks.Add(@($false, ($text + [string]::Format([System.Globalization.CultureInfo]::InvariantCulture, ' is only {0:0.0} times lower ({1} needed; hit ratio {2}%, lab step 6)', $ratio, $MIN_SPEEDUP, (Get-Value 'cached' 'hit_ratio_pct'))))) }
  }
  # 3. a replayed stampede makes one database call
  if (-not $rows.ContainsKey('stampede')) { $checks.Add(@($false, 'the stampede is not recorded')) }
  elseif ((Get-Number 'stampede' 'errors') -gt 0) { $checks.Add(@($false, "$(Get-Value 'stampede' 'errors') of the stampede requests failed")) }
  elseif ((Get-Number 'stampede' 'stale') -gt 0) { $checks.Add(@($false, "$(Get-Value 'stampede' 'stale') stampede responses showed the old price (invalidate the menu after the commit, lab step 6)")) }
  elseif ((Get-Number 'stampede' 'db_calls') -ne 1) { $checks.Add(@($false, "the replayed stampede made $(Get-Value 'stampede' 'db_calls') database calls, not 1 (request coalescing, lab step 7)")) }
  else { $checks.Add(@($true, "the replayed stampede made 1 database call for $(Get-Value 'stampede' 'requests') requests (through HAProxy: $(Get-Value 'stampede-lb' 'db_calls'), one per instance)")) }
  foreach ($ch in $checks) {
    if ($ch[0]) { Write-Output "  ok    $($ch[1])" } else { Write-Output "  todo  $($ch[1])"; $reasons.Add($ch[1]) }
  }

  Write-Output ''
  if ($reasons.Count -eq 0) { Exit-Lab 0 'PASS' }
  Exit-Lab 1 "FAIL: $($reasons -join '; ')"
} finally {
  Stop-Lab | Out-Null
}
