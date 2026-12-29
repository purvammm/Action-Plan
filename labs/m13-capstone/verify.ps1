#!/usr/bin/env pwsh
# verify.ps1 for lab-m13-capstone: the Rasoi Rush platform, end to end (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your capstone)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. 1. ./mvnw verify. 2. One command starts the stack:
# "java -jar system-tests/target/system-tests.jar start" (docker compose up --wait on a laptop; JVMs
# against services you provide when RR_EXTERNAL_SERVICES=true). 3. The system tests, which write the
# result lines. 4. The stack is always stopped again. Settings from .env (copy .env.example) are read.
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
$script:printed = 0
$results = Join-Path $project 'system-tests/target/system-report/results.txt'
$stackJar = Join-Path $project 'system-tests/target/system-tests.jar'
$startedStack = $false
$log = (New-TemporaryFile).FullName
function Pass([string]$message) { Write-Output "[PASS] $message" }
function Fail([string]$message) { Write-Output "[FAIL] $message"; $script:failures++ }

# Prints the lines the Java side added to results.txt since the last call, and counts its failures.
function ShowResults {
    if (-not (Test-Path $results)) { return }
    $lines = @(Get-Content -Path $results)
    if ($lines.Count -gt $script:printed) {
        $new = $lines[$script:printed..($lines.Count - 1)]
        $new | ForEach-Object { Write-Output $_ }
        $script:failures += @($new | Where-Object { $_.StartsWith('[FAIL]') }).Count
        $script:printed = $lines.Count
    }
}

# Count ATTRIBUTE: sums a <testsuite> attribute over the Surefire XML reports of every module.
function Count([string]$attribute) {
    $sum = 0
    foreach ($file in @(Get-ChildItem -Path $project -Directory | ForEach-Object { Join-Path $_.FullName 'target/surefire-reports' } |
                Where-Object { Test-Path $_ } | ForEach-Object { Get-ChildItem -Path $_ -Filter 'TEST-*.xml' })) {
        $suite = ([xml](Get-Content -Raw -Path $file.FullName)).testsuite
        $sum += [int]$suite.GetAttribute($attribute)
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

$mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
try {
    if ($env:RR_EXTERNAL_SERVICES -eq 'true') {
        $env:RR_PLATFORM = 'local'
    }
    else {
        $env:RR_PLATFORM = 'compose'
        if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
            Fail 'docker not found: start Docker Desktop or Docker Engine, or provide the services and set RR_EXTERNAL_SERVICES=true'
            Write-Output 'FAIL'
            exit 1
        }
    }

    # 1. Build and test the services. A failing test does not stop the build, so the stack can still start.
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
    $skipped = Count 'skipped'
    if ($buildStatus -eq 0 -and $tests -gt 0 -and $failed -eq 0) {
        Pass "build: ./mvnw verify, 7 modules, $tests tests, 0 failed, $skipped skipped ($seconds s)"
    }
    else {
        Fail "build: ./mvnw verify: $tests tests, $failed failed, $skipped skipped ($seconds s); first problems:"
        FirstProblems
    }
    if (-not (Test-Path $stackJar)) {
        Fail 'no system-tests.jar: the build did not get that far'
        Write-Output 'FAIL'
        exit 1
    }

    # 2. One command starts the stack.
    $startedStack = $true
    Push-Location $project
    try {
        & java -jar $stackJar start *>> $log
        $startStatus = $LASTEXITCODE
    }
    finally {
        Pop-Location
    }
    ShowResults
    if ($startStatus -ne 0) {
        $first = @(Get-Content -Path $log | Where-Object { $_ -match 'Exception|Error' } | Select-Object -First 1)
        $reason = if ($first.Count -gt 0) { $first[0].Substring(0, [Math]::Min(220, $first[0].Length)) } else { '' }
        Fail "platform: the stack did not start: $reason"
        Write-Output 'FAIL'
        exit 1
    }

    # 3. The system tests, in order; each writes its own line.
    Push-Location $project
    try {
        & $mvnw -B -q -pl system-tests surefire:test '-DskipSystemTests=false' *>> $log
    }
    finally {
        Pop-Location
    }
    ShowResults
}
finally {
    if ($startedStack -and (Test-Path $stackJar)) {
        Push-Location $project
        try { & java -jar $stackJar stop *> $null } finally { Pop-Location }
    }
    Remove-Item -Path $log -ErrorAction SilentlyContinue
}

if ($script:failures -eq 0) {
    Write-Output 'PASS'
    exit 0
}
Write-Output 'FAIL'
exit 1
