#!/usr/bin/env pwsh
# verify.ps1 for lab-m10-order-events: HTTP interface client and Kafka (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your work)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. Kafka 4.4 and PostgreSQL 19: by default this script
# starts compose.yaml with Docker and removes it again with "docker compose down -v". With
# RR_EXTERNAL_SERVICES=true it uses the Kafka in SPRING_KAFKA_BOOTSTRAP_SERVERS (default localhost:9092)
# and a PostgreSQL on localhost:RR_PG_PORT (default 5432) with a database "rasoi". Settings from .env
# (copy .env.example) are read when it exists. The outage drill always keeps the consumer down 120 s.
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
$outage = 120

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
    foreach ($kind in 'surefire-reports', 'failsafe-reports') {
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
            $map["$class#$($case.GetAttribute('name'))"] = $state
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
# Value MODULE KEY: a number or word a test wrote to MODULE/target/lab-report/MODULE.csv.
function Value([string]$module, [string]$key) {
    $csv = Join-Path $project "$module/target/lab-report/$module.csv"
    if (-not (Test-Path $csv)) { return '' }
    $found = ''
    foreach ($row in Import-Csv -Path $csv) { if ($row.check -eq $key) { $found = $row.value } }
    return $found
}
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
    # The tests and the drill use these services instead of starting Testcontainers of their own.
    $env:RR_EXTERNAL_SERVICES = 'true'
    $env:SPRING_KAFKA_BOOTSTRAP_SERVERS = $kafka
    $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:$pgPort/rasoi"
    $env:SPRING_DATASOURCE_USERNAME = $pgUser
    $env:SPRING_DATASOURCE_PASSWORD = $pgPassword

    # 2. Build and test. Test failures do not stop the build, so the outage drill always runs.
    $mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    Push-Location $project
    try {
        & $mvnw -B -q clean verify '-Dmaven.test.failure.ignore=true' "-Drr.drill.outage-seconds=$outage" *> $log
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
        Pass "./mvnw verify: $tests tests, 0 failed, $skipped skipped, outage drill included ($seconds s)"
    }
    else {
        Fail "./mvnw verify: $tests tests, $failed failed, $skipped skipped ($seconds s); first problems:"
        FirstProblems
    }

    # 3. order-service: the HTTP interface client, its error mapping, and OrderPlaced.
    $props = Join-Path $project 'order-service/src/main/resources/application.properties'
    function Setting([string]$key) {
        if (-not (Test-Path $props)) { return '' }
        $hit = Get-Content -Path $props | Where-Object { $_ -match "^spring\.http\.serviceclient\.inventory\.$key=(.*)$" } | Select-Object -First 1
        if ($hit -and $hit -match '=(.*)$') { return $Matches[1] } else { return '' }
    }
    $connect = Setting 'connect-timeout'; if (-not $connect) { $connect = '?' }
    $readTimeout = Setting 'read-timeout'; if (-not $readTimeout) { $readTimeout = '?' }
    if (Passed @('InventoryClientTest#isAnHttpInterfaceProxyInTheInventoryGroup', 'InventoryClientTest#sendsTheIdempotencyKeyAndTheCallerHeader', 'InventoryClientTest#theReadTimeoutCutsOffASlowInventory')) {
        Pass "InventoryClient: HTTP interface proxy in group `"inventory`" (connect $connect, read $readTimeout, X-Caller header); a 1 s inventory answer was cut off after $(Value 'order-service' 'client_slow_inventory_ms') ms"
    }
    elseif (-not (Passed @('InventoryClientTest#isAnHttpInterfaceProxyInTheInventoryGroup'))) {
        Fail "InventoryClient is not an HTTP interface proxy in group `"inventory`" yet (beans: $(Value 'order-service' 'inventory_bean'); step 2)"
    }
    elseif (-not (Passed @('InventoryClientTest#theReadTimeoutCutsOffASlowInventory'))) {
        Fail "a 1 s inventory answer took $(Value 'order-service' 'client_slow_inventory_ms') ms: the inventory group has no read timeout (step 2)"
    }
    else {
        Fail 'requests to inventory lack the X-Caller or Idempotency-Key header (step 2)'
    }

    if (Passed @('InventoryClientTest#mapsInsufficientStockToOutOfStockException', 'InventoryClientTest#mapsServerErrorsToInventoryUnavailable', 'OrderApiTest#outOfStockIs409AndPublishesNothing', 'OrderApiTest#inventoryServerErrorIs503WithRetryAfter', 'OrderApiTest#aSlowInventoryIs503WithinTheBudget')) {
        Pass "error mapping: 409 insufficient-stock -> 409 problem detail, 503 -> 503 with Retry-After: $(Value 'order-service' 'inventory_503_retry_after'), a 1 s inventory -> 503 after $(Value 'order-service' 'slow_inventory_ms') ms; no OrderPlaced for any of them"
    }
    else {
        Fail "error mapping: inventory's 409 became $(Value 'order-service' 'out_of_stock_status'), its 503 became $(Value 'order-service' 'inventory_503_status'), a 1 s inventory got $(Value 'order-service' 'slow_inventory_status') after $(Value 'order-service' 'slow_inventory_ms') ms (expected 409, 503, 503; step 3)"
    }

    if (Passed @('OrderApiTest#placesAnOrderAndPublishesOrderPlacedKeyedByItsId', 'OrderEventsAckTest#anOrderIsConfirmedOnlyAfterTheBrokerAcknowledgedItsEvent')) {
        Pass "OrderPlaced: on order-events with the order ID as key, sent before the 201; an unacknowledged send -> $(Value 'order-service' 'unacknowledged_status'), not 201"
    }
    else {
        Fail "OrderPlaced: record key $(Value 'order-service' 'record_key') (expected the order ID); an unacknowledged send answered $(Value 'order-service' 'unacknowledged_status') (expected 503; step 4)"
    }

    # 4. notification-service: errors, the dead-letter topic and duplicates.
    $n = 'notification-service'
    if (Passed @('PoisonPillTest#aPoisonMessageReachesTheDltWithItsHeadersAndTheNextRecordStillGetsItsSms', 'ErrorHandlingTest#aShortSmsProviderOutageIsRetriedWithBackOffNotLost', 'ErrorHandlingTest#anInvalidPhoneNumberGoesToTheDltWithoutRetries')) {
        Pass "consumer errors: poison message on order-events-dlt with its bytes and headers ($(Value $n 'poison_headers_kept')), the next record got its SMS; SMS provider down 6 s -> $(Value $n 'blip_attempts') attempts over $(Value $n 'blip_span_ms') ms, 1 SMS; invalid phone -> DLT after $(Value $n 'invalid_phone_dlt_ms') ms"
    }
    else {
        $problems = [System.Collections.Generic.List[string]]::new()
        if (-not (Passed @('PoisonPillTest#aPoisonMessageReachesTheDltWithItsHeadersAndTheNextRecordStillGetsItsSms'))) { $problems.Add('poison message not on order-events-dlt with its headers') }
        if (-not (Passed @('ErrorHandlingTest#aShortSmsProviderOutageIsRetriedWithBackOffNotLost'))) { $problems.Add("SMS provider down 6 s -> $(Value $n 'blip_sms') SMS after $(Value $n 'blip_attempts') attempts over $(Value $n 'blip_span_ms') ms") }
        if (-not (Passed @('ErrorHandlingTest#anInvalidPhoneNumberGoesToTheDltWithoutRetries'))) { $problems.Add('invalid phone not on the DLT within 10 s') }
        Fail "consumer errors: $($problems -join '; ') (step 5)"
    }

    if (Passed @('IdempotentConsumerTest#theSameEventDeliveredThreeTimesSendsOneSms')) {
        Pass "idempotent consumer: one event delivered 3 times -> $(Value $n 'duplicate_sms') SMS"
    }
    else {
        Fail "idempotent consumer: one event delivered 3 times -> $(Value $n 'duplicate_sms') SMS (step 6)"
    }

    # 5. The outage drill (outage-drill/target/lab-report/outage-drill.csv).
    function D([string]$key) { Value 'outage-drill' $key }
    if (-not (Test-Path (Join-Path $project 'outage-drill/target/lab-report/outage-drill.csv'))) {
        Fail 'outage drill: no results in outage-drill/target/lab-report (the drill did not run)'
    }
    else {
        $refused = D 'orders_refused'
        $refusedNote = if ($refused -and $refused -ne '0') { "; $refused not placed (no 201)" } else { '' }
        $during = 0; [void][int]::TryParse((D 'orders_during_outage'), [ref]$during)
        if ((D 'crash_exit_code') -eq '137' -and (D 'outage_seconds') -eq "$outage" -and $during -gt 0) {
            Pass "outage drill: notification-service halted after $(D 'crash_order') (exit code 137) and stayed down $(D 'outage_seconds') s; $(D 'orders_during_outage') orders placed meanwhile (p95 $(D 'outage_p95_ms') ms)$refusedNote"
        }
        else {
            Fail "outage drill: the crash or the outage did not happen as planned (exit code $(D 'crash_exit_code'), down $(D 'outage_seconds') s, $(D 'orders_during_outage') orders placed meanwhile$refusedNote)"
        }
        $placed = 0; [void][int]::TryParse((D 'orders_placed'), [ref]$placed)
        if ((D 'lost') -eq '0' -and (D 'doubled') -eq '0' -and $placed -gt 0) {
            Pass "nothing lost: $(D 'orders_placed') of $(D 'orders_placed') orders have exactly 1 SMS; $(D 'duplicates_absorbed') duplicate deliveries absorbed (crash redelivery: $(D 'crash_redelivery_absorbed'), resent events: $(D 'resent_absorbed') of $(D 'resent'))"
        }
        else {
            Fail "outage drill: $(D 'lost') of $(D 'orders_placed') orders lost, $(D 'doubled') with 2 or more SMS (up to $(D 'max_sms_per_order')); $(D 'duplicates_absorbed') duplicate deliveries absorbed"
        }
        if ((D 'poison_on_dlt') -eq 'true' -and (D 'poison_headers_kept') -eq 'true' -and (D 'poison_bytes_kept') -eq 'true' -and (D 'lag_after') -eq '0') {
            Pass "poison message from the outage: on order-events-dlt (partition $(D 'poison_dlt_partition')) with its original bytes and headers, $(D 'poison_exception'); consumer lag 0, backlog cleared $(D 'catch_up_seconds') s after the restart"
        }
        else {
            Fail "poison message from the outage: on order-events-dlt: $(D 'poison_on_dlt'), headers kept: $(D 'poison_headers_kept'); consumer lag $(D 'lag_after')"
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
