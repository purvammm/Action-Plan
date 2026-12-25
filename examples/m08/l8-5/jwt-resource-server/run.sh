#!/usr/bin/env bash
# order-service as a resource server: which tokens get in, why the others do not, and key rotation.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
"$MVNW" -q -ntp -o dependency:build-classpath -Dmdep.outputFile=target/cp.txt -Dmdep.includeScope=runtime || exit 1
java -cp "$(cat target/cp.txt)" tools/TokenMint.java target/issuer || exit 1

# The "identity provider": a static JWK Set served over HTTP (JDK's jwebserver)
mkdir -p target/issuer/www && cp target/issuer/jwks-current.json target/issuer/www/jwks.json
jwebserver -b 127.0.0.1 -p 0 -d "$PWD/target/issuer/www" > target/jwks.log 2>&1 &
JWKS_SERVER=$!
for _ in $(seq 1 100); do JP=$(grep -oP 'port \K[0-9]+' target/jwks.log) && break; sleep 0.1; done
start --spring.security.oauth2.resourceserver.jwt.jwk-set-uri="http://127.0.0.1:$JP/jwks.json"

call() {   # call <token file> <label>: status, then the body or the reason from WWW-Authenticate
  local status
  status=$(curl -s -o target/body -D target/headers -w '%{http_code}' \
    -H "Authorization: Bearer $(cat "target/issuer/$1.jwt")" "$BASE/orders/mine")
  if [ "$status" = 200 ]; then
    printf '%-34s %s %s\n' "$2" "$status" "$(cat target/body)"
  else
    printf '%-34s %s %s\n' "$2" "$status" "$(grep -i '^WWW-Authenticate' target/headers | tr -d '\r' |
      grep -o -E 'error="[^"]*"|error_description="[^"]*"' | paste -sd' ' -)"
  fi
}

echo '# GET /orders/mine with each token'
call valid            'valid (Ananya, orders:read)'
call expired-30s      'expired 30 s ago'
call expired-2m       'expired 2 min ago'
call wrong-aud        'aud = catalogue-service'
call wrong-iss        'iss = login.example.com'
call no-scope         'scope without orders:read'
call alg-none         'alg = none'
call hs256-public-key 'HS256 keyed with the public key'
call edited-payload   'payload edited after signing'
call next-key         'signed with new key rr-2027-01'
echo '# rotation: the issuer publishes both keys (kid rr-2026-12 and rr-2027-01)'
cp target/issuer/jwks-rotated.json target/issuer/www/jwks.json
call next-key         'signed with new key rr-2027-01'
call valid            'signed with old key rr-2026-12'
echo "JWK Set downloads seen by the issuer: $(grep -c 'GET /jwks.json' target/jwks.log)"

echo '# One valid request through the filter chain (TRACE and DEBUG lines)'
echo '--- trace ---' >> target/app.log
curl -s -o /dev/null -H "Authorization: Bearer $(cat target/issuer/valid.jwt)" "$BASE/orders/mine"
sleep 0.3
sed -n '/--- trace ---/,$p' target/app.log | grep -v -- '--- trace' |
  grep -E 'FilterChainProxy|BearerTokenAuthenticationFilter|ProviderManager|JwtAuthenticationProvider|AuthorizationManager' |
  sed -E -e "s/DefaultSecurityFilterChain defined as '([a-zA-Z]+)' in .* matching \[([^]]*)\].*$/'\1' matching [\2]/" \
         -e 's/FactorGrantedAuthority \[authority=([A-Z_]+), issuedAt=[^]]+\]/\1/g' \
         -e 's/(JwtAuthenticationToken) \[Principal=.*, Granted Authorities=(\[[A-Za-z_:, ]+\])\]$/\1 [Principal=sub 8d3e3c5a-...-2c0f4b7e0042, Granted Authorities=\2]/' \
         -e 's/using org\.springframework\.security\.authorization\.([A-Za-z]+)@[0-9a-f]+/using \1/'
echo '# RFC 9728 metadata, served by OAuth2ProtectedResourceMetadataFilter without a token'
curl -s "$BASE/.well-known/oauth-protected-resource" | jq -c .
stop
kill "$JWKS_SERVER" 2>/dev/null; wait "$JWKS_SERVER" 2>/dev/null || true
