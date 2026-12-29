#!/usr/bin/env bash
# verify.sh for lab-m08-security: Securing two services with Keycloak.
#
#   ./verify.sh            checks starter/ (your work)
#   ./verify.sh solution   checks the reference solution
#
# Services: PostgreSQL 19 (database "orders") and Keycloak 26.8.4 (realm rasoi-rush from
# ../infra/keycloak/rasoi-rush-realm.json). By default this script starts compose.yaml with Docker
# (profiles db and auth) and removes it again with "docker compose down -v". With
# RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on localhost:RR_PG_PORT (default 5432)
# with a database "orders" and, when RR_KEYCLOAK_URL is set, that Keycloak; it imports the realm
# through the admin API if the realm is missing. Without a Keycloak the live check is skipped.
# Settings from .env (copy .env.example) are read when the file exists. Needs curl.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
which="${1:-starter}"
project="$here/$which"
if [ ! -f "$project/pom.xml" ]; then
  echo "[FAIL] no Maven project in $project (run ./verify.sh or ./verify.sh solution)"
  echo "FAIL"
  exit 1
fi
if [ -f "$here/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$here/.env"
  set +a
fi

failures=0
pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*"; failures=$((failures + 1)); }
skip() { echo "[SKIP] $*"; }

work="$(mktemp -d "${TMPDIR:-/tmp}/verify-m08.XXXXXX")"
log="$work/build.log"
compose() { docker compose -f "$here/compose.yaml" --profile db --profile auth "$@"; }
use_docker=false
pids=()
cleanup() {
  for pid in "${pids[@]:-}"; do [ -n "$pid" ] && kill "$pid" >/dev/null 2>&1 || true; done
  if [ "$use_docker" = "true" ]; then compose down -v >/dev/null 2>&1 || true; fi
  rm -rf "$work"
}
trap cleanup EXIT

# 1. PostgreSQL and Keycloak: Docker Compose on a laptop, or provided from outside.
pg_user="${POSTGRES_USER:-rasoi}"
pg_password="${POSTGRES_PASSWORD:-rasoi}"
kc_url=""
if [ "${RR_EXTERNAL_SERVICES:-false}" = "true" ]; then
  pg_port="${RR_PG_PORT:-${POSTGRES_PORT:-5432}}"
  kc_url="${RR_KEYCLOAK_URL:-}"
  pass "PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port $pg_port; Keycloak: ${kc_url:-none given}"
else
  pg_port="${POSTGRES_PORT:-5432}"
  kc_url="http://localhost:${KEYCLOAK_PORT:-8180}"
  if ! command -v docker >/dev/null 2>&1; then
    fail "docker not found: start Docker Desktop or Docker Engine, or set RR_EXTERNAL_SERVICES=true and RR_PG_PORT"
    echo "FAIL"
    exit 1
  fi
  use_docker=true
  if compose up -d --wait >"$log" 2>&1; then
    pass "PostgreSQL 19 and Keycloak 26.8.4 started with Docker Compose (ports $pg_port and ${KEYCLOAK_PORT:-8180})"
  else
    fail "docker compose up failed (are ports $pg_port and ${KEYCLOAK_PORT:-8180} free? set them in .env):"
    tail -n 5 "$log" | sed 's/^/        /'
    echo "FAIL"
    exit 1
  fi
fi
# The tests use this database instead of starting a Testcontainers PostgreSQL of their own.
export RR_EXTERNAL_SERVICES=true
export SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:$pg_port/orders"
export SPRING_DATASOURCE_USERNAME="$pg_user"
export SPRING_DATASOURCE_PASSWORD="$pg_password"

# 2. Build and test both services (the tests sign their own tokens: no Keycloak needed). Failed tests
#    do not stop the build here, so both modules report and the jars exist for the live check.
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true) >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))

