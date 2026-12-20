#!/usr/bin/env bash
# ReachDesk launcher (macOS/Linux).
#   ./reachdesk.sh              start the local app (127.0.0.1 only) and the simulation sender
#   ./reachdesk.sh demo         isolated demo with fictional data (add --reset to rebuild it)
#   ./reachdesk.sh open         reopen the running app in your browser
#   ./reachdesk.sh <command>    any CLI command, e.g. find, connectors, pause, backup, sender status
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -x .venv/bin/python ]; then echo "Run ./install.sh first."; exit 1; fi
if [ "$#" -eq 0 ]; then
  exec ./.venv/bin/python -m reachdesk serve
elif [ "$1" = "demo" ]; then
  ./.venv/bin/python -m reachdesk --home "$HOME/.reachdesk-demo" demo "${@:2}"
  exec ./.venv/bin/python -m reachdesk --home "$HOME/.reachdesk-demo" serve --no-sender --port 8766
else
  exec ./.venv/bin/python -m reachdesk "$@"
fi
