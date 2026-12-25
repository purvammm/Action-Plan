#!/usr/bin/env pwsh
# Checks the lab "Spring without Boot" (labs/m02-spring-without-boot) with PowerShell 7.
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
$minTests = 14
$testClasses = @('OrderEventsTest', 'ProfilesTest', 'ProxyTest', 'SelfInvocationTest', 'TimingAspectTest')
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
    $line = $lines | Where-Object { $_ -match '^\[ERROR\] Failed to execute goal' } | Select-Object -First 1
    if ($line) { return Cut ($line -replace '^\[ERROR\] ', '') }
    'see target/verify-build.log'
}
function FirstProblem([string] $Log) {
    $lines = @(Get-Content $Log)
    $line = $lines | Where-Object { $_ -match 'Exception|Error' } | Select-Object -First 1
    if ($line) { $line = ($line -replace '^Exception in thread "main" ', '') -replace ' defined in file \[[^\]]*\]', '' }
    elseif ($lines.Count) { $line = $lines[0] }
    else { $line = '' }
    Cut $line 110
}

$work = Join-Path ([IO.Path]::GetTempPath()) ("rr-verify-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
Push-Location $project
try {
    $mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
    $java = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin' 'java' } else { 'java' }
    $separator = [IO.Path]::PathSeparator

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

    # 3. The tests that prove which calls pass through a proxy
    $total = 0; $broken = 0; $skipped = 0; $seen = @()
    foreach ($report in Get-ChildItem -Path target/surefire-reports -Filter 'TEST-*.xml' -ErrorAction SilentlyContinue) {
        $suite = ([xml](Get-Content -Raw $report.FullName)).testsuite
        $total += [int]$suite.tests
        $broken += [int]$suite.failures + [int]$suite.errors
        $skipped += [int]$suite.skipped
        $seen += ($suite.name -split '\.')[-1]
    }
    $passed = $total - $broken - $skipped
    $missing = @($testClasses | Where-Object { $seen -notcontains $_ })
    if ($passed -ge $minTests -and $broken -eq 0 -and $missing.Count -eq 0) { Pass "$passed tests passed in the 5 test classes, 0 failed ($minTests or more needed)" }
    else { Fail "$passed tests passed, $broken failed$(if ($missing.Count) { ", classes that did not run: $($missing -join ' ')" }) ($minTests or more passing and none failing needed)" }

    # 4. Spring Framework only: no Spring Boot jar on the runtime classpath
    $classpath = @()
    if (Test-Path target/classpath.txt) { $classpath = @((Get-Content -Raw target/classpath.txt).Trim() -split [regex]::Escape($separator) | ForEach-Object { Split-Path $_ -Leaf }) }
    $springOk = @('spring-context-7.1.1.jar', 'spring-aop-7.1.1.jar', 'aspectjweaver-1.9.27.jar' | Where-Object { $classpath -notcontains $_ }).Count -eq 0
    $boot = @($classpath | Where-Object { $_ -like 'spring-boot*' }).Count
    if ($springOk -and $boot -eq 0) { Pass 'Spring Framework only: spring-context 7.1.1, spring-aop 7.1.1 and aspectjweaver 1.9.27 on the runtime classpath, 0 Spring Boot jars' }
    else { Fail 'runtime classpath (target/classpath.txt) needs spring-context 7.1.1, spring-aop 7.1.1 and aspectjweaver 1.9.27 and no Spring Boot jar' }

    # 5. The application, started by hand with each profile
    function RunApp([string] $Log, [string[]] $Options) {
        if ((Test-Path target/classes) -and (Test-Path target/classpath.txt)) {
            $cp = 'target/classes' + $separator + (Get-Content -Raw target/classpath.txt).Trim()
            & $java @Options -cp $cp in.rasoirush.checkout.CheckoutApp *> $Log
            return $LASTEXITCODE -eq 0
        }
        Set-Content -Path $Log -Value 'not run: the build did not package (no target/classpath.txt)'
        $false
    }

    $devLog = Join-Path $work 'dev.txt'
    $devOk = RunApp $devLog @('-Dspring.profiles.active=dev')
    $dev = @(Get-Content $devLog)
    $orderProxy = @($dev | Where-Object { $_ -match '^orderService +OrderService\$\$SpringCGLIB\$\$\d+ +CGLIB proxy +target OrderService$' }).Count
    $payProxy = @($dev | Where-Object { $_ -match '^paySetuClient +\$Proxy\d+ +JDK proxy +target FakePaySetuClient$' }).Count
    $importer = @($dev | Where-Object { $_ -match '^orderImporter +OrderImporter +not a proxy' }).Count
    if ($devOk -and $orderProxy -eq 1 -and $payProxy -eq 1 -and $importer -eq 1) {
        Pass 'app with dev: OrderService is a CGLIB proxy, PaySetuClient a JDK proxy around FakePaySetuClient, OrderImporter no proxy'
    }
    else { Fail "app with dev: $(if ($devOk) { 'unexpected proxies, see the first lines of the CheckoutApp output' } else { FirstProblem $devLog })" }
    $placedLine = $dev | Where-Object { $_ -match '^ +OrderService\.place +(\d+) calls' } | Select-Object -First 1
    $placed = if ($placedLine -and $placedLine -match '^ +OrderService\.place +(\d+) calls') { [int]$Matches[1] } else { 0 }
    $sms = @($dev | Where-Object { $_ -match '^ +to [A-Za-z]+ +RR-' }).Count
    if ($devOk -and $placed -eq 5 -and $sms -eq 5) { Pass 'app with dev: the aspect timed 5 of 5 place() calls (1 direct, 3 imported, 1 repeat) and the listener sent 5 SMS' }
    else { Fail "app with dev: the aspect timed $placed of 5 place() calls and the listener sent $sms of 5 SMS" }

    $perfLog = Join-Path $work 'perf.txt'
    $perfOk = RunApp $perfLog @('-Dspring.profiles.active=perf', '-Drasoi.paysetu.stub-delay-ms=200')
    $perfLine = Get-Content $perfLog | Where-Object { $_ -match '^ +DelayedPaySetuClient\.collect +(\d+) calls, \d+ failed, (\d+) ms in total' } | Select-Object -First 1
    $perfCalls = 0; $perfMs = 0
    if ($perfLine -and $perfLine -match '^ +DelayedPaySetuClient\.collect +(\d+) calls, \d+ failed, (\d+) ms in total') { $perfCalls = [int]$Matches[1]; $perfMs = [int]$Matches[2] }
    if ($perfOk -and $perfCalls -eq 5 -and $perfMs -ge 1000) { Pass "app with perf: DelayedPaySetuClient answered 5 calls in $perfMs ms (stub delay 200 ms from -Drasoi.paysetu.stub-delay-ms)" }
    else { Fail "app with perf: $(if ($perfOk) { "expected 5 DelayedPaySetuClient calls taking 1000 ms or more, got $perfCalls in $perfMs ms" } else { FirstProblem $perfLog })" }

    $noneLog = Join-Path $work 'none.txt'
    $noneOk = RunApp $noneLog @()
    $refused = @(Get-Content $noneLog | Where-Object { $_.Contains("No qualifying bean of type 'in.rasoirush.checkout.payment.PaySetuClient' available") }).Count
    if (-not $noneOk -and $refused -ge 1) { Pass 'app without a profile: start-up fails with no PaySetuClient bean, so no fake can reach production' }
    else { Fail "app without a profile: expected start-up to fail with no PaySetuClient bean ($(FirstProblem $noneLog))" }
}
finally {
    Pop-Location
    Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
}

if ($script:failed -eq 0) { Write-Output 'PASS'; exit 0 }
Write-Output 'FAIL'
exit 1
