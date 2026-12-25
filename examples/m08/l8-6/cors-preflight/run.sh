#!/usr/bin/env bash
# The same browser requests against two CORS set-ups. curl plays the browser by sending
# the Origin and Access-Control-Request-* headers a browser would add.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
"$MVNW" -q -ntp -o dependency:build-classpath -Dmdep.outputFile=target/cp.txt -Dmdep.includeScope=runtime || exit 1
java -cp "$(cat target/cp.txt)" tools/MintToken.java target/keys || exit 1
TOKEN=$(cat target/keys/ananya.jwt)
KEY=--spring.security.oauth2.resourceserver.jwt.public-key-location=file:target/keys/public.pem
show() { tr -d '\r' | grep -i -E '^(HTTP/|access-control-|vary|www-authenticate)' | sed -E 's/^(WWW-Authenticate: Bearer).*/\1 .../I'; }
preflight() {   # preflight <origin>
  curl -s -i -X OPTIONS "$BASE/orders/mine" -H "Origin: $1" \
    -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization' | show
}

echo '# A. CORS declared to Spring MVC only (rr.cors=mvc)'
start --rr.cors=mvc "$KEY"
echo '$ curl -H "Authorization: Bearer $TOKEN" $BASE/orders/mine          (curl: no Origin, no preflight)'
curl -s -H "Authorization: Bearer $TOKEN" "$BASE/orders/mine"; echo
echo '$ curl -X OPTIONS ... -H "Origin: http://localhost:5173"           (the browser preflight)'
preflight http://localhost:5173
stop

echo '# B. CorsConfigurationSource bean, applied by Spring Security (rr.cors=security)'
start --rr.cors=security "$KEY"
echo '$ curl -X OPTIONS ... -H "Origin: http://localhost:5173"'
preflight http://localhost:5173
echo '$ curl -X OPTIONS ... -H "Origin: https://evil.example"'
preflight https://evil.example
echo '$ curl -H "Origin: http://localhost:5173" -H "Authorization: Bearer $TOKEN" $BASE/orders/mine'
curl -s -i -H 'Origin: http://localhost:5173' -H "Authorization: Bearer $TOKEN" "$BASE/orders/mine" | show
echo '$ curl -H "Origin: https://evil.example" -H "Authorization: Bearer $TOKEN" $BASE/orders/mine'
curl -s -w ' (%{http_code})\n' -H 'Origin: https://evil.example' -H "Authorization: Bearer $TOKEN" "$BASE/orders/mine"
echo '$ curl -H "Origin: http://localhost:5173" $BASE/orders/mine          (expired session: no token)'
curl -s -i -H 'Origin: http://localhost:5173' "$BASE/orders/mine" | show
stop
