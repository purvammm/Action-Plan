#!/usr/bin/env bash
# Topics, partitions, keys and a consumer group with the Kafka 4.4 command-line tools.
set -uo pipefail
KAFKA="$RR_KAFKA_BOOTSTRAP"        # localhost:9092 on a laptop
say() { printf '$ %s\n' "$1"; eval "$1"; }

say "kafka-features.sh --bootstrap-server \$KAFKA describe | grep -E 'group.version|share.version' | awk '{print \$2, \$7, \$8}'"
say "kafka-topics.sh --bootstrap-server \$KAFKA --create --topic order-events --partitions 3 --replication-factor 1"
say "kafka-topics.sh --bootstrap-server \$KAFKA --describe --topic order-events | grep Partition: | cut -f2-5"
say "kafka-console-producer.sh --bootstrap-server \$KAFKA --topic order-events --reader-property parse.key=true --reader-property key.separator='|' < events.txt"
say "kafka-console-consumer.sh --bootstrap-server \$KAFKA --topic order-events --group notification-service --from-beginning --max-messages 6 --formatter-property print.partition=true --formatter-property print.offset=true --formatter-property print.key=true 2>&1 | sort"
say "kafka-consumer-groups.sh --bootstrap-server \$KAFKA --describe --group notification-service 2>&1 | grep -v '^\$' | cut -c1-96"
say "echo 'RR-PNQ-2027-000126|{\"type\":\"OrderPlaced\",\"customer\":\"Ananya\"}' | kafka-console-producer.sh --bootstrap-server \$KAFKA --topic order-events --reader-property parse.key=true --reader-property key.separator='|'"
say "kafka-consumer-groups.sh --bootstrap-server \$KAFKA --describe --group notification-service 2>&1 | grep -v '^\$' | cut -c1-96"
