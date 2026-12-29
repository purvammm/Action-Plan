#!/usr/bin/env pwsh
# verify.ps1 for lab-m03-catalogue-service: catalogue-service with a correlation-ID starter
# (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your work)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. PostgreSQL 19: by default this script starts
# compose.yaml with Docker and removes it again with "docker compose down -v". With
# RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on localhost:RR_PG_PORT (default 5432)
# with a database "catalogue". The service runs from its real jar, behind tools/DbRelay.java,
# which the script stops and starts again to cut PostgreSQL off. Settings from .env are read.
param([string]$Which = 'starter')

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$here = $PSScriptRoot
$project = Join-Path $here $Which
if (-not (Test-Path (Join-Path $project 'pom.xml'))) {
    Write-Output "[FAIL] no Maven project in $project (run ./verify.ps1 or ./verify.ps1 solution)"
    Write-Output 'FAIL'
    exit 1
}
$envFile = Join-Path $here '.env'
if (Test-Path $envFile) {
    foreach ($line in Get-Content $envFile) {
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$') {
            Set-Item -Path "env:$($Matches[1])" -Value $Matches[2].Trim()
        }
    }
}

$script:failures = 0
function Pass([string]$message) { Write-Output "[PASS] $message" }
function Fail([string]$message) { Write-Output "[FAIL] $message"; $script:failures++ }
function EnvOr([string]$name, [string]$default) {
    $value = [Environment]::GetEnvironmentVariable($name)
    if ([string]::IsNullOrEmpty($value)) { $default } else { $value }
}
function Took([System.Diagnostics.Stopwatch]$watch) {
    $ms = [long]$watch.Elapsed.TotalMilliseconds
    if ($ms -lt 1000) { "$ms ms" } else { '{0:0.0} s' -f ($ms / 1000.0) }
}

