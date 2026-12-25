#!/usr/bin/env bash
# Runs both test classes and keeps the lines the tests print (#) and Surefire's summaries.
set -o pipefail
"$MVNW" -ntp -o test -Dsurefire.runOrder=alphabetical 2>&1 \
  | grep -E '^(# |\[(INFO|ERROR)\] (Tests run:|BUILD))' \
  | sed -E 's/, Time elapsed: [0-9.]+ s//'
