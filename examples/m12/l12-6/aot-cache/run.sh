#!/usr/bin/env bash
# catalogue-service start-up on JDK 25: uber jar, extracted jar, CDS, the AOT cache, and the AOT cache with Spring AOT.
set -uo pipefail
"$MVNW" -q -ntp -o -Pnative package -DskipTests > build.log 2>&1 || { cat build.log; exit 1; }   # -Pnative adds Spring AOT code
rm -rf app build.log && java -Djarmode=tools -jar target/app.jar extract --destination app > /dev/null
say() { echo "\$ $1"; eval "$1"; }
size() { echo "  $1: $(( $(stat -c %s "$1") / 1048576 )) MB"; }

say "python3 startup.py 5 'uber jar' -- java -jar target/app.jar"
cd app
say "python3 ../startup.py 5 'extracted jar' -- java -jar app.jar"
echo '$ java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh -jar app.jar   # CDS training run'
java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh -jar app.jar > /dev/null 2>&1
say "python3 ../startup.py 5 'extracted + CDS archive' -- java -XX:SharedArchiveFile=app.jsa -jar app.jar"
echo '$ java -XX:AOTCacheOutput=app.aot -Dspring.context.exit=onRefresh -jar app.jar         # AOT cache training run'
java -XX:AOTCacheOutput=app.aot -Dspring.context.exit=onRefresh -jar app.jar 2>&1 | grep -E '^AOTCache creation is complete' | sed 's/ [0-9]* bytes$//'
say "python3 ../startup.py 5 'extracted + AOT cache' -- java -XX:AOTCache=app.aot -jar app.jar"
java -XX:AOTCacheOutput=app-spring.aot -Dspring.aot.enabled=true -Dspring.context.exit=onRefresh -jar app.jar > /dev/null 2>&1
say "python3 ../startup.py 5 'extracted + AOT cache + Spring AOT' -- java -XX:AOTCache=app-spring.aot -Dspring.aot.enabled=true -jar app.jar"
size app.jsa; size app.aot
echo '$ java -Xlog:class+load -XX:AOTCache=app.aot -Dspring.context.exit=onRefresh -jar app.jar | ...'
java -Xlog:class+load -XX:AOTCache=app.aot -Dspring.context.exit=onRefresh -jar app.jar 2>/dev/null \
  | awk '/\[class,load\]/ { n++; if (/shared objects file/) c++ } END { printf "  %d classes loaded, %d of them from the AOT cache\n", n, c }'
cd ..
echo '$ java -XX:AOTCache=app/app.aot -jar app/app.jar                 # the same cache, from the parent directory'
timeout 60 java -XX:AOTCache=app/app.aot -Dspring.context.exit=onRefresh -jar app/app.jar > wrong.log 2>&1; status=$?
grep -E '\[(warning|error) *\]\[aot' wrong.log | sed 's/^\[[0-9.]*s\]//' | head -2
echo "  exit status $status: it started, slowly, without the cache"
echo '$ java -XX:AOTCache=app/app.aot -XX:AOTMode=on -jar app/app.jar   # refuse to start without the cache'
timeout 60 java -XX:AOTCache=app/app.aot -XX:AOTMode=on -Dspring.context.exit=onRefresh -jar app/app.jar > wrong.log 2>&1; status=$?
grep -E '\[error *\]\[aot' wrong.log | sed 's/^\[[0-9.]*s\]//' | head -1
echo "  exit status $status"
rm -rf app wrong.log
