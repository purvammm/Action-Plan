#!/usr/bin/env pwsh
# verify.ps1 for lab-m11-saga: the place-order saga (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your work)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. Kafka 4.4 and PostgreSQL 19 with the databases orders,
# inventory and payments: by default this script starts compose.yaml with Docker and removes it again with
# "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses the Kafka in SPRING_KAFKA_BOOTSTRAP_SERVERS
# (default localhost:9092) and a PostgreSQL on localhost:RR_PG_PORT (default 5432) that has those databases.
# Settings from .env (copy .env.example) are read when it exists. The chaos run always places 1,000 orders.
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
$orders = 1000

$script:failures = 0
function Pass([string]$message) { Write-Output "[PASS] $message" }
function Fail([string]$message) { Write-Output "[FAIL] $message"; $script:failures++ }
function EnvOr([string]$name, [string]$default) {
    $value = [Environment]::GetEnvironmentVariable($name)
    if ([string]::IsNullOrEmpty($value)) { $default } else { $value }
}

$compose = @('compose', '-f', (Join-Path $here 'compose.yaml'), '--profile', 'db', '--profile', 'kafka')
$useDocker = $false
$log = (New-TemporaryFile).FullName

function ReportFiles {
    foreach ($kind in @('surefire-reports')) {
        foreach ($module in Get-ChildItem -Path $project -Directory) {
            $dir = Join-Path $module.FullName "target/$kind"
            if (Test-Path $dir) { Get-ChildItem -Path $dir -Filter 'TEST-*.xml' }
        }
    }
}
# Count ATTRIBUTE: sums a <testsuite> attribute over all Surefire and Failsafe reports.
function Count([string]$attribute) {
    $sum = 0
    foreach ($file in @(ReportFiles)) {
        $suite = ([xml](Get-Content -Raw -Path $file.FullName)).testsuite
        $sum += [int]$suite.GetAttribute($attribute)
    }
    return $sum
}
# Results: "Class#method" -> PASS, FAIL or SKIP for every test method.
function Results {
    $map = @{}
    foreach ($file in @(ReportFiles)) {
        foreach ($case in ([xml](Get-Content -Raw -Path $file.FullName)).testsuite.SelectNodes('testcase')) {
            $class = $case.GetAttribute('classname') -replace '^.*\.', ''
            $state = 'PASS'
            if ($case.SelectSingleNode('failure') -or $case.SelectSingleNode('error')) { $state = 'FAIL' }
            elseif ($case.SelectSingleNode('skipped')) { $state = 'SKIP' }
            $name = $case.GetAttribute('name') -replace '\(.*$', ''
            $map["$class#$name"] = $state
        }
    }
    return $map
}
function Passed([string[]]$names) {
    foreach ($name in $names) {
        if (-not $script:results.ContainsKey($name) -or $script:results[$name] -ne 'PASS') { return $false }
    }
    return $true
}
# V KEY: a number or word the tests wrote to saga-tests/target/lab-report/saga.csv.
function V([string]$key) {
    $csv = Join-Path $project 'saga-tests/target/lab-report/saga.csv'
    if (-not (Test-Path $csv)) { return '' }
    $found = ''
    foreach ($row in Import-Csv -Path $csv) { if ($row.check -eq $key) { $found = $row.value } }
    return $found
}
function Num([string]$text) { $n = 0; [void][int]::TryParse($text, [ref]$n); return $n }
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

