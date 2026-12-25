#!/usr/bin/env bash
# The released contract (1.4.0) against two candidate documents for 1.5.0, as a CI step would run it.
set -uo pipefail
report() {
  awk '
    /^\[INFO\] =+$/ { started = 1; next }
    started && !/^\[/ { print }
    /^\[(INFO|ERROR)\] BUILD/ { sub(/^\[(INFO|ERROR)\] /, ""); print }
    /Failed to execute goal/ { sub(/^.*: The API/, "The API"); sub(/ -> \[Help 1\]/, ""); print }
  ' | grep -v -E '^-{20,}$|^={20,}$' | sed -E 's/ +$//'
}
for candidate in payments-1.5.0-additive.yaml payments-1.5.0-breaking.yaml; do
  echo "\$ ./mvnw test -DnewSpec=api/$candidate"
  { "$MVNW" -ntp -o test "-DnewSpec=api/$candidate" 2>&1 || true; } | report
  echo
done
