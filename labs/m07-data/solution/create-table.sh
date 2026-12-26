#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# create-table.sh (solution): creates kl-orders from table.json next to it, the design of lessons 7.7 and 7.8:
#   keys PK and SK; GSI1 (GSI1PK, GSI1SK, projects ALL) finds an order by its ID; GSI2 (GSI2PK, GSI2SK, projects
#   only productName, qty and reorderLevel) is the sparse low-stock index; on-demand capacity with a ceiling of
#   4,000 read and 2,000 write request units a second, so a runaway loop cannot run up the bill; the four lab tags.
# No deletion protection, no point-in-time recovery and no stream: the lab table is deleted by cleanup.sh, and
# Modules 8 and 9 add the stream consumers.
# Safe to run twice: an existing table is described, not changed.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"
jq empty "$HERE/table.json" 2> /dev/null || { echo "table.json is not valid JSON (jq empty table.json shows where)." >&2; exit 1; }

if aws dynamodb describe-table --table-name "$TABLE" > /dev/null 2>&1; then
  echo "$TABLE: already exists"
else
  # shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
  aws dynamodb create-table --cli-input-json "file://$HERE/table.json" --tags $TAGS_CLI \
    --query 'TableDescription.[TableName,TableStatus]' --output text
  aws dynamodb wait table-exists --table-name "$TABLE"
fi
aws dynamodb describe-table --table-name "$TABLE" --query 'Table.{Status:TableStatus,Keys:KeySchema[].[AttributeName,KeyType],Mode:BillingModeSummary.BillingMode,Max:OnDemandThroughput,Indexes:GlobalSecondaryIndexes[].{Name:IndexName,Keys:KeySchema[].AttributeName,Projection:Projection.ProjectionType,Includes:Projection.NonKeyAttributes,Status:IndexStatus}}' --output yaml
