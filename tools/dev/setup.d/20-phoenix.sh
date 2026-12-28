#!/usr/bin/env bash
# Arize Phoenix for Module 13 (lesson 13.2) and lab 13: the LLM observability server, installed as a uv tool.
#
# Phoenix pins many packages of its own (strawberry-graphql, sqlglot, pydantic-ai-slim, alembic, ...), so it lives in
# its own environment under /root/.cache/uv-tools instead of the course venv. The `phoenix` command goes into
# /root/.cache/tools/bin, which env.sh puts on PATH: the same command a learner gets from `uv tool install arize-phoenix`.
#
# Idempotent: when the pinned version is installed it only reports it. SETUP_UPGRADE=1 (setup-sandbox.sh --upgrade)
# reinstalls. After an install it starts Phoenix once on a private port with a throwaway database and checks /healthz.
# Phoenix writes to ~/.phoenix unless PHOENIX_WORKING_DIR is set; the sandbox's home is read-only, so always set it.
set -euo pipefail

PHOENIX_VERSION=23.3.0
UV=${SETUP_UV:-/root/.local/bin/uv}
export UV_TOOL_DIR=/root/.cache/uv-tools
export UV_TOOL_BIN_DIR=/root/.cache/tools/bin
export UV_CACHE_DIR=${UV_CACHE_DIR:-/root/.cache/uv}
export UV_PYTHON=${UV_PYTHON:-/root/.pyenv/versions/3.13.13/bin/python3.13}
export UV_PYTHON_DOWNLOADS=never

installed() {
  "$UV_TOOL_DIR/arize-phoenix/bin/python" -c \
    "import importlib.metadata as m; print(m.version('arize-phoenix'))" 2>/dev/null || true
}

if [ "$(installed)" = "$PHOENIX_VERSION" ] && [ -x "$UV_TOOL_BIN_DIR/phoenix" ] && [ "${SETUP_UPGRADE:-0}" != 1 ]; then
  echo "arize-phoenix $PHOENIX_VERSION already installed ($UV_TOOL_BIN_DIR/phoenix)"
  exit 0
fi

mkdir -p "$UV_TOOL_DIR" "$UV_TOOL_BIN_DIR"
"$UV" tool install --force --quiet "arize-phoenix==$PHOENIX_VERSION"
[ "$(installed)" = "$PHOENIX_VERSION" ] || { echo "arize-phoenix $PHOENIX_VERSION did not install" >&2; exit 1; }

# Smoke test: a throwaway working directory and free ports, so it never collides with a running Phoenix.
work=$(mktemp -d)
port=$("$UV_PYTHON" -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')
grpc=$("$UV_PYTHON" -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')
PHOENIX_WORKING_DIR="$work" PHOENIX_PORT="$port" PHOENIX_GRPC_PORT="$grpc" PHOENIX_TELEMETRY_ENABLED=false \
  "$UV_TOOL_BIN_DIR/phoenix" serve > "$work/phoenix.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; rm -rf "$work"' EXIT
for _ in $(seq 1 240); do
  if curl -fs -m 2 "http://127.0.0.1:$port/healthz" > /dev/null 2>&1; then
    echo "arize-phoenix $(curl -fs "http://127.0.0.1:$port/arize_phoenix_version") installed and answering on /healthz"
    exit 0
  fi
  kill -0 "$pid" 2>/dev/null || break
  sleep 1
done
echo "Phoenix did not become healthy; last log lines:" >&2
tail -20 "$work/phoenix.log" >&2
exit 1
