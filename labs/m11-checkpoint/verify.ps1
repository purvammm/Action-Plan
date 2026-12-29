#!/usr/bin/env pwsh
# Checks the M11 checkpoint practical "Make an inconsistent order flow consistent" (PowerShell 7).
#
#   ./verify.ps1            checks starter/, where you work
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. Besides your own tests, it runs a check of its own
# (checks/ConsistencyCheckTest.java, copied into the project for this run only) that injects the four
# failures and measures the damage. Kafka 4.4 and PostgreSQL 19 with a database "orders": compose.yaml with
# Docker by default, or with RR_EXTERNAL_SERVICES=true the Kafka in SPRING_KAFKA_BOOTSTRAP_SERVERS and a
# PostgreSQL on RR_PG_PORT.
param([ValidateSet('starter', 'solution')][string]$Which = 'starter')

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$here = $PSScriptRoot
$project = Join-Path $here $Which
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

$compose = @('compose', '-f', (Join-Path $here 'compose.yaml'), '--profile', 'db', '--profile', 'kafka')
$useDocker = $false
$log = (New-TemporaryFile).FullName
$checkDir = Join-Path $project 'src/test/java/in/rasoirush/checkout/check'

function Results {
    $map = [ordered]@{}
    $reports = Join-Path $project 'target/surefire-reports'
    if (Test-Path $reports) {
        foreach ($file in Get-ChildItem -Path $reports -Filter 'TEST-*.xml') {
            foreach ($case in ([xml](Get-Content -Raw -Path $file.FullName)).testsuite.SelectNodes('testcase')) {
                $class = $case.GetAttribute('classname') -replace '^.*\.', ''
                $name = $case.GetAttribute('name') -replace '\(.*$', ''
                $state = 'PASS'
                if ($case.SelectSingleNode('failure') -or $case.SelectSingleNode('error')) { $state = 'FAIL' }
                elseif ($case.SelectSingleNode('skipped')) { $state = 'SKIP' }
                $map["$class#$name"] = $state
            }
        }
    }
    return $map
}
function Passed([string]$method) {
    $key = "ConsistencyCheckTest#$method"
    return $script:results.Contains($key) -and $script:results[$key] -eq 'PASS'
}
function V([string]$key) {
    $csv = Join-Path $project 'target/lab-report/consistency.csv'
    if (-not (Test-Path $csv)) { return '' }
    $found = ''
    foreach ($row in Import-Csv -Path $csv) { if ($row.check -eq $key) { $found = $row.value } }
    return $found
}

try {
    # 1. Kafka and PostgreSQL.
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
    $env:RR_EXTERNAL_SERVICES = 'true'
    $env:SPRING_KAFKA_BOOTSTRAP_SERVERS = $kafka
    $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:$pgPort/orders"
    $env:SPRING_DATASOURCE_USERNAME = $pgUser
    $env:SPRING_DATASOURCE_PASSWORD = $pgPassword

    # 2. Your tests and the script's own check, in one build.
    New-Item -ItemType Directory -Force -Path $checkDir | Out-Null
    Copy-Item -Path (Join-Path $here 'checks/ConsistencyCheckTest.java') -Destination $checkDir
    $mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    Push-Location $project
    try {
        & $mvnw -B -q clean verify '-Dmaven.test.failure.ignore=true' *> $log
        $buildStatus = $LASTEXITCODE
    }
    finally {
        Pop-Location
        Remove-Item -Recurse -Force -Path $checkDir -ErrorAction SilentlyContinue
    }
    $seconds = [int][Math]::Floor($watch.Elapsed.TotalSeconds)

    $script:results = Results
    $yoursKeys = @($script:results.Keys | Where-Object { $_ -notlike 'ConsistencyCheckTest#*' })
    $yours = $yoursKeys.Count
    $yoursFailed = @($yoursKeys | Where-Object { $script:results[$_] -eq 'FAIL' }).Count
    $classes = (@($yoursKeys | ForEach-Object { ($_ -split '#')[0] } | Sort-Object -Unique) -join ' ')
    if ($buildStatus -ne 0 -and $script:results.Count -eq 0) {
        Fail "./mvnw verify: the build failed before any test ran ($seconds s):"
        Get-Content -Path $log | Where-Object { $_ -match '^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]' } | Select-Object -First 3 |
            ForEach-Object { $t = if ($_.Length -gt 200) { $_.Substring(0, 200) } else { $_ }; "        $t" }
    }
    elseif ($yours -ge 5 -and $yoursFailed -eq 0) {
        Pass "your tests: $yours passed ($classes) ($seconds s)"
    }
    else {
        Fail "your tests: $yours ran, $yoursFailed failed ($classes); write a failing test for each of the four faults first (5 or more passing needed)"
    }

    # 3. The script's own check: each failure injected into your code.
    if (Passed 'dualWrite') {
        Pass "dual write: an order that crashed after writing its event left $(V 'dual_write_reservations') reservations and no order row"
    }
    else {
        Fail "dual write: an order that rolled back after its event left $(V 'dual_write_reservations') reservation(s) for an order that does not exist (a ghost event)"
    }
    if (Passed 'relayCrash') {
        Pass "relay crash: OrderPlaced went through the outbox and was published twice; $(V 'relay_reservations') reservation"
    }
    else {
        Fail "relay crash: $(V 'relay_outbox_rows') outbox rows for the order (the event was not written to the outbox), $(V 'relay_reservations') reservations"
    }
    if (Passed 'duplicateDelivery') {
        Pass "duplicate delivery: the same event arrived twice; $(V 'duplicate_reservations') reservation"
    }
    else {
        Fail "duplicate delivery: the same event arrived twice; $(V 'duplicate_reservations') reservations (expected 1)"
    }
    if (Passed 'paymentTimeout') {
        Pass "payment timeout: PaySetu answered after 1.5 s, $(V 'timeout_requests') requests carried one key; $(V 'timeout_debits') debit, order $(V 'timeout_status')"
    }
    else {
        Fail "payment timeout: $(V 'timeout_requests') requests to PaySetu, $(V 'timeout_debits') debits for one order (expected 1), order $(V 'timeout_status')"
    }
    if (Passed 'compensation') {
        Pass "compensation: the declined order is $(V 'decline_status') and holds $(V 'decline_held_units') units; its reservation was released"
    }
    else {
        Fail "compensation: the declined order is $(V 'decline_status') and still holds $(V 'decline_held_units') units of stock"
    }
}
finally {
    Remove-Item -Recurse -Force -Path $checkDir -ErrorAction SilentlyContinue
    if ($useDocker) { & docker @compose down -v *> $null }
    Remove-Item -Path $log -ErrorAction SilentlyContinue
}

if ($script:failures -eq 0) { Write-Output 'PASS'; exit 0 }
Write-Output 'FAIL'
exit 1
