#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# shellcheck disable=SC2016  # JMESPath literals (backticks) and '$default' are single-quoted on purpose
# kl-orders.sh: talks to the order API the way the store app does.
#   ./kl-orders.sh place [--key KEY] [--vpa UPI-ID] [--item PRODUCT:QTY]...   POST /orders (defaults: a new key,
#                                                    st-pun-0042@okaxis, 2 x PR-ATTA-5KG); prints the key it used
#   ./kl-orders.sh get ORD-2026-000187               GET /orders/{id}
#   ./kl-orders.sh wait ORD-2026-000187              waits for that order's kl-order-saga execution to end
#   ./kl-orders.sh stock                             the stock of ST-PUN-0042, read straight from kl-orders
# In your account, place and get call kl-orders-api with a fresh ID token from token.sh. On AWS Emulator, which cannot
# run java25 functions, they run the same handler on this machine through LocalApi, against the emulator's DynamoDB
# and Step Functions; KL_VIA=api sends them to the emulator's kl-orders-api instead, and KL_TIMINGS=1 makes LocalApi
# print how long Init, priming (beforeCheckpoint), afterRestore and the request took.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
VIA="${KL_VIA:-}"
if [ -z "$VIA" ]; then VIA=$([ "$ON_EMULATOR" = "1" ] && echo local || echo api); fi

local_api() {   # java25 cannot run in the emulator: run the handler here (classes from KL_CODE)
  if [ ! -d "$KL_CODE/target/classes" ]; then
    echo "kl-orders.sh: build $KL_CODE first: (cd $KL_CODE && mvn -q -B package)" >&2
    exit 1
  fi
  local trust=()
  if [ -n "${AWS_CA_BUNDLE:-}" ] && [ -f "$(dirname "$AWS_CA_BUNDLE")/truststore.p12" ]; then
    trust=("-Djavax.net.ssl.trustStore=$(dirname "$AWS_CA_BUNDLE")/truststore.p12" "-Djavax.net.ssl.trustStoreType=PKCS12")
  fi
  TABLE_NAME="$TABLE" SAGA_ARN="$SAGA_ARN" java "${trust[@]}" -cp "$KL_CODE/target/classes:$KL_CODE/target/lib/*" \
    com.kiranaloop.orders.LocalApi "$@"
}

api() {   # $1 method, $2 path, then extra curl arguments
  if [ "$API_URL" = "None" ]; then
    echo "kl-orders.sh: no $API_NAME yet: run deploy-api.sh first." >&2
    exit 1
  fi
  local method="$1" path="$2" ca=()
  shift 2
  if [ "$ON_EMULATOR" = "1" ] && [ -n "${AWS_CA_BUNDLE:-}" ]; then ca=(--cacert "$AWS_CA_BUNDLE"); fi
  curl -sS "${ca[@]}" -D "$HERE/.headers" -o "$HERE/.body" -X "$method" "$API_URL$path" \
    -H "Authorization: Bearer $(./token.sh)" "$@"
  echo "HTTP $(head -1 "$HERE/.headers" | awk '{print $2}') (via $API_NAME)"
  grep -iE '^(location|idempotent-replayed):' "$HERE/.headers" | tr -d '\r' || true
  cat "$HERE/.body"; echo
  rm -f "$HERE/.headers" "$HERE/.body"
}

cd "$HERE"
cmd="${1:-}"
shift || true
case "$cmd" in
  place)
    key="$(cat /proc/sys/kernel/random/uuid)"; vpa="st-pun-0042@okaxis"; items=()
    while [ $# -gt 0 ]; do
      case "$1" in
        --key) key="$2"; shift 2 ;;
        --vpa) vpa="$2"; shift 2 ;;
        --item) items+=("$2"); shift 2 ;;
        *) echo "kl-orders.sh place: unknown option $1" >&2; exit 2 ;;
      esac
    done
    if [ ${#items[@]} -eq 0 ]; then items=("PR-ATTA-5KG:2"); fi
    lines=$(printf '%s\n' "${items[@]}" | jq -R -s -c 'split("\n") | map(select(length > 0) | split(":") | {productId: .[0], qty: (.[1] | tonumber)})')
    body=$(jq -n -c --argjson items "$lines" --arg vpa "$vpa" '{items: $items, upiVpa: $vpa}')
    echo "Idempotency-Key: $key"
    if [ "$VIA" = "local" ]; then
      timings=(); if [ "${KL_TIMINGS:-0}" = "1" ]; then timings=(--timings); fi
      local_api POST /orders --token "$(./token.sh)" --key "$key" --body "$body" "${timings[@]}"
    else
      api POST /orders -H 'Content-Type: application/json' -H "Idempotency-Key: $key" -d "$body"
    fi ;;
  get)
    if [ "$VIA" = "local" ]; then local_api GET "/orders/$1" --token "$(./token.sh)"; else api GET "/orders/$1"; fi ;;
  wait)
    exec_arn="arn:aws:states:$REGION:$ACCOUNT:execution:$SAGA:$1"
    status=RUNNING
    for _ in $(seq 1 90); do
      status=$(aws stepfunctions describe-execution --execution-arn "$exec_arn" --query status --output text 2> /dev/null || echo MISSING)
      if [ "$status" != "RUNNING" ]; then break; fi
      sleep 1
    done
    if [ "$status" = "MISSING" ]; then echo "$1: no execution of $SAGA with this name"; exit 1; fi
    aws stepfunctions describe-execution --execution-arn "$exec_arn" --query '[name, status, error || output, cause]' --output text \
      | sed 's/\tNone$//'
    echo "states: $(aws stepfunctions get-execution-history --execution-arn "$exec_arn" \
      --query 'events[?ends_with(type, `StateEntered`)].stateEnteredEventDetails.name' --output text | tr '\t' ' ')" ;;
  stock)
    aws dynamodb query --table-name "$TABLE" --consistent-read \
      --key-condition-expression 'PK = :pk AND begins_with(SK, :s)' \
      --expression-attribute-values "{\":pk\":{\"S\":\"STORE#$STORE_ID\"},\":s\":{\"S\":\"STOCK#\"}}" \
      --query 'Items[].[SK.S, qty.N]' --output text | sed 's/^STOCK#//' | paste -sd' ' | sed 's/\t/=/g' ;;
  *)
    echo "usage: ./kl-orders.sh place [--key K] [--vpa V] [--item P:Q]... | get ORD-… | wait ORD-… | stock" >&2
    exit 2 ;;
esac
