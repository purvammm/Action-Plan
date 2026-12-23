#!/usr/bin/env bash
# Installs the local service binaries used to run examples, labs and
# recordings in the build sandbox, where Docker cannot start containers.
# Idempotent: skips anything already installed.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source "$here/env.sh"
mkdir -p "$COURSE_CACHE/dl"
dl="$COURSE_CACHE/dl"

PG_SRC_VERSION="${PG_SRC_VERSION:-19.0}"
KAFKA_VERSION="${KAFKA_VERSION:-4.4.0}"
VALKEY_VERSION="${VALKEY_VERSION:-9.2.2}"
K6_VERSION="${K6_VERSION:-}"
KEYCLOAK_VERSION="${KEYCLOAK_VERSION:-26.8.4}"

if [ ! -x "$PGHOME/bin/psql" ]; then
  echo "== PostgreSQL $PG_SRC_VERSION (built from source: the server, psql and pgbench)"
  # The release tarball needs flex and Perl's FindBin, which this image lacks.
  if ! command -v flex >/dev/null; then
    curl -fsSL -o "$dl/flex.tar.gz" https://github.com/westes/flex/releases/download/v2.6.4/flex-2.6.4.tar.gz
    rm -rf "$dl/flexsrc" && mkdir -p "$dl/flexsrc" && tar -xzf "$dl/flex.tar.gz" -C "$dl/flexsrc" --strip-components=1
    (cd "$dl/flexsrc" && ./configure --prefix="$COURSE_CACHE/flex" >/dev/null && make -j"$(nproc)" >/dev/null && make install >/dev/null)
    export PATH="$COURSE_CACHE/flex/bin:$PATH"
  fi
  if ! perl -MFindBin -e1 2>/dev/null; then
    mkdir -p "$COURSE_CACHE/perl5lib"
    curl -fsSL -o "$COURSE_CACHE/perl5lib/FindBin.pm" https://raw.githubusercontent.com/Perl/perl5/blead/dist/FindBin/lib/FindBin.pm
    export PERL5LIB="$COURSE_CACHE/perl5lib"
  fi
  curl -fsSL -o "$dl/pg.tar.bz2" "https://ftp.postgresql.org/pub/source/v$PG_SRC_VERSION/postgresql-$PG_SRC_VERSION.tar.bz2"
  rm -rf "$dl/pgsrc" && mkdir -p "$dl/pgsrc" && tar -xjf "$dl/pg.tar.bz2" -C "$dl/pgsrc" --strip-components=1
  (cd "$dl/pgsrc" && ./configure --prefix="$PGHOME" --without-icu >/dev/null && make -j"$(nproc)" world-bin >/dev/null && make install-world-bin >/dev/null)
  mkdir -p "$COURSE_CACHE/shim" && gcc -shared -fPIC -O2 -o "$RR_PG_SHIM" "$here/fakeuid.c"
  "$PGHOME/bin/postgres" --version
fi

if [ ! -x "$KAFKA_HOME/bin/kafka-server-start.sh" ]; then
  echo "== Apache Kafka $KAFKA_VERSION"
  tgz="$dl/kafka-$KAFKA_VERSION.tgz"
  curl -fsSL -o "$tgz" "https://downloads.apache.org/kafka/$KAFKA_VERSION/kafka_2.13-$KAFKA_VERSION.tgz" \
    || curl -fsSL -o "$tgz" "https://archive.apache.org/dist/kafka/$KAFKA_VERSION/kafka_2.13-$KAFKA_VERSION.tgz"
  rm -rf "$KAFKA_HOME" && mkdir -p "$KAFKA_HOME"
  tar -xzf "$tgz" -C "$KAFKA_HOME" --strip-components=1
  ls "$KAFKA_HOME/libs" | grep -E '^kafka-clients' || true
fi

if [ ! -x "$VALKEY_HOME/bin/valkey-server" ]; then
  echo "== Valkey $VALKEY_VERSION (built from source)"
  tgz="$dl/valkey-$VALKEY_VERSION.tar.gz"
  curl -fsSL -o "$tgz" "https://github.com/valkey-io/valkey/archive/refs/tags/$VALKEY_VERSION.tar.gz"
  rm -rf "$dl/valkey-src" && mkdir -p "$dl/valkey-src"
  tar -xzf "$tgz" -C "$dl/valkey-src" --strip-components=1
  (cd "$dl/valkey-src" && make -j"$(nproc)" BUILD_TLS=no >/dev/null && make PREFIX="$VALKEY_HOME" install >/dev/null)
  "$VALKEY_HOME/bin/valkey-server" --version
fi

if [ ! -x "$K6_HOME/k6" ]; then
  echo "== k6"
  if [ -z "$K6_VERSION" ]; then
    K6_VERSION="$(curl -fsSL https://api.github.com/repos/grafana/k6/releases/latest | grep -oE '"tag_name": *"v[^"]+"' | grep -oE 'v[0-9.]+')"
  fi
  tgz="$dl/k6.tgz"
  curl -fsSL -o "$tgz" "https://github.com/grafana/k6/releases/download/$K6_VERSION/k6-$K6_VERSION-linux-amd64.tar.gz"
  mkdir -p "$K6_HOME" && tar -xzf "$tgz" -C "$K6_HOME" --strip-components=1
  "$K6_HOME/k6" version
fi

if [ "${WITH_KEYCLOAK:-0}" = "1" ] && [ ! -x "$KEYCLOAK_HOME/bin/kc.sh" ]; then
  echo "== Keycloak $KEYCLOAK_VERSION"
  tgz="$dl/keycloak-$KEYCLOAK_VERSION.tar.gz"
  curl -fsSL -o "$tgz" "https://github.com/keycloak/keycloak/releases/download/$KEYCLOAK_VERSION/keycloak-$KEYCLOAK_VERSION.tar.gz"
  rm -rf "$KEYCLOAK_HOME" && mkdir -p "$KEYCLOAK_HOME"
  tar -xzf "$tgz" -C "$KEYCLOAK_HOME" --strip-components=1
fi
if [ ! -x "$COURSE_CACHE/pwsh/pwsh" ]; then
  echo "== PowerShell 7 for Linux (to execute verify.ps1 scripts)"
  tag="$(curl -fsSL https://api.github.com/repos/PowerShell/PowerShell/releases/latest | grep -oE '"tag_name": *"v[^"]+"' | grep -oE 'v[0-9.]+')"
  mkdir -p "$COURSE_CACHE/pwsh"
  curl -fsSL -o "$dl/pwsh.tgz" "https://github.com/PowerShell/PowerShell/releases/download/$tag/powershell-${tag#v}-linux-x64.tar.gz"
  tar -xzf "$dl/pwsh.tgz" -C "$COURSE_CACHE/pwsh" && chmod +x "$COURSE_CACHE/pwsh/pwsh"
fi
echo "== setup complete"
