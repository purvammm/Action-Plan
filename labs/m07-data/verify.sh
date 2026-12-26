#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR disable=SC2016  # the jq programs in single quotes use their own $variables
# verify.sh: checks the Module 7 lab. One PASS or FAIL line per check (INFO lines only explain); exits 1 on any FAIL.
#   kl-orders: keys, GSI1 and the sparse GSI2, on-demand with a ceiling, tags; 10,000 loaded items by type, no
#     negative stock, and GSI2 holding exactly the stock items below their reorder level;
#   the six access patterns of lesson 7.7, each as one Query or GetItem (never a Scan) with its read units;
#   the oversell test: 100 bags of atta at ST-PUN-0042, 100 confirmed offer orders, 0 bags left;
#   kl-reporting, the manual snapshot kl-reporting-before-offer and the restored copy kl-reporting-restored: the
#     settings that keep them private, and row counts: the copy holds exactly what the snapshot held.
# ./verify.sh --after-cleanup checks instead that the table, both databases, the snapshot, the secret and the base
# are gone. It counts rows with ./kl-data.sh (KL_DATA_JAR may name your starter build) through ./connect.sh.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
fails=0
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; fails=$((fails + 1)); }
info() { printf 'INFO  %s\n' "$1"; }
finish() { if [ "$fails" -eq 0 ]; then echo "All checks passed."; exit 0; else echo "$fails check(s) failed."; exit 1; fi; }
check() { if [ "$1" = "1" ]; then pass "$2"; else fail "$3"; fi; }
yes_if() { if [ "$(jq -r "$1" <<<"$2")" = "true" ]; then echo 1; fi; }
WHERE=""
if [ "$ON_EMULATOR" = "1" ]; then WHERE=" (AWS Emulator)"; fi
STORE=ST-PUN-0042
PK="STORE#$STORE"

if [ "${1:-}" = "--after-cleanup" ]; then
  info "account $ACCOUNT$WHERE, Region $REGION: is everything of the lab gone?"
  if aws dynamodb describe-table --table-name "$TABLE" > /dev/null 2>&1; then fail "table $TABLE still exists"; else pass "table $TABLE is gone"; fi
  for db in "$DB" "$RESTORED"; do
    st=$(aws rds describe-db-instances --db-instance-identifier "$db" --query 'DBInstances[0].DBInstanceStatus' --output text 2> /dev/null || echo gone)
    check "$([ "$st" = gone ] && echo 1)" "database $db is gone" "database $db still exists ($st): it is billed by the hour"
  done
  left=$(aws rds describe-db-snapshots --snapshot-type manual \
    --query "DBSnapshots[?starts_with(DBSnapshotIdentifier, 'kl-reporting')].DBSnapshotIdentifier" --output text)
  check "$([ -z "$left" ] || [ "$left" = None ] && echo 1)" "no manual snapshot of kl-reporting is left (none is billed after the instances are gone)" \
    "manual snapshot(s) left, billed per GB-month: $left"
  deleted=$(aws secretsmanager describe-secret --secret-id "$SECRET" --query DeletedDate --output text 2> /dev/null || echo gone)
  check "$([ "$deleted" != None ] && echo 1)" "secret $SECRET is gone" "secret $SECRET still exists"
  if [ "$ON_EMULATOR" = "1" ]; then
    vpc=$(aws ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc Name=tag:lab,Values=m07 --query 'Vpcs[0].VpcId' --output text)
    check "$([ "$vpc" = None ] && echo 1)" "base network kl-vpc (lab m07) is gone" "kl-vpc of the lab still exists: $vpc"
  else
    st=$(aws cloudformation describe-stacks --stack-name "$STACK" --query 'Stacks[0].StackStatus' --output text 2> /dev/null || echo gone)
    check "$([ "$st" = gone ] && echo 1)" "stack $STACK is gone (kl-vpc, the endpoints, kl-db-tunnel)" "stack $STACK still exists ($st)"
  fi
  finish
fi

