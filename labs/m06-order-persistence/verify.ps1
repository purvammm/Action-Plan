#!/usr/bin/env pwsh
# verify.ps1 for lab-m06-order-persistence: order-service persistence (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your work)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. PostgreSQL 19: by default this script starts
# compose.yaml with Docker and removes it again with "docker compose down -v". With
# RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on localhost:RR_PG_PORT (default 5432)
# with a database "orders". Settings from .env (copy .env.example) are read when it exists.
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

# count ATTRIBUTE CLASS-GLOB: sums a <testsuite> attribute over the Surefire XML reports.
function Count([string]$attribute, [string]$glob) {
    $reports = Join-Path $project 'target/surefire-reports'
    $sum = 0
    if (Test-Path $reports) {
        foreach ($file in Get-ChildItem -Path $reports -Filter "TEST-$glob.xml") {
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

function CodeOnly([string]$path) {
    if (Test-Path $path) { Get-Content -Path $path | Where-Object { $_ -notmatch '^\s*(//|\*|/\*|#)' } } else { @() }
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
    $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:$pgPort/orders"
    $env:SPRING_DATASOURCE_USERNAME = $pgUser
    $env:SPRING_DATASOURCE_PASSWORD = $pgPassword

    # 2. Build and test.
    $mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    Push-Location $project
    try {
        & $mvnw -B -q clean verify *> $log
        $buildStatus = $LASTEXITCODE
    }
    finally {
        Pop-Location
    }
    $seconds = [int][Math]::Floor($watch.Elapsed.TotalSeconds)

    $tests = Count 'tests' '*'
    $failed = (Count 'failures' '*') + (Count 'errors' '*')
    $skipped = Count 'skipped' '*'
    if ($buildStatus -eq 0 -and $tests -gt 0) {
        Pass "./mvnw verify: $tests tests, 0 failed, $skipped skipped ($seconds s)"
    }
    else {
        Fail "./mvnw verify: $tests tests, $failed failed, $skipped skipped ($seconds s); first problems:"
        FirstProblems
    }

    # 3. The order list: 50 orders in 3 statements or fewer (target/lab-report, written by the test).
    $listing = Join-Path $project 'target/lab-report/listing.csv'
    $shapes = Join-Path $project 'target/lab-report/listing-breakdown.txt'
    if (Test-Path $listing) {
        $last = @(Import-Csv -Path $listing)[-1]
        $breakdown = if (Test-Path $shapes) { (Get-Content -Path $shapes)[-1] } else { '' }
        $text = "listing $($last.orders) orders: $($last.statements) SQL statements (limit $($last.limit)): $breakdown"
        if ([int]$last.orders -eq 50 -and [int]$last.statements -le [int]$last.limit) { Pass $text } else { Fail $text }
    }
    else {
        Fail 'order list: no results in target/lab-report (OrderListQueryCountTest did not run)'
    }

    # 4. The race: two concurrent updates of one order, five forced runs, exactly one winner each.
    $racesCsv = Join-Path $project 'target/lab-report/races.csv'
    if (Test-Path $racesCsv) {
        $races = @(Import-Csv -Path $racesCsv)
        $won = @($races | Where-Object { [int]$_.queued -eq 2 -and $_.statuses -eq '200+409' -and [int]$_.final_version -eq 1 })
        $packed = @($won | Where-Object { $_.winner -eq 'PACKED' }).Count
        $cancelled = $won.Count - $packed
        if ($races.Count -ge 5 -and $won.Count -eq $races.Count) {
            Pass "race: exactly one winner in $($won.Count) of $($races.Count) runs (answers 200+409; PACKED won $packed, CANCELLED won $cancelled)"
        }
        else {
            $answers = ($races | Group-Object -Property statuses | Sort-Object -Property Name |
                    ForEach-Object { "$($_.Count) x $($_.Name)" }) -join ', '
            Fail "race: exactly one winner in $($won.Count) of $($races.Count) runs (answers: $answers)"
        }
    }
    else {
        Fail 'race: no results in target/lab-report (OrderVersionRaceTest did not run)'
    }

    # 5. The HTTP contract, including 409 for an edit of a stale version.
    $apiTests = Count 'tests' '*OrderApiTest'
    $apiFailed = (Count 'failures' '*OrderApiTest') + (Count 'errors' '*OrderApiTest')
    if ($apiTests -eq 0) {
        Fail 'API: OrderApiTest did not run'
    }
    elseif ($apiFailed -eq 0) {
        Pass "API: list, detail, PATCH 200 with version + 1, stale version 409 problem detail, unknown order 404 ($apiTests of $apiTests tests)"
    }
    else {
        Fail "API: $apiFailed of $apiTests OrderApiTest tests failed (version bump, stale version 409, ...)"
    }

    # 6. The mapping choices the lab asks for.
    $main = Join-Path $project 'src/main'
    $sources = Get-ChildItem -Path (Join-Path $main 'java/in/rasoirush/order') -Filter '*.java' | Get-Content
    $toOne = @($sources | Select-String -Pattern '@(ManyToOne|OneToOne)' -CaseSensitive).Count
    $lazyToOne = @($sources | Select-String -Pattern '@(ManyToOne|OneToOne)\(fetch = FetchType\.LAZY' -CaseSensitive).Count
    if (-not (@(CodeOnly (Join-Path $main 'java/in/rasoirush/order/Order.java')) -match '@Version')) {
        Fail 'Order.java has no @Version field yet (step 5)'
    }
    elseif (-not (@(CodeOnly (Join-Path $main 'resources/application.properties')) -match '^spring\.jpa\.open-in-view=false')) {
        Fail 'spring.jpa.open-in-view=false is missing: lazy loading would happen while the JSON is written'
    }
    elseif ($lazyToOne -ne $toOne) {
        Fail "$($toOne - $lazyToOne) of $toOne to-one associations are EAGER: write @ManyToOne(fetch = FetchType.LAZY, ...)"
    }
    else {
        Pass "mapping: @Version on Order, open-in-view off, $lazyToOne of $toOne to-one associations lazy"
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
