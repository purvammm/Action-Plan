#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# shellcheck disable=SC2016  # JMESPath literals (backticks) are single-quoted on purpose
# kl-orders.sh: talks to the order API the way the store app does (the Module 8 helper, with Module 12 additions).
#   ./kl-orders.sh place [--key KEY] [--vpa UPI-ID] [--item PRODUCT:QTY]...   POST /orders (defaults: a new key,
#                                                    st-pun-0042@okaxis, 1 x PR-ATTA-5KG); prints the key it used
#   ./kl-orders.sh get ORD-2026-000187               GET /orders/{id}
#   ./kl-orders.sh wait ORD-2026-000187              waits for that order's kl-order-saga execution to end
#   ./kl-orders.sh load [MINUTES] [SECONDS]          one order every SECONDS (default 10) for MINUTES (default 3)
#   ./kl-orders.sh trace ORD-2026-000187             the order's trace ID from its log line, then its trace as a waterfall
#   ./kl-orders.sh stock                             the stock of ST-PUN-0042, read straight from kl-orders
# In your account, place and get call kl-orders-api with an ID token from token.sh (KL_TOKEN, if set, is used instead,
# so a load run signs in once). On AWS Emulator, which cannot run java25 functions, they run the same handler on this
# machine through LocalApi, against the emulator's DynamoDB and Step Functions, and then do what Lambda does with the
# function's output: the lines it printed go to /aws/lambda/kl-place-order (where CloudWatch Logs extracts the EMF
# metrics and applies the metric filter) and its segment goes to X-Ray. KL_VIA=api sends them to the emulator's
# kl-orders-api instead, and KL_TIMINGS=1 makes LocalApi print how long Init, priming and the request took.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
VIA="${KL_VIA:-}"
if [ -z "$VIA" ]; then VIA=$([ "$ON_EMULATOR" = "1" ] && echo local || echo api); fi

token() { if [ -n "${KL_TOKEN:-}" ]; then echo "$KL_TOKEN"; else "$HERE/token.sh"; fi; }

ship() {   # $1: the folder LocalApi wrote; sends its log lines and its segment where Lambda would
  local dir=$1 stream
  stream="$(date -u +%Y/%m/%d)/[live]localapi"
  if [ -s "$dir/events.json" ] && [ "$(jq length "$dir/events.json")" -gt 0 ]; then
    aws logs create-log-stream --log-group-name "$FN_LOGS" --log-stream-name "$stream" 2> /dev/null || true
    aws logs put-log-events --log-group-name "$FN_LOGS" --log-stream-name "$stream" \
      --log-events "file://$dir/events.json" --query 'rejectedLogEventsInfo' --output text > /dev/null
  fi
  if [ -s "$dir/segments.json" ]; then
    aws xray put-trace-segments --trace-segment-documents "file://$dir/segments.json" \
      --query 'length(UnprocessedTraceSegments)' --output text > /dev/null
  fi
  rm -rf "$dir"
}

local_api() {   # java25 cannot run in the emulator: run the handler here (classes from KL_CODE), then ship its output
  if [ ! -d "$KL_CODE/target/classes" ]; then
    echo "kl-orders.sh: build $KL_CODE first: (cd $KL_CODE && mvn -q -B package)" >&2
    exit 1
  fi
  local trust=() out rc=0 dir
  if [ -n "${AWS_CA_BUNDLE:-}" ] && [ -f "$(dirname "$AWS_CA_BUNDLE")/truststore.p12" ]; then
    trust=("-Djavax.net.ssl.trustStore=$(dirname "$AWS_CA_BUNDLE")/truststore.p12" "-Djavax.net.ssl.trustStoreType=PKCS12")
  fi
  mkdir -p "$WORK"
  dir=$(mktemp -d "$WORK/localapi-XXXXXX")
  # rehearsal/ holds the SDK's global interceptor file, which loads LocalTracing (the stand-in for the layer's spans)
  out=$(TABLE_NAME="$TABLE" SAGA_ARN="$SAGA_ARN" java "${trust[@]}" \
    -cp "$HERE/rehearsal:$KL_CODE/target/classes:$KL_CODE/target/lib/*" com.kiranaloop.orders.LocalApi "$@" --out "$dir" 2>&1) || rc=$?
  ship "$dir"
  printf '%s\n' "$out"
  return "$rc"
}

api() {   # $1 method, $2 path, then extra curl arguments
  if [ "$API_URL" = "None" ]; then
    echo "kl-orders.sh: no $API_NAME yet: run deploy-api.sh first." >&2
    exit 1
  fi
  local method="$1" path="$2" ca=() headers body
  shift 2
  if [ "$ON_EMULATOR" = "1" ] && [ -n "${AWS_CA_BUNDLE:-}" ]; then ca=(--cacert "$AWS_CA_BUNDLE"); fi
  headers=$(mktemp); body=$(mktemp)
  curl -sS "${ca[@]}" -D "$headers" -o "$body" -X "$method" "$API_URL$path" -H "Authorization: Bearer $(token)" "$@"
  echo "HTTP $(head -1 "$headers" | awk '{print $2}') (via $API_NAME)"
  grep -iE '^(location|idempotent-replayed):' "$headers" | tr -d '\r' || true
  cat "$body"; echo
  rm -f "$headers" "$body"
}

