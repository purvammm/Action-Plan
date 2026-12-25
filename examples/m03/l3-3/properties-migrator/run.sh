#!/usr/bin/env bash
# The same Boot 3.5 properties file, started on Boot 4.2 without and with the migrator.
set -uo pipefail

echo '$ ./mvnw -q package && java -jar target/app.jar'
"$MVNW" -q -ntp -o package -DskipTests || exit 1
java -jar target/app.jar
echo
echo '$ ./mvnw -q -P migrator package && java -jar target/app.jar'
"$MVNW" -q -ntp -o -P migrator package -DskipTests || exit 1
java -jar target/app.jar | grep -v '^$'
echo
echo '$ java -jar target/app.jar --spring.properties.migrator.fail=on-error'
java -jar target/app.jar --spring.properties.migrator.fail=on-error 2>&1 \
  | grep -E '^ERROR .*Application run failed|IllegalStateException|^>>' | sed 's/^\(.\{160\}\).*/\1/'
echo "exit code: ${PIPESTATUS[0]}"