info "account $ACCOUNT$WHERE, Region $REGION, table $TABLE"
# 1. The table
if ! DESC=$(aws dynamodb describe-table --table-name "$TABLE" --output json 2> /dev/null); then
  fail "table $TABLE does not exist (run your create-table.sh)"; finish
fi
check "$(yes_if '.Table.TableStatus == "ACTIVE" and ([.Table.KeySchema[] | "\(.AttributeName)=\(.KeyType)"] == ["PK=HASH", "SK=RANGE"])' "$DESC")" \
  "$TABLE is ACTIVE with the keys PK (partition) and SK (sort)" "$TABLE is not ACTIVE with the keys PK and SK"
check "$(yes_if '(.Table.BillingModeSummary.BillingMode == "PAY_PER_REQUEST") and ((.Table.OnDemandThroughput.MaxWriteRequestUnits // 0) > 0)' "$DESC")" \
  "on-demand capacity with a ceiling of $(jq -r '"\(.Table.OnDemandThroughput.MaxReadRequestUnits) read and \(.Table.OnDemandThroughput.MaxWriteRequestUnits) write"' <<<"$DESC") request units a second" \
  "$TABLE should be on-demand (PAY_PER_REQUEST) with an OnDemandThroughput maximum"
check "$(yes_if 'any(.Table.GlobalSecondaryIndexes[]?; .IndexName == "GSI1" and ([.KeySchema[].AttributeName] == ["GSI1PK", "GSI1SK"]) and .Projection.ProjectionType == "ALL")' "$DESC")" \
  "GSI1 (GSI1PK, GSI1SK) projects ALL: an order by its ID" "GSI1 with the keys GSI1PK and GSI1SK and projection ALL is missing"
check "$(yes_if 'any(.Table.GlobalSecondaryIndexes[]?; .IndexName == "GSI2" and ([.KeySchema[].AttributeName] == ["GSI2PK", "GSI2SK"]) and .Projection.ProjectionType == "INCLUDE" and ((.Projection.NonKeyAttributes // []) | sort == ["productName", "qty", "reorderLevel"]))' "$DESC")" \
  "GSI2 (GSI2PK, GSI2SK) projects only productName, qty and reorderLevel: the sparse low-stock index" \
  "GSI2 with the keys GSI2PK, GSI2SK and INCLUDE productName, qty, reorderLevel is missing (EXERCISE 1)"
ARN=$(jq -r .Table.TableArn <<<"$DESC")
TAGS=$(aws dynamodb list-tags-of-resource --resource-arn "$ARN" --output json)
check "$(yes_if '[.Tags[] | "\(.Key)=\(.Value)"] as $t | (["project=kiranaloop", "lab=m07", "owner=purvam"] - $t | length == 0) and any(.Tags[]; .Key == "expires")' "$TAGS")" \
  "$TABLE has the tags project, lab=m07, owner and expires=$(jq -r '.Tags[] | select(.Key == "expires") | .Value' <<<"$TAGS")" \
  "$TABLE lacks the lab tags (project=kiranaloop, lab=m07, owner=purvam, expires)"

# 2. What is in it: one consistent, paginated Scan. This is the only Scan in the lab: an audit of a 4 MB test table,
#    never a request path.
ALL=$(aws dynamodb scan --table-name "$TABLE" --consistent-read --projection-expression '#t, SK, qty, reorderLevel, GSI2PK' \
  --expression-attribute-names '{"#t":"type"}' --output json)
