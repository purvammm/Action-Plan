#!/usr/bin/env pwsh
# verify.ps1 for lab-m12-readiness: the production-readiness review (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your work)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. PostgreSQL 19: by default this script starts
# compose.yaml with Docker and removes it again with "docker compose down -v". With
# RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on localhost:RR_PG_PORT (default 5432)
# with the databases "catalogue" and "orders". Settings from .env (copy .env.example) are read.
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
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$') { Set-Item -Path "env:$($Matches[1])" -Value $Matches[2].Trim() }
    }
}

$script:failures = 0
function Pass([string]$message) { Write-Output "[PASS] $message" }
function Fail([string]$message) { Write-Output "[FAIL] $message"; $script:failures++ }
function EnvOr([string]$name, [string]$default) {
    $value = [Environment]::GetEnvironmentVariable($name)
    if ([string]::IsNullOrEmpty($value)) { $default } else { $value }
}
function Cut([string]$text, [int]$max = 200) { if ($text.Length -gt $max) { $text.Substring(0, $max) } else { $text } }

$compose = @('compose', '-f', (Join-Path $here 'compose.yaml'), '--profile', 'db')
$useDocker = $false
$log = (New-TemporaryFile).FullName

function Reports { Get-ChildItem -Path $project -Filter 'TEST-*.xml' -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match 'surefire-reports' } }
function Count([string]$attribute) {
    $sum = 0
    foreach ($file in Reports) { $sum += [int](([xml](Get-Content -Raw -Path $file.FullName)).testsuite.GetAttribute($attribute)) }
    return $sum
}
# TestStatus CLASS [METHOD]: passed, failed or missing, from the Surefire reports of this run.
function TestStatus([string]$class, [string]$method = '') {
    $file = Reports | Where-Object { $_.Name -like "TEST-*.$class.xml" } | Select-Object -First 1
    if (-not $file) { return 'missing' }
    $suite = ([xml](Get-Content -Raw -Path $file.FullName)).testsuite
    if (-not $method) {
        $bad = [int]$suite.GetAttribute('failures') + [int]$suite.GetAttribute('errors')
        if ([int]$suite.GetAttribute('tests') -gt 0 -and $bad -eq 0) { return 'passed' } else { return 'failed' }
    }
    $case = @($suite.testcase | Where-Object { $_.name -eq $method }) | Select-Object -First 1
    if (-not $case) { return 'missing' }
    if ($case.SelectNodes('failure|error').Count -gt 0) { return 'failed' } else { return 'passed' }
}
function Slug([string]$heading) { (($heading.ToLowerInvariant() -replace '[^a-z0-9 _-]', '') -replace ' ', '-') }
function Headings([string]$file, [string]$pattern = '^#{1,6} (.*)$') {
    @(Get-Content $file | ForEach-Object { if ($_ -match $pattern) { $Matches[1] } })
}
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
    $entries | Select-Object -Unique | Select-Object -First 3 | ForEach-Object { "        $(Cut $_)" }
}
function Said([string]$start) {
    $line = Get-Content $log | Where-Object { $_ -match ">> $start" } | Select-Object -First 1
    if ($line) { return ($line -replace '^.*?>> ', '') } else { return '' }
}
function Check([string]$name, [bool]$ok, [string]$passed, [string]$failed) {
    if ($ok) { Pass "${name}: $passed" } else { Fail "${name}: $failed" }
}
function Has([string]$file, [string]$prefix) {
    (Test-Path $file) -and @(Get-Content $file | Where-Object { $_.StartsWith($prefix) }).Count -gt 0
}

