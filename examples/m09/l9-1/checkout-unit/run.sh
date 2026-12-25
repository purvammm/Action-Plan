#!/usr/bin/env bash
# Runs the unit suite as CI does (Maven Surefire), then prints the display-name tree that an IDE shows,
# using the JUnit Platform console launcher on the same classes.
set -euo pipefail
echo '$ ./mvnw test'
"$MVNW" -ntp -o test | grep -E '^(>>|\[INFO\] (Running|Tests run:)|\[(WARNING|ERROR)\]|WARNING|Mockito)' | sed -E 's/, Time elapsed: [0-9.]+ s//'

echo
echo '$ java -javaagent:mockito-core.jar ... ConsoleLauncher execute --select-package in.rasoirush.order --details=tree'
"$MVNW" -q -ntp -o dependency:build-classpath -Dmdep.outputFile=target/cp.txt
"$MVNW" -q -ntp -o dependency:copy -Dartifact=org.junit.platform:junit-platform-console-standalone:6.1.3 -DoutputDirectory=target/tools
# Mockito is loaded as an agent here too, so it and its two helper jars sit on the launcher's own class path.
agent_cp=$(tr ':' '\n' < target/cp.txt | grep -E '/(mockito-core|byte-buddy|byte-buddy-agent|objenesis)-[0-9.]+\.jar$' | paste -sd: -)
java -javaagent:"$(tr ':' '\n' < target/cp.txt | grep mockito-core)" -Xshare:off \
     -cp "target/tools/junit-platform-console-standalone-6.1.3.jar:$agent_cp" org.junit.platform.console.ConsoleLauncher \
     execute --class-path "target/test-classes:target/classes:$(cat target/cp.txt)" --select-package in.rasoirush.order \
     --details=tree --disable-banner --disable-ansi-colors \
  | grep -v -E '^>>|JUnit (Vintage|Platform Suite)|^\s*$|containers|tests (found|skipped|started|aborted)|Test run finished'