OFFER=$(jq '[.Items[] | select(.type.S == "ORDER" and (.SK.S | startswith("ORDER#2026-12-24#")))] | length' <<<"$ALL")
COUNTS=$(jq -c '[.Items[] | .type.S] | group_by(.) | map({(.[0]): length}) | add // {}' <<<"$ALL")
LOADED=$(jq --argjson o "$OFFER" '(.Items | length) - $o' <<<"$ALL")
check "$([ "$LOADED" = 10000 ] && [ "$(jq -c '{STORE, STOCK}' <<<"$COUNTS")" = '{"STORE":50,"STOCK":2000}' ] && echo 1)" \
  "10,000 loaded items ($(jq -r --argjson o "$OFFER" '"\(.STORE) store profiles, \(.STOCK) stock items, \((.ORDER // 0) - $o) orders"' <<<"$COUNTS")) and $OFFER offer orders of 24 December" \
  "expected 10,000 loaded items (50 profiles, 2,000 stock items, 7,950 orders) plus the offer orders; found $LOADED plus $OFFER: $COUNTS (run ./kl-data.sh load)"
NEG=$(jq '[.Items[] | select(.type.S == "STOCK" and ((.qty.N | tonumber) < 0))] | length' <<<"$ALL")
check "$([ "$NEG" = 0 ] && echo 1)" "no stock item anywhere in the table has a negative quantity" "$NEG stock item(s) have a negative quantity"
SPARSE=$(jq -c '[.Items[] | select(.type.S == "STOCK")] | {low: [.[] | select((.qty.N | tonumber) < (.reorderLevel.N | tonumber))] | length,
  marked: [.[] | select(.GSI2PK != null)] | length,
  wrong: [.[] | select(((.qty.N | tonumber) < (.reorderLevel.N | tonumber)) != (.GSI2PK != null))] | length}' <<<"$ALL")
check "$([ "$(jq .wrong <<<"$SPARSE")" = 0 ] && echo 1)" \
  "GSI2 is sparse and right: $(jq .marked <<<"$SPARSE") of 2,000 stock items carry GSI2PK, exactly the $(jq .low <<<"$SPARSE") below their reorder level" \
  "$(jq .wrong <<<"$SPARSE") stock item(s) carry GSI2PK while not low, or lack it while low (EXERCISE 2, or the low-stock step of ./kl-data.sh oversell)"

# 3. The six access patterns, as lesson 7.7 lists them: four Queries and two GetItems on keys
units() { jq -r '.ConsumedCapacity.CapacityUnits // 0' <<<"$1"; }
P1=$(aws dynamodb get-item --table-name "$TABLE" --key "{\"PK\":{\"S\":\"$PK\"},\"SK\":{\"S\":\"PROFILE\"}}" --return-consumed-capacity TOTAL --output json)
check "$(yes_if '.Item.storeName.S == "Sharma Kirana Stores"' "$P1")" \
  "pattern 1, store profile (GetItem, table, eventual): $(jq -r .Item.storeName.S <<<"$P1"), $(units "$P1") read units" \
  "pattern 1: no PROFILE item for $STORE"
P2=$(aws dynamodb query --table-name "$TABLE" --no-scan-index-forward \
  --key-condition-expression 'PK = :pk AND SK BETWEEN :from AND :to' \
  --expression-attribute-values "{\":pk\":{\"S\":\"$PK\"},\":from\":{\"S\":\"ORDER#2026-12-01\"},\":to\":{\"S\":\"ORDER#2026-12-23~\"}}" \
  --return-consumed-capacity TOTAL --output json)
check "$(yes_if '.Count == 159 and (.Items[0].SK.S > .Items[-1].SK.S)' "$P2")" \
  "pattern 2, orders 1-23 December newest first (Query, table): $(jq .Count <<<"$P2") orders from $(jq -r '.Items[0].SK.S[6:16]' <<<"$P2") back to $(jq -r '.Items[-1].SK.S[6:16]' <<<"$P2"), $(units "$P2") read units" \
  "pattern 2: expected 159 orders of $STORE for 1-23 December, newest first; got $(jq .Count <<<"$P2")"
P3=$(aws dynamodb query --table-name "$TABLE" --index-name GSI1 --key-condition-expression 'GSI1PK = :id AND GSI1SK = :t' \
  --expression-attribute-values '{":id":{"S":"ORDER#ORD-2026-000187"},":t":{"S":"ORDER"}}' --return-consumed-capacity TOTAL --output json)
check "$(yes_if ".Count == 1 and .Items[0].PK.S == \"$PK\"" "$P3")" \
  "pattern 3, order ORD-2026-000187 by ID (Query, GSI1): store $(jq -r '.Items[0].PK.S[6:]' <<<"$P3"), ₹$(jq -r .Items[0].totalInr.N <<<"$P3"), $(units "$P3") read units" \
  "pattern 3: GSI1 does not find ORD-2026-000187"
P4=$(aws dynamodb query --table-name "$TABLE" --key-condition-expression 'PK = :pk AND begins_with(SK, :s)' \
  --expression-attribute-values "{\":pk\":{\"S\":\"$PK\"},\":s\":{\"S\":\"STOCK#\"}}" --return-consumed-capacity TOTAL --output json)
LOW4=$(jq '[.Items[] | select((.qty.N | tonumber) < (.reorderLevel.N | tonumber))] | length' <<<"$P4")
check "$(yes_if '.Count == 40' "$P4")" \
  "pattern 4, stock list (Query, table): $(jq .Count <<<"$P4") items, $LOW4 below their reorder level, $(units "$P4") read units" \
  "pattern 4: expected 40 stock items for $STORE, got $(jq .Count <<<"$P4")"
P5=$(aws dynamodb get-item --table-name "$TABLE" --consistent-read \
  --key "{\"PK\":{\"S\":\"$PK\"},\"SK\":{\"S\":\"STOCK#PR-ATTA-5KG\"}}" --return-consumed-capacity TOTAL --output json)
ATTA=$(jq -r '.Item.qty.N // "missing"' <<<"$P5")
check "$([ "$ATTA" != missing ] && [ "$(jq '.ConsumedCapacity.CapacityUnits == 1' <<<"$P5")" = true ] && echo 1)" \
  "pattern 5, one stock item before reserving it (GetItem, strongly consistent): PR-ATTA-5KG qty $ATTA, $(units "$P5") read unit (a strong read costs twice an eventual one)" \
  "pattern 5: the strongly consistent read of PR-ATTA-5KG failed or did not cost 1.0 read unit ($ATTA, $(units "$P5"))"
P6=$(aws dynamodb query --table-name "$TABLE" --index-name GSI2 --key-condition-expression 'GSI2PK = :p AND begins_with(GSI2SK, :s)' \
  --expression-attribute-values "{\":p\":{\"S\":\"LOWSTOCK#$STORE\"},\":s\":{\"S\":\"STOCK#\"}}" --return-consumed-capacity TOTAL --output json)
check "$(yes_if "(.Count == $LOW4) and ([.Items[] | ((.qty.N | tonumber) < (.reorderLevel.N | tonumber))] | all) and any(.Items[]; .GSI2SK.S == \"STOCK#PR-GHEE-500ML\")" "$P6")" \
  "pattern 6, low-stock items (Query, sparse GSI2): $(jq -r '[.Items[].GSI2SK.S[6:]] | join(", ")' <<<"$P6"), $(units "$P6") read units" \
  "pattern 6: GSI2 should list exactly the $LOW4 low items of pattern 4 (including PR-GHEE-500ML); it lists $(jq .Count <<<"$P6")"
info "all six patterns read by key: no Scan, and each one's read units are printed above"

# 4. The oversell test (Done: zero oversells)
check "$([ "$OFFER" = 100 ] && [ "$ATTA" = 0 ] && echo 1)" \
  "oversell test: 100 confirmed offer orders for 100 bags of PR-ATTA-5KG, 0 bags left, none sold twice" \
  "oversell test: expected 100 offer orders of 24 December and 0 bags of PR-ATTA-5KG; found $OFFER orders and $ATTA bags (run ./kl-data.sh oversell)"

# 5. The reporting database, its snapshot and the restored copy
dbcheck() {   # identifier
  local d
  if ! d=$(aws rds describe-db-instances --db-instance-identifier "$1" --output json 2> /dev/null); then
    fail "database $1 does not exist"; return 1
  fi
  check "$(yes_if ".DBInstances[0] | .DBInstanceStatus == \"available\" and .PubliclyAccessible == false and .DBSubnetGroup.DBSubnetGroupName == \"kl-db-subnets\" and ([.VpcSecurityGroups[].VpcSecurityGroupId] == [\"$DB_SG\"]) and .EngineLifecycleSupport == \"open-source-rds-extended-support-disabled\"" "$d")" \
    "$1: available, $(jq -r '.DBInstances[0] | "\(.DBInstanceClass), PostgreSQL \(.EngineVersion), \(.AvailabilityZone)"' <<<"$d"), not public, in kl-db-subnets behind kl-db-sg only, Extended Support off" \
    "$1: $(jq -r '.DBInstances[0] | "status \(.DBInstanceStatus), public \(.PubliclyAccessible), subnet group \(.DBSubnetGroup.DBSubnetGroupName), security groups \([.VpcSecurityGroups[].VpcSecurityGroupId] | join(" ")), lifecycle \(.EngineLifecycleSupport)"' <<<"$d"); expected available, private, kl-db-subnets, only kl-db-sg ($DB_SG), Extended Support off"
}
dbcheck "$DB" || true
SNAP=$(aws rds describe-db-snapshots --db-snapshot-identifier "$SNAPSHOT" --output json 2> /dev/null || echo '{"DBSnapshots":[]}')
check "$(yes_if ".DBSnapshots[0] | .Status == \"available\" and .SnapshotType == \"manual\" and .DBInstanceIdentifier == \"$DB\"" "$SNAP")" \
  "snapshot $SNAPSHOT: a manual snapshot of $DB, available" "snapshot $SNAPSHOT of $DB is missing or not available (run ./snapshot-db.sh)"
