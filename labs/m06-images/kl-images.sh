#!/usr/bin/env bash
# kl-images.sh: runs the lab's Java CLI, for example ./kl-images.sh presign-put --store ST-PUN-0042 --product PR-ATTA-5KG
# It runs solution/target/kl-images.jar unless KL_IMAGES_JAR names another build; once your starter/ is complete,
# export KL_IMAGES_JAR="$PWD/starter/target/kl-images.jar" and every step, and verify.sh, uses your code.
# When this shell points at AWS Emulator (source ../tools/emulator-env.sh), Java also trusts the emulator's
# certificate, which the JDK's own trust store does not contain.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
JAR="${KL_IMAGES_JAR:-$HERE/solution/target/kl-images.jar}"
if [ ! -f "$JAR" ]; then
  echo "kl-images: $JAR is missing. Build it first: (cd $(dirname "$(dirname "$JAR")") && mvn -q -B package)" >&2
  exit 1
fi
TRUST=()
if [ -n "${AWS_ENDPOINT_URL:-}" ] && [ -n "${AWS_CA_BUNDLE:-}" ] && [ -f "$(dirname "$AWS_CA_BUNDLE")/truststore.p12" ]; then
  TRUST=("-Djavax.net.ssl.trustStore=$(dirname "$AWS_CA_BUNDLE")/truststore.p12" "-Djavax.net.ssl.trustStoreType=PKCS12")
fi
exec java "${TRUST[@]}" -jar "$JAR" "$@"
