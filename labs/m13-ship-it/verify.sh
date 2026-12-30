#!/usr/bin/env bash
# Lab 13 verification (Linux, macOS, WSL 2): offline tests with a scripted model, a 60-second soak test against the
# replay back end, the pre-deploy guardrail checks, and deploy.sh plus teardown.sh against the simulated cloud CLI.
# Ends with PASS or FAIL.
# Usage: ./verify.sh [--starter] [--live]
#   ./verify.sh            everything offline: no model, no network, no cloud; about two minutes
#   --starter              the same for your starter/ (FAIL until the five steps are done)
#   --live                 the soak test with real generation instead: Ollama with qwen3.5:0.8b and embeddinggemma
#                          running, the five conversations of real-pass-mix.yaml, one every 75 seconds (about 6
#                          minutes; the agent path and the answer path must run, an approval is not sent)
set -u
cd "$(dirname "$0")" || exit 1
PKG=solution
LIVE=0
for a in "$@"; do
  case "$a" in
    --starter) PKG=starter ;;
    --live) LIVE=1 ;;
    *) echo "unknown option $a (use --starter, --live)"; echo "FAIL"; exit 2 ;;
  esac
done
if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; echo "FAIL"; exit 1
fi
if [ ! -d "$PKG/pravah_ship" ]; then
  echo "$PKG/pravah_ship is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
for dep in ../shared/pravah_api ../data/pravah ../m02-llmkit/solution ../m05-pravah-mitra-v0 ../m06-pravah-mitra-v1 \
           ../m07-booking-agent ../m09-langgraph-agent/prompts ../m11-break-and-defend ../m12-small-model; do
  if [ ! -d "$dep" ]; then
    echo "$dep is missing: keep labs 2, 5, 6, 7, 9, 11 and 12a, shared/ and data/ next to this lab, as in the repository"
    echo "FAIL"; exit 1
  fi
done
for f in fixtures/model-calls.jsonl fixtures/vectors.npz Dockerfile.dockerignore; do
  if [ "$LIVE" = 0 ] || [ "$f" = Dockerfile.dockerignore ]; then
    if [ ! -f "$f" ]; then
      echo "$f is missing (the course app's download leaves out binary and ignore files): clone the repository"
      echo "FAIL"; exit 1
    fi
  fi
done
failed=()

echo "Lab 13 verification, step 1 of 4: offline tests on $PKG/ (a scripted model, no network)"
if ! SHIP_PKG="$PKG" uv run --quiet python -m pytest -q; then
  echo "Work through the steps in order: tests/test_stepN_*.py check step N on its own, and a NotImplementedError"
  echo "names the step a test is waiting for."
  failed+=("tests")
fi

echo
if [ "$LIVE" = 1 ]; then
  echo "Lab 13 verification, step 2 of 4: a 6-minute soak test with real generation (Ollama), through $PKG/"
  SOAK=(--backend ollama --mix ../real-pass-mix.yaml --rate 0.01333 --minutes 6 --deadline 1100 --max-streams 4
        --out ../out/verify-soak)
else
  echo "Lab 13 verification, step 2 of 4: a 60-second soak test at 2 requests/s, replay back end, through $PKG/"
  echo "(recorded answers with their recorded timing compressed 20 times, so that the check takes two minutes)"
  SOAK=(--minutes 1 --replay-speed 20 --deadline 600 --max-streams 600 --out ../out/verify-soak)
fi
if ! (cd "$PKG" && PKG="$PKG" uv run --quiet python -m pravah_ship.soak "${SOAK[@]}"); then
  failed+=("soak test did not run")
elif ! LIVE="$LIVE" uv run --quiet python - <<'EOF'
import json, os, sys
r = json.load(open("out/verify-soak/report.json"))
live = os.environ.get("LIVE") == "1"          # the real-model pass sends no approval (real-pass-mix.yaml)
problems = []
if r["requests"] == 0 or r["error_rate"] >= 0.01:
    problems.append(f"error rate {r['error_rate']:.2%} (must be below 1%)")
problems += [f"the report needs {step}" for step in r.get("not_written", [])]
if any(a["fired"] for a in r["alerts"]):
    problems.append("an alert rule fired: " + ", ".join(a["rule"] for a in r["alerts"] if a["fired"]))
if not r["by_path"].get("agent") or not r["by_path"].get("answer") or not (live or r["by_path"].get("approval")):
    problems.append("the answer path, the agent path" + ("" if live else " and an approval") + " must all have run")
ran = "the answer and agent paths ran" if live else "every path ran"
print("soak check:", "; ".join(problems) or f"error rate below 1%, {ran}, no alert fired")
sys.exit(1 if problems else 0)
EOF
then
  failed+=("soak test")
fi

echo
echo "Lab 13 verification, step 3 of 4: pre-deploy guardrail checks (Dockerfile, compose.yaml, deploy.sh, teardown.sh)"
if ! (cd "$PKG" && uv run --quiet python -m pravah_ship.preflight --context); then
  failed+=("preflight")
fi

echo
echo "Lab 13 verification, step 4 of 4: deploy.sh and teardown.sh against the simulated cloud CLI (tools/sim-cloud)"
if ! (cd "$PKG" && uv run --quiet python -m pravah_ship.cloudsim); then
  failed+=("simulated cloud")
fi

echo
if [ ${#failed[@]} -eq 0 ]; then
  echo "PASS"
else
  echo "failed: ${failed[*]}"
  echo "FAIL"
  exit 1
fi