# count ATTRIBUTE CLASS-GLOB: sums a <testsuite> attribute over the Surefire XML reports of all modules.
count() {
  local sum=0 file value
  for file in "$project"/*/target/surefire-reports/TEST-$2.xml; do
    [ -f "$file" ] || continue
    value="$(sed -n "s/.*<testsuite [^>]*[[:space:]]$1=\"\([0-9]*\)\".*/\1/p" "$file" | head -n 1)"
    sum=$((sum + ${value:-0}))
  done
  echo "$sum"
}
# failed_tests CLASS-GLOB: the names of the failed test methods, comma-separated.
failed_tests() {
  local file
  for file in "$project"/*/target/surefire-reports/TEST-$1.xml; do
    [ -f "$file" ] || continue
    awk '/<testcase /{ match($0, /name="[^"]*"/); name = substr($0, RSTART + 6, RLENGTH - 7); open = 1 }
         open && /<(failure|error)[ >]/ { print name; open = 0 }
         /<\/testcase>|<testcase [^>]*\/>/ { open = 0 }' "$file"
  done | awk '!seen[$0]++' | paste -sd, - | sed 's/,/, /g'
}
# first_problems: up to three distinct failed assertions or compiler errors from the build log.
first_problems() {
  awk '
    /^\[ERROR\] (Failures|Errors): *$/ { block = 1; next }
    block && /^\[ERROR\]   / { if (entry != "") print entry; entry = substr($0, 11); sub(/[ \t]+$/, "", entry); next }
    block && /^\[(ERROR|INFO|WARNING)\]/ { if (entry != "") print entry; entry = ""; block = 0; next }
    block { gsub(/^[ \t]+|[ \t]+$/, ""); if ($0 != "") entry = entry " " $0; next }
    /^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]/ { print substr($0, 9) }
    END { if (entry != "") print entry }
  ' "$log" | awk '!seen[$0]++' | head -n 3 | cut -c1-200 | sed 's/^/        /' || true
}
tests="$(count tests '*')"
failed=$(( $(count failures '*') + $(count errors '*') ))
skipped="$(count skipped '*')"
if [ "$build_status" -eq 0 ] && [ "$failed" -eq 0 ] && [ "$tests" -gt 0 ]; then
  pass "./mvnw verify: $tests tests in catalogue-service and order-service, 0 failed, $skipped skipped ($seconds s)"
else
  fail "./mvnw verify: $tests tests, $failed failed, $skipped skipped ($seconds s); first problems:"
  first_problems
fi

# 3. The security tests, by what they protect. Each line lists the tests that still fail.
category() { # category GLOB "what it proves" STEP
  local n bad names
  n="$(count tests "$1")"
  bad=$(( $(count failures "$1") + $(count errors "$1") ))
  if [ "$n" -eq 0 ]; then
    fail "$2: no tests ran ($1)"
  elif [ "$bad" -eq 0 ]; then
    pass "$2 ($n of $n tests)"
  else
    names="$(failed_tests "$1")"
    fail "$2: $bad of $n tests fail ($3): $names"
  fi
}
security="$(( $(count tests '*TokenValidationTest') + $(count tests '*ScopeTest') + $(count tests '*OwnershipTest') + $(count tests '*CorsTest') + $(count tests '*ActuatorLockdownTest') ))"
category '*TokenValidationTest' "tokens: no token, expired, wrong audience, wrong issuer, unpublished key, edited payload and unsigned tokens get 401" "step 2"
category '*ScopeTest' "scopes: orders:read, orders:write and catalogue:write enforced with 403; the catalogue stays public" "step 3"
category '*OwnershipTest' "ownership: Rohan gets 404 for Ananya's order and cannot change its delivery note; lists show only the caller's orders" "step 4"
category '*CorsTest' "CORS: preflight from http://localhost:5173 allowed, from https://evil.example refused; catalogue readable cross-origin" "step 5"
category '*ActuatorLockdownTest' "Actuator: health open without details, env 403 for customers, values masked for operators" "step 6"
if [ "$security" -ge 15 ]; then
  pass "$security security tests in all (15 or more required)"
else
  fail "only $security security tests ran (15 or more required)"
fi
exposed="$(grep -hE '^management\.endpoints\.web\.exposure\.include=' "$project"/*/src/main/resources/application.properties 2>/dev/null | sed 's/.*=//' | sort -u | paste -sd' ' - || true)"
case "$exposed" in
  *'*'*) fail "Actuator exposure is '$exposed' in application.properties: list the endpoints instead (step 6)" ;;
esac

