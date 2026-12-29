#!/usr/bin/env pwsh
# verify.ps1 for lab-m08-security: Securing two services with Keycloak (PowerShell 7).
#
#   ./verify.ps1            checks starter/ (your work)
#   ./verify.ps1 solution   checks the reference solution
#
# The same checks and output lines as verify.sh. Services: PostgreSQL 19 (database "orders") and
# Keycloak 26.8.4 (realm rasoi-rush from ../infra/keycloak/rasoi-rush-realm.json). By default this
# script starts compose.yaml with Docker (profiles db and auth) and removes it again with
# "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on
# localhost:RR_PG_PORT (default 5432) with a database "orders" and, when RR_KEYCLOAK_URL is set, that
# Keycloak; it imports the realm through the admin API if the realm is missing. Without a Keycloak
# the live check is skipped. Settings from .env (copy .env.example) are read when the file exists.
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

$compose = @('compose', '-f', (Join-Path $here 'compose.yaml'), '--profile', 'db', '--profile', 'auth')
$useDocker = $false
$work = Join-Path ([System.IO.Path]::GetTempPath()) ("verify-m08." + [System.IO.Path]::GetRandomFileName())
New-Item -ItemType Directory -Path $work | Out-Null
$log = Join-Path $work 'build.log'
$processes = [System.Collections.Generic.List[System.Diagnostics.Process]]::new()

