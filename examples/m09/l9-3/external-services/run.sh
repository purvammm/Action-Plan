#!/usr/bin/env bash
# 1. Which Testcontainers 2 artefacts the build resolves.
# 2. The integration test with RR_EXTERNAL_SERVICES=true (exported by the sandbox): ContainersConfig backs off
#    and Boot connects to the PostgreSQL, Valkey and Kafka that the sandbox started.
# 3. The same test with the variable removed: ContainersConfig asks Testcontainers for Docker.
set -uo pipefail
echo '$ ./mvnw dependency:tree -Dincludes=org.testcontainers,org.springframework.boot:spring-boot-testcontainers'
"$MVNW" -ntp -o dependency:tree -Dincludes=org.testcontainers,org.springframework.boot:spring-boot-testcontainers \
  | sed -n '/--- dependency:/,/BUILD/p' | grep -E '^\[INFO\] [a-z|+\\ ]' | grep -v BUILD | sed 's/^\[INFO\] //'
echo
echo "\$ RR_EXTERNAL_SERVICES=$RR_EXTERNAL_SERVICES ./mvnw verify"
"$MVNW" -ntp -o verify 2>&1 | grep -E '^(>>|\[(INFO|ERROR)\] Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$)'
echo
echo '$ env -u RR_EXTERNAL_SERVICES ./mvnw verify'
{ env -u RR_EXTERNAL_SERVICES "$MVNW" -ntp -o verify 2>&1 || true; } | awk '
  /DockerClientProviderStrategy +: Could not find/ { sub(/^.* ERROR .* : /, "ERROR DockerClientProviderStrategy: "); print; strat = 1; next }
  strat && /^\t[A-Za-z]+ClientProviderStrategy: failed/ { sub(/^\t/, "  "); sub(/\)As no valid.*/, ")"); print; next }
  { strat = 0 }
  /^Could not find a valid Docker environment for Testcontainers\./ { print "Boot failure analysis: " $0 }
  /^java\.lang\.IllegalStateException: ApplicationContext failure threshold/ && !done++ { sub(/ for \[.*/, " ..."); print }
  /^\[ERROR\] Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$/ { print }
'
