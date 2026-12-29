#!/usr/bin/env pwsh
# verify.ps1 for lab-m04-catalogue-api: the catalogue API, its contract and its tests (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your work)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. PostgreSQL 19: by default this script starts
# compose.yaml with Docker and removes it again with "docker compose down -v". With
# RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on localhost:RR_PG_PORT (default 5432)
# with a database "catalogue". The contract checks run Spectral 6.17.1 and oasdiff 1.46.0 with npx
# (Node.js 18 or later), or their Docker images when npx is missing. Settings from .env are read.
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

$work = Join-Path ([System.IO.Path]::GetTempPath()) ("verify-m04-" + [System.Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $work | Out-Null
$compose = @('compose', '-f', (Join-Path $here 'compose.yaml'), '--profile', 'db')
$useDocker = $false
$log = Join-Path $work 'build.log'
$reports = Join-Path $project 'target/surefire-reports'

function Suites {
    if (-not (Test-Path $reports)) { return @() }
    # Ordinal order, as verify.sh sorts with LC_COLLATE=C.
    $files = [System.Collections.Generic.List[System.IO.FileInfo]]::new()
    foreach ($f in Get-ChildItem -Path $reports -Filter 'TEST-*.xml') { $files.Add($f) }
    $files.Sort([System.Comparison[System.IO.FileInfo]] { param($a, $b) [string]::CompareOrdinal($a.Name, $b.Name) })
    foreach ($file in $files) {
        $suite = ([xml](Get-Content -Raw -Path $file.FullName)).testsuite
        [pscustomobject]@{
            Name     = ($file.BaseName -replace '^TEST-', '') -replace '^.*\.', ''
            Tests    = [int]$suite.GetAttribute('tests')
            Failures = [int]$suite.GetAttribute('failures')
            Errors   = [int]$suite.GetAttribute('errors')
            Skipped  = [int]$suite.GetAttribute('skipped')
        }
    }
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

function Operations([string]$relative) {
    $path = Join-Path $project $relative
    if (-not (Test-Path $path)) { return 0 }
    return @(Select-String -Path $path -Pattern '"operationId"').Count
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
    $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:$pgPort/catalogue"
    $env:SPRING_DATASOURCE_USERNAME = $pgUser
    $env:SPRING_DATASOURCE_PASSWORD = $pgPassword

    # 2. Build and test. Failed tests do not stop the build, so every test runs; the reports decide.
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
    $suites = @(Suites)
    $tests = ($suites | Measure-Object -Property Tests -Sum).Sum
    if ($null -eq $tests) { $tests = 0 }
    $failed = (($suites | Measure-Object -Property Failures -Sum).Sum) + (($suites | Measure-Object -Property Errors -Sum).Sum)
    if ($null -eq $failed) { $failed = 0 }
    $skipped = ($suites | Measure-Object -Property Skipped -Sum).Sum
    if ($null -eq $skipped) { $skipped = 0 }
    $passed = $tests - $failed - $skipped
    if ($buildStatus -eq 0 -and $failed -eq 0 -and $tests -ge 30) {
        Pass "./mvnw verify: $tests tests, 0 failed ($seconds s); 30 or more needed"
    }
    elseif ($buildStatus -eq 0 -and $failed -eq 0) {
        Fail "./mvnw verify: only $tests tests passed ($seconds s); the lab needs 30 or more"
    }
    else {
        $failing = ($suites | Where-Object { $_.Failures + $_.Errors -gt 0 } |
                ForEach-Object { "$($_.Name) $($_.Failures + $_.Errors) of $($_.Tests)" }) -join ', '
        Fail "./mvnw verify: $passed of $tests tests passed ($seconds s); failing: $failing; first problems:"
        FirstProblems
    }

    # 3. The two contracts, written by OpenApiDocumentsTest from springdoc's /v3/api-docs/v1 and /v2.
    $v1 = 'target/openapi/catalogue-v1.json'
    $v2 = 'target/openapi/catalogue-v2.json'
    $documentsOk = $false
    if ((Test-Path (Join-Path $project $v1)) -and (Test-Path (Join-Path $project $v2))) {
        $openapi = ''
        $match = Select-String -Path (Join-Path $project $v1) -Pattern '^\s*"openapi"\s*:\s*"([^"]*)"' | Select-Object -First 1
        if ($match) { $openapi = $match.Matches[0].Groups[1].Value }
        Pass "OpenAPI: springdoc wrote $v1 ($(Operations $v1) operations) and $v2 ($(Operations $v2) operations), OpenAPI $(if ($openapi) { $openapi } else { '?' })"
        $documentsOk = $true
    }
    else {
        Fail "OpenAPI: $v1 and $v2 were not written (OpenApiDocumentsTest did not pass)"
    }

    # Spectral and oasdiff: npx (Node.js), or the pinned Docker images.
    $tools = ''
    if (Get-Command npx -ErrorAction SilentlyContinue) { $tools = 'npx' }
    elseif (Get-Command docker -ErrorAction SilentlyContinue) { $tools = 'docker' }
    function Spectral([string[]]$arguments) {
        Push-Location $project
        try {
            if ($tools -eq 'npx') { & npx --yes '@stoplight/spectral-cli@6.17.1' @arguments 2> (Join-Path $work 'tool.err') }
            else { & docker run --rm -v "${project}:/tmp/project" -w /tmp/project 'stoplight/spectral:6.17.1' @arguments 2> (Join-Path $work 'tool.err') }
        }
        finally { Pop-Location }
    }
    function Oasdiff([string[]]$arguments) {
        Push-Location $project
        try {
            if ($tools -eq 'npx') { & npx --yes '@oasdiff/oasdiff@1.46.0' @arguments 2> (Join-Path $work 'tool.err') }
            else { & docker run --rm -v "${project}:/tmp/project" -w /tmp/project 'tufin/oasdiff:v1.46.0' @arguments 2> (Join-Path $work 'tool.err') }
        }
        finally { Pop-Location }
    }

    if (-not $documentsOk) {
        Fail 'Spectral: nothing to lint'
        Fail 'oasdiff: nothing to compare'
    }
    elseif (-not $tools) {
        Fail 'Spectral and oasdiff need Node.js 18 or later (npx) or Docker; install one and run again'
    }
    else {
        # 4. Lint both documents with the house ruleset; any warning fails, as in CI.
        $summary = [System.Collections.Generic.List[string]]::new()
        $firstProblems = [System.Collections.Generic.List[string]]::new()
        $lintFailed = $false
        foreach ($doc in @($v1, $v2)) {
            $output = @(Spectral @('lint', $doc, '--ruleset', '.spectral.yaml', '--fail-severity=warn'))
            $status = $LASTEXITCODE
            $name = Split-Path -Leaf $doc
            if ($status -eq 0) {
                $summary.Add("$name 0 problems")
            }
            else {
                $lintFailed = $true
                $line = $output | Where-Object { $_ -match '✖ [0-9]+ problems? \(([0-9]+ errors?), ([0-9]+ warnings?),' } | Select-Object -First 1
                if ($line) { $summary.Add("$name $($Matches[1]) and $($Matches[2])") } else { $summary.Add("$name failed (exit $status)") }
                $output | Where-Object { $_ -match '^ +[0-9]+:[0-9]+ +(error|warning)' } | Select-Object -First 3 |
                    ForEach-Object { $firstProblems.Add('        ' + $_.TrimStart()) }
            }
        }
        if (-not $lintFailed) {
            Pass "Spectral 6.17.1 ($tools): $($summary -join ', ') (house ruleset .spectral.yaml, warnings fail)"
        }
        else {
            Fail "Spectral 6.17.1 ($tools): $($summary -join ', '); first problems:"
            $firstProblems | Select-Object -Unique | ForEach-Object { $_ }
        }

        # 5. The v1 to v2 change must be additive: no breaking change at error level.
        $breaking = @(Oasdiff @('breaking', $v1, $v2, '--fail-on', 'ERR'))
        $breakingStatus = $LASTEXITCODE
        $changelog = @(Oasdiff @('changelog', $v1, $v2))
        $total = 0; $errors = 0
        $head = $changelog | Where-Object { $_ -match '^([0-9]+) changes: ([0-9]+) error' } | Select-Object -First 1
        if ($head) { $total = [int]$Matches[1]; $errors = [int]$Matches[2] }
        $added = @($changelog | Where-Object { $_ -match 'added the optional property|added the new|added the path|added the endpoint' }).Count
        $noun = if ($total -eq 1) { 'change' } else { 'changes' }
        if ($breakingStatus -eq 0 -and $added -gt 0) {
            Pass "oasdiff 1.46.0 ($tools): v1 to v2 is additive: 0 breaking changes, $total $noun in all, $added of them additions"
        }
        elseif ($breakingStatus -eq 0) {
            Fail "oasdiff 1.46.0 ($tools): v2 adds nothing to v1 yet ($total $noun in all): the two documents describe the same API"
        }
        else {
            Fail "oasdiff 1.46.0 ($tools): v1 to v2 has $errors breaking change(s):"
            $shown = 0
            for ($i = 0; $i -lt $breaking.Count -and $shown -lt 6; $i++) {
                if ($breaking[$i] -match '^error') {
                    foreach ($j in $i..([Math]::Min($i + 2, $breaking.Count - 1))) {
                        if ($shown -lt 6 -and $breaking[$j].Trim()) { '        ' + $breaking[$j].Trim(); $shown++ }
                    }
                }
            }
        }
    }
}
finally {
    if ($useDocker) { & docker @compose down -v *> $null }
    Remove-Item -Recurse -Force -Path $work -ErrorAction SilentlyContinue
}

if ($script:failures -eq 0) {
    Write-Output 'PASS'
    exit 0
}
Write-Output 'FAIL'
exit 1
