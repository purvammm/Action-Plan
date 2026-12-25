#!/usr/bin/env bash
# Verifies the M2 lab (see the wire and the machine) and ends with PASS or FAIL: <reason>.
#   bash verify.sh              checks your work: starter/bench and starter/results.md
#   bash verify.sh --solution   checks the model solution in solution/ instead
# It builds the Java benchmarks and runs their tests (sh mvnw -q -B clean verify), runs them once in quick mode, and
# checks that every row of results.md has a number and a one-sentence explanation of at least six words.
# It needs Java 25 and, on the first run, Maven Central for the wrapper and the test libraries. It starts no
# containers and sends no requests to the endpoints that wire.sh measures.
set -u
cd "$(dirname "$0")" || exit 1

target=starter
case "${1:-}" in
  "") ;;
  --solution) target=solution ;;
  -h|--help) sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) echo "usage: bash verify.sh [--solution]"; echo "FAIL: unknown option $1"; exit 2 ;;
esac
proj=$target/bench
results=$target/results.md
ROWS=21
MINWORDS=6
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
reasons=()

for f in "$proj/pom.xml" "$proj/mvnw" "$results"; do
  [ -f "$f" ] || { echo "FAIL: $f is missing; download the lab files again"; exit 1; }
done

# ------------------------------------------------------------------ Java 25
if ! command -v java >/dev/null 2>&1; then
  echo "FAIL: java is not on PATH; install JDK 25 (lab set-up: sdk install java 25.0.5.1-tem)"; exit 1
fi
spec=$(java -XshowSettings:properties -version 2>&1 | awk -F'= ' '/java.specification.version/ { print $2; exit }')
echo "Java: $(java -version 2>&1 | head -1) (specification ${spec:-unknown})"
if [ "${spec%%.*}" -lt 25 ] 2>/dev/null || [ -z "$spec" ]; then
  echo "FAIL: Java ${spec:-unknown} found; the benchmarks need Java 25 or later (lab set-up)"; exit 1
fi