$work = Join-Path ([System.IO.Path]::GetTempPath()) ("verify-m03-" + [System.Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $work | Out-Null
$compose = @('compose', '-f', (Join-Path $here 'compose.yaml'), '--profile', 'db')
$useDocker = $false
$script:relay = $null
$script:app = $null
$log = Join-Path $work 'build.log'

# Count ATTRIBUTE: sums a <testsuite> attribute over the Surefire XML reports of both modules.
function Count([string]$attribute) {
    $sum = 0
    foreach ($module in Get-ChildItem -Path $project -Directory) {
        $reports = Join-Path $module.FullName 'target/surefire-reports'
        if (-not (Test-Path $reports)) { continue }
        foreach ($file in Get-ChildItem -Path $reports -Filter 'TEST-*.xml') {
            $suite = ([xml](Get-Content -Raw -Path $file.FullName)).testsuite
            $sum += [int]$suite.GetAttribute($attribute)
        }
    }
    return $sum
}

# FirstProblems: up to three distinct failed assertions or compiler errors from the build log.
function FirstProblems {
    $entries = [System.Collections.Generic.List[string]]::new()
    $block = $false
    $entry = ''
    foreach ($line in Get-Content -Path $log) {
        if ($line -match '^\[ERROR\] (Failures|Errors): *$') { $block = $true; continue }
        if ($block -and $line -match '^\[ERROR\]   ') {
            if ($entry) { $entries.Add($entry) }
            $entry = $line.Substring(10).TrimEnd()
            continue
        }
        if ($block -and $line -match '^\[(ERROR|INFO|WARNING)\]') {
            if ($entry) { $entries.Add($entry) }
            $entry = ''
            $block = $false
            continue
        }
        if ($block) {
            $trimmed = $line.Trim()
            if ($trimmed) { $entry = "$entry $trimmed" }
            continue
        }
        if ($line -match '^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]') { $entries.Add($line.Substring(8)) }
    }
    if ($entry) { $entries.Add($entry) }
    $entries | Select-Object -Unique | Select-Object -First 3 | ForEach-Object {
        $text = if ($_.Length -gt 200) { $_.Substring(0, 200) } else { $_ }
        "        $text"
    }
}

# Request URL [HEADERS]: status code (0 when nothing answered within 10 s), body and headers.
function Request([string]$url, [hashtable]$headers = @{}) {
    try {
        $response = Invoke-WebRequest -Uri $url -Headers $headers -TimeoutSec 10 -SkipHttpErrorCheck
        $body = if ($response.Content -is [byte[]]) { [System.Text.Encoding]::UTF8.GetString($response.Content) } else { [string]$response.Content }
        return [pscustomobject]@{ Status = [int]$response.StatusCode; Body = $body; Headers = $response.Headers }
    }
    catch {
        return [pscustomobject]@{ Status = 0; Body = ''; Headers = @{} }
    }
}
function HeaderValue($response, [string]$name) {
    foreach ($key in @($response.Headers.Keys)) {
        if ($key -ieq $name) { return (@($response.Headers[$key]) | Select-Object -Last 1) }
    }
    return ''
}
function StatusText([int]$status) { if ($status -eq 0) { '000' } else { "$status" } }

$relayPortFile = Join-Path $work 'relay.port'
$pgPort = '5432'
function StartRelay([string]$listenPort) {
    Remove-Item -Path $relayPortFile -ErrorAction SilentlyContinue
    $script:relay = Start-Process -FilePath 'java' -PassThru -NoNewWindow `
        -ArgumentList @((Join-Path $here 'tools/DbRelay.java'), $listenPort, 'localhost', $pgPort, $relayPortFile) `
        -RedirectStandardOutput (Join-Path $work 'relay.log') -RedirectStandardError (Join-Path $work 'relay.err')
    for ($i = 0; $i -lt 150; $i++) {
        if ((Test-Path $relayPortFile) -and (Get-Item $relayPortFile).Length -gt 0) { return $true }
        Start-Sleep -Milliseconds 100
    }
    return $false
}
function StopRelay {
    if ($script:relay -and -not $script:relay.HasExited) {
        Stop-Process -Id $script:relay.Id -Force -ErrorAction SilentlyContinue
        $script:relay.WaitForExit()
    }
    $script:relay = $null
}

try {
    # 1. PostgreSQL: Docker Compose on a laptop, or provided from outside.
    $pgUser = EnvOr 'POSTGRES_USER' 'rasoi'
    $pgPassword = EnvOr 'POSTGRES_PASSWORD' 'rasoi'
    if ((EnvOr 'RR_EXTERNAL_SERVICES' 'false') -eq 'true') {
        $pgPort = EnvOr 'RR_PG_PORT' (EnvOr 'POSTGRES_PORT' '5432')
        Pass "PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port $pgPort"
    }
    else {
        $pgPort = EnvOr 'POSTGRES_PORT' '5432'
        if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
            Fail 'docker not found: start Docker Desktop or Docker Engine, or set RR_EXTERNAL_SERVICES=true and RR_PG_PORT'
            Write-Output 'FAIL'
            exit 1
        }
        $useDocker = $true
        & docker @compose up -d --wait *> $log
        if ($LASTEXITCODE -eq 0) {
            Pass "PostgreSQL 19 started with Docker Compose on port $pgPort"
        }
        else {
            Fail "docker compose up failed (is port $pgPort free? set POSTGRES_PORT in .env):"
            Get-Content -Path $log -Tail 5 | ForEach-Object { "        $_" }
            Write-Output 'FAIL'
            exit 1
        }
    }
    # The tests use this database instead of starting a Testcontainers PostgreSQL of their own.
    $env:RR_EXTERNAL_SERVICES = 'true'
    $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:$pgPort/catalogue"
    $env:SPRING_DATASOURCE_USERNAME = $pgUser
    $env:SPRING_DATASOURCE_PASSWORD = $pgPassword

    # 2. Build and test both modules. Failed tests do not stop the build, so every test runs and
    # the jar is packaged; the Surefire reports decide.
    $mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    Push-Location $project
    try {
        & $mvnw -B -q clean verify '-Dmaven.test.failure.ignore=true' *> $log
        $buildStatus = $LASTEXITCODE
    }
    finally {
        Pop-Location
    }
    $seconds = [int][Math]::Floor($watch.Elapsed.TotalSeconds)
    $tests = Count 'tests'
    $failed = (Count 'failures') + (Count 'errors')
    if ($buildStatus -eq 0 -and $tests -gt 0 -and $failed -eq 0) {
        Pass "./mvnw verify: $tests tests in 2 modules, 0 failed ($seconds s)"
    }
    else {
        Fail "./mvnw verify: $tests tests, $failed failed ($seconds s); first problems:"
        FirstProblems
    }

    # 3. The real jar. If a test class does not compile, package the service without the tests.
    $jar = Join-Path $project 'catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar'
    if (-not (Test-Path $jar)) {
        Push-Location $project
        try { & $mvnw -B -q package '-Dmaven.test.skip=true' *> (Join-Path $work 'package.log') }
        finally { Pop-Location }
    }
    if (-not (Test-Path $jar)) {
        Fail 'no jar to start: the main code does not compile (see the first problems above)'
        Write-Output 'FAIL'
        exit 1
    }

    if (-not (StartRelay '0')) {
        Fail 'tools/DbRelay.java did not start'
        Write-Output 'FAIL'
        exit 1
    }
    $relayPort = (Get-Content -Raw -Path $relayPortFile).Trim()

    $appLog = Join-Path $work 'app.log'
    $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:$relayPort/catalogue"
    $script:app = Start-Process -FilePath 'java' -PassThru -NoNewWindow `
        -ArgumentList @('-jar', $jar, '--server.port=0', '--spring.profiles.active=prod') `
        -RedirectStandardOutput $appLog -RedirectStandardError (Join-Path $work 'app.err')
    $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:$pgPort/catalogue"
    $appPort = ''
    for ($i = 0; $i -lt 900; $i++) {
        if (Test-Path $appLog) {
            $started = Select-String -Path $appLog -Pattern 'Tomcat started on port ([0-9]+)' | Select-Object -First 1
            if ($started) { $appPort = $started.Matches[0].Groups[1].Value; break }
        }
        if ($script:app.HasExited) { break }
        Start-Sleep -Milliseconds 100
    }
    if (-not $appPort) {
        Fail 'catalogue-service did not start with --spring.profiles.active=prod; the end of its output:'
        Get-Content -Path $appLog, (Join-Path $work 'app.err') -Tail 5 -ErrorAction SilentlyContinue |
            ForEach-Object { '        ' + $(if ($_.Length -gt 200) { $_.Substring(0, 200) } else { $_ }) }
        Write-Output 'FAIL'
        exit 1
    }
    $base = "http://localhost:$appPort"

    # Boot's start-up line: The following 3 profiles are active: "prod", "json-logs", "pg-large-pool"
    $profiles = ''
    $profileLine = Select-String -Path $appLog -Pattern 'are active: ([^}]*)' | Select-Object -First 1
    if ($profileLine) { $profiles = ($profileLine.Matches[0].Groups[1].Value -replace '\\"', '') -replace '".*$', '' }
    if ($profiles -match 'prod.*json-logs.*pg-large-pool') {
        Pass "profile group: --spring.profiles.active=prod started with $profiles"
    }
    else {
        Fail "profile group: expected prod, json-logs, pg-large-pool; the log says: $(if ($profiles) { $profiles } else { 'no active profiles' })"
    }

    # 4. Two requests: one with the gateway's correlation ID and a bearer token, one without either.
    $sentId = 'c-7f3a9c21-baner'
    $token = 'rr-demo-token-7f3a9c21'
    $a = Request "$base/products/RR-SKU-0042" @{ 'X-Correlation-Id' = $sentId; 'Authorization' = "Bearer $token" }
    $echoA = HeaderValue $a 'X-Correlation-Id'
    $b = Request "$base/products/RR-SKU-0107"
    $echoB = HeaderValue $b 'X-Correlation-Id'

    # 5. Readiness waits for PostgreSQL; liveness never asks it.
    $ready = Request "$base/actuator/health/readiness"
    $live = Request "$base/actuator/health/liveness"
    if ($ready.Status -eq 200 -and $live.Status -eq 200) {
        if ($ready.Body.Contains('"db":{"status":"UP"}')) { Pass 'PostgreSQL reachable: readiness 200 (db UP), liveness 200' }
        else { Pass 'PostgreSQL reachable: readiness 200, liveness 200 (readiness does not list db)' }
    }
    else {
        Fail "PostgreSQL reachable, yet readiness answered $(StatusText $ready.Status) and liveness $(StatusText $live.Status)"
    }

    StopRelay
    $cut = [System.Diagnostics.Stopwatch]::StartNew()
    $wentDown = $false
    do {
        $ready = Request "$base/actuator/health/readiness"
        if ($ready.Status -eq 503) { $wentDown = $true; break }
        Start-Sleep -Milliseconds 250
    } while ($cut.Elapsed.TotalSeconds -lt 15)
    $cut.Stop()
    $downAfter = Took $cut
    $live = Request "$base/actuator/health/liveness"
    $productWatch = [System.Diagnostics.Stopwatch]::StartNew()
    $c = Request "$base/products/RR-SKU-0311"
    $productWatch.Stop()
    $productNote = "GET /products/RR-SKU-0311 $(StatusText $c.Status) in $(Took $productWatch)"
    if ($c.Status -eq 0) { $productNote = 'GET /products/RR-SKU-0311 gave no answer within 10 s' }
    if ($wentDown -and $live.Status -eq 200) {
        if ($ready.Body.Contains('"db":{"status":"DOWN"}')) { Pass "PostgreSQL unreachable: readiness 503 (db DOWN) after $downAfter, liveness 200, $productNote" }
        else { Pass "PostgreSQL unreachable: readiness 503 after $downAfter, liveness 200, $productNote" }
    }
    elseif ($wentDown) {
        Fail "PostgreSQL unreachable: readiness 503, but liveness answered $(StatusText $live.Status): a database blip would restart the pod"
    }
    elseif ($ready.Body.Contains('"db"')) {
        Fail "PostgreSQL unreachable for 15 s, yet readiness answered $(StatusText $ready.Status) (liveness $(StatusText $live.Status)), $productNote"
    }
    else {
        Fail "PostgreSQL unreachable for 15 s, yet readiness answered $(StatusText $ready.Status): it does not check the database (liveness $(StatusText $live.Status), $productNote)"
    }

    if (-not (StartRelay $relayPort)) { Fail "tools/DbRelay.java did not start again on port $relayPort" }
    if ($wentDown) {
        $backWatch = [System.Diagnostics.Stopwatch]::StartNew()
        $back = $false
        do {
            $ready = Request "$base/actuator/health/readiness"
            if ($ready.Status -eq 200) { $back = $true; break }
            Start-Sleep -Milliseconds 250
        } while ($backWatch.Elapsed.TotalSeconds -lt 15)
        $backWatch.Stop()
        if ($back -and -not $script:app.HasExited) {
            Pass "PostgreSQL reachable again: readiness 200 after $(Took $backWatch), same process, no restart"
        }
        else {
            Fail "PostgreSQL reachable again, but readiness still answered $(StatusText $ready.Status) after 15 s"
        }
    }
    else {
        Fail 'PostgreSQL reachable again: not checked, because readiness never went down'
    }

    # 6. Graceful shutdown on SIGTERM, as Kubernetes sends it, then read the whole JSON log.
    # Windows has no SIGTERM, so there the process is stopped and the shutdown lines are missing.
    if ($IsWindows) { Stop-Process -Id $script:app.Id -Force -ErrorAction SilentlyContinue }
    else { & /bin/kill -s TERM $script:app.Id }
    if (-not $script:app.WaitForExit(30000)) { Stop-Process -Id $script:app.Id -Force -ErrorAction SilentlyContinue }
    $script:app = $null
    StopRelay

    $lines = @(Get-Content -Path $appLog)
    $total = $lines.Count
    $json = @($lines | Where-Object { $_ -match '^\{.*\}$' }).Count
    $withId = @($lines | Where-Object { $_ -match '"correlationId":"[^"]*"' }).Count
    $outside = @($lines | Where-Object { $_.Contains('"correlationId":"none"') }).Count
    $inside = $withId - $outside
    $linesA = @($lines | Where-Object { $_.Contains('"sku":"RR-SKU-0042"') })
    $linesAOk = @($linesA | Where-Object { $_.Contains("""correlationId"":""$sentId""") }).Count
    $linesB = @($lines | Where-Object { $_.Contains('"sku":"RR-SKU-0107"') })
    $linesBOk = 0
    if ($echoB) { $linesBOk = @($linesB | Where-Object { $_.Contains("""correlationId"":""$echoB""") }).Count }

    if ($a.Status -ne 200 -or $b.Status -ne 200) {
        Fail "requests: GET /products/RR-SKU-0042 answered $(StatusText $a.Status) and GET /products/RR-SKU-0107 $(StatusText $b.Status), expected 200"
    }
    elseif ($echoA -ne $sentId) {
        Fail "correlation ID: sent X-Correlation-Id $sentId, the response carried '$(if ($echoA) { $echoA } else { 'no such header' })'"
    }
    elseif ($echoB.Length -ne 36) {
        Fail "correlation ID: a request without X-Correlation-Id got '$(if ($echoB) { $echoB } else { 'no such header' })' back, expected a fresh UUID"
    }
    elseif ($linesA.Count -eq 0 -or $linesAOk -ne $linesA.Count -or $linesB.Count -eq 0 -or $linesBOk -ne $linesB.Count) {
        Fail "correlation ID: $linesAOk of $($linesA.Count) log lines of the request with $sentId carry it; $linesBOk of $($linesB.Count) lines of the other request carry its UUID"
    }
    else {
        Pass "correlation ID: $sentId echoed and on $linesAOk of $($linesA.Count) lines of its request; the request without one got $echoB, on $linesBOk of $($linesB.Count) lines"
    }

    if ($total -eq 0) {
        Fail 'JSON log: the service wrote no log lines'
    }
    elseif ($json -ne $total) {
        Fail "JSON log: only $json of $total lines are JSON objects (is the json-logs profile active?)"
    }
    elseif ($withId -ne $total) {
        Fail "JSON log: $withId of $total lines have correlationId ($inside inside requests, $outside outside with ""none"")"
    }
    else {
        Pass "JSON log: all $total lines have correlationId ($inside inside requests, $outside outside a request with ""none"")"
    }

    $leaks = @($lines | Where-Object { $_.Contains($token) }).Count
    if ($leaks -eq 0) { Pass "secrets: the bearer token sent in Authorization appears in 0 of $total log lines" }
    else { Fail "secrets: the bearer token sent in Authorization appears in $leaks log lines" }
}
finally {
    if ($script:app -and -not $script:app.HasExited) { Stop-Process -Id $script:app.Id -Force -ErrorAction SilentlyContinue }
    StopRelay
    if ($useDocker) { & docker @compose down -v *> $null }
    Remove-Item -Recurse -Force -Path $work -ErrorAction SilentlyContinue
}

if ($script:failures -eq 0) {
    Write-Output 'PASS'
    exit 0
}
Write-Output 'FAIL'
exit 1
