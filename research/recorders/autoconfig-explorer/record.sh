#!/usr/bin/env bash
# Records research/recordings/autoconfig-explorer.json for the autoconfig-explorer simulator
# (lesson 3.2).
#
#   ./record.sh OUT_FILE
#
# Builds the PaySetu starter and checkout-app (Spring Boot 4.2.1) with Maven, then record.mjs
# starts checkout-app once for every valid combination of toggles (Micrometer and Jackson on the
# classpath or not, three properties, two user beans: 144 starts) and keeps the relevant entries
# of each condition evaluation report. Needs a JDK 25 and Node.js 20+; Maven comes from ./mvnw.
# No database. Nothing recorded is volatile, so two runs give the same bytes; meta.recordedAt
# keeps the committed date while the recorded content stays the same.
set -euo pipefail
out="$(realpath -m "${1:?usage: record.sh OUT_FILE}")"
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"
./mvnw -q -ntp -B package -DskipTests
node record.mjs "$out" "$here/../../recordings/autoconfig-explorer.json"
