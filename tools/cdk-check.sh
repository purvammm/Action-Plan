#!/usr/bin/env bash
# Checks one CDK (Java) app: unit tests (including cdk-nag) and a synth with the pinned versions.
# Usage: tools/cdk-check.sh labs/m05-asg/base-cdk [more dirs...]
# Exits non-zero if any app fails. Leaves no target/ or cdk.out/ behind.
set -u
status=0
for dir in "$@"; do
  if [ ! -f "$dir/pom.xml" ] || [ ! -f "$dir/cdk.json" ]; then echo "FAIL $dir: needs pom.xml and cdk.json"; status=1; continue; fi
  pushd "$dir" >/dev/null || { status=1; continue; }
  if mvn -q -B test > /tmp/cdk-check-test.log 2>&1; then echo "PASS $dir: unit tests"; else echo "FAIL $dir: unit tests"; tail -40 /tmp/cdk-check-test.log; status=1; fi
  if cdk synth --no-notices -q > /tmp/cdk-check-synth.log 2>&1 && ! grep -q "Synthesis finished with errors" /tmp/cdk-check-synth.log; then
    echo "PASS $dir: cdk synth with cdk-nag ($(find cdk.out -maxdepth 1 -name '*.template.json' 2>/dev/null | wc -l) template(s))"
  else
    echo "FAIL $dir: cdk synth"; grep -vE '^\s+at ' /tmp/cdk-check-synth.log | tail -40; status=1
  fi
  rm -rf target cdk.out
  popd >/dev/null || true
done
exit $status
