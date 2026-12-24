#!/usr/bin/env bash
# load.sh: run SeatSaathi's zero-downtime k6 test against seat-search in the
# background while you roll out and roll back (lab07, steps 7 to 9).
#   ./load.sh start [DURATION]   start k6 for DURATION (default 4m) against seat-search
#   ./load.sh status             say whether k6 is still running
#   ./load.sh wait               wait for k6 to finish, show its summary, keep its exit code
# k6 runs ../apps/k6/zero-downtime.js, which fails on any non-2xx response, with
#   BASE_URL=http://127.0.0.1:30080 (seat-search's NodePort, published by kind)
#   DURATION=<DURATION>
# Set SS_TARGET_URL to aim it elsewhere. Evidence goes to evidence/k6-*:
#   k6-started-at, k6-finished-at (Unix seconds), k6-exit-code, k6-rollback.txt
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$here/../infra/lib.sh"

ev="$here/evidence"
script="$here/../apps/k6/zero-downtime.js"
target="${SS_TARGET_URL:-http://127.0.0.1:30080}"
mkdir -p "$ev"

running() { [ -f "$ev/k6.pid" ] && kill -0 "$(cat "$ev/k6.pid")" 2>/dev/null; }

case "${1:-}" in
  start)
    duration="${2:-4m}"
    need k6 curl
    [ -f "$script" ] || { echo "load.sh: $script not found; it ships with the course apps in labs/apps/k6" >&2; exit 2; }
    if running; then echo "load.sh: k6 is already running (pid $(cat "$ev/k6.pid")); use ./load.sh wait"; exit 0; fi
    if ! curl -fsS -o /dev/null "$target/api/seats?route=BLR-PNQ&date=2027-03-14"; then
      echo "load.sh: $target does not answer yet; check 'kubectl get endpointslices -n seatsaathi-prod -l kubernetes.io/service-name=seat-search'" >&2
      exit 1
    fi
    rm -f "$ev"/k6-* "$ev/k6.pid"
    date -u +%s >"$ev/k6-started-at"
    nohup sh -c 'k6 run -e BASE_URL="$1" -e DURATION="$2" "$3" >"$4/k6-rollback.txt" 2>&1; echo $? >"$4/k6-exit-code"; date -u +%s >"$4/k6-finished-at"' \
      sh "$target" "$duration" "$script" "$ev" >/dev/null 2>&1 &
    echo $! >"$ev/k6.pid"
    echo "load.sh: k6 started for $duration against $target (pid $!); output in evidence/k6-rollback.txt"
    ;;
  status)
    if running; then echo "load.sh: k6 is running (started $(( $(date -u +%s) - $(cat "$ev/k6-started-at") )) s ago)"
    elif [ -f "$ev/k6-exit-code" ]; then echo "load.sh: k6 finished with exit code $(cat "$ev/k6-exit-code")"
    else echo "load.sh: k6 has not been started (./load.sh start)"; fi
    ;;
  wait)
    [ -f "$ev/k6-started-at" ] || { echo "load.sh: k6 was never started (./load.sh start)" >&2; exit 2; }
    while running; do sleep 5; done
    # the background shell writes the exit code just after k6 ends
    for _ in 1 2 3 4 5; do [ -f "$ev/k6-exit-code" ] && break; sleep 1; done
    grep -E 'checks|http_req_failed|http_reqs|iterations' "$ev/k6-rollback.txt" || tail -n 20 "$ev/k6-rollback.txt"
    code="$(cat "$ev/k6-exit-code" 2>/dev/null || echo unknown)"
    echo "load.sh: k6 exit code $code (0 means no failed request)"
    [ "$code" = 0 ]
    ;;
  *)
    echo "Usage: $(basename "$0") start [DURATION] | status | wait" >&2
    exit 2
    ;;
esac
