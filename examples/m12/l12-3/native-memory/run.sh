#!/usr/bin/env bash
# order-service with a 256 MB heap: where does the rest of the process memory go?
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
java -Xmx256m -XX:MaxDirectMemorySize=64m -XX:NativeMemoryTracking=summary \
     -jar target/app.jar --server.port="$PORT" > app.log 2>&1 &
PID=$!
for _ in $(seq 1 150); do curl -sf "localhost:$PORT/actuator/health" >/dev/null && break; sleep 0.2; done

heap_used() { curl -s "localhost:$PORT/actuator/metrics/jvm.memory.used?tag=area:heap" | jq '.measurements[0].value / 1048576 | floor'; }
direct_used() { curl -s "localhost:$PORT/actuator/metrics/jvm.buffer.memory.used?tag=id:direct" | jq '.measurements[0].value / 1048576 | floor'; }
rss() { awk '/VmRSS/ { print int($2 / 1024) }' "/proc/$PID/status"; }
nmt() { jcmd "$PID" VM.native_memory "$@" scale=MB | grep -E '^Total|^-  *(Java Heap|Class|Thread|Code|GC|Other|Metaspace)' | sed 's/^-  */  /'; }

echo "== after start-up: heap used $(heap_used) MB, direct buffers $(direct_used) MB, process RSS $(rss) MB"
jcmd "$PID" VM.native_memory baseline > /dev/null
nmt summary
echo "\$ curl 'localhost:PORT/load/match-night?threads=200&directMb=48'"
curl -s "localhost:$PORT/load/match-night?threads=200&directMb=48"; echo
echo "== under load: heap used $(heap_used) MB, direct buffers $(direct_used) MB, process RSS $(rss) MB"
echo "\$ jcmd <pid> VM.native_memory summary.diff scale=MB   (filtered)"
nmt summary.diff
echo "\$ curl 'localhost:PORT/load/more-direct?mb=32'"
curl -s "localhost:$PORT/load/more-direct?mb=32"; echo
kill "$PID"; wait "$PID" 2>/dev/null
rm -f app.log
