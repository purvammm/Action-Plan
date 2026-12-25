#!/usr/bin/env bash
# Checks the estimation sprint: every row of starter/estimates.csv has an estimate. Ends with PASS or FAIL.
set -u
cd "$(dirname "$0")"
row=$(awk -F, 'NR > 1 && $3 == "" { print NR - 1; exit }' starter/estimates.csv)
if [ -n "$row" ]; then echo "FAIL: row $row is empty"; exit 1; fi
echo "PASS"
