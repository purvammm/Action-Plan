# Helpers for the request scripts: start the jar on a free port, show requests, stop it.
start() {   # start [application arguments]: runs target/app.jar and sets BASE
  : > target/app.log   # create the log first, so the polling below never races the redirect
  java -jar target/app.jar --server.port=0 "$@" >> target/app.log 2>&1 &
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
# head_and_body: print the status line, the headers named in $SHOW_HEADERS, then the body
hb() { tr -d '\r' | awk -v keep="${SHOW_HEADERS:-content-type}" '
  BEGIN { n = split(tolower(keep), k, ","); for (i = 1; i <= n; i++) want[k[i]] = 1 }
  NR == 1 { print; next }
  !body && /^$/ { body = 1; next }
  !body { split($0, h, ":"); if (tolower(h[1]) in want) print; next }
  { print }'; echo; }
