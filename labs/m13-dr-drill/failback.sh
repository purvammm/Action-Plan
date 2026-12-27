#!/usr/bin/env bash
# failback.sh: ends the drill and brings Mumbai back, in the order of a failback plan:
#   1. Mumbai returns: removes $DRILL_DIR/primary-down (the probe reaches ap-south-1 again) and puts the normal
#      bucket policy back on the storefront bucket. CloudFront tries the primary first on every request, so the
#      storefront moves back by itself; the origin group stays in place as protection;
#   2. the data comes home before the traffic: waits until every order the probe wrote in Hyderabad during the
#      failover can be read in Mumbai (the global table replicates them back by itself, usually within seconds);
#   3. moves the order traffic back: writes ap-south-1 into $DRILL_DIR/orders-region;
#   4. checks the orders written in Hyderabad in the meantime as well, and records the result in
#      $DRILL_DIR/failback.json. Then stop the probe (Ctrl+C) and run ./measure.sh.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
W="$DRILL_DIR/work"
LOG="$DRILL_DIR/probe.log"
ist() { TZ=Asia/Kolkata date -d "@$1" '+%H:%M:%S'; }
say() { printf '== %s\n' "$*"; }
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }
DAY=$(cat "$DRILL_DIR/day" 2> /dev/null || echo none)
# The probe's orders that Hyderabad acknowledged so far, and those of them that Mumbai can read now
hyderabad_orders() { awk -v r="$DR_REGION" '$3 == "order" && $4 == r && $5 == "ok" { print $6 }' "$LOG" | sort -u; }
in_mumbai() {
  aws dynamodb query --region "$PRIMARY_REGION" --table-name "$TABLE" --consistent-read \
    --key-condition-expression 'PK = :pk AND begins_with(SK, :p)' \
    --expression-attribute-values "{\":pk\":{\"S\":\"STORE#ST-PUN-0042\"},\":p\":{\"S\":\"ORDER#$DAY#ORD-2026-9\"}}" \
    --projection-expression SK --output json | jq -r '.Items[].SK.S | split("#") | last' | sort -u
}
missing() { comm -23 <(hyderabad_orders) <(in_mumbai) | wc -l; }

[ -f "$DRILL_DIR/failure.json" ] || stop "there is no drill to end: fail-primary.sh has not run."
[ ! -f "$DRILL_DIR/failback.json" ] || stop "this drill already ended at $(ist "$(jq -r .ordersBackAt "$DRILL_DIR/failback.json")") IST. Run ./measure.sh."

say "1. Mumbai returns"
STATUS=$(aws dynamodb describe-table --region "$PRIMARY_REGION" --table-name "$TABLE" --query Table.TableStatus --output text)
echo "$TABLE in $PRIMARY_REGION: $STATUS (in a real event: wait until the AWS Health Dashboard and your own checks show Mumbai healthy)"
rm -f "$DRILL_DIR/primary-down"
sed -e "s|BUCKET|$BUCKET|g" -e "s|DISTRIBUTION_ARN|$DIST_ARN|g" "$HERE/policies/storefront-bucket-policy.json" > "$W/bucket-policy.json"
aws s3api put-bucket-policy --bucket "$BUCKET" --policy "file://$W/bucket-policy.json"
BACK_AT=$(date +%s.%3N)
echo "the probe reaches $PRIMARY_REGION again and CloudFront may read $BUCKET again ($(ist "$BACK_AT") IST)"

say "2. Bring the data home: orders written in $DR_REGION must be readable in $PRIMARY_REGION"
WRITTEN=$(hyderabad_orders | wc -l)
started=$(date +%s)
until [ "$(missing)" = "0" ]; do
  if [ $(( $(date +%s) - started )) -gt 120 ]; then stop "$(missing) order(s) written in $DR_REGION are still missing in $PRIMARY_REGION after 2 minutes: keep the traffic in $DR_REGION and check ReplicationLatency."; fi
  sleep 2
done
echo "all $WRITTEN order(s) the probe wrote in $DR_REGION are in $PRIMARY_REGION (checked within $(( $(date +%s) - started )) s)"

say "3. Move the order traffic back to $PRIMARY_REGION"
echo "$PRIMARY_REGION" > "$DRILL_DIR/orders-region"
ORDERS_AT=$(date +%s.%3N)
echo "orders go to $PRIMARY_REGION again ($(ist "$ORDERS_AT") IST)"

say "4. Check the last orders written in $DR_REGION, record the failback"
sleep 3
started=$(date +%s)
until [ "$(missing)" = "0" ]; do
  if [ $(( $(date +%s) - started )) -gt 60 ]; then stop "the last orders written in $DR_REGION have not reached $PRIMARY_REGION: check ReplicationLatency."; fi
  sleep 2
done
TOTAL=$(hyderabad_orders | wc -l)
jq -n --argjson back "$BACK_AT" --argjson orders "$ORDERS_AT" --argjson n "$TOTAL" --arg from "$DR_REGION" --arg to "$PRIMARY_REGION" \
  '{mumbaiBackAt: $back, ordersBackAt: $orders, ordersWrittenInRecovery: $n, allFoundInPrimary: true, from: $from, to: $to}' > "$DRILL_DIR/failback.json"
echo "all $TOTAL order(s) written in $DR_REGION during the drill are in $PRIMARY_REGION. Stop the probe (Ctrl+C), then run ./measure.sh."
