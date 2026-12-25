#!/usr/bin/env bash
# Nine test classes, one test each, run in @Order order. After each class, prints the last
# "cache statistics" line that spring-test logged (logger org.springframework.test.context.cache at DEBUG).
set -euo pipefail
"$MVNW" -ntp -o test | awk '
  function flush() { if (stats != "") print "   " stats; stats = "" }
  /^\[INFO\] Running / { flush(); sub(/.*\./, ""); print "--- " $0; next }
  /cache statistics/ {
    match($0, /size = [0-9]+/); s = substr($0, RSTART, RLENGTH)
    match($0, /missCount = [0-9]+/); m = substr($0, RSTART, RLENGTH)
    match($0, /hitCount = [0-9]+/); h = substr($0, RSTART, RLENGTH)
    stats = "cache: " s ", " m ", " h; next }
  /^>>/ { print; next }
  /^\[INFO\] Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$/ { flush(); print }
'
