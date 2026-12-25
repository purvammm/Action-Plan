#!/usr/bin/env bash
# The same catalogue-service as a GraalVM native image: build cost, start-up, memory, and the closed world.
set -uo pipefail
JVM_JAVA="$(command -v java)"                                         # the usual JDK 25, for the JVM comparison
GRAALVM_HOME="${GRAALVM_HOME:-/root/.cache/course/graalvm-25}"        # GraalVM Community 25; on a laptop, install it with SDKMAN!
export JAVA_HOME="$GRAALVM_HOME" PATH="$GRAALVM_HOME/bin:$PATH"
say() { echo "\$ $1"; eval "$1"; }
say "native-image --version | head -2"
echo '$ ./mvnw -Pnative native:compile -DskipTests'
"$MVNW" -ntp -o -Pnative native:compile -DskipTests > build.log 2>&1 || { tail -40 build.log; exit 1; }
grep -E 'methods found reachable|methods registered for reflection|Peak RSS|^Finished generating' build.log \
  | sed -E 's/^ +/  /; s/^.*\| (Peak RSS: [^|]*)\|.*$/  \1/'
say "ls -l target/catalogue-service | awk '{ printf \"%d MB %s\\n\", \$5 / 1048576, \$NF }'"
say "python3 startup.py 5 'native image' -- target/catalogue-service"
echo "\$ python3 startup.py 5 'the same jar on JDK 25 (Corretto)' -- java -jar target/app.jar"
python3 startup.py 5 'the same jar on JDK 25 (Corretto)' -- "$JVM_JAVA" -jar target/app.jar
price() { # binary-or-jar label: ask for both promotions, then show what the log said
  local port; port=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
  "$@" --server.port="$port" > app.log 2>&1 &
  local pid=$!
  for _ in $(seq 1 300); do curl -sf "localhost:$port/actuator/health" >/dev/null && break; sleep 0.05; done
  for promo in IplFinal Diwali; do
    echo "\$ curl 'localhost:PORT/products/RR-SKU-0042/price?promo=$promo'"
    curl -s "localhost:$port/products/RR-SKU-0042/price?promo=$promo"; echo
  done
  grep -o 'promo rule not loadable: .*' app.log | sed 's/^/  log: /'
  kill "$pid"; wait "$pid" 2>/dev/null
}
echo "== native image"; price target/catalogue-service
echo "== JVM";          price "$JVM_JAVA" -jar target/app.jar
META=target/spring-aot/main/resources/META-INF/native-image/in.rasoirush/catalogue-service/reachability-metadata.json
echo "\$ jq -c '.reflection[] | select(.type | test(\"promo\"))' $META"
jq -c '.reflection[] | select((.type // "") | tostring | test("promo"))' "$META"
rm -f build.log app.log
