#!/usr/bin/env bash
# Build, run the publisher and the three consumer groups, then look at one record on the wire.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
java -jar target/app.jar
echo "== the first record on the wire (headers, key, value)"
kafka-console-consumer.sh --bootstrap-server "$SPRING_KAFKA_BOOTSTRAP_SERVERS" --topic order-events --partition 2 \
  --offset 0 --max-messages 1 --formatter-property print.headers=true --formatter-property print.key=true 2>/dev/null
