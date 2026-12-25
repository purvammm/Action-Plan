#!/usr/bin/env bash
# Generate two OpenAPI documents with springdoc, then lint both with Spectral as a CI gate would.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
start
say "curl -s \$BASE/v3/api-docs/bare | jq . > target/bare.json"
say "curl -s \$BASE/v3/api-docs/documented | jq . > target/documented.json"
stop
say "jq -r .openapi target/documented.json"
say "jq -c .components.schemas.CreateProduct target/documented.json"
say "lint() { npx --yes @stoplight/spectral-cli@6.17.1 lint \"\$1\" --ruleset .spectral.yaml --fail-severity=warn 2>/dev/null | sed \"s|\$PWD/||\"; }"
say 'lint target/bare.json; echo "exit=$?"'
say 'lint target/documented.json; echo "exit=$?"'
