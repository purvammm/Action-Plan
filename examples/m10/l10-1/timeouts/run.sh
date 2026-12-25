#!/usr/bin/env bash
# Run 1: Boot defaults (no timeouts). Run 2: the same jar with global client timeouts.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
echo "== run 1: no spring.http.clients.* timeouts"
java -jar target/app.jar --server.port="$PORT"
echo "== run 2: --spring.http.clients.connect-timeout=1s --spring.http.clients.read-timeout=500ms"
java -jar target/app.jar --server.port="$PORT" \
  --spring.http.clients.connect-timeout=1s --spring.http.clients.read-timeout=500ms
