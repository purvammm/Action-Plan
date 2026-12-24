#!/usr/bin/env bash
# check-java11.sh · compiles every judge-style CSES reference solution with javac --release 11,
# the language level of the CSES judge (Java 11.0.33.1 on cses.fi/howto, checked 24 December 2026),
# then shows that a record (RecordOnCses.java) compiles at 21 and fails at 11.
# Run from anywhere with JDK 21 or newer on PATH: bash practice/banks/sources/cses-java11/check-java11.sh
here="$(cd "$(dirname "$0")" && pwd)"; root="$(cd "$here/../../../.." && pwd)"
out="$(mktemp -d)"; trap 'rm -rf "$out"' EXIT
ok=0; bad=0
for f in "$root"/practice/solutions/CSES*/Main.java; do
  id="$(basename "$(dirname "$f")")"
  if msg=$(javac --release 11 -d "$out/$id" "$f" 2>&1); then ok=$((ok+1)); else bad=$((bad+1)); echo "FAIL $id: $(echo "$msg" | grep -m1 error)"; fi
done
echo "CSES reference solutions at --release 11: $ok compile, $bad fail"
javac --release 21 -d "$out/r21" "$here/RecordOnCses.java" && echo "RecordOnCses.java at --release 21: compiles"
msg=$(javac --release 11 -d "$out/r11" "$here/RecordOnCses.java" 2>&1) || echo "RecordOnCses.java at --release 11: $(echo "$msg" | grep -m1 error)"
