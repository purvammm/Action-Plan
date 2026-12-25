#!/usr/bin/env bash
# Four tests that fail on purpose, run by Surefire with Mockito NOT configured as an agent.
# Prints the JVM and Mockito warnings once, then each failure message without its stack trace.
set -uo pipefail
"$MVNW" -ntp -o test > target-test.log 2>&1
echo '--- warnings printed by the forked test JVM'
grep -E '^(Mockito is currently self-attaching|WARNING: (A Java agent has been loaded dynamically|Dynamic loading))' target-test.log \
  | sed -E 's#\(/.*/(byte-buddy-agent-[0-9.]+\.jar)\)#(\1)#; s#(the inline-mock-maker\.).*#\1 ...#' | sort
awk '
  /<<< (FAILURE|ERROR)!/ && !/Tests run:/ { sub(/^\[ERROR\] in\.rasoirush\.order\.FailuresThatTeachTest\./, ""); sub(/ -- Time elapsed.*<<< /, "  <<< "); print "--- " $0; show = 1; next }
  show && (/^\tat / || /^Typically,/ || /^\[INFO\]/) { show = 0 }
  show && NF { print }
' target-test.log
grep -E '^\[ERROR\] Tests run: [0-9]+, ' target-test.log | tail -1
rm -f target-test.log
