#!/usr/bin/env bash
# Two planted bugs in order-service: a lock held across a slow call, and a list that only grows.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1
rm -f dump.txt threads.json heap.hprof.gz
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
start() {
  java -jar target/app.jar --server.port="$PORT" "$@" > app.log 2>&1 &
  PID=$!
  for _ in $(seq 1 150); do curl -sf "localhost:$PORT/actuator/health" >/dev/null && break; sleep 0.2; done
}
burst() { for _ in $(seq 1 20); do curl -s -o /dev/null "localhost:$PORT/payments/RR-PNQ-2027-000123/status" & done; sleep 0.6; }
stop() {
  local curls; curls=$(jobs -p | grep -v "^$PID$" || true)
  [ -n "$curls" ] && wait $curls 2>/dev/null
  kill "$PID"; wait "$PID" 2>/dev/null
}

echo "== 1. twenty payment-status calls at once, on Tomcat's platform threads"
start
burst
echo '$ jcmd <pid> Thread.print > dump.txt'
jcmd "$PID" Thread.print > dump.txt
echo '$ grep -c "java.lang.Thread.State: BLOCKED" dump.txt'
grep -c 'java.lang.Thread.State: BLOCKED' dump.txt
python3 excerpt.py dump.txt
stop

echo "== 2. the same burst with spring.threads.virtual.enabled=true"
start --spring.threads.virtual.enabled=true
burst
echo '$ jcmd <pid> Thread.print | grep -c PaySetuTokens'
jcmd "$PID" Thread.print | grep -c PaySetuTokens
echo '$ jcmd <pid> Thread.dump_to_file -format=json threads.json'
jcmd "$PID" Thread.dump_to_file -format=json "$PWD/threads.json" > /dev/null
jq -c '[.threadDump.threadContainers[].threads[] | select(.virtual) | .state] | group_by(.) | map({(.[0]): length}) | add' threads.json
jq -r 'first(.threadDump.threadContainers[].threads[] | select(.virtual and .state == "BLOCKED")) | "  \(.name) \(.state) on \(.blockedOn | sub("@.*"; "")) at \(.stack[0])"' threads.json
stop

echo "== 3. 2,000 and then 4,000 tracking polls"
start
for n in 2000 4000; do
  k6 run -q -e PORT="$PORT" -e N=2000 track.js
  echo "\$ jcmd <pid> GC.class_histogram | grep -E 'TrackingEvent|java.time.Instant '    (after $n polls)"
  jcmd "$PID" GC.class_histogram | grep -E 'TrackingEvent$|java\.time\.Instant ' | sed 's/^ *[0-9]*: */  /'
done
echo '$ jcmd <pid> GC.heap_dump -gz=1 heap.hprof.gz'
jcmd "$PID" GC.heap_dump -gz=1 "$PWD/heap.hprof.gz" | grep 'Heap dump file created'
stop
rm -f app.log dump.txt threads.json heap.hprof.gz
