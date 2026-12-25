#!/usr/bin/env bash
# The same suite on two machines. Each Flaky* class has a hidden dependency on its environment;
# its fixed twin does not. Surefire runs the *Test classes, Failsafe the *IT classes.
set -uo pipefail
suite() {
  { "$MVNW" -ntp -o verify "$@" 2>&1 || true; } | awk '
    /--- (surefire|failsafe):[0-9.]+:(test|integration-test|verify)/ { sub(/^\[INFO\] /, ""); sub(/ \(default.*/, ""); print "  " $0 }
    /Tests run: .* -- in / {
      line = $0; sub(/^\[(INFO|ERROR|WARNING)\] /, "", line); sub(/, Time elapsed: [0-9.]+ s/, "", line)
      sub(/ <<< FAILURE!/, "", line); sub(/ -- in in\.rasoirush\.order\./, "  ", line); print "    " line }
    /^\[ERROR\] in\.rasoirush\.order\.[A-Za-z]+\.[A-Za-z0-9]+ -- Time elapsed: .* <<< FAILURE!$/ { msg = ""; grab = 1; next }
    grab && /^\tat / { print "      " msg; grab = 0; next }
    grab && NF && !/AssertionFailedError/ { gsub(/^ +/, ""); msg = (msg == "" ? $0 : msg " " $0) }
    /^\[(INFO|ERROR)\] BUILD/ { sub(/^\[(INFO|ERROR)\] /, ""); print "  " $0 }
  '
}
echo '=== developer laptop: IST, idle, method order seed 1730000000'
suite -Dmachine.timezone=Asia/Kolkata -Dsms.latency.ms=300 -Dorder.seed=1730000000
echo
echo '=== busy CI agent: UTC, SMS gateway slower, method order seed 271828182845'
suite -Dmachine.timezone=UTC -Dsms.latency.ms=800 -Dorder.seed=271828182845
