#!/usr/bin/env bash
# payment-service on PostgreSQL: retries, a changed body and a concurrent duplicate.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
start
say "pay() { curl -s -w ' -> %{http_code}\n' -X POST \$BASE/payments -H 'Content-Type: application/json' -H 'X-Client-Id: rasoi-android' \"\$@\"; }"
say "BODY='{\"orderNumber\":\"RR-PNQ-2027-000123\",\"amount\":60.00,\"upiId\":\"ananya@paysetu\"}'"
say "K1='\"8e03978e-40d5-43e8-bc93-6894a57f9324\"'; K2='\"0b7c2d4e-91aa-4f3e-8d21-5c6f7a8b9c0d\"'"
echo '# No key, then the same key three times (the third time with a different amount)'
say 'pay -d "$BODY"'
say 'pay -H "Idempotency-Key: $K1" -d "$BODY"'
say 'pay -H "Idempotency-Key: $K1" -d "$BODY"'
say 'pay -H "Idempotency-Key: $K1" -d "${BODY/60.00/600.00}"'
echo '# A new key sent twice, 200 ms apart, while PaySetu takes 1 s'
say '(pay -H "Idempotency-Key: $K2" -d "$BODY" &); sleep 0.2; pay -H "Idempotency-Key: $K2" -d "$BODY"; sleep 1.5'
echo '# What actually happened, seen from the database'
say "psql -X -A -t -c 'SELECT count(*) FROM paysetu_charge'"
say "psql -X -A -c 'SELECT key, status, response_status FROM idempotency_key ORDER BY created_at'"
stop
