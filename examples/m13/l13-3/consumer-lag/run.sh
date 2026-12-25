#!/usr/bin/env bash
# The drill "evening consumer lag": where is the lag, and why did two more consumers not help?
set -euo pipefail
B="$RR_KAFKA_BOOTSTRAP"
evening() { # topic key-by
  kafka-topics.sh --bootstrap-server "$B" --create --topic "$1" --partitions 3 --replication-factor 1 > /dev/null
  python3 events.py "$2" | kafka-console-producer.sh --bootstrap-server "$B" --topic "$1" \
    --reader-property parse.key=true --reader-property key.separator='|' > /dev/null
  # notification-service has not processed the evening yet: its committed offsets sit at the start
  kafka-consumer-groups.sh --bootstrap-server "$B" --group "notification-service-$2" --topic "$1" \
    --reset-offsets --to-earliest --execute > /dev/null
  echo "\$ kafka-consumer-groups.sh --describe --group notification-service"
  kafka-consumer-groups.sh --bootstrap-server "$B" --describe --group "notification-service-$2" 2>/dev/null \
    | awk 'NF && $3 ~ /^(PARTITION|[0-9]+)$/ {printf "  %-10s %-15s %-15s %s\n", $3, $4, $5, $6}'
}
echo "== release 37: OrderPlaced keyed by store code"
evening order-events store
echo "  stores per partition:"
kafka-console-consumer.sh --bootstrap-server "$B" --topic order-events --from-beginning --max-messages 2000 \
  --formatter-property print.partition=true --formatter-property print.key=true --formatter-property print.value=false 2> /dev/null \
  | sort | uniq -c | awk '{printf "  %6d  %s %s\n", $1, $2, $3}'
echo "== the fix: OrderPlaced keyed by order ID (ordering is needed per order, not per store)"
evening order-events-by-order order
