#!/usr/bin/env bash
# measure.sh: turns the drill's evidence into the RTO and RPO and writes the drill record.
#   1. reads ReplicationLatency for kl-orders from CloudWatch for the drill's time window, in both directions:
#      in ap-south-1 with ReceivingRegion=ap-south-2 (Mumbai to Hyderabad) and in ap-south-2 with
#      ReceivingRegion=ap-south-1 (back, during the failover). DynamoDB publishes it for every global table at no
#      charge, in milliseconds, aggregated over five minutes (Average, Minimum and Maximum);
#   2. runs rto-rpo.py, which computes both objectives from probe.log, failure.json, failover.json, failback.json
#      and these datapoints, prints them and writes drill-result.json;
#   3. writes the drill record $DRILL_DIR/drill-record.md: the measured values, the evidence behind them and your
#      failback plan, copied from the plan file.
#   ./measure.sh                            the plan in starter/failback-plan.md (EXERCISE 5)
#   ./measure.sh solution/failback-plan.md  the model plan
# Run it after failback.sh, once the probe has stopped. Run it again whenever you change the plan.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
PLAN="${1:-$HERE/starter/failback-plan.md}"
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }
for f in probe.log failure.json failover.json; do
  [ -f "$DRILL_DIR/$f" ] || stop "$DRILL_DIR/$f is missing: run probe.sh, fail-primary.sh and failover-orders.sh first."
done
[ -f "$PLAN" ] || stop "no failback plan at $PLAN"
if [ -f "$DRILL_DIR/probe.pid" ] && kill -0 "$(cat "$DRILL_DIR/probe.pid")" 2> /dev/null; then
  echo "Note: the probe is still running, so the log is still growing. Stop it with Ctrl+C for the final numbers."
fi
[ -f "$DRILL_DIR/failback.json" ] || echo "Note: failback.sh has not run yet; the record will say so."

FIRST=$(awk 'NF && $1 !~ /^#/ { print int($1); exit }' "$DRILL_DIR/probe.log")
FROM=$(date -u -d "@$(( FIRST - 360 ))" +%FT%TZ)       # from six minutes before the probe started
TO=$(date -u -d '+1 minute' +%FT%TZ)
latency() {
  aws cloudwatch get-metric-statistics --region "$1" --namespace AWS/DynamoDB --metric-name ReplicationLatency \
    --dimensions Name=TableName,Value="$TABLE" Name=ReceivingRegion,Value="$2" --start-time "$FROM" --end-time "$TO" \
    --period 300 --statistics Average Maximum --output json
}
NOTE='no datapoints for the five-minute period of the failure'
if [ "$ON_EMULATOR" = "1" ]; then NOTE='no datapoints: AWS Emulator does not publish ReplicationLatency (your account does)'; fi
jq -n --arg note "$NOTE" --argjson to "$(latency "$PRIMARY_REGION" "$DR_REGION")" --argjson back "$(latency "$DR_REGION" "$PRIMARY_REGION")" \
  '{source: "CloudWatch AWS/DynamoDB ReplicationLatency, period 300 s", note: $note, toRecovery: $to, toPrimary: $back}' \
  > "$DRILL_DIR/replication-latency.json"
jq -r '"ReplicationLatency datapoints: \(.toRecovery.Datapoints | length) five-minute period(s) Mumbai to Hyderabad, \(.toPrimary.Datapoints | length) back"' \
  "$DRILL_DIR/replication-latency.json"
echo
python3 "$HERE/rto-rpo.py" "$DRILL_DIR" --write --plan "$PLAN"
