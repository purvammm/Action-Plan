#!/usr/bin/env pwsh
# Checks the lab "Rasoi Rush order rules" (labs/m01-order-rules) with PowerShell 7.
#
#   pwsh ./verify.ps1            checks starter/, where you work
#   pwsh ./verify.ps1 solution   checks the reference solution
#
# Prints the same [PASS] or [FAIL] lines as verify.sh and ends with PASS or FAIL.
# This lab needs no containers, so the script never calls Docker.
param([ValidateSet('starter', 'solution')][string] $Which = 'starter')
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$project = Join-Path $PSScriptRoot $Which
$minTests = 25
$testClasses = @('DeliveryPromiseTest', 'MoneyTest', 'OrderLifecycleTest', 'OrderTest', 'PricingTest', 'StockFanOutTest')
$script:failed = 0
function Pass([string] $Message) { Write-Output "[PASS] $Message" }
function Fail([string] $Message) { Write-Output "[FAIL] $Message"; $script:failed++ }
function Cut([string] $Text, [int] $Max = 120) { if ($Text.Length -gt $Max) { $Text.Substring(0, $Max) } else { $Text } }
function BuildReason([string] $Log) {
    $lines = Get-Content $Log
    $line = $lines | Where-Object { $_ -match '^\[ERROR\] .*\.java:\[\d+,\d+\]' } | Select-Object -First 1
    if ($line) { return Cut ('compilation error: ' + ($line -replace '^\[ERROR\] .*[\\/]([^\\/]+\.java)', '$1')) }
    $line = $lines | Where-Object { $_ -match '^\[ERROR\] Tests run: \d+, Failures: \d+, Errors: \d+, Skipped: \d+$' } | Select-Object -Last 1
    if ($line) { return "test failures ($($line -replace '^\[ERROR\] ', ''))" }
    $line = $lines | Where-Object { $_ -match '^\[ERROR\] (Rule \d+:|Failed to execute goal)' } | Select-Object -First 1
    if ($line) { return Cut ($line -replace '^\[ERROR\] ', '') }
    'see target/verify-build.log'
}

$work = Join-Path ([IO.Path]::GetTempPath()) ("rr-verify-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
Push-Location $project
try {
    $mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
    $java = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin' 'java' } else { 'java' }

    # 1. The JDK that the Maven wrapper will use
    $versionLine = & $java -version 2>&1 | ForEach-Object { "$_" } | Select-Object -First 1
    $javaVersion = if ("$versionLine" -match 'version "([^"]+)"') { $Matches[1] } else { '' }
    if ($javaVersion -match '^25(\.|$)') { Pass "Java 25 ($javaVersion)" }
    else { Fail "Java 25 is needed, found: $(if ($javaVersion) { $javaVersion } else { 'no java on PATH or JAVA_HOME' })" }

    # 2. Build and run every test from scratch
    $log = Join-Path $work 'build.log'
    $clock = [Diagnostics.Stopwatch]::StartNew()
    & $mvnw -B -ntp clean verify *> $log
    $buildOk = $LASTEXITCODE -eq 0
    $secs = [int][Math]::Floor($clock.Elapsed.TotalSeconds)
    New-Item -ItemType Directory -Force -Path target | Out-Null
    Copy-Item $log target/verify-build.log
    if ($buildOk) { Pass "./mvnw verify: BUILD SUCCESS in $secs s" }
    else { Fail "./mvnw verify: BUILD FAILURE after $secs s, $(BuildReason target/verify-build.log)" }

    # 3. Count the tests from the Surefire reports
    $total = 0; $broken = 0; $skipped = 0; $seen = @()
    foreach ($report in Get-ChildItem -Path target/surefire-reports -Filter 'TEST-*.xml' -ErrorAction SilentlyContinue) {
        $suite = ([xml](Get-Content -Raw $report.FullName)).testsuite
        $total += [int]$suite.tests
        $broken += [int]$suite.failures + [int]$suite.errors
        $skipped += [int]$suite.skipped
        $seen += ($suite.name -split '\.')[-1]
    }
    $passed = $total - $broken - $skipped
    if ($passed -ge $minTests -and $broken -eq 0) { Pass "$passed tests passed, 0 failed ($minTests or more needed)" }
    else { Fail "$passed tests passed, $broken failed, $skipped skipped ($minTests or more passing and none failing needed)" }
    $missing = @($testClasses | Where-Object { $seen -notcontains $_ })
    if ($missing.Count -eq 0) { Pass "all 6 test classes ran: $($testClasses -join ' ')" }
    else { Fail "test classes that did not run: $($missing -join ' ')" }

    # 4. A plain Java library: nothing on the runtime classpath but the JDK
    $runtime = Join-Path $work 'runtime.txt'
    & $mvnw -B -q -ntp org.apache.maven.plugins:maven-dependency-plugin:3.11.0:list "-DincludeScope=runtime" "-DoutputFile=$runtime" *> (Join-Path $work 'deps.log')
    if ($LASTEXITCODE -eq 0) {
        $libraries = @(Get-Content $runtime | Where-Object { $_ -match '^ +[^ ]+:[^ ]+:' })
        if ($libraries.Count -eq 0) { Pass 'plain Java: the runtime classpath holds 0 libraries' }
        else { Fail "plain Java: the runtime classpath holds $($libraries.Count) libraries: $(($libraries | ForEach-Object { $_.Trim() }) -join ' ')" }
    }
    else { Fail 'plain Java: ./mvnw dependency:list failed (see the POM)' }

    # 5. The demo, end to end
    $demo = Join-Path $work 'demo.txt'
    $demoOk = $false
    if (Test-Path target/classes) {
        & $java -cp target/classes in.rasoirush.rules.Demo *> $demo
        $demoOk = $LASTEXITCODE -eq 0
    }
    else { Set-Content -Path $demo -Value 'no target/classes: the build did not compile' }
    $text = @(Get-Content $demo)
    $bill = @($text | Where-Object { $_ -match 'total .?187\.75$' }).Count
    $delivered = @($text | Where-Object { $_.Contains('Delivered[took=PT18M, onTime=true]') }).Count
    $refund = @($text | Where-Object { $_.Contains('refund PAYSETU-UPI-9K4D') }).Count
    $fan = $text | Where-Object { $_ -match 'best answer: ([A-Z-]+) with (\d+) units after (\d+) ms' } | Select-Object -First 1
    $fanStore = ''; $fanMs = 0
    if ($fan -and $fan -match 'best answer: ([A-Z-]+) with (\d+) units after (\d+) ms') { $fanStore = $Matches[1]; $fanMs = [int]$Matches[3] }
    if ($demoOk -and $bill -eq 1 -and $delivered -eq 1 -and $refund -eq 1 -and $fanStore -eq 'PNQ-BANER' -and $fanMs -lt 900) {
        Pass "demo: bill 187.75, delivered in 18 min on time, late UPI payment refunded, best stock answer PNQ-BANER after $fanMs ms (timeout 400 ms)"
    }
    else {
        $problem = $text | Where-Object { $_ -match 'Exception|Error' } | Select-Object -First 1
        if (-not $problem) { $problem = 'unexpected output, run: java -cp target/classes in.rasoirush.rules.Demo' }
        Fail "demo: $(Cut $problem 110)"
    }
}
finally {
    Pop-Location
    Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
}

if ($script:failed -eq 0) { Write-Output 'PASS'; exit 0 }
Write-Output 'FAIL'
exit 1
