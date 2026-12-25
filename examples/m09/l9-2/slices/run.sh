#!/usr/bin/env bash
# Five test classes, one per kind of test context. Needs PostgreSQL (SPRING_DATASOURCE_URL is set by the sandbox).
set -euo pipefail
"$MVNW" -ntp -o test -Dsurefire.runOrder=alphabetical \
  | grep -E '^(>>|\[INFO\] (Running|Tests run:))' \
  | sed -E 's/^\[INFO\] Running in\.rasoirush\.order\./--- /; s/, Time elapsed: [0-9.]+ s -- in .*//'
