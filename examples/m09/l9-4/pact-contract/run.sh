#!/usr/bin/env bash
# 1. order-service (consumer) runs its Pact test: Pact's mock server answers, and the pact file is written.
# 2. payment-service (provider) replays that pact against itself on a random port: verification passes.
# 3. A provider developer renames "status" to "state" in the response: verification fails before release.
set -uo pipefail
here=$(pwd)
echo '$ (cd order-service && ./mvnw test)'
(cd order-service && "$MVNW" -ntp -o test 2>&1) | grep -E '^\[(INFO|ERROR)\] Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$'
echo '$ jq ... order-service/target/pacts/order-service-payment-service.json'
jq -r '"pact specification " + .metadata.pactSpecification.version + ", " + .consumer.name + " -> " + .provider.name,
  (.interactions[0] |
    "  given:    " + .providerStates[0].name,
    "  request:  " + .request.method + " " + .request.path + " " + (.request.body.content | tostring),
    "  response: " + (.response.status | tostring) + " " + (.response.body.content | tostring),
    "  matchers: " + ([.request.matchingRules.body, .response.matchingRules.body | to_entries[] | .key + " " + (.value.matchers[0] | .match + (if .regex then " " + .regex else "" end))] | join(", ")))' \
  order-service/target/pacts/order-service-payment-service.json
echo
verify() {
  "$MVNW" -ntp -o test 2>&1 | awk '
    /^Verifying a pact between/ { show = 1 }
    show && /^ *(Verifying|Given|a capture request|returns|has )/ { print }
    show && /^  \[Using File / { sub(/File .*\//, "File "); print }
    /^Failures:/ && !seen++ { fail = 1; next }
    fail && (/^1\) / || /^ +1\.1\) /) { print; next }
    fail && /^        [{}+-]/ { print; if ($0 ~ /^        }$/) fail = 0; next }
    /^\[(INFO|ERROR)\] Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$/ { print }
  '
}
echo '$ (cd payment-service && ./mvnw test)'
(cd payment-service && verify)
echo
echo '$ sed -i "s/String status) {/String state) {/" PaymentController.java && ./mvnw test'
work=$(mktemp -d)
cp -r payment-service "$work/payment-service" && cp -r order-service "$work/order-service"
sed -i 's/BigDecimal amount, String status) {/BigDecimal amount, String state) {/' \
  "$work/payment-service/src/main/java/in/rasoirush/payment/PaymentController.java"
(cd "$work/payment-service" && verify)
rm -rf "$work"
