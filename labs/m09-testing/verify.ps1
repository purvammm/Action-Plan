#!/usr/bin/env pwsh
# verify.ps1 for lab-m09-testing: A test suite for order-service (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your work)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. PostgreSQL 19: by default this script starts
# compose.yaml with Docker and removes it again with "docker compose down -v". With
# RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on localhost:RR_PG_PORT (default 5432)
# with a database "orders". It runs the whole build once, PIT included, and reports the tests per
# kind, the build time (limit 240 s) and the mutation score of order-domain (70% or more).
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

function Attr([string]$attribute, [string]$file) {
    [int](([xml](Get-Content -Raw -Path $file)).testsuite.GetAttribute($attribute))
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
    $entries | Select-Object -Unique | Select-Object -First 3 | ForEach-Object {
        $text = if ($_.Length -gt 200) { $_.Substring(0, 200) } else { $_ }
        "        $text"
    }
}
function SumOf([object[]]$items, [string]$property) {
    $sum = 0
    foreach ($item in $items) { $sum += [int]$item.$property }
    return $sum
}
# KindOf MODULE SOURCE-TEXT FILE-NAME: one kind per test class (see verify.sh).
function KindOf([string]$module, [string]$text, [string]$name) {
    if ($module -eq 'order-domain') { return 'unit' }
    if ($module -eq 'inventory-provider') { if ($text.Contains('@Provider(')) { return 'contract' } else { return 'other' } }
    if ($text.Contains('@PactTestFor')) { return 'contract' }
    if ($text.Contains('@EnableWireMock')) { return 'wiremock' }
    if ($text.Contains('ContainersConfig') -and $name.EndsWith('IT.java')) { return 'testcontainers' }
    if ($text -match '@(WebMvcTest|JsonTest|RestClientTest|DataJpaTest)') { return 'slice' }
    return 'other'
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

    # 2. The whole build, timed: Surefire, Failsafe and PIT. Failed tests and a low mutation score do
    #    not stop it here, so that every module reports; this script applies the limits itself.
    $mvnw = if ($IsWindows) { Join-Path $project 'mvnw.cmd' } else { Join-Path $project 'mvnw' }
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    Push-Location $project
    try {
        & $mvnw -B -q clean verify '-Dmaven.test.failure.ignore=true' '-Dpit.threshold=0' *> $log
        $buildStatus = $LASTEXITCODE
    }
    finally {
        Pop-Location
    }
    $seconds = [int][Math]::Floor($watch.Elapsed.TotalSeconds)

    # 3. Every test class gets one kind; the numbers come from its Surefire or Failsafe report.
    $rows = [System.Collections.Generic.List[object]]::new()
    foreach ($module in @('order-domain', 'order-service', 'inventory-provider')) {
        $sources = Join-Path $project "$module/src/test/java"
        if (-not (Test-Path $sources)) { continue }
        foreach ($source in Get-ChildItem -Path $sources -Recurse -Filter '*.java' | Sort-Object FullName) {
            $text = Get-Content -Raw -Path $source.FullName
            if ($text -notmatch '@(Test|ParameterizedTest|TestTemplate)([^A-Za-z]|$)') { continue }
            $fqn = [System.IO.Path]::GetRelativePath($sources, $source.FullName).Replace('\', '/').Replace('.java', '').Replace('/', '.')
            $report = $null
            foreach ($dir in @('surefire-reports', 'failsafe-reports')) {
                $candidate = Join-Path $project "$module/target/$dir/TEST-$fqn.xml"
                if (Test-Path $candidate) { $report = $candidate }
            }
            $row = [ordered]@{ kind = (KindOf $module $text $source.Name); name = $source.BaseName; tests = 0; bad = 0; missing = ($null -eq $report); text = $text }
            if ($report) {
                $row.tests = Attr 'tests' $report
                $row.bad = (Attr 'failures' $report) + (Attr 'errors' $report)
            }
            $rows.Add([pscustomobject]$row)
        }
    }
    $all = SumOf @($rows) 'tests'
    $allBad = SumOf @($rows) 'bad'
    if ($buildStatus -ne 0) {
        Fail "build: ./mvnw verify failed after $seconds s; first problems:"
        FirstProblems
    }
    elseif ($allBad -gt 0) {
        Fail "build: $allBad of $all tests fail ($seconds s); first problems:"
        FirstProblems
    }
    elseif ($seconds -ge 240) {
        Fail "build: $all tests pass, but clean verify with PIT took $seconds s (limit 240 s)"
    }
    else {
        Pass "build: $all tests in 3 modules pass; clean verify with PIT took $seconds s (limit 240 s)"
    }

    function KindLine([string]$kind, [string]$label, [int]$min, [string]$what, [string]$hint) {
        $mine = @($rows | Where-Object { $_.kind -eq $kind })
        $n = SumOf @($mine | Where-Object { -not $_.missing }) 'tests'
        $bad = SumOf $mine 'bad'
        $classes = ($mine | ForEach-Object { $_.name }) -join ', '
        $missing = ($mine | Where-Object { $_.missing } | ForEach-Object { $_.name }) -join ', '
        $suffix = if ($hint) { " ($hint)" } else { '' }
        if ($missing) { Fail "${label}: $missing never ran$suffix" }
        elseif ($n -ge $min -and $bad -eq 0) { Pass "${label}: $n tests pass (${what}: $classes)" }
        elseif ($n -eq 0) { Fail "${label}: no tests (want $min or more$(if ($hint) { "; $hint" }))" }
        else { Fail "${label}: $n tests, $bad failing (want $min or more, all passing$(if ($hint) { "; $hint" })): $classes" }
    }
    KindLine 'unit' 'unit' 15 'order-domain, JUnit 6, AssertJ, Mockito' 'step 2'
    KindLine 'slice' 'slice' 7 '@WebMvcTest, @JsonTest, @RestClientTest' 'step 3'
    $failsafe = 'step 4'
    if (-not (Test-Path (Join-Path $project 'order-service/target/failsafe-reports'))) {
        $failsafe = 'no *IT class ran: is maven-failsafe-plugin declared in order-service/pom.xml? (step 4)'
    }
    KindLine 'testcontainers' 'Testcontainers' 3 'PostgreSQL 19 under Failsafe' $failsafe
    $late = @($rows | Where-Object { $_.kind -eq 'wiremock' -and $_.text.Contains('REFUND_DUE') }).Count -gt 0
    if (-not $late) {
        Fail 'WireMock: no test expects REFUND_DUE after a late PaySetu callback yet (step 5)'
    }
    else {
        KindLine 'wiremock' 'WireMock' 5 'PaySetu and inventory-service stubbed, signed callbacks, a late one included' $failsafe
    }

    # 4. The contract: what order-service recorded, and what inventory-provider verified.
    $pact = Join-Path $project 'target/pacts/order-service-inventory-service.json'
    $interactions = 0
    if (Test-Path $pact) { $interactions = [regex]::Matches((Get-Content -Raw -Path $pact), '"description"').Count }
    $contract = @($rows | Where-Object { $_.kind -eq 'contract' })
    $consumerBad = SumOf @($contract | Where-Object { $_.name -notmatch 'Verification' }) 'bad'
    $verified = 0
    foreach ($row in $contract | Where-Object { $_.name -match 'Verification' -and -not $_.missing }) { $verified += $row.tests - $row.bad }
    if ($interactions -ge 3 -and $consumerBad -eq 0 -and $verified -eq $interactions) {
        Pass "contract: order-service recorded $interactions interactions in target/pacts/order-service-inventory-service.json; inventory-provider verified $verified of $interactions"
    }
    else {
        Fail "contract: $interactions interactions recorded (want 3 or more), $consumerBad consumer tests failing; inventory-provider verified $verified of $interactions (step 6)"
    }

    # 5. PIT on order-domain: the score, and the threshold that fails the build below 70%.
    $mutations = Join-Path $project 'order-domain/target/pit-reports/mutations.xml'
    $pom = Get-Content -Raw -Path (Join-Path $project 'order-domain/pom.xml')
    $threshold = [regex]::Match($pom, '<mutationThreshold>([^<]*)</mutationThreshold>').Groups[1].Value
    if ($threshold -eq '${pit.threshold}') { $threshold = [regex]::Match($pom, '<pit\.threshold>([0-9]*)</pit\.threshold>').Groups[1].Value }
    if ($threshold -notmatch '^[0-9]+$') { $threshold = '0' }
    $threshold = [int]$threshold
    if (-not (Test-Path $mutations)) {
        Fail 'PIT on order-domain: no report in order-domain/target/pit-reports (did order-domain compile?)'
    }
    else {
        $xml = Get-Content -Raw -Path $mutations
        $total = [regex]::Matches($xml, '<mutation ').Count
        $killed = [regex]::Matches($xml, "detected='true'").Count
        $score = if ($total -gt 0) { [int][Math]::Floor(($killed * 100 + [Math]::Floor($total / 2)) / $total) } else { 0 }
        $survivors = (@($xml -split "`n" | Where-Object { $_ -match "status='(SURVIVED|NO_COVERAGE)'" } | Select-Object -First 3 | ForEach-Object {
                    $m = [regex]::Match($_, '<sourceFile>([^<]+)<.*<lineNumber>([0-9]+)<.*<description>([^<]+)<')
                    ("$($m.Groups[1].Value):$($m.Groups[2].Value) $($m.Groups[3].Value)" -replace ' for in/[^ ]*$', '')
                })) -join '; '
        if ($threshold -lt 70) {
            Fail "PIT on order-domain: $killed of $total mutants killed ($score%), but order-domain/pom.xml does not fail the build below 70% (mutationThreshold $threshold)"
        }
        elseif ($score -ge 70) {
            Pass "PIT on order-domain: $killed of $total mutants killed ($score%); the build fails below $threshold%"
        }
        else {
            Fail "PIT on order-domain: $killed of $total mutants killed ($score%, want 70% or more; step 2); first survivors: $survivors"
        }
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
