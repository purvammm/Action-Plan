#!/usr/bin/env pwsh
# Checks the M1 checkpoint practical "Repair a broken build and fix a race"
# (labs/m01-checkpoint) with PowerShell 7.
#
#   pwsh ./verify.ps1            checks starter/, where you work
#   pwsh ./verify.ps1 solution   checks the reference solution
#
# Prints the same [PASS] or [FAIL] lines as verify.sh and ends with PASS or FAIL.
# This practical needs no containers, so the script never calls Docker.
param([ValidateSet('starter', 'solution')][string] $Which = 'starter')
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$project = Join-Path $PSScriptRoot $Which
$runs = 20
$script:failed = 0
function Pass([string] $Message) { Write-Output "[PASS] $Message" }
function Fail([string] $Message) { Write-Output "[FAIL] $Message"; $script:failed++ }
function Cut([string] $Text, [int] $Max = 120) { if ($Text.Length -gt $Max) { $Text.Substring(0, $Max) } else { $Text } }
function BuildReason([string[]] $Lines) {
    $line = $Lines | Where-Object { $_ -match '^\[ERROR\] Rule \d+: .* failed' } | Select-Object -First 1
    if ($line) { return ($line -replace '^\[ERROR\] Rule \d+: [a-z.]*\.([A-Za-z]+) failed.*', 'enforcer rule $1 failed') }
    $line = $Lines | Where-Object { $_ -match '^\[ERROR\] .*\.java:\[\d+,\d+\]' } | Select-Object -First 1
    if ($line) { return Cut ('compilation error: ' + ($line -replace '^\[ERROR\] .*[\\/]([^\\/]+\.java)', '$1')) }
    $line = $Lines | Where-Object { $_ -match '^\[ERROR\] Tests run: \d+, Failures: \d+, Errors: \d+, Skipped: \d+$' } | Select-Object -Last 1
    if ($line) { return "test failures ($($line -replace '^\[ERROR\] ', ''))" }
    $line = $Lines | Where-Object { $_ -match '^\[ERROR\] Failed to execute goal' } | Select-Object -First 1
    if ($line) { return Cut ($line -replace '^\[ERROR\] ', '') }
    'see target/verify-build.log'
}
function Suite([string] $Path) { ([xml](Get-Content -Raw $Path)).testsuite }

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

    # 2. The whole build from scratch, plus each module's runtime classpath
    Get-ChildItem -Path . -Recurse -Directory -Force -Filter target | Sort-Object { $_.FullName.Length } -Descending |
        ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }   # no stale reports
    $log = Join-Path $work 'build.log'
    $clock = [Diagnostics.Stopwatch]::StartNew()
    & $mvnw -B -ntp clean verify org.apache.maven.plugins:maven-dependency-plugin:3.11.0:list "-DincludeScope=runtime" "-DoutputFile=target/runtime-deps.txt" *> $log
    $buildOk = $LASTEXITCODE -eq 0
    $secs = [int][Math]::Floor($clock.Elapsed.TotalSeconds)
    New-Item -ItemType Directory -Force -Path target | Out-Null
    Copy-Item $log target/verify-build.log
    $lines = @(Get-Content target/verify-build.log)
    if ($buildOk) { Pass "./mvnw clean verify: BUILD SUCCESS in $secs s" }
    else { Fail "./mvnw clean verify: BUILD FAILURE after $secs s, $(BuildReason $lines)" }

    # 3. The team's enforcer rules still run, and pass, in every module
    $ran = @($lines | Where-Object { $_ -match '--- enforcer:[0-9.]+:enforce' }).Count
    $brokenRules = @($lines | Where-Object { $_ -match '^\[ERROR\] Rule \d+: [a-z.]*\.([A-Za-z]+) failed' } |
        ForEach-Object { $_ -replace '^\[ERROR\] Rule \d+: [a-z.]*\.([A-Za-z]+) failed.*', '$1' } | Sort-Object -Unique)
    $missingRules = @('RequireJavaVersion', 'DependencyConvergence', 'BannedDependencies') |
        Where-Object { $rule = $_; -not ($lines | Where-Object { $_ -match "Rule \d+: [a-z.]*\.$rule passed" }) }
    $passes = @($lines | Where-Object { $_ -match 'Rule \d+: [a-z.]*\.(DependencyConvergence|BannedDependencies) passed' }).Count
    if ($brokenRules.Count -gt 0) { Fail "enforcer: $($brokenRules -join ' ') failed" }
    elseif ($ran -lt 3) { Fail "enforcer: ran in $ran of 3 modules (the build stopped before the others)" }
    elseif (@($missingRules).Count -eq 0 -and $passes -ge 6) { Pass 'enforcer: Java 25, dependency convergence and banned test libraries passed in all 3 modules' }
    else { Fail "enforcer: rules missing from the build: $(if (@($missingRules).Count) { $missingRules -join ' ' } else { 'check the enforcer configuration in pom.xml' })" }

    # 4. What ships: no test library on a runtime classpath, one commons-lang3 version
    $summary = @(); $problems = @(); $lang3 = @()
    foreach ($module in @('stock-core', 'stock-report')) {
        $list = Join-Path $module 'target/runtime-deps.txt'
        if (-not (Test-Path $list)) { $problems += "$module (not listed: the build stopped first)"; continue }
        $entries = @(Get-Content $list | Where-Object { $_ -match '^ +([^: ]+):([^: ]+):[^: ]+:([^: ]+):[a-z]+' } |
            ForEach-Object { if ($_ -match '^ +([^: ]+):([^: ]+):[^: ]+:([^: ]+):[a-z]+') { [pscustomobject]@{ Group = $Matches[1]; Name = $Matches[2]; Version = $Matches[3] } } })
        $deps = if ($entries.Count) { ($entries | ForEach-Object { "$($_.Name) $($_.Version)" }) -join ', ' } else { 'no libraries' }
        $summary += "$module [$deps]"
        if ($entries | Where-Object { $_.Group -match '^(org\.junit|org\.assertj)' }) { $problems += "$module (test library)" }
        $lang3 += @($entries | Where-Object { $_.Group -eq 'org.apache.commons' -and $_.Name -eq 'commons-lang3' } | ForEach-Object { $_.Version })
    }
    $lang3 = @($lang3 | Sort-Object -Unique)
    if ($problems.Count -eq 0 -and $lang3.Count -eq 1) { Pass "runtime classpaths: $($summary -join ', '); no test libraries, one commons-lang3 ($($lang3[0]))" }
    else { Fail "runtime classpaths: $(if ($problems.Count) { $problems -join ' ' } else { "more than one commons-lang3 version ($($lang3 -join ' '))" })" }

    # 5. The stress test ran, and passed 20 runs in a row
    $stress = Get-ChildItem -Path stock-core/target/surefire-reports -Filter 'TEST-*StockCounterStress*.xml' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($stress) {
        Pass "the stress test ran: $($stress.BaseName -replace '^TEST-', '')"
        $suite = Suite $stress.FullName
        $total = [int]$suite.tests
        $bad = [int]$suite.failures + [int]$suite.errors + [int]$suite.skipped
        $good = $total - $bad
        if ($total -ge $runs -and $bad -eq 0) { Pass "stress test: $good of $runs runs in a row passed (200 customers on virtual threads, 100 units, 0 oversold)" }
        else {
            $failure = ([xml](Get-Content -Raw $stress.FullName)).SelectSingleNode('//failure')
            $message = if ($failure) { ($failure.GetAttribute('message') -replace '\s+', ' ').Trim() } else { '' }
            Fail "stress test: $good of $runs runs passed$(if ($message) { ", first failure: $message" })"
        }
    }
    else {
        Fail 'the stress test did not run: no Surefire report for StockCounterStress in stock-core/target/surefire-reports'
        Fail "stress test: 0 of $runs runs passed"
    }

    # 6. The unit tests
    $total = 0; $broken = 0; $classes = 0
    $reports = foreach ($module in @('stock-core', 'stock-report')) {
        Get-ChildItem -Path (Join-Path $module 'target/surefire-reports') -Filter 'TEST-*.xml' -ErrorAction SilentlyContinue
    }
    foreach ($report in @($reports)) {
        if ($report.Name -like '*StockCounterStress*') { continue }
        $suite = Suite $report.FullName
        $total += [int]$suite.tests
        $broken += [int]$suite.failures + [int]$suite.errors
        $classes++
    }
    $noun = if ($classes -eq 1) { 'test class' } else { 'test classes' }
    if ($total -ge 6 -and $broken -eq 0) { Pass "$total unit tests passed in $classes $noun" }
    else { Fail "unit tests: $total ran in $classes $noun, $broken failed (6 or more passing needed)" }
}
finally {
    Pop-Location
    Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
}

if ($script:failed -eq 0) { Write-Output 'PASS'; exit 0 }
Write-Output 'FAIL'
exit 1
