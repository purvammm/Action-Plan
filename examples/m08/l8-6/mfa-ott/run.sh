#!/usr/bin/env bash
# Kavya (support staff) signs in with a password, is sent for a second factor at the refunds page,
# requests a one-time code, submits it, and gets in. curl keeps the session cookie in a jar.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
start
JAR=target/cookies.txt; rm -f "$JAR"
c() { curl -s -c "$JAR" -b "$JAR" "$@"; }
csrf() { c "$BASE$1" | grep -o 'name="_csrf" type="hidden" value="[^"]*"' | head -1 | sed 's/.*value="//; s/"$//'; }
status() { c -o /dev/null -w '%{http_code} %{redirect_url}\n' "$@"; }

echo '# 1. Password: POST /login'
status --data-urlencode username=kavya --data-urlencode password=rasoi-demo-2027 \
  --data-urlencode "_csrf=$(csrf /login)" "$BASE/login" | sed "s#$BASE##g"
echo -n 'GET /me            -> '; c "$BASE/me"; echo
echo -n 'GET /admin/refunds -> '; status "$BASE/admin/refunds" | sed "s#$BASE##g"
echo '# 2. Second factor: POST /ott/generate, then POST /login/ott with the code'
status --data-urlencode username=kavya --data-urlencode "_csrf=$(csrf '/login?factor.type=ott&factor.reason=missing')" \
  "$BASE/ott/generate" | sed "s#$BASE##g"
sleep 0.3
grep 'SMS to' target/app.log | sed -E 's/^INFO +//'
CODE=$(grep -oP 'sign-in code is \K[0-9a-f-]+' target/app.log | tail -1)
status --data-urlencode "token=$CODE" --data-urlencode "_csrf=$(csrf /login/ott)" "$BASE/login/ott" | sed "s#$BASE##g"
echo -n 'GET /admin/refunds -> '; c "$BASE/admin/refunds"; echo
echo '# 3. The same code a second time'
status --data-urlencode "token=$CODE" --data-urlencode "_csrf=$(csrf /login/ott)" "$BASE/login/ott" | sed "s#$BASE##g"
stop
