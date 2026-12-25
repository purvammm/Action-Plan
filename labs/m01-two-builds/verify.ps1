#!/usr/bin/env pwsh
# Checks the lab "One build, two tools" (labs/m01-two-builds) with PowerShell 7.
#
#   pwsh ./verify.ps1            checks starter/, where you work
#   pwsh ./verify.ps1 solution   checks the reference solution
#
# Both builds run in a fresh copy of the project with no target/, build/ or
# .gradle/ folders, as after a clean clone. Prints the same [PASS] or [FAIL]
# lines as verify.sh and ends with PASS or FAIL. This lab needs no containers,
# so the script never calls Docker.
param([ValidateSet('starter', 'solution')][string] $Which = 'starter')
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$project = Join-Path $PSScriptRoot $Which
$jars = 'com.fasterxml.jackson.core:jackson-annotations:2.21 tools.jackson.core:jackson-core:3.1.9 tools.jackson.core:jackson-databind:3.1.9'
$testLibraries = 'junit|assertj|byte-buddy|opentest4j|apiguardian'
$script:failed = 0
function Pass([string] $Message) { Write-Output "[PASS] $Message" }
function Fail([string] $Message) { Write-Output "[FAIL] $Message"; $script:failed++ }
function Cut([string] $Text, [int] $Max = 120) { if ($Text.Length -gt $Max) { $Text.Substring(0, $Max) } else { $Text } }
function BuildReason([string] $Log) {
    $lines = Get-Content $Log
    $line = $lines | Where-Object { $_ -match "^\[ERROR\] .*'dependencies\.dependency\.version' .* is missing" } | Select-Object -First 1
    if ($line) { return Cut (($line -replace '^\[ERROR\] *', '') -replace ' @ line.*', '') }
    $line = $lines | Where-Object { $_ -match '^\[ERROR\] .*\.java:\[\d+,\d+\]' } | Select-Object -First 1
    if ($line) { return Cut ('compilation error: ' + ($line -replace '^\[ERROR\] .*[\\/]([^\\/]+\.java)', '$1')) }
    $line = $lines | Where-Object { $_ -match '^\[ERROR\] Tests run: \d+, Failures: \d+, Errors: \d+, Skipped: \d+$' } | Select-Object -Last 1
    if ($line) { return "test failures ($($line -replace '^\[ERROR\] ', ''))" }
    $line = $lines | Where-Object { $_ -match '^\[ERROR\] (Rule \d+:|Failed to execute goal)' } | Select-Object -First 1
    if ($line) { return Cut ($line -replace '^\[ERROR\] ', '') }
    'see the Maven log'
}
function CountTests([string[]] $Folders) {
    $total = 0; $broken = 0; $reports = 0
    foreach ($folder in $Folders) {
        foreach ($report in Get-ChildItem -Path $folder -Filter 'TEST-*.xml' -ErrorAction SilentlyContinue) {
            $suite = ([xml](Get-Content -Raw $report.FullName)).testsuite
            $total += [int]$suite.tests - [int]$suite.skipped
            $broken += [int]$suite.failures + [int]$suite.errors
            $reports++
        }
    }
    @($total, $broken, $reports)
}
function Components([string] $Bom) {
    $text = Get-Content -Raw $Bom
    $found = [regex]::Matches($text, '"purl"\s*:\s*"pkg:maven/([^/]+)/([^@]+)@([^?"]+)([^"]*)"') |
        Where-Object { $_.Groups[4].Value -notmatch 'type=pom' } |
        ForEach-Object { "$($_.Groups[1].Value):$($_.Groups[2].Value):$($_.Groups[3].Value)" }
    @($found | Sort-Object -Unique -CaseSensitive)
}
function ThirdParty([string[]] $Components) { ($Components | Where-Object { $_ -notmatch '^in\.rasoirush:' }) -join ' ' }
function Native([string] $Command, [string[]] $Arguments, [string] $Log) {
    & $Command @Arguments *> $Log
    $LASTEXITCODE -eq 0
}

