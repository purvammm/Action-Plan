#!/usr/bin/env bash
# Builds the starter and the application, then starts the application three ways.
set -euo pipefail

# Prints the condition-report entries whose heading contains $1, plus the ">>" lines.
report_for() {
  awk -v pat="$1" '/^>>/ {print; show = 0; next}
                   /^   [A-Za-z]/ {show = index($0, pat) > 0}
                   show && NF {print}'
}

echo '$ ./mvnw verify'
"$MVNW" -B -ntp -o verify | grep -E 'Tests run:|Building .* \[|BUILD' | sed 's/^\[INFO\] //'
cd checkout-app

echo
echo '$ java -jar target/app.jar --debug | report_for PaySetu'
java -jar target/app.jar --debug | report_for PaySetu
echo
echo '$ java -jar target/app.jar --debug --spring.profiles.active=dev | report_for PaySetu'
java -jar target/app.jar --debug --spring.profiles.active=dev | report_for PaySetu
echo
echo '$ java -jar target/app.jar --debug --rasoi.paysetu.enabled=false | report_for PaySetu'
java -jar target/app.jar --debug --rasoi.paysetu.enabled=false | report_for PaySetu
