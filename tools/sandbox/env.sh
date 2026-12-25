# Sandbox-only environment for the course build: where the locally built
# services and tools live (tools/sandbox/setup.sh installs them).
#
#   source tools/sandbox/env.sh      (also sourced by /projects/sandbox/.work/env.sh)
#
# On a laptop you do not need this file: the labs use Docker Compose there.
# Sourcing it never prints anything and never fails, even before setup.sh has
# installed anything, so it is safe in scripts that use `set -eu`.

: "${WORK:=/projects/sandbox/.work}"
: "${REPO:=/projects/sandbox/Action-Plan}"
export WORK REPO
export SD_TOOLS="${SD_TOOLS:-$REPO/tools/sandbox}"
export SD_OPT="${SD_OPT:-$WORK/opt}"        # installed tools (persistent)
export SD_CACHE="${SD_CACHE:-$WORK/env/build}" # downloads and build trees

export PGHOME="$SD_OPT/postgresql"
# PostgreSQL refuses to run as root and this sandbox cannot switch users, so
# initdb, pg_ctl and postgres run with a small LD_PRELOAD shim (fakeuid.c).
export SD_PG_SHIM="$SD_OPT/sandbox-shim/fakeuid.so"
export VALKEY_HOME="$SD_OPT/valkey"
export KAFKA_HOME="$SD_OPT/kafka"
export HAPROXY_HOME="$SD_OPT/haproxy"
export OPENSSL_HOME="$SD_OPT/openssl"
export BIND_UTILS_HOME="$SD_OPT/bind-utils"
export CURL_H3_HOME="$SD_OPT/curl-h3"
export K6_HOME="$SD_OPT/k6"
export TOXIPROXY_HOME="$SD_OPT/toxiproxy"
export PWSH_HOME="$SD_OPT/powershell"
export JDK25_HOME="$SD_OPT/jdk-25"
export JDK27_HOME="$SD_OPT/jdk-27"
# GTK 3 libraries that Playwright's Firefox needs and this image lacks:
#   LD_LIBRARY_PATH=$SD_BROWSER_LIBS node tests/e2e/...
export SD_BROWSER_LIBS="$SD_OPT/browser-libs/usr/lib64"

# PATH: add each tool folder once, and only when it exists.
_sd_path_add() {
  case ":$PATH:" in
    *":$1:"*) ;;
    *) if [ -d "$1" ]; then PATH="$1:$PATH"; fi ;;
  esac
}
for _sd_dir in "$PWSH_HOME/bin" "$TOXIPROXY_HOME/bin" "$K6_HOME/bin" "$CURL_H3_HOME/bin" \
  "$BIND_UTILS_HOME/bin" "$OPENSSL_HOME/bin" "$HAPROXY_HOME/bin" "$KAFKA_HOME/bin" \
  "$VALKEY_HOME/bin" "$PGHOME/bin"; do
  _sd_path_add "$_sd_dir"
done
unset _sd_dir
unset -f _sd_path_add
# Java: keep the caller's JAVA_HOME; otherwise use Temurin 25 when installed.
if [ -z "${JAVA_HOME:-}" ] && [ -x "$JDK25_HOME/bin/java" ]; then
  export JAVA_HOME="$JDK25_HOME"
  PATH="$JAVA_HOME/bin:$PATH"
fi
export PATH

# Free TCP ports for scripts that start their own servers: sd_free_port [count]
sd_free_port() { "$SD_TOOLS/free-port.sh" "$@"; }

export LANG=C.UTF-8
export TZ=UTC
