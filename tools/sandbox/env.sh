# Source this file before running builds, examples or recordings in the
# build sandbox (no Docker available). It points every tool cache at a
# persistent directory, because the sandbox home directory is read-only.
#
#   source tools/sandbox/env.sh
#
# On a normal laptop you do not need this file: use Docker Compose instead.

export COURSE_CACHE="${COURSE_CACHE:-/root/.cache/course}"
export COURSE_HOME="$COURSE_CACHE/home"
mkdir -p "$COURSE_HOME/.m2" "$COURSE_CACHE/gradle" "$COURSE_CACHE/tmp" 2>/dev/null || true

# Maven: ~/.m2 lives under $COURSE_HOME; the wrapper's distributions too.
export MAVEN_USER_HOME="$COURSE_HOME/.m2"
export MAVEN_OPTS="-Duser.home=$COURSE_HOME ${MAVEN_OPTS_EXTRA:-}"
# Gradle
export GRADLE_USER_HOME="$COURSE_CACHE/gradle"
# Java
if [ -z "${JAVA_HOME:-}" ] || [ ! -x "$JAVA_HOME/bin/java" ]; then
  JAVA_HOME="$(java -XshowSettings:properties -version 2>&1 | sed -n 's/^ *java.home = //p')"
  export JAVA_HOME
fi
# Local service binaries (installed by tools/sandbox/setup.sh)
export PGHOME="$COURSE_CACHE/pgsql19"
# PostgreSQL refuses to run as root and this sandbox cannot switch users,
# so initdb and pg_ctl run with a tiny LD_PRELOAD shim (tools/sandbox/fakeuid.c).
export RR_PG_SHIM="$COURSE_CACHE/shim/fakeuid.so"
export KAFKA_HOME="$COURSE_CACHE/kafka"
export VALKEY_HOME="$COURSE_CACHE/valkey"
export K6_HOME="$COURSE_CACHE/k6"
export KEYCLOAK_HOME="$COURSE_CACHE/keycloak"
# Gradle 9.9.4 distribution (the installed Gradle 8.14 cannot run Kotlin DSL on Java 25).
# Copy wrapper files from $COURSE_CACHE/gradle-warmup (gradlew, gradlew.bat, gradle/wrapper/).
export GRADLE9_HOME="$COURSE_CACHE/gradle-9.9.4"
export JDK27_HOME="$COURSE_CACHE/jdk27"
_rr_here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PATH="$_rr_here/bin:$PGHOME/bin:$KAFKA_HOME/bin:$VALKEY_HOME/bin:$K6_HOME:$PATH"
# Playwright browsers live in ~/.cache/ms-playwright, which is writable here.
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-/root/.cache/ms-playwright}"
export LANG=C.UTF-8 LC_ALL=C.UTF-8
export TZ=UTC
