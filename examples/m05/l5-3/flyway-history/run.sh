#!/usr/bin/env bash
# Starts catalogue-service several times while its migration folder changes, as it
# would across releases, and shows what Flyway applies, records and refuses.
set -uo pipefail
export PGOPTIONS='-c client_min_messages=warning'
"$MVNW" -q -ntp -o package -DskipTests
rm -rf migrations && mkdir migrations

first=1
start() {
  echo "\$ java -jar target/app.jar $*"
  # Flyway 12.11 warns about PostgreSQL 19 on every start-up; it is shown for the first one only.
  java -jar target/app.jar "$@" 2>&1 \
    | grep -E '^(INFO|ERROR) +Db|^WARN +Database|^Message|^Migration checksum|^-> |^Either|^Detected|^To ignore' \
    | { if [ "$first" = 1 ]; then cat; else grep -v '^WARN'; fi; } | awk '!seen[$0]++'
  first=0
}
history() {
  psql -X -q -P footer=off -c "select installed_rank as rank, version, description, type, checksum, success
                               from flyway_schema_history order by installed_rank"
}

echo '== Release 1: V1, V2 and a repeatable view'
cp steps/V1__create_product.sql steps/V2__create_stock.sql steps/R__available_stock.sql migrations/
start
history

echo '== Release 2: no new scripts'
start

echo '== Release 3: V3 is added and the repeatable view changes'
cp steps/V3__add_product_badge.sql migrations/
cp steps/R__available_stock.v2.sql migrations/R__available_stock.sql
start

echo '== Release 3, fixed view'
cp steps/R__available_stock.v3.sql migrations/R__available_stock.sql
start

echo '== Someone edits V1 after it was applied'
cp steps/V1__create_product.edited.sql migrations/V1__create_product.sql
start
cp steps/V1__create_product.sql migrations/V1__create_product.sql

echo '== A late branch adds V2_1, older than the applied V3'
cp steps/V2_1__add_product_category.sql migrations/
start
start --spring.flyway.out-of-order=true
history
rm -rf migrations