try {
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
        & docker @compose up -d --wait *> $log
        if ($LASTEXITCODE -eq 0) {
            Pass "PostgreSQL 19 started with Docker Compose on port $pgPort"
        } else {
            Fail "docker compose up failed (is port $pgPort free? set POSTGRES_PORT in .env):"
            Get-Content -Path $log -Tail 5 | ForEach-Object { "        $_" }
            Write-Output 'FAIL'
            exit 1
        }
    }
    foreach ($name in 'SPRING_DATASOURCE_URL', 'SPRING_DATASOURCE_USERNAME', 'SPRING_DATASOURCE_PASSWORD', 'PAYSETU_SIGNING_KEY') {
        Remove-Item -Path "env:$name" -ErrorAction SilentlyContinue
    }
    $env:RR_EXTERNAL_SERVICES = 'true'; $env:POSTGRES_PORT = $pgPort; $env:POSTGRES_USER = $pgUser; $env:POSTGRES_PASSWORD = $pgPassword

    # 2. Build and test both services.
    $mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    Push-Location $project
    try { & $mvnw -B -q -fae clean verify *> $log; $buildStatus = $LASTEXITCODE } finally { Pop-Location }
    $seconds = [int][Math]::Floor($watch.Elapsed.TotalSeconds)
    $tests = Count 'tests'
    $failed = (Count 'failures') + (Count 'errors')
    if ($buildStatus -eq 0 -and $tests -gt 0) {
        Pass "./mvnw verify: $tests tests in 2 services, 0 failed ($seconds s)"
    } else {
        Fail "./mvnw verify: $tests tests, $failed failed ($seconds s); first problems:"
        FirstProblems
    }

    # 3. Every item of every readiness file: ticked, and every piece of evidence exists.
    foreach ($review in Get-ChildItem -Path (Join-Path $project 'readiness') -Filter '*.md' | Sort-Object Name) {
        $name = "readiness/$($review.Name)"
        $dir = $review.DirectoryName
        $items = 0; $ticked = 0; $empty = 0; $files = 0; $sections = 0; $passing = 0
        $first = ''; $broken = [System.Collections.Generic.List[string]]::new(); $current = ''; $group = ''
        foreach ($line in Get-Content $review.FullName) {
            if ($line -match '^## [0-9]+\. (.*)$') { $group = $Matches[1]; continue }
            if ($line -match '^- \[([ xX])\] (.*)$') {
                $items++
                if ($Matches[1] -ne ' ') { $ticked++ } elseif (-not $first) { $first = "not ticked: ${group}: $($Matches[2])" }
                $current = "${group}: $($Matches[2])"
                continue
            }
            if ($line -notmatch '^\s+Evidence:(.*)$') { continue }
            $evidence = $Matches[1]
            $refs = 0
            foreach ($m in [regex]::Matches($evidence, '\]\(([^)]*)\)')) {
                $target = $m.Groups[1].Value
                $refs++
                $path = ($target -split '#', 2)[0]
                $frag = if ($target.Contains('#')) { ($target -split '#', 2)[1] } else { '' }
                $full = Join-Path $dir $path
                if (-not (Test-Path $full -PathType Leaf)) { $broken.Add("$target (no such file)"); continue }
                if ($frag -match '^L([0-9]+)(-L([0-9]+))?$') {
                    $firstLine = [int]$Matches[1]
                    $lastLine = if ($Matches[3]) { [int]$Matches[3] } else { $firstLine }
                    $length = @(Get-Content $full).Count
                    if ($lastLine -gt $length -or $firstLine -gt $lastLine) { $broken.Add("$target (the file has $length lines)"); continue }
                    $files++
                } elseif ($frag) {
                    if (-not (@(Headings $full | ForEach-Object { Slug $_ }) -contains $frag)) { $broken.Add("$target (no such heading)"); continue }
                    $sections++
                } else {
                    $files++
                }
            }
            foreach ($m in [regex]::Matches($evidence, '`test:([A-Za-z0-9_#]*)`')) {
                $refs++
                $ref = $m.Groups[1].Value
                $parts = $ref -split '#', 2
                $status = TestStatus $parts[0] $(if ($parts.Count -gt 1) { $parts[1] } else { '' })
                if ($status -eq 'passed') { $passing++ } else { $broken.Add("test:$ref ($status)") }
            }
            if ($refs -eq 0) { $empty++; if (-not $first) { $first = "no evidence: $current" } }
        }
        $notFound = $broken -join '; '
        if ($items -gt 0 -and $ticked -eq $items -and $empty -eq 0 -and $broken.Count -eq 0) {
            Pass "${name}: $ticked of $items items ticked, each with evidence: $files file links, $sections runbook sections, $passing passing tests"
        } else {
            Fail ("${name}: $ticked of $items items ticked, $empty without evidence" + $(if ($notFound) { ", evidence not found: $(Cut $notFound 160)" } else { '' }))
            if ($first) { Write-Output "        first: $(Cut $first 150)" }
        }
    }

    # 4. The fixes themselves, one line per group of the checklist.
    $op = Join-Path $project 'order-service/src/main/resources/application.properties'
    $cp = Join-Path $project 'catalogue-service/src/main/resources/application.properties'

    $missing = ''
    foreach ($key in 'catalogue.connect-timeout', 'catalogue.read-timeout', 'paysetu.connect-timeout', 'paysetu.read-timeout') {
        if (-not (Has $op "spring.http.serviceclient.$key=")) { $missing += " spring.http.serviceclient.$key" }
    }
    foreach ($module in 'order-service', 'catalogue-service') {
        if (-not (Has (Join-Path $project "$module/src/main/resources/application.properties") 'spring.datasource.hikari.connection-timeout=')) { $missing += " hikari.connection-timeout($module)" }
    }
    Check 'Timeouts' (-not $missing -and (TestStatus 'TimeoutTest') -eq 'passed') "$(Said 'PaySetu hanging'); $(Said 'catalogue-service hanging')" `
        ("TimeoutTest $(TestStatus 'TimeoutTest')" + $(if ($missing) { "; missing:$missing" } else { '' }))

    Check 'Retries' ((TestStatus 'RetryTest') -eq 'passed') "$(Said 'PaySetu answered 503'); a 401 was not retried" `
        "RetryTest $(TestStatus 'RetryTest'): a retried collect needs the same Idempotency-Key, and a 4xx must not be retried"

    Check 'Idempotency' ((TestStatus 'IdempotencyTest') -eq 'passed') `
        'a retried POST /orders returned the same order, a failed payment was resumed, a request without a key got 400 (IdempotencyTest)' `
        "IdempotencyTest $(TestStatus 'IdempotencyTest')"

    $probes = ''
    foreach ($module in 'catalogue-service', 'order-service') {
        $report = Get-ChildItem -Path (Join-Path $project "$module/target/surefire-reports") -Filter 'TEST-*.ProbesTest.xml' -ErrorAction SilentlyContinue | Select-Object -First 1
        $ok = $false
        if ($report) {
            $suite = ([xml](Get-Content -Raw $report.FullName)).testsuite
            $ok = ([int]$suite.GetAttribute('failures') + [int]$suite.GetAttribute('errors')) -eq 0
        }
        if (-not $ok) { $probes += " $module" }
    }
    Check 'Probes' (-not $probes) 'liveness is the process only and readiness includes PostgreSQL, in both services (ProbesTest)' `
        "ProbesTest failed in${probes}: liveness must not include db, readiness must"

    $logsOk = (Has $op 'logging.structured.format.console=') -and (Has $cp 'logging.structured.format.console=') -and (TestStatus 'LogPrivacyTest') -eq 'passed'
    Check 'Logs' $logsOk 'structured JSON in both services; the checkout log names the order, not the UPI ID (LogPrivacyTest)' `
        "logging.structured.format.console in both services, and no UPI ID in the logs: LogPrivacyTest $(TestStatus 'LogPrivacyTest')"

    Check 'Metrics' ((TestStatus 'SearchMetricsTest') -eq 'passed') "$(Said '30 different searches') (SearchMetricsTest)" `
        "$(Said '30 different searches'): tag by outcome, never by query (SearchMetricsTest $(TestStatus 'SearchMetricsTest'))"

    $sampling = 'management.tracing.sampling.probability=${TRACING_SAMPLING_PROBABILITY:'
    $tracesOk = (Has $op $sampling) -and (Has $cp $sampling) -and (TestStatus 'TracePropagationTest') -eq 'passed'
    Check 'Traces' $tracesOk 'traceparent reaches catalogue-service (TracePropagationTest); sampling comes from TRACING_SAMPLING_PROBABILITY in both services' `
        "TracePropagationTest $(TestStatus 'TracePropagationTest'); set management.tracing.sampling.probability=`${TRACING_SAMPLING_PROBABILITY:0.1} in both services"

    $absent = ''
    foreach ($wanted in 'order-service.md#checkoutp99slow', 'order-service.md#highservererrorratio', 'catalogue-service.md#searchp95slow',
        'catalogue-service.md#highservererrorratio', 'README.md#rasoiservicedown') {
        $file = Join-Path $project "runbooks/$(($wanted -split '#')[0])"
        $found = (Test-Path $file) -and (@(Headings $file '^## (.*)$' | ForEach-Object { Slug $_ }) -contains ($wanted -split '#')[1])
        if (-not $found) { $absent += " $wanted" }
    }
    Check 'Runbooks' (-not $absent) 'a section for every alert of both services (CheckoutP99Slow, SearchP95Slow, HighServerErrorRatio, RasoiServiceDown)' `
        "runbooks/ has no section for:$absent"

    $leaked = @(Get-ChildItem -Path $project -Recurse -File -Include '*.properties', '*.java', '*.yaml', '*.yml', '*.md' |
            Where-Object { $_.FullName -notmatch '[\\/]target[\\/]' } | Where-Object { Select-String -Path $_.FullName -Pattern 'psk_live_[A-Za-z0-9]{8,}' -Quiet }).Count
    $keyLine = @(Get-Content $op | Where-Object { $_ -eq 'paysetu.signing-key=${PAYSETU_SIGNING_KEY}' }).Count -gt 0
    Check 'Secrets' ($leaked -eq 0 -and $keyLine -and (TestStatus 'SecretsTest') -eq 'passed') `
        'no PaySetu key in the repository; without PAYSETU_SIGNING_KEY order-service refuses to start (SecretsTest)' `
        "a PaySetu key in $leaked file(s); SecretsTest $(TestStatus 'SecretsTest'): paysetu.signing-key=`${PAYSETU_SIGNING_KEY} with no default"

    Check 'Safe migrations' ((TestStatus 'MigrationLintTest') -eq 'passed') "$(Said '[0-9]* migrations checked'); Flyway applied them to PostgreSQL in the tests" `
        (Cut (Said '[0-9]* migrations checked') 160)
}
finally {
    if ($useDocker) { & docker @compose down -v *> $null }
    Remove-Item -Path $log -ErrorAction SilentlyContinue
}

if ($script:failures -eq 0) {
    Write-Output 'PASS'
    exit 0
}
Write-Output 'FAIL'
exit 1
