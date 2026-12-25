#!/usr/bin/env bash
# See the wire: DNS with dig; TCP, TLS and first byte with curl -w over HTTP/1.1, HTTP/2 and HTTP/3; connection
# reuse and multiplexing; and one TLS 1.3 handshake read with openssl s_client. Every result line starts with its
# row number in results.md, [1] to [16]. Rows [17] to [21] come from the Java benchmarks in bench/.
#
#   bash starter/wire.sh                           measure https://cloudflare-quic.com/ (from the lab folder)
#   bash starter/wire.sh | tee starter/wire-output.txt   ...and keep the output for writing the explanations
#   CURL_H3="curl-h3" bash starter/wire.sh         use this command for HTTP/3
#
# HTTP/3 needs a curl built with it. Ubuntu 26.04's curl has none, so by default the script uses the lab's container
# (docker compose run --rm wire curl …, see compose.yaml) unless the local curl lists HTTP3 in `curl -V`.
# It sends 13 HTTPS requests over 11 connections, 2 TLS handshakes without a request and 4 DNS queries, all to
# Cloudflare's public test site and its name servers. Run it once or twice, never in a loop: you do not own them.
set -euo pipefail

HOST=${WIRE_HOST:-cloudflare-quic.com}
case "$HOST" in
  cloudflare-quic.com|cloudflare.com|example.com) ;;
  *) echo "wire.sh measures only the public endpoints the course names: cloudflare-quic.com, cloudflare.com or example.com" >&2; exit 2 ;;
esac
URL="https://$HOST/cdn-cgi/trace"     # a few hundred bytes of plain text, served by every Cloudflare data centre
LAB=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

need() { command -v "$1" >/dev/null 2>&1 || { echo "wire.sh needs $1: sudo apt install -y $2" >&2; exit 1; }; }
need dig bind9-dnsutils
need curl curl
need openssl openssl
need awk mawk

ms() { awk -v a="$1" -v b="$2" 'BEGIN { printf "%.1f", (a - b) * 1000 }'; }
FMT='%{http_version} %{time_namelookup} %{time_connect} %{time_appconnect} %{time_starttransfer} %{num_connects} %{remote_ip}\n'

# The command that speaks HTTP/3: $CURL_H3, the local curl if it has HTTP/3, curl-h3 (the course's build machine),
# or curl inside the lab's container.
H3=()
if [ -n "${CURL_H3:-}" ]; then read -r -a H3 <<<"$CURL_H3"
elif curl -V 2>/dev/null | grep -q '^Features:.*HTTP3'; then H3=(curl)
elif command -v curl-h3 >/dev/null 2>&1; then H3=(curl-h3)
elif command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  H3=(docker compose -f "$LAB/compose.yaml" run --rm -T wire curl)
fi

echo "The wire, measured from $(uname -n) on $(date -u '+%Y-%m-%d %H:%M UTC') against https://$HOST/"
echo "Tools: $(dig -v 2>&1 | head -1); $(curl -V | head -1 | cut -d' ' -f1-2); $(openssl version | cut -d' ' -f1-2)"
echo

# ------------------------------------------------------------------ DNS
qtime() { awk '/Query time:/ { print $4; exit }'; }
out=$(dig +noall +stats "$HOST" A)
first=$(printf '%s\n' "$out" | qtime)
resolver=$(printf '%s\n' "$out" | awk '/SERVER:/ { sub(/#.*/, "", $3); print $3; exit }')
answer=$(dig +noall +answer +stats "$HOST" A)
second=$(printf '%s\n' "$answer" | qtime)
ttl=$(printf '%s\n' "$answer" | awk '$4 == "A" { print $2; exit }')
ns=$(dig +short NS "$HOST" | head -1)
auth=$(dig +norecurse +noall +stats @"$ns" "$HOST" A | qtime)
echo "DNS (dig, ${HOST}, A records)"
echo "[1]  first lookup through your resolver (${resolver}): ${first} ms"
echo "[2]  the same lookup again a moment later: ${second} ms (TTL left on the answer: ${ttl} s)"
echo "[3]  the answer straight from the authoritative server ${ns%.}: ${auth} ms"
echo

# ------------------------------------------------------------------ HTTP/1.1, HTTP/2, HTTP/3
curl -s --http1.1 -o "$TMP/trace.txt" -w "$FMT" "$URL" >"$TMP/h1.txt"
read -r _ n1 c1 a1 s1 _ ip <"$TMP/h1.txt"
colo=$(awk -F= '$1 == "colo" { print $2 }' "$TMP/trace.txt")
kex=$(awk -F= '$1 == "kex" { print $2 }' "$TMP/trace.txt")
echo "HTTP/1.1 (curl -w, one request on a new connection to ${ip}, Cloudflare data centre ${colo:-unknown}, key exchange ${kex:-unknown})"
echo "     name lookup inside curl: $(ms "$n1" 0) ms"
echo "[4]  TCP handshake: $(ms "$c1" "$n1") ms"
echo "[5]  TLS 1.3 handshake: $(ms "$a1" "$c1") ms"
echo "[6]  request to first byte, after the handshakes: $(ms "$s1" "$a1") ms"
echo "[7]  time to first byte from the start: $(ms "$s1" 0) ms"
echo