$work = Join-Path ([IO.Path]::GetTempPath()) ("rr-verify-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
$pushed = $false
try {
    $java = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin' 'java' } else { 'java' }

    # 1. The JDK that both wrappers will use
    $versionLine = & $java -version 2>&1 | ForEach-Object { "$_" } | Select-Object -First 1
    $javaVersion = if ("$versionLine" -match 'version "([^"]+)"') { $Matches[1] } else { '' }
    if ($javaVersion -match '^25(\.|$)') { Pass "Java 25 ($javaVersion)" }
    else { Fail "Java 25 is needed, found: $(if ($javaVersion) { $javaVersion } else { 'no java on PATH or JAVA_HOME' })" }

    # A clean copy: no build output from earlier runs
    $copy = Join-Path $work $Which
    Copy-Item -LiteralPath $project -Destination $copy -Recurse -Force
    Get-ChildItem -Path $copy -Recurse -Directory -Force |
        Where-Object { $_.Name -in @('target', 'build', '.gradle') } |
        Sort-Object { $_.FullName.Length } -Descending |
        ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
    Push-Location $copy
    $pushed = $true
    $mvnw = if ($IsWindows) { Join-Path $copy 'mvnw.cmd' } else { Join-Path $copy 'mvnw' }
    $gradlew = if ($IsWindows) { Join-Path $copy 'gradlew.bat' } else { Join-Path $copy 'gradlew' }
    if (-not $IsWindows) { & chmod +x $mvnw $gradlew }
    $logs = Join-Path $project 'target'
    New-Item -ItemType Directory -Force -Path $logs | Out-Null

    # 2. Maven: build, enforcer rules, BOM imports, tests, SBOM
    $mavenLog = Join-Path $work 'maven.log'
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $mavenOk = Native $mvnw @('-B', '-ntp', 'verify') $mavenLog
    $secs = [int][Math]::Floor($clock.Elapsed.TotalSeconds)
    Copy-Item $mavenLog (Join-Path $logs 'verify-maven.log')
    if ($mavenOk) { Pass "./mvnw verify in a clean copy: BUILD SUCCESS in $secs s" }
    else { Fail "./mvnw verify in a clean copy: BUILD FAILURE after $secs s, $(BuildReason $mavenLog)" }

    $mavenText = Get-Content -Raw $mavenLog
    $missingRules = @('RequireJavaVersion', 'RequireMavenVersion', 'DependencyConvergence', 'RequireUpperBoundDeps', 'BannedDependencies') |
        Where-Object { $mavenText -notmatch "Rule \d+: [a-z.]*\.$_ passed" }
    if (@($missingRules).Count -eq 0 -and $mavenText -notmatch 'Rule \d+: .* failed') {
        Pass 'enforcer: 5 rules passed (Java 25, Maven 3.9+, dependency convergence, upper bounds, banned dependencies)'
    }
    else { Fail "enforcer: rules that did not pass: $(if (@($missingRules).Count) { $missingRules -join ' ' } else { 'see target/verify-maven.log' })" }

    $pom = [xml](Get-Content -Raw 'pom.xml')
    $imports = @()
    $managed = $pom.SelectNodes("//*[local-name()='dependencyManagement']/*[local-name()='dependencies']/*[local-name()='dependency']")
    foreach ($bom in @('jackson-bom', 'junit-bom')) {
        foreach ($dependency in $managed) {
            $artifact = $dependency.SelectSingleNode("*[local-name()='artifactId']")
            $scope = $dependency.SelectSingleNode("*[local-name()='scope']")
            if ($artifact -and $artifact.InnerText -eq $bom -and $scope -and $scope.InnerText -eq 'import') { $imports += $bom; break }
        }
    }
    if (($imports -join ' ') -eq 'jackson-bom junit-bom') { Pass 'pom.xml imports both BOMs (scope import): tools.jackson:jackson-bom, org.junit:junit-bom' }
    else { Fail "pom.xml must import tools.jackson:jackson-bom and org.junit:junit-bom with <scope>import</scope> (found: $(if ($imports) { $imports -join ' ' } else { 'none' }))" }

    $mTests, $mBroken, $mReports = CountTests @(Get-ChildItem -Directory -Path . | ForEach-Object { Join-Path $_.FullName 'target/surefire-reports' })
    if ($mavenOk -and $mTests -gt 0 -and $mBroken -eq 0) { Pass "Maven ran $mTests tests in $mReports test classes, 0 failed" }
    else { Fail "Maven ran $mTests tests in $mReports test classes, $mBroken failed" }

    $mavenJars = ''
    if ((Test-Path 'order-cli/target/bom.json') -and (Test-Path 'target/bom.json')) {
        $mavenComponents = Components 'order-cli/target/bom.json'
        $mavenJars = ThirdParty $mavenComponents
        $hasRules = @($mavenComponents | Where-Object { $_ -match '^in\.rasoirush:order-rules:' }).Count
        if ($mavenJars -eq $jars -and $hasRules -eq 1 -and (Get-Content -Raw 'order-cli/target/bom.json') -notmatch $testLibraries) {
            Pass "Maven SBOM order-cli/target/bom.json: order-rules plus $mavenJars, no test libraries (aggregate in target/bom.json)"
        }
        else { Fail "Maven SBOM order-cli/target/bom.json lists: $($mavenComponents -join ' ')" }
    }
    else { Fail 'Maven SBOM missing: expected target/bom.json and order-cli/target/bom.json from the CycloneDX plugin' }

    # 3. Gradle: build twice for the configuration cache, tests, catalogue, SBOM
    $null = Native $gradlew @('--no-daemon', '-q', 'help') (Join-Path $work 'gradle-help.log')   # compiles the build scripts once
    $gradleLog = Join-Path $work 'gradle1.log'
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $gradleOk = Native $gradlew @('--no-daemon', 'build', 'cyclonedxBom') $gradleLog
    $secs = [int][Math]::Floor($clock.Elapsed.TotalSeconds)
    Copy-Item $gradleLog (Join-Path $logs 'verify-gradle.log')
    $gradleText = Get-Content $gradleLog
    $tasks1 = $gradleText | Where-Object { $_ -match 'actionable tasks?:' } | Select-Object -First 1
    if ($gradleOk -and ($gradleText -match 'Configuration cache entry stored')) {
        Pass "./gradlew build cyclonedxBom in a clean copy: BUILD SUCCESSFUL in $secs s ($tasks1), configuration cache entry stored"
    }
    elseif ($gradleOk) { Fail './gradlew build passed but stored no configuration cache entry (set org.gradle.configuration-cache=true)' }
    else {
        $reason = ''
        $at = [Array]::IndexOf([string[]]$gradleText, '* What went wrong:')
        if ($at -ge 0) {
            $block = @()
            for ($i = $at + 1; $i -lt $gradleText.Count -and $gradleText[$i] -ne ''; $i++) { $block += $gradleText[$i] }
            if ($block.Count -gt 0) { $reason = Cut $block[-1].Trim() 110 }
        }
        Fail "./gradlew build cyclonedxBom in a clean copy: BUILD FAILED after $secs s: $(if ($reason) { $reason } else { 'see target/verify-gradle.log' })"
    }

    $secondLog = Join-Path $work 'gradle2.log'
    if ($gradleOk -and (Native $gradlew @('--no-daemon', 'build', 'cyclonedxBom') $secondLog) -and ((Get-Content $secondLog) -match 'Configuration cache entry reused')) {
        Pass "second Gradle run: configuration cache entry reused, $((Get-Content $secondLog) | Where-Object { $_ -match 'actionable tasks?:' } | Select-Object -First 1)"
    }
    else { Fail 'second Gradle run did not reuse the configuration cache entry' }

    $gTests, $gBroken, $gReports = CountTests @(Get-ChildItem -Directory -Path . | ForEach-Object { Join-Path $_.FullName 'build/test-results/test' })
    if ($gradleOk -and $gTests -gt 0 -and $gBroken -eq 0 -and $gTests -eq $mTests) { Pass "Gradle ran $gTests tests in $gReports test classes, 0 failed, the same count as Maven" }
    else { Fail "Gradle ran $gTests tests in $gReports test classes, $gBroken failed (Maven ran $mTests)" }

    $scripts = @('settings.gradle.kts', 'build.gradle.kts', 'order-rules/build.gradle.kts', 'order-cli/build.gradle.kts')
    $pinned = @($scripts | Where-Object { Test-Path $_ } | ForEach-Object { Get-Content $_ } |
        Where-Object { $_ -match '"[A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+:[0-9][^"]*"|\) version "' }).Count
    if ((Test-Path 'gradle/libs.versions.toml') -and $pinned -eq 0) { Pass 'version catalogue: every version in gradle/libs.versions.toml, 0 hard-coded in the 4 build scripts' }
    else { Fail "version catalogue: $pinned hard-coded versions in the build scripts (move them to gradle/libs.versions.toml)" }

    $gradleJars = ''
    if (Test-Path 'build/reports/cyclonedx/bom.json') {
        $gradleComponents = Components 'build/reports/cyclonedx/bom.json'
        $gradleJars = ThirdParty $gradleComponents
        $projects = @($gradleComponents | Where-Object { $_ -match '^in\.rasoirush:order-(rules|cli):' }).Count
        if ($gradleJars -eq $jars -and $projects -eq 2 -and (Get-Content -Raw 'build/reports/cyclonedx/bom.json') -notmatch $testLibraries) {
            Pass "Gradle SBOM build/reports/cyclonedx/bom.json: order-cli, order-rules plus $gradleJars, no test libraries"
        }
        else { Fail "Gradle SBOM build/reports/cyclonedx/bom.json lists: $($gradleComponents -join ' ')" }
    }
    else { Fail 'Gradle SBOM missing: expected build/reports/cyclonedx/bom.json from ./gradlew cyclonedxBom' }

    if ($mavenJars -and $mavenJars -eq $gradleJars) { Pass 'both SBOMs list the same 3 third-party jars' }
    else { Fail "the SBOMs disagree: Maven [$mavenJars] Gradle [$gradleJars]" }
}
finally {
    if ($pushed) { Pop-Location }
    Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
}

if ($script:failed -eq 0) { Write-Output 'PASS'; exit 0 }
Write-Output 'FAIL'
exit 1
