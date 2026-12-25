#!/usr/bin/env bash
# payment-service with and without its mounted secret, and with two timeout settings.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1
rm -rf secrets
export RASOI_SECRETS_DIR=secrets/

echo '$ export RASOI_SECRETS_DIR=secrets/'
echo '$ java -jar target/app.jar        # the secret is not mounted yet'
java -jar target/app.jar 2>&1 | sed -n '/APPLICATION FAILED TO START/,/^Update your/p' | grep -v '^$'
echo
echo '$ mkdir -p secrets/rasoi/paysetu && printf %s "whsec_PNQ_7f3a9c21" > secrets/rasoi/paysetu/webhook-secret'
mkdir -p secrets/rasoi/paysetu && printf %s "whsec_PNQ_7f3a9c21" > secrets/rasoi/paysetu/webhook-secret
echo '$ java -jar target/app.jar'
java -jar target/app.jar
echo '$ java -jar target/app.jar --rasoi.defaults.http-timeout=5s'
java -jar target/app.jar --rasoi.defaults.http-timeout=5s
echo '$ java -jar target/app.jar --rasoi.defaults.http-timeout=5s --rasoi.paysetu.timeout=2s'
java -jar target/app.jar --rasoi.defaults.http-timeout=5s --rasoi.paysetu.timeout=2s
rm -rf secrets