curl -s --http2 -o /dev/null -w "$FMT" "$URL" >"$TMP/h2.txt"
read -r v2 n2 c2 a2 s2 _ <"$TMP/h2.txt"
echo "HTTP/${v2} (curl --http2): TCP $(ms "$c2" "$n2") ms, TLS $(ms "$a2" "$c2") ms, first byte after the handshakes $(ms "$s2" "$a2") ms"
echo "[8]  HTTP/2 time to first byte from the start: $(ms "$s2" 0) ms"

if [ ${#H3[@]} -gt 0 ] && "${H3[@]}" -s --http3-only -o /dev/null -w "$FMT" "$URL" >"$TMP/h3.txt" 2>"$TMP/h3.err"; then
  read -r v3 n3 c3 a3 s3 _ <"$TMP/h3.txt"
  echo "HTTP/${v3} (${H3[*]} --http3-only): QUIC and TLS done $(ms "$a3" "$n3") ms after the name lookup, first byte $(ms "$s3" "$a3") ms later"
  echo "[9]  HTTP/3 QUIC and TLS handshake together: $(ms "$a3" "$n3") ms"
  echo "[10] HTTP/3 time to first byte from the start: $(ms "$s3" 0) ms"
else
  echo "[9]  HTTP/3: not measured. ${H3[*]:-No curl with HTTP/3 was found}: $(head -c 200 "$TMP/h3.err" 2>/dev/null | tr '\n' ' ')"
  echo "[10] HTTP/3: not measured (lab step 1 builds the container; on a network that blocks UDP 443, try a phone hotspot)"
fi
echo

# ------------------------------------------------------------------ reuse and multiplexing
curl -s --http2 -o /dev/null -o /dev/null -w '%{urlnum} %{num_connects} %{time_starttransfer}\n' "$URL" "$URL" >"$TMP/reuse.txt"
reuse=$(awk '$1 == 1 { print $3 * 1000; exit }' "$TMP/reuse.txt")
newc=$(awk '$1 == 1 { print $2; exit }' "$TMP/reuse.txt")
echo "Connections"
echo "[11] a second request on the same HTTP/2 connection: time to first byte $(awk -v x="$reuse" 'BEGIN { printf "%.1f", x }') ms (new connections: ${newc})"
P=(-s --parallel -o /dev/null -o /dev/null -o /dev/null -o /dev/null -w '%{num_connects} %{local_port}\n' "$URL" "$URL" "$URL" "$URL")
c11=$(curl --http1.1 "${P[@]}" | awk '{ n += $1; p[$2] = 1 } END { k = 0; for (x in p) k++; print n, k }')
c20=$(curl --http2 "${P[@]}" | awk '{ n += $1; p[$2] = 1 } END { k = 0; for (x in p) k++; print n, k }')
echo "[12] four parallel requests over HTTP/1.1: ${c11% *} connections opened (local ports used: ${c11#* })"
echo "[13] four parallel requests over HTTP/2: ${c20% *} connection(s) opened (local ports used: ${c20#* })"
echo

# ------------------------------------------------------------------ one TLS 1.3 handshake, read message by message
echo | openssl s_client -connect "$HOST:443" -servername "$HOST" -alpn h2,http/1.1 -msg >"$TMP/tls.txt" 2>&1 || true
echo | openssl s_client -connect "$HOST:443" -servername "$HOST" -groups X25519 -msg >"$TMP/tls-x25519.txt" 2>&1 || true
hello() { awk '/^>>> .*Handshake \[length [0-9a-f]+\], ClientHello/ { sub(/.*length /, ""); sub(/\].*/, ""); print; exit }' "$1"; }
hex() { [ -n "$1" ] && printf '%d' "0x$1" || printf 'not seen'; }
echo "TLS 1.3 handshake (openssl s_client -msg), message by message:"
awk '/^(>>>|<<<) TLS 1\.3, Handshake \[length [0-9a-f]+\]/ {
  dir = ($1 == ">>>") ? "client -> server" : "server -> client"
  len = $0; sub(/.*length /, "", len); sub(/\].*/, "", len)
  n = 0; for (i = 1; i <= length(len); i++) n = n * 16 + index("0123456789abcdef", substr(len, i, 1)) - 1
  name = $NF; printf "     %s  %-20s %6d bytes\n", dir, name, n }' "$TMP/tls.txt"
grep -E '^(New,|Negotiated TLS1.3 group|ALPN protocol|SSL handshake has read)' "$TMP/tls.txt" | sed 's/^/     /'
chain=$(grep -cE '^ +[0-9]+ s:' "$TMP/tls.txt" || true)
echo "     certificates in the chain the server sent: ${chain}"
certlen=$(awk '/^<<< .*Handshake \[length [0-9a-f]+\], Certificate$/ { sub(/.*length /, ""); sub(/\].*/, ""); print; exit }' "$TMP/tls.txt")
echo "[14] ClientHello with the default groups ($(awk '/Negotiated TLS1.3 group/ { print $NF; exit }' "$TMP/tls.txt")): $(hex "$(hello "$TMP/tls.txt")") bytes"
echo "[15] ClientHello with classical X25519 only: $(hex "$(hello "$TMP/tls-x25519.txt")") bytes"
echo "[16] Certificate message (the chain of ${chain}): $(hex "$certlen") bytes"
if ! grep -q 'X25519MLKEM768' "$TMP/tls.txt"; then
  echo "     Your OpenSSL did not negotiate X25519MLKEM768 (it needs OpenSSL 3.5 or later). For rows 14 to 16, run the"
  echo "     script in the lab's container: docker compose run --rm wire bash starter/wire.sh"
fi
