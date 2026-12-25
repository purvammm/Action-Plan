# See the wire from PowerShell 7: the same rows [1] to [16] as wire.sh, with the tools each system has.
#   pwsh ./starter/wire.ps1                      from the lab folder
#   pwsh ./starter/wire.ps1 -H3Curl curl-h3      use this command for HTTP/3
#   pwsh ./starter/wire.ps1 -Curl "C:\curl\bin\curl.exe"   another curl than the one on PATH
#
# Where Windows differs from WSL 2: DNS is timed with Resolve-DnsName (the Windows DNS client and its cache) instead
# of dig; curl is curl.exe; and the curl.exe that ships with Windows has no HTTP/3 (and, depending on the build, no
# HTTP/2), while Windows has no OpenSSL 3.5 for the post-quantum handshake. Rows that need a missing feature run in
# the lab's container (docker compose run --rm wire …, Docker Desktop). On macOS and Linux it uses dig, curl and
# openssl as wire.sh does. It sends the same 13 HTTPS requests, 2 TLS handshakes and 4 DNS queries as wire.sh.
param(
  [string]$HostName = 'cloudflare-quic.com',
  [string]$Curl = '',
  [string]$H3Curl = ''
)
Set-StrictMode -Version 3.0
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false) } catch { }
$Inv = [System.Globalization.CultureInfo]::InvariantCulture
if ($HostName -notin @('cloudflare-quic.com', 'cloudflare.com', 'example.com')) {
  Write-Error 'wire.ps1 measures only the public endpoints the course names: cloudflare-quic.com, cloudflare.com or example.com'
}
$Url = "https://$HostName/cdn-cgi/trace"
$Lab = Split-Path -Parent $PSScriptRoot
$Box = @('docker', 'compose', '-f', (Join-Path $Lab 'compose.yaml'), 'run', '--rm', '-T', 'wire')
$Tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("wire-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $Tmp | Out-Null
$Fmt = '%{http_version} %{time_namelookup} %{time_connect} %{time_appconnect} %{time_starttransfer} %{num_connects} %{remote_ip}\n'

# Runs a command line given as an array (the first item is the program); returns its output lines, stderr included.
function Invoke-Line([string[]]$line) {
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { $exe = $line[0]; $rest = @($line | Select-Object -Skip 1); return @(& $exe @rest 2>&1 | ForEach-Object { "$_" }) }
  finally { $ErrorActionPreference = $old }
}
function Test-Tool([string]$name) { return [bool](Get-Command $name -CommandType Application -ErrorAction SilentlyContinue) }
function Get-Ms([string]$a, [string]$b) {
  return ((([double]::Parse($a, $Inv)) - ([double]::Parse($b, $Inv))) * 1000).ToString('F1', $Inv)
}
$haveDocker = $false
if (Test-Tool 'docker') { $haveDocker = ((Invoke-Line @('docker', 'compose', 'version')) -join ' ') -match 'version' }

# ------------------------------------------------------------------ choose the tools
if (-not $Curl) { $Curl = if ($IsWindows) { 'curl.exe' } else { 'curl' } }
$features = ((Invoke-Line @($Curl, '-V')) | Where-Object { $_ -like 'Features:*' }) -join ' '
$c1 = @($Curl)
$c2 = @(if ($features -match '\bHTTP2\b') { $Curl } elseif ($haveDocker) { $Box + 'curl' })
if ($H3Curl) { $c3 = @($H3Curl -split ' ') }
elseif ($features -match '\bHTTP3\b') { $c3 = @($Curl) }
elseif (Test-Tool 'curl-h3') { $c3 = @('curl-h3') }
elseif ($haveDocker) { $c3 = $Box + 'curl' }
else { $c3 = @() }
$ossl = @()
if (Test-Tool 'openssl') {
  $ver = (Invoke-Line @('openssl', 'version')) -join ' '
  if ($ver -match 'OpenSSL (\d+)\.(\d+)' -and ([int]$Matches[1] -gt 3 -or ([int]$Matches[1] -eq 3 -and [int]$Matches[2] -ge 5))) { $ossl = @('openssl') }
}
if (-not $ossl -and $haveDocker) { $ossl = $Box + 'openssl' }
$useResolve = [bool](Get-Command Resolve-DnsName -ErrorAction SilentlyContinue)
$dig = @(if ($useResolve) { } elseif (Test-Tool 'dig') { 'dig' } elseif ($haveDocker) { $Box + 'dig' })

$where = if ($useResolve) { 'Resolve-DnsName' } elseif ($dig) { $dig -join ' ' } else { 'none' }
Write-Output "The wire, measured from $([System.Net.Dns]::GetHostName()) on $([DateTime]::UtcNow.ToString('yyyy-MM-dd HH:mm', $Inv)) UTC against https://$HostName/"
Write-Output "Tools: DNS $where; HTTP/1.1 $($c1 -join ' '); HTTP/2 $(if ($c2) { $c2 -join ' ' } else { 'none' }); HTTP/3 $(if ($c3) { $c3 -join ' ' } else { 'none' }); TLS $(if ($ossl) { $ossl -join ' ' } else { 'none' })"
Write-Output ''

try {
  # ---------------------------------------------------------------- DNS
  Write-Output "DNS ($HostName, A records)"
  if ($useResolve) {
    $sw = [System.Diagnostics.Stopwatch]::StartNew(); $null = Resolve-DnsName -Name $HostName -Type A -DnsOnly; $first = $sw.Elapsed.TotalMilliseconds
    $sw.Restart(); $ans = @(Resolve-DnsName -Name $HostName -Type A -DnsOnly); $second = $sw.Elapsed.TotalMilliseconds
    $ns = (@(Resolve-DnsName -Name $HostName -Type NS -DnsOnly | Where-Object { $_.PSObject.Properties['NameHost'] }) | Select-Object -First 1).NameHost
    $sw.Restart(); $null = Resolve-DnsName -Name $HostName -Type A -Server $ns -NoRecursion -DnsOnly; $auth = $sw.Elapsed.TotalMilliseconds
    $ttl = ($ans | Where-Object { $_.PSObject.Properties['IPAddress'] } | Select-Object -First 1).TTL
    Write-Output "[1]  first lookup through the Windows DNS client (it may answer from its own cache): $($first.ToString('F0', $Inv)) ms"
    Write-Output "[2]  the same lookup again a moment later: $($second.ToString('F0', $Inv)) ms (TTL left on the answer: $ttl s)"
    Write-Output "[3]  the answer straight from the authoritative server ${ns}: $($auth.ToString('F0', $Inv)) ms"
  } elseif ($dig) {
    $qtime = { param($lines) foreach ($l in $lines) { if ($l -match 'Query time: (\d+)') { return $Matches[1] } } }
    $o1 = Invoke-Line ($dig + @('+noall', '+stats', $HostName, 'A'))
    $resolver = ''; foreach ($l in $o1) { if ($l -match 'SERVER: ([^#\s]+)') { $resolver = $Matches[1] } }
    $o2 = Invoke-Line ($dig + @('+noall', '+answer', '+stats', $HostName, 'A'))
    $ttl = ''; foreach ($l in $o2) { $p = $l -split '\s+'; if ($p.Length -ge 5 -and $p[3] -eq 'A') { $ttl = $p[1]; break } }
    $ns = (@(Invoke-Line ($dig + @('+short', 'NS', $HostName))) | Where-Object { $_ } | Select-Object -First 1)
    $o3 = Invoke-Line ($dig + @('+norecurse', '+noall', '+stats', "@$ns", $HostName, 'A'))
    Write-Output "[1]  first lookup through your resolver (${resolver}): $(& $qtime $o1) ms"
    Write-Output "[2]  the same lookup again a moment later: $(& $qtime $o2) ms (TTL left on the answer: $ttl s)"
    Write-Output "[3]  the answer straight from the authoritative server $($ns.TrimEnd('.')): $(& $qtime $o3) ms"
  } else {
    Write-Output '[1]  DNS: not measured (no Resolve-DnsName, no dig and no Docker)'
  }
  Write-Output ''

  # ---------------------------------------------------------------- HTTP/1.1, HTTP/2, HTTP/3
  $trace = Join-Path $Tmp 'trace.txt'
  $h1 = (Invoke-Line ($c1 + @('-s', '--http1.1', '-o', $trace, '-w', $Fmt, $Url)) | Select-Object -Last 1) -split ' '
  $colo = ''; $kex = ''
  if (Test-Path -LiteralPath $trace) {
    foreach ($l in (Get-Content -LiteralPath $trace)) { if ($l -match '^colo=(.*)') { $colo = $Matches[1] }; if ($l -match '^kex=(.*)') { $kex = $Matches[1] } }
  }
  Write-Output "HTTP/1.1 (curl -w, one request on a new connection to $($h1[6]), Cloudflare data centre $colo, key exchange $kex)"
  Write-Output "     name lookup inside curl: $(Get-Ms $h1[1] '0') ms"
  Write-Output "[4]  TCP handshake: $(Get-Ms $h1[2] $h1[1]) ms"
  Write-Output "[5]  TLS 1.3 handshake: $(Get-Ms $h1[3] $h1[2]) ms"
  Write-Output "[6]  request to first byte, after the handshakes: $(Get-Ms $h1[4] $h1[3]) ms"
  Write-Output "[7]  time to first byte from the start: $(Get-Ms $h1[4] '0') ms"
  Write-Output ''

  $null2 = if ($c2.Length -gt 1 -or -not $IsWindows) { '/dev/null' } else { 'NUL' }
  if ($c2) {
    $h2 = (Invoke-Line ($c2 + @('-s', '--http2', '-o', $null2, '-w', $Fmt, $Url)) | Select-Object -Last 1) -split ' '
    Write-Output "HTTP/$($h2[0]) ($($c2 -join ' ') --http2): TCP $(Get-Ms $h2[2] $h2[1]) ms, TLS $(Get-Ms $h2[3] $h2[2]) ms, first byte after the handshakes $(Get-Ms $h2[4] $h2[3]) ms"
    Write-Output "[8]  HTTP/2 time to first byte from the start: $(Get-Ms $h2[4] '0') ms"
  } else { Write-Output '[8]  HTTP/2: not measured (this curl has no HTTP/2 and Docker is not available)' }

  $null3 = if ($c3.Length -gt 1 -or -not $IsWindows) { '/dev/null' } else { 'NUL' }
  $h3out = @(if ($c3) { Invoke-Line ($c3 + @('-s', '--http3-only', '-o', $null3, '-w', $Fmt, $Url)) })
  $h3 = @(if ($h3out.Count) { ($h3out | Select-Object -Last 1) -split ' ' })
  if ($h3.Length -ge 5 -and $h3[0] -eq '3') {
    Write-Output "HTTP/3 ($($c3 -join ' ') --http3-only): QUIC and TLS done $(Get-Ms $h3[3] $h3[1]) ms after the name lookup, first byte $(Get-Ms $h3[4] $h3[3]) ms later"
    Write-Output "[9]  HTTP/3 QUIC and TLS handshake together: $(Get-Ms $h3[3] $h3[1]) ms"
    Write-Output "[10] HTTP/3 time to first byte from the start: $(Get-Ms $h3[4] '0') ms"
  } else {
    Write-Output "[9]  HTTP/3: not measured. $(if ($c3) { ($c3 -join ' ') + ': ' + (($h3out -join ' ') -replace '\s+', ' ') } else { 'No curl with HTTP/3 and no Docker' })"
    Write-Output '[10] HTTP/3: not measured (lab step 1 builds the container; on a network that blocks UDP 443, try a phone hotspot)'
  }
  Write-Output ''

  # ---------------------------------------------------------------- reuse and multiplexing
  Write-Output 'Connections'
  if ($c2) {
    $r = @(Invoke-Line ($c2 + @('-s', '--http2', '-o', $null2, '-o', $null2, '-w', '%{urlnum} %{num_connects} %{time_starttransfer}\n', $Url, $Url)))
    $second = @($r | Where-Object { $_ -match '^1 ' } | Select-Object -First 1)
    if ($second) {
      $p = $second[0] -split ' '
      Write-Output "[11] a second request on the same HTTP/2 connection: time to first byte $(Get-Ms $p[2] '0') ms (new connections: $($p[1]))"
    }
  }
  $par = @('-s', '--parallel', '-o', $null2, '-o', $null2, '-o', $null2, '-o', $null2, '-w', '%{num_connects} %{local_port}\n', $Url, $Url, $Url, $Url)
  foreach ($v in @(@('12', '1.1', $c1, 'connections'), @('13', '2', $c2, 'connection(s)'))) {
    $cmd = $v[2]
    if (-not $cmd) { Write-Output "[$($v[0])] HTTP/$($v[1]): not measured"; continue }
    $lines = @(Invoke-Line ($cmd + @("--http$($v[1])") + $par) | Where-Object { $_ -match '^\d+ \d+$' })
    $sum = 0; $ports = @{}
    foreach ($l in $lines) { $q = $l -split ' '; $sum += [int]$q[0]; $ports[$q[1]] = 1 }
    Write-Output "[$($v[0])] four parallel requests over HTTP/$($v[1]): $sum $($v[3]) opened (local ports used: $($ports.Count))"
  }
  Write-Output ''

  # ---------------------------------------------------------------- one TLS 1.3 handshake, message by message
  if ($ossl) {
    $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    try {
      $tls = @('' | & $ossl[0] @($ossl | Select-Object -Skip 1) s_client -connect "${HostName}:443" -servername $HostName -alpn 'h2,http/1.1' -msg 2>&1 | ForEach-Object { "$_" })
      $tlsX = @('' | & $ossl[0] @($ossl | Select-Object -Skip 1) s_client -connect "${HostName}:443" -servername $HostName -groups X25519 -msg 2>&1 | ForEach-Object { "$_" })
    } finally { $ErrorActionPreference = $old }
    $hello = { param($lines) foreach ($l in $lines) { if ($l -match '^>>> .*Handshake \[length ([0-9a-f]+)\], ClientHello') { return [Convert]::ToInt32($Matches[1], 16) } }; return 'not seen' }
    Write-Output 'TLS 1.3 handshake (openssl s_client -msg), message by message:'
    $certLen = 'not seen'
    foreach ($l in $tls) {
      if ($l -match '^(>>>|<<<) TLS 1\.3, Handshake \[length ([0-9a-f]+)\], (\S+)') {
        $dir = if ($Matches[1] -eq '>>>') { 'client -> server' } else { 'server -> client' }
        $len = [Convert]::ToInt32($Matches[2], 16)
        Write-Output ('     {0}  {1,-20} {2,6} bytes' -f $dir, $Matches[3], $len)
        if ($Matches[3] -eq 'Certificate' -and $dir -eq 'server -> client' -and $certLen -eq 'not seen') { $certLen = $len }
      }
    }
    $tls | Where-Object { $_ -match '^(New,|Negotiated TLS1.3 group|ALPN protocol|SSL handshake has read)' } | ForEach-Object { Write-Output "     $_" }
    $chain = @($tls | Where-Object { $_ -match '^ +[0-9]+ s:' }).Count
    $group = ''; foreach ($l in $tls) { if ($l -match 'Negotiated TLS1.3 group: (\S+)') { $group = $Matches[1] } }
    Write-Output "     certificates in the chain the server sent: $chain"
    Write-Output "[14] ClientHello with the default groups (${group}): $(& $hello $tls) bytes"
    Write-Output "[15] ClientHello with classical X25519 only: $(& $hello $tlsX) bytes"
    Write-Output "[16] Certificate message (the chain of ${chain}): $certLen bytes"
  } else {
    Write-Output '[14] TLS: not measured (no OpenSSL 3.5 or later and no Docker; see lab step 1)'
  }
} finally {
  Remove-Item -LiteralPath $Tmp -Recurse -Force -ErrorAction SilentlyContinue
}
