#!/usr/bin/env bash
# The same four repository tests, three times: H2 with the production migration, H2 with a migration
# "ported" to H2, and PostgreSQL 19 (provided by the sandbox here; by Testcontainers on a laptop).
set -uo pipefail
H2_URL='jdbc:h2:mem:inventory;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH'
report() {
  awk '
    /<<< (FAILURE|ERROR)!/ && !/Tests run:/ {
      name = $0; sub(/^\[ERROR\] in\.rasoirush\.inventory\.InventoryRepositoryTest\./, "", name); sub(/ -- Time.*/, "", name)
      kind = ($0 ~ /FAILURE/) ? "FAILED" : "ERROR "; pending = 1; next }
    pending && /^(Caused by: org\.h2\.|Expecting code to raise a throwable|java\.lang\.IllegalStateException: ApplicationContext failure threshold)/ {
      line = $0; sub(/^Caused by: /, "", line); sub(/; SQL statement:.*/, "", line)
      sub(/ for \[MergedContextConfiguration.*/, "", line); gsub(/\\000a */, " ", line)
      if (length(line) > 150) line = substr(line, 1, 150) " ..."
      printf "  %s %s\n      %s\n", kind, name, line; pending = 0; next }
    /^\[(INFO|ERROR)\] Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$/ { sub(/^\[(INFO|ERROR)\] /, "  "); print }
    /Caused by: org\.h2\.jdbc\.JdbcSQLNonTransientException: Unknown data type/ && !shown++ {
      line = $0; sub(/^Caused by: /, "", line); sub(/; SQL statement:.*/, "", line); print "  Flyway V1__inventory.sql: " line }
  '
}
echo '--- 1. H2 2.5 (MODE=PostgreSQL), the production migration'
{ "$MVNW" -ntp -o test "-Dspring.datasource.url=$H2_URL" 2>&1 || true; } | report
echo '--- 2. H2 2.5 (MODE=PostgreSQL), a migration ported to H2'
{ "$MVNW" -ntp -o test "-Dspring.datasource.url=$H2_URL" -Dspring.flyway.locations=classpath:db/h2 2>&1 || true; } | report
echo '--- 3. PostgreSQL 19.0, the production migration'
"$MVNW" -ntp -o test 2>&1 | report