try {
    # 1. Kafka and PostgreSQL: Docker Compose on a laptop, or provided from outside.
    $pgUser = EnvOr 'POSTGRES_USER' 'rasoi'
    $pgPassword = EnvOr 'POSTGRES_PASSWORD' 'rasoi'
    if ((EnvOr 'RR_EXTERNAL_SERVICES' 'false') -eq 'true') {
        $kafka = EnvOr 'SPRING_KAFKA_BOOTSTRAP_SERVERS' "localhost:$(EnvOr 'KAFKA_PORT' '9092')"
        $pgPort = EnvOr 'RR_PG_PORT' (EnvOr 'POSTGRES_PORT' '5432')
        Pass "Kafka and PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true): Kafka $kafka, PostgreSQL port $pgPort"
    }
    else {
        $kafka = "localhost:$(EnvOr 'KAFKA_PORT' '9092')"
        $pgPort = EnvOr 'POSTGRES_PORT' '5432'
        if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
            Fail 'docker not found: start Docker Desktop or Docker Engine, or set RR_EXTERNAL_SERVICES=true, SPRING_KAFKA_BOOTSTRAP_SERVERS and RR_PG_PORT'
            Write-Output 'FAIL'
            exit 1
        }
        $useDocker = $true
        & docker @compose up -d --wait *> $log
        if ($LASTEXITCODE -eq 0) {
            Pass "Kafka 4.4 and PostgreSQL 19 started with Docker Compose (Kafka $kafka, PostgreSQL port $pgPort)"
        }
        else {
            Fail "docker compose up failed (are ports $(EnvOr 'KAFKA_PORT' '9092') and $pgPort free? set KAFKA_PORT and POSTGRES_PORT in .env):"
            Get-Content -Path $log -Tail 5 | ForEach-Object { "        $_" }
            Write-Output 'FAIL'
            exit 1
        }
    }
    # The tests use these services instead of starting Testcontainers of their own.
    $env:RR_EXTERNAL_SERVICES = 'true'
    $env:SPRING_KAFKA_BOOTSTRAP_SERVERS = $kafka
    $env:RR_PG_PORT = $pgPort
    $env:SPRING_DATASOURCE_USERNAME = $pgUser
    $env:SPRING_DATASOURCE_PASSWORD = $pgPassword

    # 2. Build and test. Test failures do not stop the build, so the chaos run always happens.
    $mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    Push-Location $project
    try {
        & $mvnw -B -q clean verify '-Dmaven.test.failure.ignore=true' "-Drr.chaos.orders=$orders" *> $log
        $buildStatus = $LASTEXITCODE
    }
    finally {
        Pop-Location
    }
    $seconds = [int][Math]::Floor($watch.Elapsed.TotalSeconds)

    $tests = Count 'tests'
    $failed = (Count 'failures') + (Count 'errors')
    $skipped = Count 'skipped'
    $script:results = Results
    if ($buildStatus -eq 0 -and $tests -gt 0 -and $failed -eq 0) {
        Pass "./mvnw verify: $tests tests, 0 failed, $skipped skipped, chaos run included ($seconds s)"
    }
    else {
        Fail "./mvnw verify: $tests tests, $failed failed, $skipped skipped ($seconds s); first problems:"
        FirstProblems
    }

    # 3. The saga's paths, Resilience4j and traces, from SagaTest, ResilienceTest and TraceTest.
    if (Passed @('SagaTest#everyPathEndsInAFinalStateWithTheRightMoneyAndStock')) {
        Pass "saga paths: $(V 'saga_paths') of 7 orders end right (capture, decline, slow PaySetu, late capture, very late capture, meal kits, no kits); slow PaySetu -> $(V 'slow_paysetu_debits') debit, very late capture -> $(V 'very_late_refunds') refund"
    }
    else {
        Fail "saga paths: $(V 'saga_paths') of 7 orders end right; slow PaySetu -> $(V 'slow_paysetu_debits') debits (step 2), declined payment -> reservation $(V 'declined_released') (step 4), very late capture -> $(V 'very_late_refunds') refunds (step 4)"
    }

    $props = Join-Path $project 'payment-service/src/main/resources/payment-service.properties'
    $jitter = ''
    if (Test-Path $props) {
        $hit = Get-Content -Path $props | Where-Object { $_ -match '^resilience4j\.retry\.instances\.paysetu\.randomized-wait-factor=(.*)$' } | Select-Object -First 1
        if ($hit -and $hit -match '=(.*)$') { $jitter = $Matches[1] }
    }
    if ((Passed @('ResilienceTest#aDeclineIsNeverRetried', 'ResilienceTest#theBreakerOpensDuringAPaySetuOutageAndClosesAfterIt')) -and $jitter) {
        Pass "Resilience4j: a decline reached PaySetu $(V 'decline_requests') time; in a PaySetu outage $(V 'outage_paysetu_requests') of up to $((Num (V 'outage_orders')) * 3) requests reached it, breaker $(V 'breaker_states'); retry jitter (randomized-wait-factor $jitter)"
    }
    else {
        $shown = if ($jitter) { $jitter } else { 'not configured' }
        Fail "Resilience4j: a decline reached PaySetu $(V 'decline_requests') times (expected 1); in a PaySetu outage $(V 'outage_paysetu_requests') requests reached it, breaker transitions $(V 'breaker_states'); retry jitter: $shown (step 3)"
    }

    if (Passed @('TraceTest#eachOrderIsOneConnectedTraceAcrossTheThreeServices')) {
        Pass "traces: $(V 'trace_connected') of $(V 'trace_orders') orders are one connected trace over order-, inventory- and payment-service; $(V 'trace_stray_spans') Kafka or HTTP spans outside them"
    }
    else {
        Fail "traces: $(V 'trace_connected') of $(V 'trace_orders') orders are one connected trace; $(V 'trace_stray_spans') Kafka or HTTP spans started traces of their own (step 5)"
    }

    # 4. The chaos run.
    if (-not (V 'chaos_orders')) {
        Fail 'chaos: no results in saga-tests/target/lab-report/saga.csv (the chaos run did not finish)'
    }
    else {
        if ((V 'chaos_orders') -eq "$orders" -and (Num (V 'chaos_relay_crashes')) -gt 0 -and (Num (V 'chaos_duplicates_injected')) -gt 0 -and (Num (V 'chaos_payment_timeouts')) -gt 0) {
            Pass "chaos: $(V 'chaos_orders') orders in $(V 'chaos_seconds') s with $(V 'chaos_relay_crashes') relay crashes ($(V 'chaos_relay_rows_resent') rows sent twice), $(V 'chaos_duplicates_injected') duplicate deliveries, $(V 'chaos_payment_timeouts') PaySetu timeouts, $(V 'chaos_payments_pending') late payments, $(V 'chaos_payments_declined') declines, $(V 'chaos_out_of_stock') out of stock"
        }
        else {
            Fail "chaos: the faults were not injected as planned ($(V 'chaos_orders') orders, $(V 'chaos_relay_crashes') relay crashes, $(V 'chaos_duplicates_injected') duplicates, $(V 'chaos_payment_timeouts') timeouts)"
        }
        if ((V 'chaos_charged_twice') -eq '0' -and (V 'chaos_refunded_twice') -eq '0' -and (V 'chaos_money_wrong') -eq '0') {
            Pass "no double charge: 0 orders debited twice, 0 refunded twice; money matches the outcome of all $(V 'chaos_orders') ($(V 'chaos_completed') completed, $(V 'chaos_cancelled') cancelled, $(V 'chaos_refunded') refunded)"
        }
        else {
            Fail "money: $(V 'chaos_charged_twice') orders debited more than once, $(V 'chaos_refunded_twice') refunded more than once, $(V 'chaos_money_wrong') whose money does not match their outcome (steps 2 and 4)"
        }
        if ((V 'chaos_stock_rows_wrong') -eq '0' -and (V 'chaos_reservation_wrong') -eq '0' -and (V 'chaos_not_final') -eq '0' -and (V 'chaos_status_mismatch') -eq '0' -and (V 'chaos_outbox_pending') -eq '0') {
            Pass "stock and state: $(V 'chaos_stock_rows') of $(V 'chaos_stock_rows') store/SKU rows agree with the reservations, every reservation matches its order, every order final, 0 unpublished outbox rows"
        }
        else {
            Fail "stock and state: $(V 'chaos_stock_rows_wrong') store/SKU rows and $(V 'chaos_reservation_wrong') reservations disagree with the orders, $(V 'chaos_not_final') orders not final, $(V 'chaos_outbox_pending') unpublished outbox rows (step 4)"
        }
        if ((V 'chaos_traces_connected') -eq (V 'chaos_orders')) {
            Pass "traces under chaos: $(V 'chaos_traces_connected') of $(V 'chaos_orders') orders are one connected trace"
        }
        else {
            Fail "traces under chaos: $(V 'chaos_traces_connected') of $(V 'chaos_orders') orders are one connected trace (step 5)"
        }
    }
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
