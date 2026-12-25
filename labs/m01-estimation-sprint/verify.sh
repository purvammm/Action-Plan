#!/bin/sh
# Verifies the M1 lab (estimation sprint and a first timed round) and ends with PASS or FAIL: <reason>.
#   sh verify.sh              checks your work: starter/estimates.csv and starter/sangampaste-design.md
#   sh verify.sh --solution   checks the model solution in solution/ instead
# Done when 8 of the 10 prompts have every number within a factor of two of the model value (and every row has a
# number), and every checklist heading of the design file has an answer. Needs only sh and awk: no containers,
# no network, no JDK. The checks themselves are in check/verify.awk; verify.ps1 does the same in PowerShell.
set -u
cd "$(dirname "$0")" || exit 1

target=starter
case "${1:-}" in
  "") ;;
  --solution) target=solution ;;
  -h|--help) sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) echo "usage: sh verify.sh [--solution]"; echo "FAIL: unknown option $1"; exit 2 ;;
esac

ranges=check/model-ranges.csv
headings=check/design-headings.txt
est=$target/estimates.csv
design=$target/sangampaste-design.md
for f in "$ranges" "$headings" check/verify.awk "$est" "$design"; do
  if [ ! -f "$f" ]; then echo "FAIL: $f is missing; download the lab files again"; exit 1; fi
done
command -v awk >/dev/null 2>&1 || { echo "FAIL: awk is not installed (Ubuntu: sudo apt install -y mawk)"; exit 1; }

# The C locale makes every awk read and print numbers the same way (a dot for decimals, bytes for text).
LC_ALL=C awk -v ranges="$ranges" -v est="$est" -v headings="$headings" -v design="$design" \
  -f check/verify.awk "$ranges" "$est" "$headings" "$design"
