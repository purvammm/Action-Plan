#!/usr/bin/env bash
# PaySetu played by WireMock on a random port: four behaviours of the real HTTP client, run twice.
set -euo pipefail
echo '$ ./mvnw dependency:tree -Dincludes=org.apache.httpcomponents.client5,org.eclipse.jetty:jetty-client'
"$MVNW" -ntp -o dependency:tree -Dincludes=org.apache.httpcomponents.client5,org.eclipse.jetty:jetty-client \
  | grep -E '^\[INFO\] [a-z|+\\ ]' | grep -v -E 'BUILD|from pom' | sed 's/^\[INFO\] //'
run() {
  "$MVNW" -ntp -o test "$@" | grep -E '^(>>|\[INFO\] Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$)'
}
echo
echo '$ ./mvnw test'
run
echo
echo '$ ./mvnw test -Dspring.http.clients.imperative.factory=jdk'
run -Dspring.http.clients.imperative.factory=jdk
