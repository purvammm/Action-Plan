#!/usr/bin/env bash
# Run 1 crashes between the database commit and the offset commit; run 2 starts again.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1
echo "== run 1: publish 3 records (one published twice), crash after processing the third"
java -jar target/app.jar --demo.crash-after=RR-BLR-2027-000124
echo "exit code $?"
echo "== committed offsets after the crash"
for g in naive-sms idempotent-sms; do
  kafka-consumer-groups.sh --bootstrap-server "$SPRING_KAFKA_BOOTSTRAP_SERVERS" --describe --group "$g" 2>/dev/null \
    | awk -v g="$g" '$1 == g { printf "%-15s current offset %s, log end %s, lag %s\n", $1, $4, $5, $6 }'
done
echo "== run 2: the restarted service"
java -jar target/app.jar
