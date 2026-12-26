#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# create-table.sh (starter): creates kl-orders from table.json next to it, with one EXERCISE gap in that file.
# It checks table.json first and stops with a message, before it creates anything, while the exercise is not done.
#   keys PK and SK; GSI1 (GSI1PK, GSI1SK, projects ALL) finds an order by its ID; GSI2 is yours to add (EXERCISE 1);
#   on-demand capacity with a ceiling of 4,000 read and 2,000 write request units a second; the four lab tags.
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
# EXERCISE 1: table.json has GSI1 but not the sparse low-stock index. Add a second entry to GlobalSecondaryIndexes:
#   IndexName GSI2, partition key GSI2PK and sort key GSI2SK (both strings, so add them to AttributeDefinitions too),
#   and a Projection of type INCLUDE with the NonKeyAttributes productName, qty and reorderLevel: exactly what the
#   reorder list shows (lesson 7.7). A projection cannot be changed after the index exists, so choose it now.
jq -e 'any(.GlobalSecondaryIndexes[]?; .IndexName == "GSI2" and ([.KeySchema[].AttributeName] == ["GSI2PK", "GSI2SK"])
    and .Projection.ProjectionType == "INCLUDE" and ((.Projection.NonKeyAttributes // []) | sort == ["productName", "qty", "reorderLevel"]))
    and ([.AttributeDefinitions[].AttributeName] | index("GSI2PK") != null and index("GSI2SK") != null)' "$HERE/table.json" > /dev/null \
  || { echo "table.json: EXERCISE 1 is not done: no GSI2 on GSI2PK and GSI2SK that projects INCLUDE productName, qty and reorderLevel." >&2; exit 1; }

if aws dynamodb describe-table --table-name "$TABLE" > /dev/null 2>&1; then
  echo "$TABLE: already exists"
else
  # shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
  aws dynamodb create-table --cli-input-json "file://$HERE/table.json" --tags $TAGS_CLI \
    --query 'TableDescription.[TableName,TableStatus]' --output text
  aws dynamodb wait table-exists --table-name "$TABLE"
fi
aws dynamodb describe-table --table-name "$TABLE" --query 'Table.{Status:TableStatus,Keys:KeySchema[].[AttributeName,KeyType],Mode:BillingModeSummary.BillingMode,Max:OnDemandThroughput,Indexes:GlobalSecondaryIndexes[].{Name:IndexName,Keys:KeySchema[].AttributeName,Projection:Projection.ProjectionType,Includes:Projection.NonKeyAttributes,Status:IndexStatus}}' --output yaml
