#!/usr/bin/env bash
# One jar, seven starts: each adds a source with higher precedence than the last.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
rm -rf config
run() { echo "\$ $*"; env "$@"; }

run java -jar target/app.jar
run java -jar target/app.jar --spring.profiles.active=prod
mkdir config && echo 'rasoi.catalogue.page-size=30' > config/application.properties
echo '$ cat config/application.properties'; cat config/application.properties
run java -jar target/app.jar --spring.profiles.active=prod
run RASOI_CATALOGUE_PAGESIZE=40 java -jar target/app.jar --spring.profiles.active=prod
run RASOI_CATALOGUE_PAGESIZE=40 java -Drasoi.catalogue.page-size=45 -jar target/app.jar --spring.profiles.active=prod
run RASOI_CATALOGUE_PAGESIZE=40 java -Drasoi.catalogue.page-size=45 -jar target/app.jar --spring.profiles.active=prod --rasoi.catalogue.page-size=10
rm -rf config