# ------------------------------------------------------------------ build and tests
echo
echo "Build and tests: $proj (sh mvnw -q -B clean verify)"
( cd "$proj" && sh ./mvnw -q -B clean verify ) >"$work/build.log" 2>&1
built=$?
reports=$proj/target/surefire-reports
tests_ok=0
if ls "$reports"/*.txt >/dev/null 2>&1; then
  read -r t f e s < <(cat "$reports"/*.txt | awk -F'[:,]' '/^Tests run:/ { t += $2; f += $4; e += $6; s += $8 } END { print t + 0, f + 0, e + 0, s + 0 }')
  echo "  Tests run: $t, Failures: $f, Errors: $e, Skipped: $s"
  failing=$(cat "$reports"/*.txt | awk '/<<< (FAILURE|ERROR)!/ && !/^Tests run:/ { n = $1; sub(/^example\.sangam\.machine\./, "", n); printf "%s%s", sep, n; sep = ", " }')
  [ -n "$failing" ] && echo "  failing: $failing"
  if [ "$built" -eq 0 ] && [ "$f" -eq 0 ] && [ "$e" -eq 0 ] && [ "$t" -gt 0 ]; then tests_ok=1
  else reasons+=("$((f + e)) of $t benchmark tests fail in $proj (finish lab step 5; the test names above say what is missing)"); fi
elif grep -q 'COMPILATION ERROR' "$work/build.log"; then
  grep -E '^\[ERROR\] .*\.java:\[' "$work/build.log" | head -10 | sed 's/^/  /'
  reasons+=("$proj does not compile (the compiler errors are above)")
else
  tail -20 "$work/build.log" | sed 's/^/  /'
  reasons+=("the build of $proj stopped before the tests (its last lines are above; the first run needs Maven Central)")
fi

# ------------------------------------------------------------------ the benchmarks run
echo
if [ "$tests_ok" -eq 1 ]; then
  echo "Benchmarks: java -cp $proj/target/classes example.sangam.machine.Main --quick"
  if java -cp "$proj/target/classes" example.sangam.machine.Main --quick --dir "$proj/target" >"$work/bench.txt" 2>&1 \
     && [ "$(grep -cE '^\[(17|18|19|20|21)\] ' "$work/bench.txt")" -eq 5 ]; then
    sed 's/^/  /' "$work/bench.txt"
    echo "  (a quick run with fewer tasks and writes: results.md takes its numbers from the full run in lab step 6)"
  else
    sed 's/^/  /' "$work/bench.txt" | tail -20
    reasons+=("the benchmarks did not finish their quick run (the output is above)")
  fi
else
  echo "Benchmarks: not run, because the tests do not pass yet"
fi

# ------------------------------------------------------------------ results.md
echo
echo "Results table: $results"
LC_ALL=C awk -v rows="$ROWS" -v minwords="$MINWORDS" '
  function trim(s) { sub(/^[ \t\r]+/, "", s); sub(/[ \t\r]+$/, "", s); return s }
  function words(s,    w, n, i, c) { n = split(s, w, /[ \t]+/); c = 0; for (i = 1; i <= n; i++) if (w[i] ~ /[A-Za-z0-9]/) c++; return c }
  { sub(/\r$/, "") }
  /^[ \t]*\|[ \t]*[0-9]+[ \t]*\|/ {
    line = trim($0); sub(/^\|/, "", line); sub(/\|$/, "", line)
    n = split(line, c, "|")
    r = trim(c[1]) + 0
    seen[r]++
    label[r] = trim(c[2]); num[r] = (n >= 3) ? trim(c[3]) : ""; unit[r] = (n >= 4) ? trim(c[4]) : ""
    expl[r] = ""
    for (i = 5; i <= n; i++) expl[r] = expl[r] (i > 5 ? "|" : "") c[i]
    expl[r] = trim(expl[r]); cols[r] = n
  }
  END {
    ok = 0; bad = 0; first = 0
    for (r = 1; r <= rows; r++) {
      problem = ""
      if (!(r in seen)) problem = "the row is missing (keep all " rows " rows)"
      else if (seen[r] > 1) problem = "the row appears " seen[r] " times"
      else if (cols[r] < 5) problem = "the row has " cols[r] " columns, 5 needed"
      else {
        v = num[r]; u = tolower(unit[r]); lv = tolower(v)
        if (u != "" && length(lv) > length(u) && substr(lv, length(lv) - length(u) + 1) == u) v = trim(substr(v, 1, length(v) - length(u)))
        sub(/^(~|about)[ \t]*/, "", v)
        if (num[r] == "") problem = "no number yet"
        else if (v !~ /^[0-9][0-9,]*(\.[0-9]+)?$/ && v !~ /^\.[0-9]+$/) problem = "\"" num[r] "\" is not a plain number (write it without words; the unit column has the unit)"
        else if (expl[r] == "") problem = "no explanation yet"
        else if (words(expl[r]) < minwords) problem = "the explanation has " words(expl[r]) " words, " minwords " needed"
        else if (expl[r] ~ /[.!?]["\047)]*[ \t]+[A-Z]/) problem = "the explanation looks like more than one sentence"
      }
      if (problem == "") { ok++; printf "  ok    %2d  %s %s  %s\n", r, v, unit[r], label[r] }
      else { bad++; if (!first) first = r; printf "  todo  %2d  %s: %s\n", r, (r in label) ? label[r] : "row " r, problem }
    }
    printf "Rows with a number and a one-sentence explanation: %d of %d\n", ok, rows
    print "STATUS " ok " " bad " " first
  }' "$results" >"$work/results.txt"
grep -v '^STATUS ' "$work/results.txt"
read -r _ rok rbad rfirst < <(grep '^STATUS ' "$work/results.txt")
if [ "$rok" -eq 0 ]; then reasons+=("no rows of $results are filled in yet (0 of $ROWS)")
elif [ "$rbad" -gt 0 ]; then reasons+=("$rbad of $ROWS rows of $results still need a number or a one-sentence explanation (first: row $rfirst)"); fi

echo
if [ ${#reasons[@]} -eq 0 ]; then echo "PASS"; exit 0; fi
msg=""
for r in "${reasons[@]}"; do msg="${msg:+$msg; }$r"; done
echo "FAIL: $msg"
exit 1
