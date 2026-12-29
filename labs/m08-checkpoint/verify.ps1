#!/usr/bin/env pwsh
# verify.ps1 for the module 8 checkpoint practical: a planted N+1 and a BOLA bug (PowerShell 7).
#
#   ./verify.ps1            checks starter/, where you work
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. PostgreSQL 19: by default this script starts
# compose.yaml with Docker and removes it again with "docker compose down -v". With
# RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on localhost:RR_PG_PORT (default 5432)
# with a database "orders". It copies verify-probe/CheckpointProbeTest.java into the project for the
# build and deletes it afterwards: that class finds both bugs on its own, whatever tests you wrote.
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

$compose = @('compose', '-f', (Join-Path $here 'compose.yaml'), '--profile', 'db')
$useDocker = $false
$log = (New-TemporaryFile).FullName
$probeDir = Join-Path $project 'src/test/java/in/rasoirush/order/verifyprobe'
$reports = Join-Path $project 'target/surefire-reports'

function Count([string]$attribute, [string]$glob) {
    $sum = 0
    if (Test-Path $reports) {
        foreach ($file in Get-ChildItem -Path $reports -Filter "TEST-$glob.xml") {
            $suite = ([xml](Get-Content -Raw -Path $file.FullName)).testsuite
            $sum += [int]$suite.GetAttribute($attribute)
        }
    }
    return $sum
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
    $entries | Where-Object { $_ -notmatch 'CheckpointProbeTest' } | Select-Object -Unique | Select-Object -First 3 | ForEach-Object {
        $text = if ($_.Length -gt 200) { $_.Substring(0, 200) } else { $_ }
        "        $text"
    }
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
    $env:RR_EXTERNAL_SERVICES = 'true'
    $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:$pgPort/orders"
    $env:SPRING_DATASOURCE_USERNAME = $pgUser
    $env:SPRING_DATASOURCE_PASSWORD = $pgPassword

    # 2. Build and test, with the probe added. Failed tests do not stop the build, so every class reports.
    New-Item -ItemType Directory -Force -Path $probeDir | Out-Null
    Copy-Item -Path (Join-Path $here 'verify-probe/CheckpointProbeTest.java') -Destination $probeDir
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

    $probeTests = Count 'tests' '*CheckpointProbeTest'
    $tests = (Count 'tests' '*') - $probeTests
    $failed = (Count 'failures' '*') + (Count 'errors' '*') - (Count 'failures' '*CheckpointProbeTest') - (Count 'errors' '*CheckpointProbeTest')
    $classes = @(if (Test-Path $reports) { Get-ChildItem -Path $reports -Filter 'TEST-*.xml' | Where-Object { $_.Name -notlike '*CheckpointProbeTest.xml' } }).Count
    if ($buildStatus -ne 0) {
        Fail "./mvnw verify: the build failed ($seconds s); first problems:"
        FirstProblems
    }
    elseif ($failed -eq 0 -and $tests -gt 0) {
        Pass "./mvnw verify: your $tests tests in $classes test classes pass ($seconds s)"
    }
    else {
        Fail "./mvnw verify: $failed of your $tests tests fail ($seconds s); first problems:"
        FirstProblems
    }

    # 3. The probe's findings (target/verify-probe/checkpoint.csv), independent of your tests.
    $csv = Join-Path $project 'target/verify-probe/checkpoint.csv'
    if (-not (Test-Path $csv)) {
        Fail 'N+1 and BOLA: the probe did not run (see the first problems above)'
    }
    else {
        $rows = Get-Content -Path $csv
        $listing = @($rows | Where-Object { $_ -match '^listing,[0-9]' } | Select-Object -Last 1)
        $f = if ($listing.Count -gt 0) { $listing[0].Split(',') } else { @('listing', '0', '0', '0', '0', '0', '0', '3', '') }
        $status = $f[1]; $orders = $f[2]; $lines = $f[3]; $listedOrders = $f[4]; $listedLines = $f[5]
        $statements = [int]$f[6]; $limit = [int]$f[7]; $shapes = $f[8]
        if ($status -ne '200') {
            Fail "N+1: GET /orders as ananya answered $status instead of 200"
        }
        elseif ($listedOrders -ne $orders -or $listedLines -ne $lines) {
            Fail "N+1: GET /orders as ananya listed $listedOrders of $orders orders and $listedLines of $lines lines: the page must stay complete"
        }
        elseif ($statements -le $limit) {
            Pass "N+1: GET /orders as ananya lists $orders orders and $lines lines in $statements SQL statement(s) (limit $limit): $shapes"
        }
        else {
            Fail "N+1: GET /orders as ananya took $statements SQL statements for $orders orders (limit $limit): $shapes"
        }
        $ownership = @($rows | Where-Object { $_ -match '^ownership,[0-9]' } | Select-Object -Last 1)
        $o = if ($ownership.Count -gt 0) { $ownership[0].Split(',') } else { @('ownership', '?', '?', '?', '?') }
        $checked = $o[1]; $leaked = $o[2]; $notFound = $o[3]; $own = $o[4]
        if ($leaked -eq '0' -and $notFound -eq $checked -and $own -eq '200') {
            Pass "BOLA: rohan got 404 for all $checked of ananya's orders on GET /orders/{id}; ananya 200 for her own"
        }
        else {
            Fail "BOLA: rohan read $leaked of ananya's $checked orders on GET /orders/{id} (404 for $notFound); ananya got $own for her own"
        }
    }

    # 4. Your tests: one counts SQL statements, one uses two users. Helpers and the probe do not count.
    $helpers = @('StatementLog.java', 'Customers.java', 'ContainersConfig.java', 'OrderServiceTest.java', 'CheckpointProbeTest.java')
    $mine = @(Get-ChildItem -Path (Join-Path $project 'src/test/java') -Recurse -Filter '*.java' |
            Where-Object { $helpers -notcontains $_.Name } | Sort-Object FullName)
    $counting = [System.Collections.Generic.List[string]]::new()
    $owners = [System.Collections.Generic.List[string]]::new()
    foreach ($file in $mine) {
        $text = Get-Content -Raw -Path $file.FullName
        if ($text -match 'StatementLog\.record|QueryCountHolder|getPrepareStatementCount|getQueryExecutionCount|StatementInspector') {
            $counting.Add($file.BaseName)
        }
        $users = @([regex]::Matches($text, '\b(ANANYA|ROHAN|MEERA)\b|subject\("[^"]+"\)') | ForEach-Object { $_.Value } | Sort-Object -Unique).Count
        if ($users -ge 2 -and $text -match 'NOT_FOUND|isNotFound|404') { $owners.Add($file.BaseName) }
    }
    if ($counting.Count -gt 0 -and $owners.Count -gt 0) {
        Pass "your tests: a query-count test ($($counting -join ', ')) and a two-user ownership test ($($owners -join ', '))"
    }
    else {
        if ($counting.Count -eq 0) { Fail 'your tests: none counts SQL statements yet (write the query-count test first: StatementLog.record or Hibernate statistics)' }
        if ($owners.Count -eq 0) { Fail "your tests: none checks that a second user gets 404 for the first user's order yet (write the two-user test first)" }
    }
}
finally {
    Remove-Item -Recurse -Force -Path $probeDir -ErrorAction SilentlyContinue
    if ($useDocker) { & docker @compose down -v *> $null }
    Remove-Item -Path $log -ErrorAction SilentlyContinue
}

if ($script:failures -eq 0) {
    Write-Output 'PASS'
    exit 0
}
Write-Output 'FAIL'
exit 1
