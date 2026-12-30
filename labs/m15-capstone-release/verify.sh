#!/usr/bin/env bash
# Lab 15a verification (Linux, macOS, WSL 2). On a copy of the capstone folder under out/verify/ (the committed one is
# never touched): the tooling's tests, the freeze, a changed input refused, the whole release with a 60-second soak
# test (the recorded timing compressed 20 times), the README written from the reports, and the P4 release checklist.
# Ends with PASS or FAIL. Offline: every suite replays recorded model calls, and no model, database or cloud is needed.
# Usage: ./verify.sh [--starter]
#   ./verify.sh            solution/, the reference release: PASS when every suite meets the bars that decide the
#                          release, every artefact item is ticked, and each open item carries its measured number or a
#                          written reason (the strict checklist, `make check`, says PASS only when all are ticked)
#   --starter              your starter/: FAIL until the README, the diagram, the decision records, the runbook, the
#                          demo script and self-check.toml are done
set -u
cd "$(dirname "$0")" || exit 1
PKG=solution
for a in "$@"; do
  case "$a" in
    --starter) PKG=starter ;;
    *) echo "unknown option $a (use --starter)"; echo "FAIL"; exit 2 ;;
  esac
done
if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; echo "FAIL"; exit 1
fi
if [ ! -f "$PKG/release.toml" ]; then
  echo "$PKG/release.toml is missing: keep the capstone folder as the course ships it"; echo "FAIL"; exit 1
fi
for dep in ../data/pravah ../shared/pravah_api ../m02-llmkit ../m05-pravah-mitra-v0 ../m06-pravah-mitra-v1 \
           ../m07-booking-agent ../m09-langgraph-agent ../m10-eval-gate ../m11-break-and-defend ../m12-checkpoint \
           ../m12-small-model ../m13-ship-it; do
  if [ ! -d "$dep" ]; then
    echo "$dep is missing: keep labs 2, 5, 6, 7, 9 to 13, shared/ and data/ next to this lab, as in the repository"
    echo "FAIL"; exit 1
  fi
done
for f in ../m10-eval-gate/fixtures/answers.jsonl ../m11-break-and-defend/fixtures/model-calls.jsonl \
         ../m12-checkpoint/fixtures/model-calls.jsonl ../m13-ship-it/fixtures/model-calls.jsonl \
         ../m13-ship-it/fixtures/vectors.npz; do
  if [ ! -f "$f" ]; then
    echo "$f is missing (the course app's download leaves out recorded calls and binary files): clone the repository"
    echo "FAIL"; exit 1
  fi
done
export PYTHONDONTWRITEBYTECODE=1
RUN=(uv run --quiet python -m capstone_release)
COPY="out/verify/$PKG"

echo "Lab 15a verification, step 1 of 5: the release tooling's tests (no suite, no model)"
if ! uv run --quiet python -m pytest -q; then
  echo "FAIL"; exit 1
fi

echo
echo "Lab 15a verification, step 2 of 5: freeze a copy of $PKG/ ($COPY)"
rm -rf "$COPY"
mkdir -p "$COPY"
(cd "$PKG" && tar --exclude=./release -cf - .) | (cd "$COPY" && tar -xf -)
if ! "${RUN[@]}".freeze --pkg "$COPY"; then
  echo "FAIL"; exit 1
fi

echo
echo "Lab 15a verification, step 3 of 5: an input changed after the freeze is refused"
cp "$COPY/release.toml" "$COPY/release.toml.frozen"
echo "# changed after the freeze" >> "$COPY/release.toml"
"${RUN[@]}".release --pkg "$COPY" --only service --no-readme --no-check | sed -n '1,4p'
refused=${PIPESTATUS[0]}
mv "$COPY/release.toml.frozen" "$COPY/release.toml"
echo "exit code $refused (3 = refused, nothing ran)"

echo
echo "Lab 15a verification, step 4 of 5: the release against the frozen inputs, with a 60-second soak test"
"${RUN[@]}".release --pkg "$COPY" --minutes 1 --replay-speed 20 --no-check
released=$?

echo
echo "Lab 15a verification, step 5 of 5: the P4 release checklist on $COPY"
"${RUN[@]}".checklist --pkg "$COPY" --allow-explained > "out/verify/checklist-$PKG.txt"
explained=$?
grep -v '^PASS$\|^FAIL$' "out/verify/checklist-$PKG.txt"
strict=$(tail -n 1 "out/verify/checklist-$PKG.txt")

echo
if [ "$refused" -eq 3 ] && [ "$released" -eq 0 ] && [ "$explained" -eq 0 ]; then
  echo "check: a changed input was refused; every suite met the bars that decide the release; every artefact item is"
  echo "ticked, and each open item carries its measured number or a written reason (the strict checklist: $strict)"
  echo "PASS"
else
  unexplained=$(grep '^open items' "out/verify/checklist-$PKG.txt" | sed 's/.*open without one: //')
  echo "check: refused a changed input: $([ "$refused" -eq 3 ] && echo yes || echo "no (exit $refused)"); suites met their"
  echo "bars: $([ "$released" -eq 0 ] && echo yes || echo no); checklist items open without a number or reason: ${unexplained:-none}"
  echo "FAIL"; exit 1
fi
