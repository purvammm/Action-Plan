#!/usr/bin/env bash
# Two suites for the same two rule classes: JaCoCo coverage first, then PIT mutation testing.
set -uo pipefail
for suite in WeakRulesTest RulesTest; do
  echo "=== suite: $suite"
  echo "\$ ./mvnw test -Dsuite=$suite      # JaCoCo report: target/site/jacoco/jacoco.csv"
  rm -f target/jacoco.exec   # prepare-agent appends by default: start each suite from empty data
  "$MVNW" -ntp -o -q test "-Dsuite=$suite" > /dev/null 2>&1
  awk -F, 'NR > 1 && $3 !~ /\./ {
      printf "  %-16s lines %d/%d   branches %d/%d\n", $3, $9, $8 + $9, $7, $6 + $7 }' target/site/jacoco/jacoco.csv
  echo "\$ ./mvnw test-compile org.pitest:pitest-maven:mutationCoverage -Dsuite=$suite"
  { "$MVNW" -ntp -o test-compile org.pitest:pitest-maven:mutationCoverage "-Dsuite=$suite" 2>&1 || true; } \
    | grep -E '^>> (Line Coverage|Generated [0-9]+ mutations|Mutations with no coverage)|BUILD|below threshold' \
    | sed -E 's/^\[(INFO|ERROR)\] //; s/^Failed to execute goal .*: (Mutation score .*) -> \[Help 1\]$/\1/'
  grep "status='SURVIVED'" target/pit-reports/mutations.xml \
    | sed -E "s/.*<sourceFile>([^<]+)<.*<mutatedMethod>([^<]+)<.*<lineNumber>([0-9]+)<.*<description>([^<]+)<.*/  SURVIVED \1:\3 \2(): \4/" \
    | sort
  echo
done
