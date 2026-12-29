#!/usr/bin/env bash
# Regenerates the recordings that the simulators replay (research/recordings/*.json).
#
#   tools/record-widgets.sh                 run every recorder
#   tools/record-widgets.sh n-plus-one      run one recorder
#   tools/record-widgets.sh --check         run every recorder into a scratch folder and
#                                           compare with the committed recordings
#
# Each simulator that replays real output has a recorder folder:
#   research/recorders/<widget id>/record.sh OUT_FILE
# The recorder runs the real thing (Spring Boot, Hibernate, PostgreSQL) and writes one JSON
# file. Volatile values (timestamps, ports, durations) are normalised by the recorder itself,
# so two runs produce the same file and --check can compare them byte for byte.
# In the build sandbox, recorders that need PostgreSQL wrap themselves in
# tools/sandbox/with-services.sh; on a laptop they use the services you start with Docker.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck disable=SC1091
source "$root/tools/sandbox/env.sh"
check=false
only=()
for a in "$@"; do
  case "$a" in
    --check) check=true ;;
    *) only+=("$a") ;;
  esac
done
out_dir="$root/research/recordings"
# Scratch space: the course cache in the build sandbox, otherwise the system temp folder.
scratch="${COURSE_CACHE:-}/tmp"
mkdir -p "$scratch" 2>/dev/null || scratch="${TMPDIR:-/tmp}"
if [ "$check" = "true" ]; then
  # A private folder per run, so two checks at once never delete each other's files.
  out_dir="$(mktemp -d "$scratch/recordings-check.XXXXXX")"
  trap 'rm -rf "$out_dir"' EXIT
fi
mkdir -p "$out_dir"
status=0
for dir in "$root"/research/recorders/*/; do
  id="$(basename "$dir")"
  if [ "${#only[@]}" -gt 0 ] && [[ ! " ${only[*]} " == *" $id "* ]]; then continue; fi
  if [ ! -x "$dir/record.sh" ]; then
    echo "[SKIP] $id: no executable record.sh"
    continue
  fi
  started="$(date +%s)"
  if (cd "$dir" && ./record.sh "$out_dir/$id.json") >"$scratch/record-$id.$$.log" 2>&1; then
    secs=$(( $(date +%s) - started ))
    if [ "$check" = "true" ]; then
      if cmp -s "$out_dir/$id.json" "$root/research/recordings/$id.json"; then
        echo "[PASS] $id: a fresh recording matches research/recordings/$id.json ($secs s)"
      else
        echo "[FAIL] $id: a fresh recording differs from research/recordings/$id.json"
        diff <(jq -S . "$root/research/recordings/$id.json") <(jq -S . "$out_dir/$id.json") | head -n 20 || true
        status=1
      fi
    else
      echo "[PASS] $id: wrote research/recordings/$id.json ($secs s)"
    fi
  else
    echo "[FAIL] $id: recorder failed; last lines of the log:"
    tail -n 15 "$scratch/record-$id.$$.log" | sed 's/^/        /'
    status=1
  fi
done
if [ "$status" -eq 0 ]; then echo "PASS"; else echo "FAIL"; fi
exit "$status"
