# Lab 14 verification for PowerShell 7 (Windows, or pwsh on macOS and Linux), run in the lab folder.
# The same checks as verify.sh: Maven builds the desk and runs its unit and integration tests with the native-services
# profile against PostgreSQL with pgvector and Ollama that you started, plus lab 8's MCP server and the fake Pravah API,
# which this script starts and stops. Ends with PASS or FAIL.
#   ./verify.ps1 [-Starter] [-Live] [-Record]
param([switch]$Starter, [switch]$Live, [switch]$Record)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Fail([string]$message) {
    Write-Output $message
    Write-Output "FAIL"
    exit 1
}

$project = if ($Starter) { "starter" } else { "solution" }
$mode = @()
if ($Live) { $mode += "-Ddesk.live=true" }
if ($Record) { $mode += "-Ddesk.record=true" }

foreach ($tool in "java", "mvn", "uv") {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { Fail "$tool is not installed (README, `"Set up`")" }
}
$settings = (& java -XshowSettings:properties -version 2>&1) | Out-String
$major = if ($settings -match "java\.specification\.version = (\d+)") { [int]$Matches[1] } else { 0 }
if ($major -lt 25) { Fail "JDK 25 or later is needed; java reports version $major" }
if (-not (Test-Path "$project/pom.xml")) { Fail "$project/pom.xml is missing (the course app's download has no solution/: use -Starter)" }
foreach ($need in "../m08-mcp-server", "../shared/pravah_api", "../data/pravah/docs", "../data/pravah/tickets", "../m05-pravah-mitra-v0/fixtures") {
    if (-not (Test-Path $need)) { Fail "$need is missing: keep this lab next to m08-mcp-server/, shared/, data/ and m05-pravah-mitra-v0/, as in the repository" }
}

$ollama = if ($env:OLLAMA_HOST) { $env:OLLAMA_HOST } else { "http://127.0.0.1:11434" }
if ($ollama -notmatch "://") { $ollama = "http://$ollama" }
try { $tags = Invoke-RestMethod -Uri "$ollama/api/tags" -TimeoutSec 5 }
catch { Fail "Ollama does not answer at ${ollama}: start it (ollama serve, or docker compose --profile ollama up -d)" }
foreach ($model in "qwen3.5:4b", "embeddinggemma:300m") {
    if (-not ($tags.models | Where-Object { $_.name -eq $model })) { Fail "Ollama has no ${model}: ollama pull $model" }
}
$pgHost = if ($env:PGHOST) { $env:PGHOST } else { "127.0.0.1" }
$pgPort = if ($env:PGPORT) { [int]$env:PGPORT } else { 5432 }
try { $tcp = [System.Net.Sockets.TcpClient]::new(); $tcp.Connect($pgHost, $pgPort); $tcp.Close() }
catch { Fail "PostgreSQL does not answer on ${pgHost}:${pgPort}: docker compose up -d (README)" }

Write-Output "Lab 14 verification: $project/ with mvn verify -Pnative-services $($mode -join ' ')"
& uv sync --quiet
if ($LASTEXITCODE -ne 0) { Fail "uv sync failed (see above)" }
New-Item -ItemType Directory -Force -Path out | Out-Null
$env:OLLAMA_HOST = $ollama
& uv run --quiet python tools/desk_services.py run -- mvn -B -q -f "$project/pom.xml" verify -Pnative-services @mode
if ($LASTEXITCODE -ne 0) {
    if ($Starter) {
        Write-Output "Work through the steps in order: an UnsupportedOperationException names the step a test is waiting for,"
        Write-Output "and the Javadoc above it says what to write (README, `"The five steps`")."
    }
    Write-Output "FAIL"
    exit 1
}
Write-Output "PASS"
