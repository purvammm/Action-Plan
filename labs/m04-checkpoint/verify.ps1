#!/usr/bin/env pwsh
# Checks the M4 checkpoint practical "Two endpoints from an OpenAPI spec" (PowerShell 7).
#
#   ./verify.ps1            checks starter/, where you work
#   ./verify.ps1 solution   checks the model solution
#
# The same checks and output lines as verify.sh. The practical needs JDK 25 and nothing else:
# no database, no containers, so the script never calls Docker.
param([string]$Which = 'starter')

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if ($Which -notin @('starter', 'solution')) {
    Write-Error 'usage: ./verify.ps1 [starter|solution]'
    exit 2
}
$project = Join-Path $PSScriptRoot $Which
$script:failures = 0
function Pass([string]$message) { Write-Output "[PASS] $message" }
function Fail([string]$message) { Write-Output "[FAIL] $message"; $script:failures++ }
$work = Join-Path ([System.IO.Path]::GetTempPath()) ("verify-cp-m04-" + [System.Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $work | Out-Null
$log = Join-Path $work 'build.log'
$reports = Join-Path $project 'target/surefire-reports'

try {
    # 1. The JDK that ./mvnw will use
    $java = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin/java' } else { 'java' }
    $javaVersion = ''
    try {
        $versionLine = (& $java -version 2>&1 | ForEach-Object { "$_" } | Select-String 'version "([^"]*)"' | Select-Object -First 1)
        if ($versionLine) { $javaVersion = $versionLine.Matches[0].Groups[1].Value }
    }
    catch { $javaVersion = '' }
    if ($javaVersion -match '^25(\.|$)') { Pass "Java 25 ($javaVersion)" }
    else { Fail "Java 25 is needed, found: $(if ($javaVersion) { $javaVersion } else { 'no java on PATH or JAVA_HOME' })" }

    # 2. The specification and the acceptance tests are fixed: you implement them, you do not edit them.
    # SHA-256 of each file with line endings normalised to LF, so a Windows checkout gives the same hash.
    $given = [ordered]@{
        'openapi.yaml'                                             = 'e9e5269e03b87db06d135d82bebdf10a22d3bb6ebfe4094f671976be7ae261e4'
        'src/test/java/in/rasoirush/order/AcceptanceTest.java'      = 'b4c3b71ca89046283dbf0603d7eaca08b43dbaf45e6150b95ffb57df8c188067'
        'src/test/java/in/rasoirush/order/ListDeliverySlotsTest.java' = '976beb3535b61b5721920b74e3f5fd11fb3d39722efccf0cbc8e245021d8d1af'
        'src/test/java/in/rasoirush/order/ReserveDeliverySlotTest.java' = '95894f663f3160073fe76e65e92d3e83d9147013ba1f2ff348780487664b4c85'
        'src/test/java/in/rasoirush/order/ProblemDetailsTest.java'   = '6d7a161b7835b6c72830d920fbef44f5a49bdbe0020a6bcd97b15f402b28e0ad'
    }
    $changed = [System.Collections.Generic.List[string]]::new()
    $sha = [System.Security.Cryptography.SHA256]::Create()
    foreach ($file in $given.Keys) {
        $path = Join-Path $project $file
        if (-not (Test-Path $path)) { $changed.Add("$file (missing)"); continue }
        $bytes = [System.IO.File]::ReadAllBytes($path)
        $lf = [System.Collections.Generic.List[byte]]::new($bytes.Length)
        foreach ($b in $bytes) { if ($b -ne 13) { $lf.Add($b) } }
        $hash = -join ($sha.ComputeHash($lf.ToArray()) | ForEach-Object { $_.ToString('x2') })
        if ($hash -ne $given[$file]) { $changed.Add($file) }
    }
    if ($changed.Count -eq 0) { Pass "openapi.yaml and the $($given.Count - 1) acceptance test files are as given" }
    else { Fail "changed: $($changed -join ' '); the specification and the acceptance tests are fixed (restore them with git checkout)" }

    # 3. Build and run the acceptance tests. Failed tests do not stop the build; the reports decide.
    $mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    Push-Location $project
    try {
        & $mvnw -B -q clean verify '-Dmaven.test.failure.ignore=true' *> $log
        $buildStatus = $LASTEXITCODE
    }
    finally { Pop-Location }
    $secs = [int][Math]::Floor($watch.Elapsed.TotalSeconds)
    if ($buildStatus -eq 0) { Pass "./mvnw verify: BUILD SUCCESS in $secs s" }
    else {
        Fail "./mvnw verify: BUILD FAILURE after $secs s; the first compiler errors:"
        Get-Content -Path $log | Where-Object { $_ -match '^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]' } | Select-Object -First 3 |
            ForEach-Object {
                $text = '        ' + ($_ -replace '^\[ERROR\] .*?[\\/](src[\\/])', '$1')
                if ($text.Length -gt 208) { $text.Substring(0, 208) } else { $text }
            }
    }

    function CheckClass([string]$class, [string]$label) {
        $file = Join-Path $reports "TEST-in.rasoirush.order.$class.xml"
        $tests = 0; $bad = 0; $first = ''
        if (Test-Path $file) {
            $xml = [xml](Get-Content -Raw -Path $file)
            $suite = $xml.testsuite
            $tests = [int]$suite.GetAttribute('tests')
            $bad = [int]$suite.GetAttribute('failures') + [int]$suite.GetAttribute('errors') + [int]$suite.GetAttribute('skipped')
            foreach ($case in $suite.SelectNodes('testcase')) {
                $problem = $case.SelectSingleNode('failure|error')
                if ($problem) {
                    $message = ($problem.GetAttribute('message') -replace '\s+', ' ').Trim()
                    $first = "$($case.GetAttribute('name')): $message"
                    if ($first.Length -gt 180) { $first = $first.Substring(0, 180) }
                    break
                }
            }
        }
        if ($tests -gt 0 -and $bad -eq 0) { Pass "${label}: $tests of $tests acceptance tests pass" }
        else {
            Fail "${label}: $($tests - $bad) of $tests acceptance tests pass; first failure:"
            Write-Output "        $first"
        }
    }
    CheckClass 'ListDeliverySlotsTest' 'listDeliverySlots, GET /stores/{storeCode}/delivery-slots'
    CheckClass 'ReserveDeliverySlotTest' 'reserveDeliverySlot, POST /stores/{storeCode}/slot-reservations'
    CheckClass 'ProblemDetailsTest' 'every problem detail (problem+json, instance, no internals)'
}
finally {
    Remove-Item -Recurse -Force -Path $work -ErrorAction SilentlyContinue
}

if ($script:failures -eq 0) { Write-Output 'PASS'; exit 0 }
Write-Output 'FAIL'
exit 1
