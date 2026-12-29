#!/usr/bin/env pwsh
# verify.ps1 for lab-m12-observability: images, observability and load (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your work)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. Needs JDK 25 (java, jcmd, jfr) and k6 on the PATH.
# PostgreSQL 19: by default this script starts compose.yaml (profile db) with Docker and removes it
# again with "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you
# provide on localhost:RR_PG_PORT (default 5432) with the databases "catalogue" and "orders", and
# skips the checks that need Docker. Settings from .env (copy .env.example) are read when it exists.
param([string]$Which = 'starter')

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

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
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$') { Set-Item -Path "env:$($Matches[1])" -Value $Matches[2].Trim() }
    }
}

$script:failures = 0
function Pass([string]$message) { Write-Output "[PASS] $message" }
function Fail([string]$message) { Write-Output "[FAIL] $message"; $script:failures++ }
function Skip([string]$message) { Write-Output "[SKIP] $message" }
function Indent([string[]]$lines) { $lines | ForEach-Object { "        $_" } }
function EnvOr([string]$name, [string]$default) {
    $value = [Environment]::GetEnvironmentVariable($name)
    if ([string]::IsNullOrEmpty($value)) { $default } else { $value }
}
function Cut([string]$text) { if ($text.Length -gt 200) { $text.Substring(0, 200) } else { $text } }

