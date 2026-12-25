#!/usr/bin/env bash
# A backend-for-frontend: oauth2Login against a real Keycloak, driven with curl as the browser.
set -uo pipefail
source ./lib.sh
export RR_KEYCLOAK_URL="${RR_KEYCLOAK_URL:-http://localhost:8180}"   # the sandbox sets it; Compose publishes 8180
for _ in $(seq 1 120); do curl -sf "$RR_KEYCLOAK_URL/realms/master" > /dev/null && break; sleep 1; done
bash setup-realm.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
export RR_BFF_SECRET=rasoi-bff-demo-secret
params() { sed 's/[^?]*?//' | tr '&' '\n' | cut -d= -f1 | paste -sd' ' -; }

start
bash setup-realm.sh --redirect-port "$PORT"
JAR=target/cookies.txt; rm -f "$JAR"
c() { curl -s -c "$JAR" -b "$JAR" "$@"; }
echo '# 1. The authorisation request the BFF builds (GET /oauth2/authorization/keycloak)'
AUTHZ=$(c -o /dev/null -w '%{redirect_url}' "$BASE/oauth2/authorization/keycloak")
echo "${AUTHZ%%\?*}"
echo "parameters: $(params <<< "$AUTHZ")"
echo "            $(tr '&' '\n' <<< "${AUTHZ#*\?}" | grep -E '^(client_id|scope|code_challenge_method)=' | paste -sd' ' -)"

echo '# 2. Ananya signs in at Keycloak; the browser comes back with a code'
echo -n 'GET /api/me before login -> '; c -o /dev/null -w '%{http_code}\n' "$BASE/api/me"
ACTION=$(c "$AUTHZ" | grep -o 'id="kc-form-login"[^>]*action="[^"]*"' | sed 's/.*action="//; s/"$//; s/&amp;/\&/g')
CALLBACK=$(c -o /dev/null -w '%{redirect_url}' --data-urlencode username=ananya \
  --data-urlencode password=ananya-demo-only "$ACTION")
echo "Keycloak redirects to: ${CALLBACK%%\?*}?$(params <<< "$CALLBACK" | tr ' ' '&')"
echo '# 3. The BFF swaps the code for tokens (server to server) and starts a session'
c -o /dev/null -D target/callback.headers "$CALLBACK"
tr -d '\r' < target/callback.headers | grep -i -E '^(HTTP/|location|set-cookie)' | sed "s#$BASE##"
echo -n 'GET /api/me -> '; c "$BASE/api/me"; echo
echo '# 4. A state-changing call needs the CSRF token from the XSRF-TOKEN cookie'
echo -n 'POST /api/basket/items, no header       -> '; c -o /dev/null -w '%{http_code}\n' -X POST "$BASE/api/basket/items"
XSRF=$(awk '$6 == "XSRF-TOKEN" { print $7 }' "$JAR")
echo "XSRF-TOKEN cookie: present=$([ -n "$XSRF" ] && echo yes || echo no), HttpOnly=$(grep -q '^#HttpOnly_.*XSRF-TOKEN' "$JAR" && echo yes || echo no)"
echo -n 'POST /api/basket/items, X-XSRF-TOKEN    -> '; c -w ' (%{http_code})\n' -X POST -H "X-XSRF-TOKEN: $XSRF" "$BASE/api/basket/items"
echo '# 5. Headers Spring Security adds to every response'
c -s -D - -o /dev/null "$BASE/api/me" | tr -d '\r' | grep -i -E '^(x-|cache-control|pragma|expires|strict-transport)'
stop
