#!/usr/bin/env pwsh
# verify.ps1 for lab-m07-caching: product pages cached in Redis or Valkey, measured with k6
# (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your work)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. PostgreSQL 19 and Valkey 9.2.2: by default this
# script starts compose.yaml with Docker and removes it again with "docker compose down -v". With
# RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on localhost:RR_PG_PORT (default 5432)
# with a database "catalogue", and a Redis or Valkey on localhost:RR_REDIS_PORT (default 6379) that
# the tests empty. After the tests it starts the jar twice with the benchmark profile, page cache
# off and then on, and runs bench/product-pages.js with k6 against each: about three minutes in all.
# k6 must be on the PATH. Settings from .env are read.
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
function Indent([string]$text) { '        ' + $(if ($text.Length -gt 200) { $text.Substring(0, 200) } else { $text }) }
function EnvOr([string]$name, [string]$default) {
    $value = [Environment]::GetEnvironmentVariable($name)
    if ([string]::IsNullOrEmpty($value)) { $default } else { $value }
}
$invariant = [System.Globalization.CultureInfo]::InvariantCulture
function Number([string]$text) {
    $parsed = 0.0
    if ([double]::TryParse($text, [System.Globalization.NumberStyles]::Float, $invariant, [ref]$parsed)) { return $parsed }
    return 0.0
}

