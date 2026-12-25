#!/usr/bin/env bash
set -euo pipefail
"$MVNW" -q -ntp -o compile dependency:build-classpath -Dmdep.outputFile=target/cp.txt
java -cp "target/classes:$(cat target/cp.txt)" in.rasoirush.metrics.FleetP99
