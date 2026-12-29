#!/usr/bin/env bash
# Records research/recordings/bean-lifecycle.json for the bean-lifecycle simulator (lesson 2.2).
#
#   ./record.sh OUT_FILE
#
# Builds and runs a Spring Boot 4.2.1 application whose StockCache bean logs every lifecycle
# callback (src/main/java/in/rasoirush/inventory), then turns the log into JSON with jq.
# Needs a JDK 25 and jq; Maven comes from ./mvnw. No database or network service.
# Nothing in the output is volatile (no times, ports or hash codes), so two runs give the same
# bytes. meta.recordedAt keeps the committed date while the recorded content stays the same.
set -euo pipefail
out="$(realpath -m "${1:?usage: record.sh OUT_FILE}")"
here="$(cd "$(dirname "$0")" && pwd)"
committed="$here/../../recordings/bean-lifecycle.json"
cd "$here"

./mvnw -q -ntp -B package -DskipTests
raw="$(mktemp)"
json="$(mktemp)"
trap 'rm -f "$raw" "$json"' EXIT
java -jar target/app.jar > "$raw"

jq -R -s '
  [split("\n")[] | select(length > 0) | split("\t")] as $rows
  | ($rows | map(select(.[0] == "META") | {(.[1]): .[2]}) | add) as $v
  | {
      meta: {
        what: "Lifecycle callbacks of the stockCache singleton (lesson 2.2) in a Spring Boot application, in the order Spring called them",
        ran: "java -jar target/app.jar (research/recorders/bean-lifecycle)",
        versions: { springBoot: $v.springBoot, springFramework: $v.springFramework, java: $v.java },
        recordedAt: null
      },
      steps: [$rows[] | select(.[0] == "STEP") | { n: (.[1] | tonumber), id: .[2], phase: .[3], text: .[4] }]
    }' "$raw" > "$json"

# Keep the committed date when nothing but the date would change.
date="$(date -u +%Y-%m-%d)"
if [ -f "$committed" ] && [ "$(jq -cS 'del(.meta.recordedAt)' "$committed")" = "$(jq -cS 'del(.meta.recordedAt)' "$json")" ]; then
  date="$(jq -r '.meta.recordedAt' "$committed")"
fi
jq --arg d "$date" '.meta.recordedAt = $d' "$json" > "$out"
echo "wrote $out ($(jq '.steps | length' "$out") steps)"