$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("verify-m12-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path (Join-Path $tmp 'results') | Out-Null
$log = Join-Path $tmp 'build.log'
$script:procs = @()
$composeArgs = @('compose', '-f', (Join-Path $here 'compose.yaml'))
$useDocker = $false
$mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
$catalogueJar = Join-Path $project 'catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar'
$orderJar = Join-Path $project 'order-service/target/order-service-0.1.0-SNAPSHOT.jar'
$searchRate = EnvOr 'SEARCH_RATE' '60'
$checkoutRate = EnvOr 'CHECKOUT_RATE' '40'

function Mvnw([string[]]$arguments) {
    Push-Location $project
    try { & $mvnw @arguments *> $log; return $LASTEXITCODE } finally { Pop-Location }
}
# Start-Process joins its arguments with spaces, so quote the ones that contain spaces (paths on Windows).
function Quoted([string[]]$arguments) { $arguments | ForEach-Object { if ($_ -match '\s') { "`"$_`"" } else { $_ } } }
function StartJava([string]$name, [string[]]$arguments) {
    $p = Start-Process -FilePath 'java' -ArgumentList (Quoted $arguments) -WorkingDirectory $tmp -PassThru -NoNewWindow `
        -RedirectStandardOutput (Join-Path $tmp "$name.log") -RedirectStandardError (Join-Path $tmp "$name.err")
    $script:procs += $p
    return $p
}
function StopAll {
    foreach ($p in $script:procs) { if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } }
    foreach ($p in $script:procs) { try { $p.WaitForExit(10000) | Out-Null } catch { } }
    $script:procs = @()
}
function FreePort {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
    $listener.Start(); $port = $listener.LocalEndpoint.Port; $listener.Stop()
    return $port
}
# Ready PORT SECONDS: waits for HTTP 200 on the readiness probe; returns the seconds or $null.
function Ready([int]$port, [int]$seconds) {
    for ($i = 1; $i -le $seconds * 10; $i++) {
        try {
            $r = Invoke-WebRequest -Uri "http://127.0.0.1:$port/actuator/health/readiness" -TimeoutSec 1 -SkipHttpErrorCheck
            if ($r.StatusCode -eq 200) { return [math]::Round($i / 10, 1) }
        } catch { }
        Start-Sleep -Milliseconds 100
    }
    return $null
}
function Value([string]$key, [string]$file) {
    if (-not (Test-Path $file)) { return $null }
    $line = Get-Content $file | Where-Object { $_ -like "$key=*" } | Select-Object -First 1
    if ($line) { return $line.Substring($key.Length + 1) } else { return $null }
}
function Count([string]$attribute) {
    $sum = 0
    foreach ($file in Get-ChildItem -Path $project -Filter 'TEST-*.xml' -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match 'surefire-reports' }) {
        $sum += [int](([xml](Get-Content -Raw -Path $file.FullName)).testsuite.GetAttribute($attribute))
    }
    return $sum
}
# FirstProblems: up to three distinct failed assertions or compiler errors from the build log.
function FirstProblems {
    $entries = [System.Collections.Generic.List[string]]::new()
    $block = $false; $entry = ''
    foreach ($line in Get-Content -Path $log) {
        if ($line -match '^\[ERROR\] (Failures|Errors): *$') { $block = $true; continue }
        if ($block -and $line -match '^\[ERROR\]   ') { if ($entry) { $entries.Add($entry) }; $entry = $line.Substring(10).TrimEnd(); continue }
        if ($block -and $line -match '^\[(ERROR|INFO|WARNING)\]') { if ($entry) { $entries.Add($entry) }; $entry = ''; $block = $false; continue }
        if ($block) { $trimmed = $line.Trim(); if ($trimmed) { $entry = "$entry $trimmed" }; continue }
        if ($line -match '^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]') { $entries.Add($line.Substring(8)) }
    }
    if ($entry) { $entries.Add($entry) }
    Indent @($entries | Select-Object -Unique | Select-Object -First 3 | ForEach-Object { Cut $_ })
}

try {
    # 0. Tools: JDK 25 with jcmd and jfr, k6.
    $missing = ''
    $javaSettings = (& java -XshowSettings:properties -version 2>&1 | Out-String)
    if ($javaSettings -notmatch 'java\.specification\.version = 25') { $missing += ' JDK-25' }
    foreach ($tool in 'jcmd', 'jfr', 'k6') { if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { $missing += " $tool" } }
    if ($missing) {
        Fail "missing on the PATH:$missing (JDK 25 from SDKMAN!, k6 2.4.0 from grafana.com/docs/k6)"
        Write-Output 'FAIL'
        exit 1
    }

    # 1. PostgreSQL: Docker Compose on a laptop, or provided from outside.
    $pgUser = EnvOr 'POSTGRES_USER' 'rasoi'
    $pgPassword = EnvOr 'POSTGRES_PASSWORD' 'rasoi'
    if ((EnvOr 'RR_EXTERNAL_SERVICES' 'false') -eq 'true') {
        $pgPort = EnvOr 'RR_PG_PORT' (EnvOr 'POSTGRES_PORT' '5432')
        Pass "PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port $pgPort"
    } else {
        $pgPort = EnvOr 'POSTGRES_PORT' '5432'
        if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
            Fail 'docker not found: start Docker Desktop or Docker Engine, or set RR_EXTERNAL_SERVICES=true and RR_PG_PORT'
            Write-Output 'FAIL'
            exit 1
        }
        $useDocker = $true
        & docker @composeArgs --profile db up -d --wait *> $log
        if ($LASTEXITCODE -eq 0) {
            Pass "PostgreSQL 19 started with Docker Compose on port $pgPort"
        } else {
            Fail "docker compose up failed (is port $pgPort free? set POSTGRES_PORT in .env):"
            Indent @(Get-Content -Path $log -Tail 5)
            Write-Output 'FAIL'
            exit 1
        }
    }
    # Each service builds its own URL (.../catalogue, .../orders) from POSTGRES_PORT.
    foreach ($name in 'SPRING_DATASOURCE_URL', 'SPRING_DATASOURCE_USERNAME', 'SPRING_DATASOURCE_PASSWORD') { Remove-Item -Path "env:$name" -ErrorAction SilentlyContinue }
    $env:RR_EXTERNAL_SERVICES = 'true'; $env:POSTGRES_PORT = $pgPort; $env:POSTGRES_USER = $pgUser; $env:POSTGRES_PASSWORD = $pgPassword

    # 2. Build and test both services.
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    $buildStatus = Mvnw @('-B', '-q', '-fae', 'clean', 'verify')
    $seconds = [int][Math]::Floor($watch.Elapsed.TotalSeconds)
    $tests = Count 'tests'
    $failed = (Count 'failures') + (Count 'errors')
    if ($buildStatus -eq 0 -and $tests -gt 0) {
        Pass "./mvnw verify: $tests tests in 2 services, 0 failed ($seconds s)"
    } else {
        Fail "./mvnw verify: $tests tests, $failed failed ($seconds s); first problems:"
        FirstProblems
    }
    if (-not ((Test-Path $catalogueJar) -and (Test-Path $orderJar))) { Mvnw @('-B', '-q', '-DskipTests', 'package') | Out-Null }
    if (-not ((Test-Path $catalogueJar) -and (Test-Path $orderJar))) {
        Fail 'no jars in */target: the build does not compile, so nothing else can be checked'
        Write-Output 'FAIL'
        exit 1
    }

    # 3. Layered jars and OCI images built by Jib, without a Docker daemon.
    $layersOk = 0
    foreach ($jar in $catalogueJar, $orderJar) {
        $layers = (& java -Djarmode=tools -jar $jar list-layers 2>$null) -join ' '
        if ($layers -eq 'dependencies spring-boot-loader snapshot-dependencies application') { $layersOk++ }
    }
    if ($layersOk -eq 2) {
        Pass 'layered jars: both list dependencies, spring-boot-loader, snapshot-dependencies, application'
    } else {
        Fail "layered jars: only $layersOk of 2 jars list the four default layers (java -Djarmode=tools -jar ... list-layers)"
    }
    $jibStatus = Mvnw @('-B', '-q', 'compile', 'jib:buildTar')
    if ($jibStatus -ne 0) {
        Fail 'images: ./mvnw compile jib:buildTar failed (it pulls eclipse-temurin:25-jre, so it needs the internet):'
        Indent @(Get-Content $log | Where-Object { $_ -match '^\[ERROR\]' } | Select-Object -First 3 | ForEach-Object { Cut $_ })
    } else {
        $problems = ''; $sizes = @()
        foreach ($service in 'catalogue-service', 'order-service') {
            $tarball = Join-Path $project "$service/target/jib-image.tar"
            $config = (& tar -xOf $tarball config.json 2>$null) -join ''
            if ($config -notmatch '"User":"10001:10001"') { $problems += " $service runs as root (no <user>);" }
            if ($config -notmatch 'MaxRAMPercentage=') { $problems += " $service has no -XX:MaxRAMPercentage;" }
            $sizes += "$service $([int][math]::Floor((Get-Item $tarball).Length / 1048576)) MB"
        }
        if (-not $problems) {
            Pass "images: 2 OCI tarballs from Jib, no Docker daemon ($($sizes -join ', ')); user 10001:10001, -XX:MaxRAMPercentage set"
        } else {
            Fail "images:$problems see step 3"
        }
    }

    # 4. Start the system: PaySetu stub, an OTLP sink standing in for the collector, both services.
    $catPort = FreePort; $ordPort = FreePort; $payPort = FreePort; $sinkPort = FreePort
    $spans = Join-Path $tmp 'spans.txt'
    Set-Content -Path $spans -Value $null
    StartJava 'sink' @((Join-Path $here 'tools/OtlpSink.java'), "$sinkPort", $spans) | Out-Null
    StartJava 'paysetu' @((Join-Path $here 'paysetu-stub/PaySetuStub.java'), "$payPort", '50') | Out-Null
    # The services read these through their application.properties placeholders, as on your machine.
    $env:OTLP_ENDPOINT = "http://127.0.0.1:$sinkPort"; $env:CATALOGUE_URL = "http://127.0.0.1:$catPort"
    $env:PAYSETU_URL = "http://127.0.0.1:$payPort"; $env:CATALOGUE_PORT = "$catPort"; $env:ORDER_PORT = "$ordPort"
    $cat = StartJava 'catalogue' @('-jar', $catalogueJar)
    $ord = StartJava 'order' @('-jar', $orderJar)
    $catReady = Ready $catPort 120
    $ordReady = if ($null -ne $catReady) { Ready $ordPort 120 } else { $null }
    $running = ($null -ne $catReady) -and ($null -ne $ordReady)
    if ($running) {
        Pass ("services: catalogue-service and order-service ready {0:0.0} s after launch; PaySetu stub and OTLP sink running" -f ($catReady + $ordReady))
    } else {
        Fail 'services did not become ready; the end of their logs:'
        Indent @(Get-Content (Join-Path $tmp 'catalogue.log') -Tail 4 | ForEach-Object { Cut $_ })
        Indent @(Get-Content (Join-Path $tmp 'order.log') -Tail 4 | ForEach-Object { Cut $_ })
    }

    $orderJson = '{"customer":"ananya","storeCode":"PNQ-BANER","upiId":"ananya@paysetu","lines":[{"sku":"RR-SKU-0042","quantity":2},{"sku":"RR-SKU-0107","quantity":1}]}'
    if ($running) {
        # 5. Traces: one order with a known, sampled traceparent; its spans must reach the sink from both services.
        $traceId = '4bf92f3577b34da6a3ce929d0e0e4736'
        $status = 0
        try {
            $status = (Invoke-WebRequest -Uri "http://127.0.0.1:$ordPort/orders" -Method Post -ContentType 'application/json' -Body $orderJson `
                    -Headers @{ traceparent = "00-$traceId-00f067aa0ba902b7-01" } -SkipHttpErrorCheck).StatusCode
        } catch { }
        try {
            Invoke-WebRequest -Uri "http://127.0.0.1:$ordPort/orders" -Method Post -ContentType 'application/json' -SkipHttpErrorCheck `
                -Body '{"customer":"rohan","storeCode":"BLR-HSR","upiId":"rohan@paysetu","lines":[{"sku":"RR-SKU-0999","quantity":1}]}' | Out-Null
        } catch { }
        $mine = @(); $seen = ''
        for ($i = 0; $i -lt 30; $i++) {
            $mine = @(Get-Content $spans | Where-Object { $_ -like "$traceId *" })
            $seen = (@($mine | ForEach-Object { ($_ -split ' ')[1] } | Sort-Object -Unique) -join ' ')
            if ($seen -eq 'catalogue-service order-service') { break }
            Start-Sleep -Milliseconds 500
        }
        if ($status -ne 201) {
            Fail "traces: POST /orders answered $status instead of 201"
        } elseif ($seen -eq 'catalogue-service order-service') {
            Pass "traces: the order's trace $($traceId.Substring(0, 8))... has $($mine.Count) spans from order-service and catalogue-service (OTLP/HTTP)"
        } elseif ((Get-Item $spans).Length -eq 0) {
            Fail 'traces: no spans arrived in 15 s: set management.opentelemetry.otlp.endpoint=${OTLP_ENDPOINT:http://localhost:4318} (step 4)'
        } else {
            Fail "traces: the order's trace reached the sink from '$(if ($seen) { $seen } else { 'no service' })' only (step 4)"
        }

        # 6. Metrics: histogram buckets on both services and the checkout timer with its outcome tag.
        $catScrape = try { (Invoke-WebRequest -Uri "http://127.0.0.1:$catPort/actuator/prometheus").Content -split "`n" } catch { @() }
        $ordScrape = try { (Invoke-WebRequest -Uri "http://127.0.0.1:$ordPort/actuator/prometheus").Content -split "`n" } catch { @() }
        $catBuckets = @($catScrape | Where-Object { $_ -like 'http_server_requests_seconds_bucket*' }).Count
        $ordBuckets = @($ordScrape | Where-Object { $_ -like 'http_server_requests_seconds_bucket*' }).Count
        $outcomes = (@($ordScrape | Where-Object { $_ -match '^rasoi_checkout_seconds_bucket\{[^}]*outcome="([a-z_]*)"' } |
                    ForEach-Object { [regex]::Match($_, 'outcome="([a-z_]*)"').Groups[1].Value } | Sort-Object -Unique) -join ' ')
        if ($catBuckets -gt 0 -and $ordBuckets -gt 0 -and $outcomes -match 'placed' -and $outcomes -match 'rejected') {
            Pass "metrics: http.server.requests buckets on both services ($catBuckets and $ordBuckets lines), rasoi.checkout buckets for outcomes: $outcomes"
        } else {
            Fail "metrics: http.server.requests buckets: catalogue $catBuckets, order $ordBuckets lines; rasoi.checkout bucket outcomes: '$outcomes' (step 2)"
        }

        # 7. Bug 1: search under an open model while JFR records, then the share of samples in per-request normalising.
        & jcmd $cat.Id JFR.start name=verify settings=profile *> $null
        Push-Location $tmp
        try {
            & k6 run -q -e "CATALOGUE_URL=http://127.0.0.1:$catPort" -e "RATE=$searchRate" -e WARMUP=10s -e DURATION=20s `
                -e LABEL=verify-search (Join-Path $here 'load/search.js') *> (Join-Path $tmp 'k6-search.log')
        } finally { Pop-Location }
        & jcmd $cat.Id JFR.stop name=verify "filename=$(Join-Path $tmp 'search.jfr')" *> $null
        $result = Join-Path $tmp 'results/verify-search.txt'
        $p95 = Value 'p95_ms' $result; $failedPct = Value 'failed_pct' $result
        $jfr = Join-Path $tmp 'search.jfr'
        $share = (& java (Join-Path $here 'tools/JfrHotspots.java') $jfr --share 'in.rasoirush.catalogue.SearchText.terms,java.text.Normalizer.normalize' 2>$null) -join ''
        if (-not $share) { $share = '100' }
        $samples = ''
        $summary = (& java (Join-Path $here 'tools/JfrHotspots.java') $jfr 2>$null) -join "`n"
        if ($summary -match ': ([0-9,]+) execution samples') { $samples = $Matches[1] }
        if (-not $p95) {
            Fail 'search (bug 1): k6 produced no results:'
            Indent @(Get-Content (Join-Path $tmp 'k6-search.log') -Tail 3)
        } elseif ([double]$share -lt 5 -and [double]$p95 -lt 100 -and $failedPct -eq '0.0') {
            Pass "search (bug 1): $searchRate/s for 20 s, p95 $p95 ms, 0% failed; JFR: names normalised per request in $share% of $samples samples"
        } else {
            Fail "search (bug 1): $searchRate/s for 20 s, p95 $p95 ms, $failedPct% failed; JFR: names normalised per request in $share% of $samples samples (step 5)"
        }

        # 8. Bug 2: checkouts under an open model, with a thread dump in the middle of the run.
        $k6 = Start-Process -FilePath 'k6' -WorkingDirectory $tmp -PassThru -NoNewWindow `
            -ArgumentList (Quoted @('run', '-q', '-e', "ORDER_URL=http://127.0.0.1:$ordPort", '-e', "RATE=$checkoutRate", '-e', 'WARMUP=10s',
                '-e', 'DURATION=20s', '-e', 'LABEL=verify-checkout', (Join-Path $here 'load/checkout.js'))) `
            -RedirectStandardOutput (Join-Path $tmp 'k6-checkout.log') -RedirectStandardError (Join-Path $tmp 'k6-checkout.err')
        Start-Sleep -Seconds 22
        $dump = (& jcmd $ord.Id Thread.print 2>$null) -join "`n"
        $k6.WaitForExit()
        # Threads that wait for a monitor inside Rasoi Rush code, and the class of the most contended monitor.
        $blockedThreads = @($dump -split "\n\s*\n" | Where-Object { $_ -match 'java\.lang\.Thread\.State: BLOCKED' -and $_ -match 'at in\.rasoirush\.' })
        $blocked = $blockedThreads.Count
        $monitor = '-'
        $monitors = @($blockedThreads | ForEach-Object { if ($_ -match 'waiting to lock <0x[0-9a-f]+> \(a ([^)]+)\)') { $Matches[1] } })
        if ($monitors.Count -gt 0) { $monitor = ($monitors | Group-Object | Sort-Object Count -Descending | Select-Object -First 1).Name }
        $result = Join-Path $tmp 'results/verify-checkout.txt'
        $p95 = Value 'p95_ms' $result; $failedPct = Value 'failed_pct' $result; $never = Value 'never_sent' $result
        # The stub counts how many collects it was serving at the same moment: 1 means they queued behind a lock.
        $inFlight = 0
        try { $inFlight = [int](Invoke-RestMethod -Uri "http://127.0.0.1:$payPort/stats").maxInFlight } catch { }
        if (-not $p95) {
            Fail 'checkout (bug 2): k6 produced no results:'
            Indent @(Get-Content (Join-Path $tmp 'k6-checkout.log') -Tail 3)
        } elseif ([double]$p95 -lt 1000 -and $failedPct -eq '0.0' -and ([int]$never * 100) -le ([int]$checkoutRate * 20) -and $blocked -le 2 -and $inFlight -ge 2) {
            Pass "checkout (bug 2): $checkoutRate/s for 20 s, p95 $p95 ms, 0% failed; collects in flight at PaySetu: up to $inFlight; thread dump: $blocked request threads BLOCKED"
        } else {
            Fail "checkout (bug 2): $checkoutRate/s for 20 s, p95 $p95 ms, $failedPct% failed, $never never sent; collects in flight at PaySetu: at most $inFlight; thread dump: $blocked threads BLOCKED on $monitor (step 6)"
        }
    }
    # The start-up runs need the CPU: stop the services, the stub and the sink.
    StopAll

    # 9. Three start-up times of catalogue-service: plain JVM, JDK 25 AOT cache, AOT cache + Spring AOT.
    $startupStatus = Mvnw @('-B', '-q', '-pl', 'catalogue-service', '-Pnative', '-DskipTests', 'package')
    $startupLog = Join-Path $tmp 'startup.log'
    if ($startupStatus -eq 0) {
        Push-Location $tmp
        try { & java (Join-Path $here 'tools/Startup.java') $catalogueJar 3 *> $startupLog; $startupStatus = $LASTEXITCODE } finally { Pop-Location }
    }
    $startup = Join-Path $tmp 'results/startup.txt'
    if ($startupStatus -eq 0 -and (Test-Path $startup)) {
        Pass "start-up of catalogue-service (median of 3): plain JVM $(Value 'plain_s' $startup) s, AOT cache $(Value 'aot_cache_s' $startup) s, AOT cache + Spring AOT $(Value 'aot_cache_spring_aot_s' $startup) s"
    } else {
        Fail 'start-up measurement failed:'
        Indent @((@(Get-Content $startupLog -Tail 4 -ErrorAction SilentlyContinue) + @(Get-Content $log -Tail 4)) | ForEach-Object { Cut $_ })
    }

    # 10. The report: p95 before and after each fix, three start-up times, and no blanks left.
    $report = Join-Path $project 'report.md'
    function Cell([string]$row, [int]$col) {
        $line = Get-Content $report | Where-Object { $_ -like "| $row*" } | Select-Object -First 1
        if (-not $line) { return '' }
        $cells = $line -split '\|'                     # $cells[0] is the empty text before the first |
        if ($cells.Count -le $col) { return '' }
        return ($cells[$col] -replace '[^0-9.]', '')
    }
    if (-not (Test-Path $report)) {
        Fail "report.md is missing in $Which/"
    } else {
        $blanks = ([regex]::Matches((Get-Content -Raw $report), '___')).Count
        $sb = Cell 'search hot spot' 4; $sa = Cell 'search hot spot' 5
        $cb = Cell 'checkout lock' 4; $ca = Cell 'checkout lock' 5
        $t1 = Cell 'plain JVM' 2; $t2 = Cell 'JDK 25 AOT cache' 2; $t3 = Cell 'AOT cache + Spring AOT' 2
        if ($blanks -gt 0) {
            Fail "report.md: $blanks values still blank (___); fill them in steps 5 to 7"
        } elseif (-not ($sb -and $sa -and $cb -and $ca -and $t1 -and $t2 -and $t3)) {
            Fail 'report.md: a p95 or start-up value is not a number'
        } elseif (-not ([double]$sa -lt [double]$sb) -or -not ([double]$ca -lt [double]$cb)) {
            Fail "report.md: p95 after a fix must be lower than before (search $sb -> $sa ms, checkout $cb -> $ca ms)"
        } else {
            Pass "report.md: p95 search $sb -> $sa ms, checkout $cb -> $ca ms; start-up $t1 s, $t2 s, $t3 s"
        }
    }

    # 11. Docker only: the images in Compose with Prometheus, Tempo and Grafana.
    if (-not $useDocker) {
        Skip 'observability stack and images in Docker: no Docker here (RR_EXTERNAL_SERVICES=true); with Docker this check loads both images, starts compose.yaml with profiles db, obs and apps, and asks Prometheus, Tempo and Grafana'
    } elseif ($jibStatus -ne 0) {
        Fail 'observability stack: not run, the images were not built'
    } else {
        foreach ($service in 'catalogue-service', 'order-service') { & docker load -i (Join-Path $project "$service/target/jib-image.tar") *> $log }
        & docker @composeArgs --profile db --profile obs --profile apps up -d --wait *> $log
        if ($LASTEXITCODE -ne 0) {
            Fail 'observability stack: docker compose up failed (ports 8081, 8083, 8089, 3000, 3200, 4317, 4318 or 9090 in use?):'
            Indent @(Get-Content -Path $log -Tail 4)
        } elseif ($null -eq (Ready 8081 120) -or $null -eq (Ready 8083 120)) {
            Fail 'observability stack: the containers of catalogue-service and order-service did not become ready (docker compose logs order-service)'
        } else {
            $traceId = '0af7651916cd43dd8448eb211c80319c'
            try {
                Invoke-WebRequest -Uri 'http://localhost:8083/orders' -Method Post -ContentType 'application/json' -Body $orderJson `
                    -Headers @{ traceparent = "00-$traceId-b7ad6b7169203331-01" } -SkipHttpErrorCheck | Out-Null
            } catch { }
            Start-Sleep -Seconds 15
            $up = 0; $inTrace = 0; $dashboard = 0
            try {
                $query = [uri]::EscapeDataString('up{job="rasoi-services"} == 1')
                $targets = (Invoke-RestMethod -Uri "http://localhost:$(EnvOr 'PROMETHEUS_PORT' '9090')/api/v1/query?query=$query").data.result
                $up = @($targets | ForEach-Object { $_.metric.instance } | Where-Object { $_ -match 'host\.docker\.internal:808[13]' } | Sort-Object -Unique).Count
            } catch { }
            try {
                $trace = (Invoke-WebRequest -Uri "http://localhost:$(EnvOr 'TEMPO_PORT' '3200')/api/v2/traces/$traceId").Content
                foreach ($service in 'order-service', 'catalogue-service') { if ($trace -match "`"$service`"") { $inTrace++ } }
            } catch { }
            try {
                $d = Invoke-RestMethod -Uri "http://localhost:$(EnvOr 'GRAFANA_PORT' '3000')/api/dashboards/uid/rasoi-red"
                if ($d.dashboard.uid -eq 'rasoi-red') { $dashboard = 1 }
            } catch { }
            if ($up -eq 2 -and $inTrace -eq 2 -and $dashboard -ge 1) {
                Pass 'observability stack: both images run as containers, Prometheus scrapes both (up), Tempo holds the order''s trace from 2 services, Grafana has the RED dashboard'
            } else {
                Fail "observability stack: Prometheus targets up: $up of 2, services in the Tempo trace: $inTrace of 2, Grafana dashboard: $dashboard of 1"
            }
        }
    }
}
finally {
    StopAll
    if ($useDocker) { & docker @composeArgs --profile db --profile obs --profile apps down -v *> $null }
    Remove-Item -Path $tmp -Recurse -Force -ErrorAction SilentlyContinue
}

if ($script:failures -eq 0) {
    Write-Output 'PASS'
    exit 0
}
Write-Output 'FAIL'
exit 1
