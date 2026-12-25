#!/usr/bin/env bash
# The image-import endpoint fetches whatever URL a merchant sends. Run it without and with
# an InetAddressFilter, against three local stand-ins:
#   127.0.0.1  a "cloud metadata service" holding (fake) credentials: must never be reachable
#   127.0.0.2  the merchant's image CDN (allowed for the demo), plus a redirect to 127.0.0.1
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
port_of() { for _ in $(seq 1 100); do grep -oP 'port \K[0-9]+' "$1" && return; sleep 0.1; done; }
jwebserver -b 127.0.0.1 -p 0 -d "$PWD/fixtures/metadata" > target/meta.log 2>&1 & PIDS=$!
jwebserver -b 127.0.0.2 -p 0 -d "$PWD/fixtures/cdn" > target/cdn.log 2>&1 & PIDS="$PIDS $!"
META=$(port_of target/meta.log); CDN=$(port_of target/cdn.log)
RED=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.2",0)); print(s.getsockname()[1])')
SECRET="/latest/meta-data/iam/security-credentials/catalogue-role"
python3 fixtures/redirector.py "$RED" "http://127.0.0.1:$META$SECRET" & PIDS="$PIDS $!"
sleep 0.5

imp() {   # imp <label> <url>
  printf '%-34s ' "$1"
  curl -s -X POST -H 'Content-Type: application/json' -d "{\"url\":\"$2\"}" \
    "$BASE/products/RR-SKU-0042/image-imports" | jq -c 'if .bytes then {bytes, contentType, preview} else {status, detail} end'
}

echo '# A. No address filter (rr.ssrf-filter=off)'
start --rr.ssrf-filter=off
imp 'CDN image' "http://127.0.0.2:$CDN/rr-sku-0042.png"
imp 'metadata service' "http://127.0.0.1:$META$SECRET"
stop
echo '# B. InetAddressFilter.externalAddresses().or("127.0.0.2")'
start
imp 'CDN image' "http://127.0.0.2:$CDN/rr-sku-0042.png"
imp 'metadata service' "http://127.0.0.1:$META$SECRET"
imp 'same, as http://localhost' "http://localhost:$META$SECRET"
imp 'same, as decimal 2130706433' "http://2130706433:$META$SECRET"
imp 'same, as [::ffff:127.0.0.1]' "http://[::ffff:127.0.0.1]:$META$SECRET"
imp 'cloud metadata 169.254.169.254' "http://169.254.169.254$SECRET"
imp 'private network 10.20.0.5' "http://10.20.0.5/admin"
imp 'CDN link that redirects inside' "http://127.0.0.2:$RED/rr-sku-0042.png"
stop
kill $PIDS 2>/dev/null; wait $PIDS 2>/dev/null || true
