#!/usr/bin/env bash
# Profile order-service under load with JFR CPU-time sampling (JEP 509, experimental, Linux only)
# and async-profiler, then measure the fix at the same arrival rate.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
start() {
  java -jar target/app.jar --server.port="$PORT" --checkout.validation="$1" > app.log 2>&1 &
  PID=$!
  for _ in $(seq 1 150); do curl -sf "localhost:$PORT/actuator/health" >/dev/null && break; sleep 0.2; done
  k6 run -q -e PORT="$PORT" -e LABEL=warm-up -e RATE=3000 -e DURATION=5s checkout.js > /dev/null   # let the JIT compile the hot path
}
stop() { kill "$PID"; wait "$PID" 2>/dev/null; }
cpu_ticks() { awk '{ print $14 + $15 }' "/proc/$PID/stat"; }     # user + system CPU time, in 1/100 s
measure() { # label: 4,000 requests a second for 10 s, then the JVM's CPU time per request
  local before; before=$(cpu_ticks)
  k6 run -q -e PORT="$PORT" -e LABEL="$1" -e COUNT_FILE=count.txt checkout.js
  echo "  JVM CPU time per request: $(( ( $(cpu_ticks) - before ) * 10000 / $(cat count.txt) )) µs"
}

echo "== planted bug: String.matches() compiles three Patterns per basket line"
start per-call
echo '$ jfr configure --input profile.jfc --output cpu.jfc jdk.CPUTimeSample#enabled=true jdk.CPUTimeSample#throttle=10ms'
jfr configure --input profile.jfc --output cpu.jfc 'jdk.CPUTimeSample#enabled=true' 'jdk.CPUTimeSample#throttle=10ms' > /dev/null
echo '$ jcmd <pid> JFR.start name=ipl settings=cpu.jfc'
jcmd "$PID" JFR.start name=ipl settings="$PWD/cpu.jfc" | grep -o 'Started recording [0-9]*'
k6 run -q -e PORT="$PORT" -e MODEL=closed -e LABEL="saturated, 16 VUs" checkout.js &
LOAD=$!
sleep 3
asprof -d 5 -e cpu -o collapsed -f "$PWD/stacks.txt" "$PID" > /dev/null 2>&1
wait "$LOAD"
echo '$ jcmd <pid> JFR.stop name=ipl filename=checkout.jfr'
jcmd "$PID" JFR.stop name=ipl filename="$PWD/checkout.jfr" | grep -o 'Stopped recording "ipl"'
measure "per-call regex at 4000/s"
stop
echo '$ jfr summary checkout.jfr | grep -E "CPUTimeSample|ExecutionSample"'
jfr summary checkout.jfr | grep -E ' jdk\.(CPUTimeSample|CPUTimeSamplesLost|ExecutionSample) '
echo '$ python3 share.py checkout.jfr ...'
python3 share.py checkout.jfr in.rasoirush.order.CheckoutController.quote in.rasoirush.order.BasketValidator.valid \
  java.util.regex.Pattern.compile tools.jackson.databind
echo '$ asprof -d 5 -e cpu -o collapsed -f stacks.txt <pid>'
awk '{ n = $NF; total += n; if ($0 ~ /BasketValidator.valid/) hit += n }
     END { printf "  %d samples, %.1f%% of them inside BasketValidator.valid\n", total, 100 * hit / total }' stacks.txt

echo "== the fix: static final Pattern, compiled once"
start precompiled
k6 run -q -e PORT="$PORT" -e MODEL=closed -e LABEL="saturated, 16 VUs" checkout.js
measure "precompiled at 4000/s   "
stop
rm -f app.log cpu.jfc checkout.jfr stacks.txt count.txt