$work = Join-Path ([System.IO.Path]::GetTempPath()) ("verify-m07-" + [System.Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $work | Out-Null
$compose = @('compose', '-f', (Join-Path $here 'compose.yaml'), '--profile', 'db', '--profile', 'cache')
$useDocker = $false
$script:app = $null
$script:base = ''
$log = Join-Path $work 'build.log'
$reports = Join-Path $project 'target/surefire-reports'

function Suites {
    if (-not (Test-Path $reports)) { return @() }
    # Ordinal order, as verify.sh sorts with LC_ALL=C.
    $files = [System.Collections.Generic.List[System.IO.FileInfo]]::new()
    foreach ($f in Get-ChildItem -Path $reports -Filter 'TEST-*.xml') { $files.Add($f) }
    $files.Sort([System.Comparison[System.IO.FileInfo]] { param($a, $b) [string]::CompareOrdinal($a.Name, $b.Name) })
    foreach ($file in $files) {
        $suite = ([xml](Get-Content -Raw -Path $file.FullName)).testsuite
        [pscustomobject]@{
            Name     = ($file.BaseName -replace '^TEST-', '') -replace '^.*\.', ''
            Tests    = [int]$suite.GetAttribute('tests')
            Failures = [int]$suite.GetAttribute('failures')
            Errors   = [int]$suite.GetAttribute('errors')
            Skipped  = [int]$suite.GetAttribute('skipped')
        }
    }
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
    $entries | Select-Object -Unique | Select-Object -First 3 | ForEach-Object { Indent $_ }
}

# StartApp true|false: the jar with the benchmark profile on a free port; sets $script:base. On
# failure it keeps the message in $script:problem, because a function's output is its return value.
$script:problem = @()
function ShowProblem {
    Fail $script:problem[0]
    $script:problem | Select-Object -Skip 1
}
function StartApp([string]$cache) {
    $appLog = Join-Path $work "app-$cache.log"
    $script:app = Start-Process -FilePath 'java' -PassThru -NoNewWindow `
        -ArgumentList @('-jar', $jar, '--server.port=0', '--spring.profiles.active=benchmark', "--rasoi.catalogue.page-cache=$cache") `
        -RedirectStandardOutput $appLog -RedirectStandardError (Join-Path $work "app-$cache.err")
    $port = ''
    for ($i = 0; $i -lt 1200; $i++) {
        if (Test-Path $appLog) {
            $started = Select-String -Path $appLog -Pattern 'Tomcat started on port ([0-9]+)' | Select-Object -First 1
            if ($started) { $port = $started.Matches[0].Groups[1].Value; break }
        }
        if ($script:app.HasExited) { break }
        Start-Sleep -Milliseconds 100
    }
    if (-not $port) {
        $script:problem = @("catalogue-service did not start with --rasoi.catalogue.page-cache=$cache; the end of its output:") +
            @(Get-Content -Path $appLog -Tail 5 -ErrorAction SilentlyContinue | ForEach-Object { Indent $_ })
        StopApp
        return $false
    }
    $script:base = "http://localhost:$port"
    return $true
}
function StopApp {
    if ($script:app -and -not $script:app.HasExited) {
        Stop-Process -Id $script:app.Id -Force -ErrorAction SilentlyContinue
        $script:app.WaitForExit()
    }
    $script:app = $null
}

# Request METHOD PATH [HEADERS] [BODY]: status code (0 when nothing answered within 10 s), body, headers.
function Request([string]$method, [string]$path, [hashtable]$headers = @{}, [string]$body = '') {
    $arguments = @{ Uri = "$($script:base)$path"; Method = $method; Headers = $headers; TimeoutSec = 10
        SkipHttpErrorCheck = $true; SkipHeaderValidation = $true }
    if ($body) { $arguments['Body'] = $body; $arguments['ContentType'] = 'application/json' }
    try {
        $response = Invoke-WebRequest @arguments
        $text = if ($response.Content -is [byte[]]) { [System.Text.Encoding]::UTF8.GetString($response.Content) } else { [string]$response.Content }
        return [pscustomobject]@{ Status = [int]$response.StatusCode; Body = $text; Headers = $response.Headers }
    }
    catch {
        return [pscustomobject]@{ Status = 0; Body = ''; Headers = @{} }
    }
}
function HeaderValue($response, [string]$name) {
    foreach ($key in @($response.Headers.Keys)) {
        if ($key -ieq $name) { return [string](@($response.Headers[$key]) | Select-Object -Last 1) }
    }
    return ''
}
function StatusText([int]$status) { if ($status -eq 0) { '000' } else { "$status" } }
# JsonValue RESPONSE NAME: the raw text of a top-level value, "55.00" rather than 55, as verify.sh reads it.
function JsonValue($response, [string]$name) {
    if ($response.Body -cmatch ('"' + [regex]::Escape($name) + '":"?([^",}]*)')) { return $Matches[1] }
    return ''
}
function Counter([string]$name) {
    $response = Request 'GET' "/actuator/metrics/$name"
    if ($response.Body -match '"value":([0-9.E]+)') { return $Matches[1] }
    return ''
}
# Value KEY FILE: one value from a key=value results file written by bench/product-pages.js.
function Value([string]$key, [string]$file) {
    foreach ($line in Get-Content -Path $file) {
        if ($line.StartsWith("$key=")) { return $line.Substring($key.Length + 1) }
    }
    return ''
}
# Bench LABEL: one k6 run against $script:base; the numbers land in $work/LABEL.txt.
function Bench([string]$label) {
    $k6Log = Join-Path $work "k6-$label.log"
    Push-Location $work
    try { & k6 run -q -e "BASE_URL=$($script:base)" -e "LABEL=$label" -e "OUT=$work" (Join-Path $here 'bench/product-pages.js') *> $k6Log }
    finally { Pop-Location }
    if (-not (Test-Path (Join-Path $work "$label.txt"))) {
        $script:problem = @("k6 ${label}: no results; the end of its output:") +
            @(Get-Content -Path $k6Log -Tail 3 -ErrorAction SilentlyContinue | ForEach-Object { Indent $_ })
        return $false
    }
    return $true
}
# Summary LABEL: the measured phase's requests and p95, then the hit ratio of the whole run.
function Summary([string]$label) {
    $f = Join-Path $work "$label.txt"
    "$(Value 'requests' $f) requests at $(Value 'rate' $f)/s for $(Value 'duration_s' $f) s, p95 $(Value 'p95_ms' $f) ms, failed $(Value 'failed_pct' $f)%; hit ratio $(Value 'hit_ratio_pct' $f)% ($(Value 'page_loads' $f) loads for $(Value 'page_reads' $f) reads, warm-up included)"
}

try {
    # 1. PostgreSQL and Valkey: Docker Compose on a laptop, or provided from outside.
    $pgUser = EnvOr 'POSTGRES_USER' 'rasoi'
    $pgPassword = EnvOr 'POSTGRES_PASSWORD' 'rasoi'
    if ((EnvOr 'RR_EXTERNAL_SERVICES' 'false') -eq 'true') {
        $pgPort = EnvOr 'RR_PG_PORT' (EnvOr 'POSTGRES_PORT' '5432')
        $redisPort = EnvOr 'RR_REDIS_PORT' (EnvOr 'REDIS_PORT' '6379')
        Pass "PostgreSQL and Redis provided from outside (RR_EXTERNAL_SERVICES=true) on ports $pgPort and $redisPort"
    }
    else {
        $pgPort = EnvOr 'POSTGRES_PORT' '5432'
        $redisPort = EnvOr 'REDIS_PORT' '6379'
        if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
            Fail 'docker not found: start Docker Desktop or Docker Engine, or set RR_EXTERNAL_SERVICES=true, RR_PG_PORT and RR_REDIS_PORT'
            Write-Output 'FAIL'
            exit 1
        }
        $useDocker = $true
        & docker @compose up -d --wait *> (Join-Path $work 'compose.log')
        if ($LASTEXITCODE -eq 0) {
            Pass "PostgreSQL 19 and Valkey 9.2.2 started with Docker Compose on ports $pgPort and $redisPort"
        }
        else {
            Fail "docker compose up failed (are ports $pgPort and $redisPort free? set POSTGRES_PORT and REDIS_PORT in .env):"
            Get-Content -Path (Join-Path $work 'compose.log') -Tail 5 | ForEach-Object { Indent $_ }
            Write-Output 'FAIL'
            exit 1
        }
    }
    # The tests and the jar use these instead of starting Testcontainers of their own.
    $env:RR_EXTERNAL_SERVICES = 'true'
    $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:$pgPort/catalogue"
    $env:SPRING_DATASOURCE_USERNAME = $pgUser
    $env:SPRING_DATASOURCE_PASSWORD = $pgPassword
    $env:SPRING_DATA_REDIS_HOST = 'localhost'
    $env:SPRING_DATA_REDIS_PORT = $redisPort

    # 2. Build and test. Failed tests do not stop the build, so every test runs; the reports decide.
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
    $suites = @(Suites)
    $tests = ($suites | Measure-Object -Property Tests -Sum).Sum
    if ($null -eq $tests) { $tests = 0 }
    $failed = (($suites | Measure-Object -Property Failures -Sum).Sum) + (($suites | Measure-Object -Property Errors -Sum).Sum)
    if ($null -eq $failed) { $failed = 0 }
    $skipped = ($suites | Measure-Object -Property Skipped -Sum).Sum
    if ($null -eq $skipped) { $skipped = 0 }
    $passed = $tests - $failed - $skipped
    if ($buildStatus -eq 0 -and $failed -eq 0 -and $tests -ge 20) {
        Pass "./mvnw verify: $tests tests, 0 failed ($seconds s); 20 or more needed"
    }
    elseif ($buildStatus -eq 0 -and $failed -eq 0) {
        Fail "./mvnw verify: only $tests tests passed ($seconds s); the lab needs 20 or more"
    }
    else {
        $failing = ($suites | Where-Object { $_.Failures + $_.Errors -gt 0 } |
                ForEach-Object { "$($_.Name) $($_.Failures + $_.Errors) of $($_.Tests)" }) -join ', '
        Fail "./mvnw verify: $passed of $tests tests passed ($seconds s); failing: $failing; first problems:"
        FirstProblems
    }

    # 3. The stampede, as StampedeTest reported it: 100 cold reads of toned milk at the same moment.
    $lockResult = ''
    $syncResult = ''
    foreach ($line in Get-Content -Path $log) {
        if (-not $lockResult -and $line.StartsWith('>> stampede, per-key lock: ')) { $lockResult = $line.Substring(27) }
        if (-not $syncResult -and $line.StartsWith('>> stampede, @Cacheable(sync = true): ')) { $syncResult = $line.Substring(38) }
    }
    $lockLoads = if ($lockResult -match ', ([0-9]*) loads? from PostgreSQL') { $Matches[1] } else { '' }
    $syncLoads = if ($syncResult -match ', ([0-9]*) loads? from PostgreSQL') { $Matches[1] } else { '?' }
    if (-not $lockResult) {
        Fail 'stampede: StampedeTest reported nothing (it did not compile or did not run)'
    }
    elseif ($lockLoads -eq '1') {
        Pass "stampede: $lockResult with the per-key lock (@Cacheable(sync = true) on Redis: $syncLoads loads)"
    }
    else {
        Fail "stampede: $lockResult with the per-key lock; 1 load expected"
    }

    # 4. The real jar. If a test class does not compile, package the service without the tests.
    $jar = Join-Path $project 'target/catalogue-service-0.1.0-SNAPSHOT.jar'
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

    $k6Version = ''
    if (Get-Command k6 -ErrorAction SilentlyContinue) {
        $k6Version = ((& k6 version 2>$null | Select-Object -First 1) -split ' ')[1]
    }
    else {
        Fail 'k6 not found on the PATH: install k6 2.4.0 (https://grafana.com/docs/k6/latest/set-up/install-k6/) and run again'
    }

    # 5. Before: the page cache off, so every read builds the page from PostgreSQL.
    $beforeOk = $false
    if ($k6Version) {
        if (StartApp 'false') {
            if (Bench 'before') {
                Pass "k6 $k6Version, before (page cache off): $(Summary 'before')"
                $beforeOk = $true
            }
            else { ShowProblem }
            StopApp
        }
        else { ShowProblem }
    }

    # 6. After: the page cache on, same jar, same load. Then the live checks on the same jar.
    $afterStarted = StartApp 'true'
    if (-not $afterStarted) { ShowProblem }
    if ($afterStarted) {
        $afterOk = $false
        if ($k6Version) {
            $afterOk = Bench 'after'
            if (-not $afterOk) { ShowProblem }
        }
        if ($afterOk) {
            $afterFile = Join-Path $work 'after.txt'
            $hit = Value 'hit_ratio_pct' $afterFile
            $errors = Value 'failed_pct' $afterFile
            if ($errors -eq '0.0' -and (Number $hit) -ge 90) {
                Pass "k6 $k6Version, after (page cache on): $(Summary 'after'); 90% or more needed"
            }
            else {
                Fail "k6 $k6Version, after (page cache on): $(Summary 'after'); 90% or more and no failed requests needed"
            }
            if ($beforeOk) {
                $p95Before = Value 'p95_ms' (Join-Path $work 'before.txt')
                $p95After = Value 'p95_ms' $afterFile
                $ratio = if ((Number $p95After) -gt 0) { [string]::Format($invariant, '{0:0.0}', (Number $p95Before) / (Number $p95After)) } else { 'n/a' }
                if ((Number $ratio) -ge 5) {
                    Pass "p95: cached reads $ratio times faster ($p95Before ms before, $p95After ms after); 5 times or more needed"
                }
                else {
                    Fail "p95: cached reads only $ratio times faster ($p95Before ms before, $p95After ms after); 5 times or more needed"
                }
            }
        }

        # Eviction: a cached page, a PUT, and the next read must come from PostgreSQL with the new version.
        $sku = 'RR-SKU-0230'
        $a = Request 'GET' "/products/$sku"
        $etagA = HeaderValue $a 'ETag'
        $loadsA = Counter 'catalogue.product.page.loads'
        Request 'GET' "/products/$sku" | Out-Null
        $loadsB = Counter 'catalogue.product.page.loads'
        $newPrice = [string]::Format($invariant, '{0:0.00}', (Number (JsonValue $a 'price')) + 1)
        $change = "{""name"": ""$(JsonValue $a 'name')"", ""category"": ""$(JsonValue $a 'category')"", ""price"": $newPrice}"
        $put = Request 'PUT' "/products/$sku" @{ 'If-Match' = $etagA } $change
        $etagPut = HeaderValue $put 'ETag'
        $c = Request 'GET' "/products/$sku"
        $etagC = HeaderValue $c 'ETag'
        $loadsC = Counter 'catalogue.product.page.loads'
        if ($a.Status -ne 200 -or $put.Status -ne 204 -or $c.Status -ne 200) {
            Fail "eviction: GET /products/$sku answered $(StatusText $a.Status), PUT $(StatusText $put.Status) and the next GET $(StatusText $c.Status); expected 200, 204, 200"
        }
        elseif ($loadsA -ne $loadsB) {
            Fail "eviction: a second read of $sku loaded it from PostgreSQL again: the page is not cached, so there is nothing to evict"
        }
        elseif ($etagC -ne $etagPut) {
            Fail "eviction: PUT /products/$sku answered 204 $etagPut, but the next read still showed $etagC from the cache"
        }
        else {
            Pass "eviction: PUT /products/$sku under If-Match $etagA answered 204 $etagPut; the next read loaded $etagC from PostgreSQL ($newPrice)"
        }

        # Idempotency: one price adjustment sent twice, then its key with another body, then no key at all.
        $sku = 'RR-SKU-0518'
        $key = "verify-$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())-$PID"
        function Adjust([int]$percent, [string]$withKey) {
            $headers = @{}
            if ($withKey) { $headers['Idempotency-Key'] = """$withKey""" }
            Request 'POST' "/products/$sku/price-adjustments" $headers "{""percent"": $percent, ""reason"": ""verify.sh""}"
        }
        $first = Adjust -10 $key
        $second = Adjust -10 $key
        $other = Adjust -20 $key
        $none = Adjust -10 ''
        $page = Request 'GET' "/products/$sku"
        $oldPrice = JsonValue $first 'oldPrice'
        $adjusted = JsonValue $first 'newPrice'
        $priceNow = JsonValue $page 'price'
        if ($first.Status -ne 201 -or $second.Status -ne 201) {
            Fail "idempotency: the same adjustment sent twice answered $(StatusText $first.Status) and $(StatusText $second.Status); expected 201 twice"
        }
        elseif ($first.Body -ne $second.Body -or $priceNow -ne $adjusted) {
            Fail "idempotency: the retry was applied again: $sku went from $oldPrice to $priceNow, expected $adjusted"
        }
        elseif ($other.Status -ne 422 -or $none.Status -ne 400) {
            Fail "idempotency: the key with another body answered $(StatusText $other.Status) (expected 422), no key $(StatusText $none.Status) (expected 400)"
        }
        else {
            Pass "idempotency: one adjustment sent twice answered 201 twice with the same body, and $sku fell once ($oldPrice to $priceNow); the key with another body 422, no key 400"
        }
        StopApp
    }
}
finally {
    StopApp
    if ($useDocker) { & docker @compose down -v *> $null }
    Remove-Item -Recurse -Force -Path $work -ErrorAction SilentlyContinue
}

if ($script:failures -eq 0) {
    Write-Output 'PASS'
    exit 0
}
Write-Output 'FAIL'
exit 1
