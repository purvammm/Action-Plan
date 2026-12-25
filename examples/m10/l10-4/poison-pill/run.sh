#!/usr/bin/env bash
# The log is counted as it streams past (it grows by hundreds of MB), never written to disk.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1
java -jar target/app.jar 2>&1 | awk '
  /^(==|t=|records in|committed offset)/ { print; next }
  / ERROR /                              { errors++ }
  /IllegalStateException: This error handler/ && !a { a = $0 }
  /RecordDeserializationException:/ && !b           { b = $0 }
  { bytes += length($0) + 1 }
  END {
    printf "== the log meanwhile: %d ERROR entries, %.0f MB\n", errors, bytes / 1048576
    print a; print b
  }'
