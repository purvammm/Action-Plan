#!/usr/bin/env pwsh
# verify.ps1 for lab-m05-inventory: inventory-service under row locks (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your work)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. PostgreSQL 19: by default this script starts
# compose.yaml with Docker and removes it again with "docker compose down -v". With
# RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on localhost:RR_PG_PORT (default 5432)
# with a database "inventory". Settings from .env (copy .env.example) are read when it exists.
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
function Skip([string]$message) { Write-Output "[SKIP] $message" }
function EnvOr([string]$name, [string]$default) {
    $value = [Environment]::GetEnvironmentVariable($name)
    if ([string]::IsNullOrEmpty($value)) { $default } else { $value }
}

$compose = @('compose', '-f', (Join-Path $here 'compose.yaml'), '--profile', 'db')
$useDocker = $false
$log = (New-TemporaryFile).FullName

function Summary([object[]]$rows, [string]$variant) {
    $mine = @($rows | Where-Object { $_.variant -eq $variant })
    $result = [ordered]@{ runs = $mine.Count; correct = 0; oversold = 0; min = 0; max = 0; qmin = 0; qmax = 0 }
    if ($mine.Count -eq 0) { return $result }
    $confirmed = $mine | ForEach-Object { [int]$_.confirmed }
    $queued = $mine | ForEach-Object { [int]$_.queued }
    $result.correct = @($mine | Where-Object {
            [int]$_.failed -eq 0 -and [int]$_.confirmed -eq [int]$_.packs -and
            [int]$_.reservation_rows -eq [int]$_.packs -and [int]$_.reserved -eq [int]$_.packs }).Count
    $result.oversold = @($mine | Where-Object { [int]$_.confirmed -gt [int]$_.packs }).Count
    $result.min = ($confirmed | Measure-Object -Minimum).Minimum
    $result.max = ($confirmed | Measure-Object -Maximum).Maximum
    $result.qmin = ($queued | Measure-Object -Minimum).Minimum
    $result.qmax = ($queued | Measure-Object -Maximum).Maximum
    return $result
}
function ConfirmedRange($s) {
    if ($s.min -eq $s.max) { "$($s.min) confirmed for 50 packs each time" } else { "$($s.min) to $($s.max) confirmed for 50 packs" }
}
function QueuedRange($s) { if ($s.qmin -eq $s.qmax) { "$($s.qmin)" } else { "$($s.qmin) to $($s.qmax)" } }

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
    if (Test-Path $path) { Get-Content -Path $path | Where-Object { $_ -notmatch '^\s*(//|\*|/\*)' } } else { @() }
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
    $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:$pgPort/inventory"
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

    # 3. The flash sale: 200 buyers, 50 packs, ten forced races per version (target/lab-report).
    $csv = Join-Path $project 'target/lab-report/flash-sale.csv'
    if (Test-Path $csv) {
        $rows = @(Import-Csv -Path $csv)
        $s = Summary $rows 'row-lock'
        if ($s.runs -eq 0) {
            Fail 'row lock: RowLockFlashSaleTest did not run'
        }
        elseif ($s.correct -eq $s.runs -and $s.runs -ge 10) {
            Pass "row lock: 200 buyers, exactly 50 confirmed, 0 oversold in $($s.correct) of $($s.runs) runs ($(QueuedRange $s) buyers queued on the row each run)"
        }
        else {
            Fail "row lock: correct in $($s.correct) of $($s.runs) runs, oversold in $($s.oversold) ($(ConfirmedRange $s); $(QueuedRange $s) buyers queued on the row)"
        }
        $s = Summary $rows 'no-lock'
        if ($s.runs -eq 0) {
            Fail 'control without the lock: NoLockFlashSaleTest did not run'
        }
        elseif ($s.oversold -eq $s.runs) {
            Pass "control without the lock: oversold in $($s.oversold) of $($s.runs) runs ($(ConfirmedRange $s))"
        }
        else {
            Fail "control without the lock: oversold in only $($s.oversold) of $($s.runs) runs, so the race was not forced"
        }
    }
    else {
        Fail 'flash sale: no results in target/lab-report (the tests did not run)'
    }

    # 4. The lock must live in PostgreSQL, taken by the SQL the lab asks for.
    $main = Join-Path $project 'src/main/java/in/rasoirush/inventory'
    $jvmLock = @(Get-ChildItem -Path (Join-Path $project 'src/main/java') -Recurse -Filter '*.java' |
            Select-String -Pattern '\b(synchronized|ReentrantLock|StampedLock|Semaphore)\b' -CaseSensitive).Count -gt 0
    if (-not (@(CodeOnly (Join-Path $main 'StockRepository.java')) -match '(?i)for\s+update')) {
        Fail 'StockRepository.java has no SELECT ... FOR UPDATE yet (step 2)'
    }
    elseif (-not (@(CodeOnly (Join-Path $main 'ReservationService.java')) -match 'lockForUpdate\(')) {
        Fail 'ReservationService.reserve() does not call stock.lockForUpdate(...) yet (step 3)'
    }
    elseif ($jvmLock) {
        Fail 'src/main/java uses a JVM lock: it protects one instance only; keep the lock in PostgreSQL'
    }
    else {
        Pass 'the lock is in PostgreSQL: StockRepository runs SELECT ... FOR UPDATE, reserve() uses it, no JVM locks'
    }

    # 5. Stretch (optional): the SKIP LOCKED pick queue.
    $pqTests = Count 'tests' '*PickQueueTest'
    $pqFailed = (Count 'failures' '*PickQueueTest') + (Count 'errors' '*PickQueueTest')
    $pqSkipped = Count 'skipped' '*PickQueueTest'
    $pqCsv = Join-Path $project 'target/lab-report/pick-queue.csv'
    $pq = @{}
    if (Test-Path $pqCsv) { Import-Csv -Path $pqCsv | ForEach-Object { $pq[$_.check] = $_.value } }
    if ($pqTests -eq 0) {
        Skip 'stretch (optional): PickQueueTest did not run'
    }
    elseif ($pqFailed -gt 0) {
        Fail "stretch: SKIP LOCKED pick queue: $pqFailed of $pqTests tests failed"
    }
    elseif ($pqSkipped -eq $pqTests) {
        Skip 'stretch (optional): SKIP LOCKED pick queue not done yet (step 6)'
    }
    else {
        Pass "stretch: SKIP LOCKED pick queue: 4 packers claimed $($pq['tasks_claimed']) tasks, $($pq['claimed_twice']) twice; packer B got 5 free tasks in $($pq['packer_b_wait_ms']) ms while packer A held 5"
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