place_order() {   # $1 key, $2 UPI ID, then PRODUCT:QTY items
  local key="$1" vpa="$2" lines body
  shift 2
  lines=$(printf '%s\n' "$@" | jq -R -s -c 'split("\n") | map(select(length > 0) | split(":") | {productId: .[0], qty: (.[1] | tonumber)})')
  body=$(jq -n -c --argjson items "$lines" --arg vpa "$vpa" '{items: $items, upiVpa: $vpa}')
  echo "Idempotency-Key: $key"
  if [ "$VIA" = "local" ]; then
    local timings=()
    if [ "${KL_TIMINGS:-0}" = "1" ]; then timings=(--timings); fi
    local_api POST /orders --token "$(token)" --key "$key" --body "$body" "${timings[@]}"
  else
    api POST /orders -H 'Content-Type: application/json' -H "Idempotency-Key: $key" -d "$body"
  fi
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
    if [ ${#items[@]} -eq 0 ]; then items=("PR-ATTA-5KG:1"); fi
    place_order "$key" "$vpa" "${items[@]}" ;;
  get)
    if [ "$VIA" = "local" ]; then local_api GET "/orders/$1" --token "$(token)"; else api GET "/orders/$1"; fi ;;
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
  load)
    minutes="${1:-3}"; every="${2:-10}"
    if ! [[ "$minutes" =~ ^[0-9]+$ && "$every" =~ ^[0-9]+$ ]] || [ "$every" -lt 1 ]; then
      echo "usage: ./kl-orders.sh load [MINUTES] [SECONDS]" >&2; exit 2
    fi
    KL_TOKEN="$(token)"; export KL_TOKEN          # one sign-in for the whole run: an ID token lasts 60 minutes
    end=$(( $(date +%s) + minutes * 60 )); n=0; ok=0
    echo "$(date -u +%H:%M:%S) one order of 1 x PR-ATTA-5KG every $every s for $minutes min"
    while [ "$(date +%s)" -lt "$end" ]; do
      began=$(date +%s)
      out=$(place_order "$(cat /proc/sys/kernel/random/uuid)" st-pun-0042@okaxis PR-ATTA-5KG:1 2>&1 || true)
      code=$(grep -o '^HTTP [0-9]*' <<< "$out" | awk '{print $2}' || true)
      n=$((n + 1)); if [ "$code" = 201 ]; then ok=$((ok + 1)); fi
      echo "$(date -u +%H:%M:%S) HTTP ${code:-none} $(tail -1 <<< "$out" | jq -r '.orderId // .error // empty' 2> /dev/null || true)"
      left=$(( every - ($(date +%s) - began) ))
      if [ "$left" -gt 0 ]; then sleep "$left"; fi
    done
    echo "$(date -u +%H:%M:%S) $ok of $n orders answered 201" ;;
  trace)
    order="${1:-}"
    if [ -z "$order" ]; then echo "usage: ./kl-orders.sh trace ORD-2026-000187" >&2; exit 2; fi
    # 1. The order's log line: every line of kl-place-order carries the X-Ray trace ID of its invocation
    line=$(aws logs filter-log-events --log-group-name "$FN_LOGS" --start-time $(( ($(date +%s) - 21600) * 1000 )) \
      --filter-pattern "{ \$.orderId = \"$order\" && \$.message = \"order placed\" }" --query 'events[0].message' --output json \
      | jq -r '. // empty')
    trace_id=$(jq -r '.traceId // empty' <<< "$line" 2> /dev/null || true)
    if [ -z "$trace_id" ]; then echo "no 'order placed' line with a traceId for $order in $FN_LOGS (last 6 hours)" >&2; exit 1; fi
    echo "log line: $(jq -c '{timestamp, message, orderId, status, latencyMs, traceId}' <<< "$line")"
    # 2. The trace. The saga's segment arrives when its execution ends, so allow X-Ray up to half a minute.
    json='{}'
    for _ in 1 2 3 4 5 6; do
      json=$(aws xray batch-get-traces --trace-ids "$trace_id" --output json)
      if jq -e --arg saga "$SAGA" 'any(.Traces[0].Segments[]?; (.Document | fromjson | .name) == $saga)' <<< "$json" > /dev/null; then break; fi
      sleep 5
    done
    python3 "$HERE/trace-waterfall.py" <<< "$json" ;;
  stock)
    aws dynamodb query --table-name "$TABLE" --consistent-read \
      --key-condition-expression 'PK = :pk AND begins_with(SK, :s)' \
      --expression-attribute-values "{\":pk\":{\"S\":\"STORE#$STORE_ID\"},\":s\":{\"S\":\"STOCK#\"}}" \
      --query 'Items[].[SK.S, qty.N]' --output text | sed 's/^STOCK#//' | paste -sd' ' | sed 's/\t/=/g' ;;
  *)
    echo "usage: ./kl-orders.sh place [--key K] [--vpa V] [--item P:Q]... | get ORD-… | wait ORD-… | load [MIN] [SEC] | trace ORD-… | stock" >&2
    exit 2 ;;
esac