RESTORED_OK=0
if dbcheck "$RESTORED"; then RESTORED_OK=1; fi

if [ ! -f "${KL_DATA_JAR:-$HERE/solution/target/kl-data.jar}" ]; then
  fail "cannot count rows: build kl-data first ((cd solution && mvn -q -B package), or set KL_DATA_JAR)"
  finish
fi
EXPECT=$("$HERE/kl-data.sh" rds-expected --json)
count_rows() {
  local where
  where=$("$HERE/connect.sh" "$1") || return 1
  # shellcheck disable=SC2086  # connect.sh prints "--host H --port P --name N", meant to split into words
  "$HERE/kl-data.sh" rds-count $where --json
}
if SRC=$(count_rows "$DB" 2> "$WORK/verify-count.err"); then :; else SRC='{}'; fi
if [ "$RESTORED_OK" = 1 ] && COPY=$(count_rows "$RESTORED" 2>> "$WORK/verify-count.err"); then :; else COPY='{}'; fi
if [ "$COPY" = '{}' ]; then
  fail "could not count the rows of $RESTORED: $(tail -1 "$WORK/verify-count.err" 2> /dev/null)"
else
  check "$(yes_if '.c.stores == .e.stores and .c.orders == .e.orders and .c.totalInr == .e.totalInr' "{\"c\":$COPY,\"e\":$EXPECT}")" \
    "$RESTORED holds what the snapshot held: $(jq -r '"\(.stores) stores and \(.orders) orders from \(.firstDay) to \(.lastDay), total ₹\(.totalInr)"' <<<"$COPY"), the same as kl-reporting had before the offer" \
    "$RESTORED has $(jq -c . <<<"$COPY") but the snapshot held $(jq -c . <<<"$EXPECT")"
fi
if [ "$SRC" = '{}' ]; then
  fail "could not count the rows of $DB: $(tail -1 "$WORK/verify-count.err" 2> /dev/null)"
elif [ "$COPY" != '{}' ]; then
  MORE=$(jq -n --argjson s "$SRC" --argjson c "$COPY" '$s.orders - $c.orders')
  if [ "$MORE" -gt 0 ]; then
    pass "$DB has moved on since the snapshot: $(jq .orders <<<"$SRC") orders, $MORE more up to $(jq -r .lastDay <<<"$SRC"), which the restored copy rightly does not have"
  else
    info "$DB has the same $(jq .orders <<<"$SRC") orders as the copy: you did not copy 24 December into it after the snapshot"
  fi
fi
info "after ./cleanup.sh, run ./verify.sh --after-cleanup: both databases, the snapshot and the table must be gone"
finish
