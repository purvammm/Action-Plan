#!/usr/bin/env bash
# Two SecurityFilterChain beans, traced: which chain each request takes and every filter it passes.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
start
# Shorten the long log lines to the parts that matter
trim() {
  sed -E -e "s/DefaultSecurityFilterChain defined as '([a-zA-Z]+)' in .* \(([0-9]+\/[0-9]+)\)$/'\1' (\2)/" \
         -e 's/FactorGrantedAuthority \[authority=([A-Z_]+), issuedAt=[^]]+\]/\1/g' \
         -e 's/(UsernamePasswordAuthenticationToken) \[Principal=.*Username=([a-z]+),.*, Granted Authorities=(\[[A-Z_, ]+\])\]( .*)?$/\1 [Principal=\2, Granted Authorities=\3]\4/' \
         -e 's/using org\.springframework\.security\.authorization\.([A-Za-z]+)@[0-9a-f]+/using \1/'
}
mark() { echo "--- request $1 ---" >> target/app.log; }

echo '# Start-up: one line per chain, in @Order order'
grep 'Will secure' target/app.log | sed -E 's/^.*: Will secure (.*) with filters: (.*)$/\1\n\2/' |
  awk 'NR % 2 == 1 { chain++; print "chain " chain ": " $0; next } { n = split($0, f, ", "); for (i = 1; i <= n; i++) printf "  %2d %s\n", i, f[i] }'

echo '# Request A: Ananya reads an order'
mark A
say "curl -s -u ananya:rasoi-demo-2027 \$BASE/orders/RR-PNQ-2027-000123; echo"
sleep 0.3
sed -n '/--- request A ---/,$p' target/app.log | grep -E 'FilterChainProxy|BasicAuthenticationFilter|AuthorizationManager' | trim

echo '# Request B: Ananya asks for /actuator/env'
mark B
say "curl -s -o /dev/null -w '%{http_code}\n' -u ananya:rasoi-demo-2027 \$BASE/actuator/env"
sleep 0.3
sed -n '/--- request B ---/,$p' target/app.log | grep -E 'Trying to match|Securing|Checking authorization|ExceptionTranslationFilter : Sending' | trim

echo '# Request C: no credentials, as curl and as a browser'
say "curl -s -i \$BASE/orders/RR-PNQ-2027-000123 | grep -i -E '^(HTTP|www-authenticate|set-cookie)'"
say "curl -s -i -H 'Accept: text/html' \$BASE/orders/RR-PNQ-2027-000123 | grep -i -E '^(HTTP|location)'"
stop