# Count ATTRIBUTE CLASS-GLOB: sums a <testsuite> attribute over the Surefire XML reports of all modules.
function ReportFiles([string]$glob) {
    @(Get-ChildItem -Path $project -Directory | ForEach-Object {
            $reports = Join-Path $_.FullName 'target/surefire-reports'
            if (Test-Path $reports) { Get-ChildItem -Path $reports -Filter "TEST-$glob.xml" }
        })
}
function Count([string]$attribute, [string]$glob) {
    $sum = 0
    foreach ($file in ReportFiles $glob) {
        $suite = ([xml](Get-Content -Raw -Path $file.FullName)).testsuite
        $sum += [int]$suite.GetAttribute($attribute)
    }
    return $sum
}
# FailedTests CLASS-GLOB: the names of the failed test methods, comma-separated.
function FailedTests([string]$glob) {
    $names = [System.Collections.Generic.List[string]]::new()
    foreach ($file in ReportFiles $glob) {
        foreach ($case in ([xml](Get-Content -Raw -Path $file.FullName)).testsuite.SelectNodes('testcase')) {
            if ($case.SelectNodes('failure|error').Count -gt 0 -and -not $names.Contains($case.name)) { $names.Add($case.name) }
        }
    }
    $names -join ', '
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
function Category([string]$glob, [string]$what, [string]$step) {
    $n = Count 'tests' $glob
    $bad = (Count 'failures' $glob) + (Count 'errors' $glob)
    if ($n -eq 0) { Fail "${what}: no tests ran ($glob)" }
    elseif ($bad -eq 0) { Pass "$what ($n of $n tests)" }
    else { Fail "${what}: $bad of $n tests fail (${step}): $(FailedTests $glob)" }
}

# The live check: HTTP helpers.
function Call([string]$method, [string]$uri, [string]$token, [string]$json) {
    $request = @{ Method = $method; Uri = $uri; SkipHttpErrorCheck = $true; MaximumRedirection = 0 }
    if ($token) { $request.Headers = @{ Authorization = "Bearer $token" } }
    if ($json) { $request.Body = $json; $request.ContentType = 'application/json' }
    try {
        $script:response = Invoke-WebRequest @request
        return [int]$script:response.StatusCode
    }
    catch {
        $script:response = $null
        return 0
    }
}
function Header([string]$name) {
    if ($null -eq $script:response) { return '' }
    $value = $script:response.Headers[$name]
    if ($null -eq $value) { '' } else { ($value -join ', ') }
}
function S256([string]$text) {
    $hash = [System.Security.Cryptography.SHA256]::HashData([System.Text.Encoding]::ASCII.GetBytes($text))
    [Convert]::ToBase64String($hash).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}
# Login USER PASSWORD: the rasoi-web app's authorisation code flow with PKCE; returns the access token.
function Login([string]$user, [string]$password) {
    $bytes = [byte[]]::new(48)
    [System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
    $verifier = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
    $authz = "$oidc/auth?client_id=rasoi-web&response_type=code&scope=openid&redirect_uri=http://localhost:5173/callback" +
        "&state=verify-$user&code_challenge=$(S256 $verifier)&code_challenge_method=S256"
    $session = [Microsoft.PowerShell.Commands.WebRequestSession]::new()
    try {
        $page = Invoke-WebRequest -Uri $authz -WebSession $session
        $match = [regex]::Match($page.Content, 'id="kc-form-login"[^>]*action="([^"]*)"')
        if (-not $match.Success) { return '' }
        $action = $match.Groups[1].Value.Replace('&amp;', '&')
        # Keycloak marks its login cookies Secure. Browsers and curl send them to http://localhost anyway;
        # .NET does not, so pass them on by hand.
        $cookie = ($session.Cookies.GetAllCookies() | ForEach-Object { "$($_.Name)=$($_.Value)" }) -join '; '
        $callback = Invoke-WebRequest -Uri $action -Method Post -Body @{ username = $user; password = $password } `
            -Headers @{ Cookie = $cookie } -MaximumRedirection 0 -SkipHttpErrorCheck -ErrorAction SilentlyContinue
        $location = [string]($callback.Headers['Location'] -join '')
        $code = [regex]::Match($location, '[?&]code=([^&]*)')
        if (-not $code.Success) { return '' }
        $tokens = Invoke-RestMethod -Uri "$oidc/token" -Method Post -Body @{
            grant_type = 'authorization_code'; client_id = 'rasoi-web'; code = $code.Groups[1].Value
            redirect_uri = 'http://localhost:5173/callback'; code_verifier = $verifier }
        return [string]$tokens.access_token
    }
    catch {
        return ''
    }
}
function StartService([string]$module) {
    $jar = Get-ChildItem -Path (Join-Path $project "$module/target") -Filter "$module-*.jar" -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -notlike '*plain*' } | Select-Object -First 1
    if ($null -eq $jar) { return }
    $java = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin/java' } else { 'java' }
    $process = Start-Process -FilePath $java -PassThru -NoNewWindow `
        -ArgumentList @('-jar', $jar.FullName, '--server.port=0', "--rasoi.keycloak.url=$kcUrl", '--spring.main.banner-mode=off') `
        -RedirectStandardOutput (Join-Path $work "$module.log") -RedirectStandardError (Join-Path $work "$module.err")
    $processes.Add($process)
}
function PortOf([string]$module) {
    $out = Join-Path $work "$module.log"
    for ($i = 0; $i -lt 120; $i++) {
        if (Test-Path $out) {
            $m = Select-String -Path $out -Pattern 'Tomcat started on port ([0-9]+)' | Select-Object -First 1
            if ($m) { return $m.Matches[0].Groups[1].Value }
        }
        Start-Sleep -Milliseconds 500
    }
    return ''
}

try {
    # 1. PostgreSQL and Keycloak: Docker Compose on a laptop, or provided from outside.
    $pgUser = EnvOr 'POSTGRES_USER' 'rasoi'
    $pgPassword = EnvOr 'POSTGRES_PASSWORD' 'rasoi'
    $kcPort = EnvOr 'KEYCLOAK_PORT' '8180'
    if ((EnvOr 'RR_EXTERNAL_SERVICES' 'false') -eq 'true') {
        $pgPort = EnvOr 'RR_PG_PORT' (EnvOr 'POSTGRES_PORT' '5432')
        $kcUrl = EnvOr 'RR_KEYCLOAK_URL' ''
        Pass "PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port $pgPort; Keycloak: $(if ($kcUrl) { $kcUrl } else { 'none given' })"
    }
    else {
        $pgPort = EnvOr 'POSTGRES_PORT' '5432'
        $kcUrl = "http://localhost:$kcPort"
        if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
            Fail 'docker not found: start Docker Desktop or Docker Engine, or set RR_EXTERNAL_SERVICES=true and RR_PG_PORT'
            Write-Output 'FAIL'
            exit 1
        }
        $useDocker = $true
        & docker @compose up -d --wait *> $log
        if ($LASTEXITCODE -eq 0) {
            Pass "PostgreSQL 19 and Keycloak 26.8.4 started with Docker Compose (ports $pgPort and $kcPort)"
        }
        else {
            Fail "docker compose up failed (are ports $pgPort and $kcPort free? set them in .env):"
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

    # 2. Build and test both services (the tests sign their own tokens: no Keycloak needed). Failed tests
    #    do not stop the build here, so both modules report and the jars exist for the live check.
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

    $tests = Count 'tests' '*'
    $failed = (Count 'failures' '*') + (Count 'errors' '*')
    $skipped = Count 'skipped' '*'
    if ($buildStatus -eq 0 -and $failed -eq 0 -and $tests -gt 0) {
        Pass "./mvnw verify: $tests tests in catalogue-service and order-service, 0 failed, $skipped skipped ($seconds s)"
    }
    else {
        Fail "./mvnw verify: $tests tests, $failed failed, $skipped skipped ($seconds s); first problems:"
        FirstProblems
    }

    # 3. The security tests, by what they protect. Each line lists the tests that still fail.
    $security = (Count 'tests' '*TokenValidationTest') + (Count 'tests' '*ScopeTest') + (Count 'tests' '*OwnershipTest') +
        (Count 'tests' '*CorsTest') + (Count 'tests' '*ActuatorLockdownTest')
    Category '*TokenValidationTest' 'tokens: no token, expired, wrong audience, wrong issuer, unpublished key, edited payload and unsigned tokens get 401' 'step 2'
    Category '*ScopeTest' 'scopes: orders:read, orders:write and catalogue:write enforced with 403; the catalogue stays public' 'step 3'
    Category '*OwnershipTest' "ownership: Rohan gets 404 for Ananya's order and cannot change its delivery note; lists show only the caller's orders" 'step 4'
    Category '*CorsTest' 'CORS: preflight from http://localhost:5173 allowed, from https://evil.example refused; catalogue readable cross-origin' 'step 5'
    Category '*ActuatorLockdownTest' 'Actuator: health open without details, env 403 for customers, values masked for operators' 'step 6'
    if ($security -ge 15) { Pass "$security security tests in all (15 or more required)" }
    else { Fail "only $security security tests ran (15 or more required)" }
    $exposed = @(Get-ChildItem -Path $project -Directory | ForEach-Object {
            $properties = Join-Path $_.FullName 'src/main/resources/application.properties'
            if (Test-Path $properties) {
                Select-String -Path $properties -Pattern '^management\.endpoints\.web\.exposure\.include=(.*)$' |
                    ForEach-Object { $_.Matches[0].Groups[1].Value }
            }
        } | Sort-Object -Unique) -join ' '
    if ($exposed.Contains('*')) { Fail "Actuator exposure is '$exposed' in application.properties: list the endpoints instead (step 6)" }

    # 4. Live check: real Keycloak tokens for two users and the back office, against both services.
    if (-not $kcUrl) {
        Skip 'live check: no Keycloak (set RR_KEYCLOAK_URL, or run without RR_EXTERNAL_SERVICES to start it with Docker)'
    }
    elseif ($buildStatus -ne 0) {
        Skip 'live check: the build did not produce the two jars (see the first problems above)'
    }
    else {
        $realm = "$kcUrl/realms/rasoi-rush"
        $oidc = "$realm/protocol/openid-connect"
        $ready = ''
        for ($i = 0; $i -lt 180; $i++) {
            if ((Call GET "$realm/.well-known/openid-configuration" '' '') -eq 200) { $ready = 'realm'; break }
            if (-not $useDocker -and (Call GET "$kcUrl/realms/master" '' '') -eq 200) { $ready = 'master'; break }
            Start-Sleep -Seconds 1
        }
        if ($ready -eq 'master') {   # an external Keycloak without the realm: import it with the admin API
            try {
                $admin = (Invoke-RestMethod -Method Post -Uri "$kcUrl/realms/master/protocol/openid-connect/token" -Body @{
                        grant_type = 'password'; client_id = 'admin-cli'
                        username = (EnvOr 'KEYCLOAK_ADMIN' 'admin'); password = (EnvOr 'KEYCLOAK_ADMIN_PASSWORD' 'admin') }).access_token
                $realmJson = Get-Content -Raw -Path (Join-Path $here '../infra/keycloak/rasoi-rush-realm.json')
                Invoke-WebRequest -Method Post -Uri "$kcUrl/admin/realms" -Headers @{ Authorization = "Bearer $admin" } `
                    -ContentType 'application/json' -Body $realmJson -SkipHttpErrorCheck | Out-Null
            }
            catch { }
            if ((Call GET "$realm/.well-known/openid-configuration" '' '') -eq 200) { $ready = 'realm' }
        }
        if ($ready -ne 'realm') {
            Fail "live check: realm rasoi-rush not available at $kcUrl after 180 s"
        }
        else {
            $ananya = Login 'ananya' 'ananya-local-only'
            $rohan = Login 'rohan' 'rohan-local-only'
            $adminToken = ''
            try {
                $basic = [Convert]::ToBase64String([System.Text.Encoding]::ASCII.GetBytes('catalogue-admin:catalogue-admin-local-only'))
                $adminToken = [string](Invoke-RestMethod -Method Post -Uri "$oidc/token" -Headers @{ Authorization = "Basic $basic" } `
                        -Body @{ grant_type = 'client_credentials' }).access_token
            }
            catch { }
            if (-not $ananya -or -not $rohan -or -not $adminToken) {
                Fail "live check: could not get tokens from $realm (ananya: $($ananya.Length) chars, rohan: $($rohan.Length), catalogue-admin: $($adminToken.Length)); if an older realm rasoi-rush without the labs clients exists, remove it (docker compose down -v) and run again"
            }
            else {
                Pass "Keycloak at ${kcUrl}: tokens for ananya and rohan (authorisation code with PKCE) and catalogue-admin (client credentials)"
                StartService 'order-service'
                StartService 'catalogue-service'
                $orderPort = PortOf 'order-service'
                $cataloguePort = PortOf 'catalogue-service'
                if (-not $orderPort -or -not $cataloguePort) {
                    Fail "live check: the services did not start (order-service port '$orderPort', catalogue-service port '$cataloguePort'); see their logs"
                }
                else {
                    $orders = "http://localhost:$orderPort/orders"
                    $prices = "http://localhost:$cataloguePort/products/RR-SKU-0042/price"
                    $aOwn = Call GET "$orders/RR-PNQ-2027-000123" $ananya ''
                    $rOther = Call GET "$orders/RR-PNQ-2027-000123" $rohan ''
                    $rList = Call GET "$orders/mine" $rohan ''
                    $rNumbers = @(if ($script:response) { [regex]::Matches($script:response.Content, '"orderNumber":"([^"]*)"') | ForEach-Object { $_.Groups[1].Value } })
                    $rCount = $rNumbers.Count
                    $rPatch = Call PATCH "$orders/RR-PNQ-2027-000123/delivery-note" $rohan '{"note":"Hand it to flat 14"}'
                    if ($aOwn -eq 200 -and $rOther -eq 404 -and $rList -eq 200 -and $rCount -eq 1 -and $rPatch -eq 404) {
                        Pass "live ownership: ananya 200 and rohan 404 on RR-PNQ-2027-000123; rohan's list holds $rCount order ($($rNumbers -join ' ')); rohan's PATCH of her delivery note 404"
                    }
                    else {
                        Fail "live ownership: ananya $aOwn and rohan $rOther on RR-PNQ-2027-000123 (want 200, 404); rohan's list $rList with $rCount order(s) (want 1); his PATCH of her note $rPatch (want 404)"
                    }
                    $aPrice = Call PUT $prices $ananya '{"price":32.00}'
                    $aReason = [regex]::Match((Header 'WWW-Authenticate'), 'error="[a-z_]*"').Value
                    $bPrice = Call PUT $prices $adminToken '{"price":32.00}'
                    $bOrders = Call GET "$orders/mine" $adminToken ''
                    $bReason = [regex]::Match((Header 'WWW-Authenticate'), 'aud claim is not valid').Value
                    if ($aPrice -eq 403 -and $bPrice -eq 200 -and $bOrders -eq 401 -and $bReason) {
                        Pass "live scopes and audience: price change 403 for ananya ($aReason), 200 for catalogue-admin; catalogue-admin's token on order-service 401 ($bReason)"
                    }
                    else {
                        Fail "live scopes and audience: price change $aPrice for ananya (want 403), $bPrice for catalogue-admin (want 200); catalogue-admin's token on order-service $bOrders (want 401, aud)"
                    }
                }
            }
        }
    }
}
finally {
    foreach ($process in $processes) { try { $process.Kill($true) } catch { } }
    if ($useDocker) { & docker @compose down -v *> $null }
    Remove-Item -Recurse -Force -Path $work -ErrorAction SilentlyContinue
}

if ($script:failures -eq 0) {
    Write-Output 'PASS'
    exit 0
}
Write-Output 'FAIL'
exit 1
