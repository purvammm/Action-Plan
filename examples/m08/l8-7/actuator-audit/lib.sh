# Helpers: start target/app.jar on a free port, show each request, stop the app.
start() {
  : > target/app.log
  java -jar target/app.jar --server.port=0 "$@" >> target/app.log 2>&1 &   # append mode, so markers survive
  APP=$!
  PORT=
  for _ in $(seq 1 300); do
    PORT=$(grep -oP 'Tomcat started on port \K[0-9]+' target/app.log) && break
    kill -0 "$APP" 2>/dev/null || break
    sleep 0.1
  done
  [ -n "$PORT" ] || { echo "server did not start"; tail -n 20 target/app.log; exit 1; }
  BASE="http://localhost:$PORT"
}
stop() { kill "$APP" 2>/dev/null; wait "$APP" 2>/dev/null || true; }
say() { printf '$ %s\n' "$1"; eval "$1"; }
