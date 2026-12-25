#!/usr/bin/env bash
# Compile (keeping only the removal warnings), then run the before and after clients.
set -uo pipefail
echo "== ./mvnw package: removal warnings from javac (on by default)"
"$MVNW" -ntp -o clean package -DskipTests 2>&1 | grep -E 'marked for removal' | sed -E 's#^\[WARNING\] .*/src/main/java/#[WARNING] #'
[ -f target/app.jar ] || { echo "build failed"; exit 1; }
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
echo "== java -jar target/app.jar"
java -jar target/app.jar --server.port="$PORT"
