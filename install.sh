#!/usr/bin/env bash
# ReachDesk installer for macOS and Linux. Safe to re-run.
# Creates .venv next to this file, installs pinned dependencies, then creates your private data folder
# (~/.reachdesk unless REACHDESK_HOME is set), signing keys and the starter employer registry.
set -euo pipefail
cd "$(dirname "$0")"

PY="${PYTHON:-}"
if [ -z "$PY" ]; then
  for c in python3.13 python3.12 python3.11 python3.10 python3; do
    if command -v "$c" >/dev/null 2>&1; then PY="$c"; break; fi
  done
fi
if [ -z "$PY" ]; then echo "Python 3.10 or newer is required (https://www.python.org/downloads/)."; exit 1; fi
"$PY" -c 'import sys; assert sys.version_info >= (3, 10), "Python 3.10+ required"' || exit 1

if [ ! -d .venv ]; then "$PY" -m venv .venv; fi
./.venv/bin/python -m pip install --upgrade pip >/dev/null
./.venv/bin/python -m pip install -r requirements.txt
./.venv/bin/python -m reachdesk setup

cat <<'EOF'

Installed. ReachDesk starts in SIMULATION mode with Gmail disconnected.
  Start the app:        ./reachdesk.sh            (opens http://127.0.0.1:8765 with a one-time sign-in link)
  Run the safe demo:    ./reachdesk.sh demo       (fictional data, fake transport, separate folder)
  Run the tests:        ./.venv/bin/python -m pytest -q
  Read next:            docs/GUIDE.md
EOF