# 4. Live check: real Keycloak tokens for two users and the back office, against both services.
http_status() { # http_status METHOD URL TOKEN [JSON BODY]: prints the status; headers and body in $work
  local args=(-s -o "$work/body" -D "$work/headers" -w '%{http_code}' -X "$1")
  [ -n "$3" ] && args+=(-H "Authorization: Bearer $3")
  [ -n "${4:-}" ] && args+=(-H 'Content-Type: application/json' --data "$4")
  curl "${args[@]}" "$2" 2>/dev/null || true
}
json_field() { sed -n "s/.*\"$1\":\"\([^\"]*\)\".*/\1/p" | head -n 1; }
s256() { # BASE64URL(SHA-256(text)) for the PKCE code challenge, with openssl or sha256sum/shasum
  local hex
  if command -v openssl >/dev/null 2>&1; then
    printf '%s' "$1" | openssl dgst -sha256 -binary | openssl base64 -A | tr '+/' '-_' | tr -d '='
    return
  fi
  if command -v sha256sum >/dev/null 2>&1; then hex="$(printf '%s' "$1" | sha256sum | cut -c1-64)"
  else hex="$(printf '%s' "$1" | shasum -a 256 | cut -c1-64)"; fi
  # shellcheck disable=SC2059
  printf "$(printf '%s' "$hex" | sed 's/../\\x&/g')" | base64 | tr -d '\n=' | tr '+/' '-_'
}
login() { # login USER PASSWORD: the rasoi-web app's authorisation code flow with PKCE; prints the access token
  local jar="$work/cookies-$1" verifier challenge authz page action callback code
  : >"$jar"
  verifier="$(head -c 48 /dev/urandom | base64 | tr '+/' '-_' | tr -d '=\n')"
  challenge="$(s256 "$verifier")"
  authz="$oidc/auth?client_id=rasoi-web&response_type=code&scope=openid&redirect_uri=http://localhost:5173/callback"
  authz="$authz&state=verify-$1&code_challenge=$challenge&code_challenge_method=S256"
  page="$(curl -s -c "$jar" -b "$jar" "$authz")"
  action="$(printf '%s' "$page" | tr -d '\n' | sed -n 's/.*id="kc-form-login"[^>]*action="\([^"]*\)".*/\1/p' | sed 's/&amp;/\&/g')"
  [ -n "$action" ] || return 0
  callback="$(curl -s -c "$jar" -b "$jar" -o /dev/null -w '%{redirect_url}' \
    --data-urlencode "username=$1" --data-urlencode "password=$2" "$action")"
  code="$(printf '%s' "$callback" | sed -n 's/.*[?&]code=\([^&]*\).*/\1/p')"
  [ -n "$code" ] || return 0
  curl -s -d grant_type=authorization_code -d client_id=rasoi-web -d "code=$code" \
    -d redirect_uri=http://localhost:5173/callback -d "code_verifier=$verifier" "$oidc/token" | json_field access_token
}
start_service() { # start_service MODULE: runs its jar on a free port, in the background
  local jar
  jar="$(ls "$project/$1"/target/"$1"-*.jar 2>/dev/null | grep -v plain | head -n 1 || true)"
  [ -n "$jar" ] || return 0
  java -jar "$jar" --server.port=0 --rasoi.keycloak.url="$kc_url" --spring.main.banner-mode=off >"$work/$1.log" 2>&1 &
  pids+=($!)
}
port_of() { # port_of MODULE: waits up to 60 s for "Tomcat started on port N"; prints N, or nothing
  local port="" i
  for i in $(seq 1 120); do
    port="$(sed -n 's/.*Tomcat started on port \([0-9][0-9]*\).*/\1/p' "$work/$1.log" 2>/dev/null | head -n 1)"
    [ -n "$port" ] && break
    sleep 0.5
  done
  echo "$port"
}

if [ -z "$kc_url" ]; then
  skip "live check: no Keycloak (set RR_KEYCLOAK_URL, or run without RR_EXTERNAL_SERVICES to start it with Docker)"
elif [ "$build_status" -ne 0 ]; then
  skip "live check: the build did not produce the two jars (see the first problems above)"
else
  realm="$kc_url/realms/rasoi-rush"
  oidc="$realm/protocol/openid-connect"
  ready=""
  for _ in $(seq 1 180); do
    if curl -sf "$realm/.well-known/openid-configuration" >/dev/null 2>&1; then ready=realm; break; fi
    if [ "$use_docker" = "false" ] && curl -sf "$kc_url/realms/master" >/dev/null 2>&1; then ready=master; break; fi
    sleep 1
  done
  if [ "$ready" = "master" ]; then   # an external Keycloak without the realm: import it with the admin API
    admin="$(curl -s -d grant_type=password -d client_id=admin-cli -d "username=${KEYCLOAK_ADMIN:-admin}" \
      -d "password=${KEYCLOAK_ADMIN_PASSWORD:-admin}" "$kc_url/realms/master/protocol/openid-connect/token" | json_field access_token)"
    curl -s -o /dev/null -H "Authorization: Bearer $admin" -H 'Content-Type: application/json' \
      --data @"$here/../infra/keycloak/rasoi-rush-realm.json" "$kc_url/admin/realms" || true
    curl -sf "$realm/.well-known/openid-configuration" >/dev/null 2>&1 && ready=realm
  fi
  if [ "$ready" != "realm" ]; then
    fail "live check: realm rasoi-rush not available at $kc_url after 180 s"
  else
    ananya="$(login ananya ananya-local-only)" || true
    rohan="$(login rohan rohan-local-only)" || true
    admin_token="$(curl -s -u catalogue-admin:catalogue-admin-local-only -d grant_type=client_credentials "$oidc/token" | json_field access_token)" || true
    if [ -z "$ananya" ] || [ -z "$rohan" ] || [ -z "$admin_token" ]; then
      fail "live check: could not get tokens from $realm (ananya: ${#ananya} chars, rohan: ${#rohan}, catalogue-admin: ${#admin_token}); if an older realm rasoi-rush without the lab's clients exists, remove it (docker compose down -v) and run again"
    else
      pass "Keycloak at $kc_url: tokens for ananya and rohan (authorisation code with PKCE) and catalogue-admin (client credentials)"
      start_service order-service
      start_service catalogue-service
      order_port="$(port_of order-service)"
      catalogue_port="$(port_of catalogue-service)"
      if [ -z "$order_port" ] || [ -z "$catalogue_port" ]; then
        fail "live check: the services did not start (order-service port '${order_port}', catalogue-service port '${catalogue_port}'); see their logs"
      else
        orders="http://localhost:$order_port/orders"
        prices="http://localhost:$catalogue_port/products/RR-SKU-0042/price"
        a_own="$(http_status GET "$orders/RR-PNQ-2027-000123" "$ananya")"
        r_other="$(http_status GET "$orders/RR-PNQ-2027-000123" "$rohan")"
        r_list="$(http_status GET "$orders/mine" "$rohan")"
        r_numbers="$(grep -o '"orderNumber":"[^"]*"' "$work/body" | sed 's/.*:"\(.*\)"/\1/' | paste -sd' ' - || true)"
        r_count="$(printf '%s' "$r_numbers" | wc -w | tr -d ' ')"
        r_patch="$(http_status PATCH "$orders/RR-PNQ-2027-000123/delivery-note" "$rohan" '{"note":"Hand it to flat 14"}')"
        if [ "$a_own" = 200 ] && [ "$r_other" = 404 ] && [ "$r_list" = 200 ] && [ "$r_count" = 1 ] && [ "$r_patch" = 404 ]; then
          pass "live ownership: ananya 200 and rohan 404 on RR-PNQ-2027-000123; rohan's list holds $r_count order ($r_numbers); rohan's PATCH of her delivery note 404"
        else
          fail "live ownership: ananya $a_own and rohan $r_other on RR-PNQ-2027-000123 (want 200, 404); rohan's list $r_list with $r_count order(s) (want 1); his PATCH of her note $r_patch (want 404)"
        fi
        a_price="$(http_status PUT "$prices" "$ananya" '{"price":32.00}')"
        a_reason="$(grep -io 'error="[a-z_]*"' "$work/headers" | head -n 1 || true)"
        b_price="$(http_status PUT "$prices" "$admin_token" '{"price":32.00}')"
        b_orders="$(http_status GET "$orders/mine" "$admin_token")"
        b_reason="$(grep -io 'aud claim is not valid' "$work/headers" | head -n 1 || true)"
        if [ "$a_price" = 403 ] && [ "$b_price" = 200 ] && [ "$b_orders" = 401 ] && [ -n "$b_reason" ]; then
          pass "live scopes and audience: price change 403 for ananya ($a_reason), 200 for catalogue-admin; catalogue-admin's token on order-service 401 ($b_reason)"
        else
          fail "live scopes and audience: price change $a_price for ananya (want 403), $b_price for catalogue-admin (want 200); catalogue-admin's token on order-service $b_orders (want 401, aud)"
        fi
      fi
    fi
  fi
fi

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
