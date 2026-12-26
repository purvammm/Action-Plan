#!/usr/bin/env bash
# kl-events.sh: runs the lab's Java consumers, for example ./kl-events.sh inventory
# It runs solution/target/kl-events.jar unless KL_EVENTS_JAR names another build; once your starter/ is complete,
# export KL_EVENTS_JAR="$PWD/starter/target/kl-events.jar" and every step, and verify.sh, uses your code.
# When this shell points at AWS Emulator (source ../tools/emulator-env.sh), Java also trusts the emulator's
# certificate, which the JDK's own trust store does not contain.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
JAR="${KL_EVENTS_JAR:-$HERE/solution/target/kl-events.jar}"
if [ ! -f "$JAR" ]; then
  echo "kl-events: $JAR is missing. Build it first: (cd $(dirname "$(dirname "$JAR")") && mvn -q -B package)" >&2
  exit 1
fi
TRUST=()
if [ -n "${AWS_ENDPOINT_URL:-}" ] && [ -n "${AWS_CA_BUNDLE:-}" ] && [ -f "$(dirname "$AWS_CA_BUNDLE")/truststore.p12" ]; then
  TRUST=("-Djavax.net.ssl.trustStore=$(dirname "$AWS_CA_BUNDLE")/truststore.p12" "-Djavax.net.ssl.trustStoreType=PKCS12")
fi
exec java "${TRUST[@]}" -jar "$JAR" "$@"
