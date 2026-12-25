#!/usr/bin/env bash
# Runs the @JdbcTest (with @Sql fixtures), then the application, against the same PostgreSQL.
set -uo pipefail
echo '$ ./mvnw test'
"$MVNW" -ntp -o package 2>&1 | grep -E 'TransactionContext|Executing SQL script from (class path|Byte array)|Tests run:.* in ' \
  | sed -E 's/transaction manager \[[^]]*\]; //'
echo
echo '$ java -jar target/app.jar'
java -jar target/app.jar | grep -E '^>>|Executing (prepared SQL statement|SQL batch update)'
