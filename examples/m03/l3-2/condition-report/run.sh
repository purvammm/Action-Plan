#!/usr/bin/env bash
# Starts catalogue-service three ways and reads the condition report of the broken one.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests

echo '$ java -jar target/app.jar'
java -jar target/app.jar
echo
echo '$ java -jar target/app.jar --spring.profiles.active=own-mapper'
java -jar target/app.jar --spring.profiles.active=own-mapper
echo
echo '$ java -jar target/app.jar --spring.profiles.active=own-mapper --debug > report.log'
java -jar target/app.jar --spring.profiles.active=own-mapper --debug > report.log
# Count the entries in each section of the CONDITIONS EVALUATION REPORT.
awk '/^Positive matches:/ {s = "p"} /^Negative matches:/ {s = "n"} /^Exclusions:/ {s = "e"} /^Unconditional classes:/ {s = "u"}
     s == "p" && /^   [A-Za-z].* matched:$/ {p++}
     s == "n" && /^   [A-Za-z].*:$/ {n++}
     s == "u" && /^    org\./ {u++}
     END {printf "report.log: %d positive matches, %d negative matches, %d unconditional classes\n", p, n, u}' report.log
echo "\$ grep -A 2 -e '#jsonMapperBuilder' -e '#jacksonJsonMapper' report.log"
grep -A 2 -e '#jsonMapperBuilder' -e '#jacksonJsonMapper' report.log | grep -v -e '^--$' -e '^$'
rm report.log
echo
echo '$ java -jar target/app.jar --spring.profiles.active=customizer'
java -jar target/app.jar --spring.profiles.active=customizer
