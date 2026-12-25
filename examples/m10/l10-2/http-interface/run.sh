#!/usr/bin/env bash
# Builds the app, starts it on a free port and lets HttpInterfaceProbes call the inventory stand-in through the proxy.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
java -jar target/app.jar --server.port="$PORT"
