#!/usr/bin/env bash
# Installs the local services and tools that examples, lab solutions and tests
# use in the build sandbox, which has no container runtime and no root package
# manager. Sandbox-only: learners use Docker Compose on their laptops (docs/ENV.md).
#
#   tools/sandbox/setup.sh                  install every missing component
#   tools/sandbox/setup.sh postgres valkey  install only these components
#   tools/sandbox/setup.sh --list           pinned and installed versions
#   tools/sandbox/setup.sh --check          compare the pins with upstream releases
#
# Idempotent: each component writes its version to <home>/.sd-version and is
# skipped when that matches the pin below. A new install is staged next to the
# old one and swapped in at the end, so other shells keep working meanwhile.
# Downloads are cached in $SD_CACHE/dl and checked against the checksums pinned
# here (copied from the official release pages on 2026-12-25 and, where the
# project signs releases, checked with GPG). To upgrade a component, change its
# version and checksum together, then run this script again.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export SD_TOOLS="$here"
# shellcheck source=tools/sandbox/env.sh
source "$here/env.sh"

# ---------------------------------------------------------------- pins
JDK25_RELEASE="jdk-25.0.5.1+2"
JDK25_SHA256=760f91b22c3efc9bd1b64ff950598231be82928cc807e30691a0e7a2995a62c0
JDK27_RELEASE="jdk-27.0.1.1+4"
JDK27_SHA256=005e57ee860978acfeeff1be2b30f770664fe2b941e9b803c61c76992086d107
ADOPTIUM_KEY=3B04D753C9050D9A5D343F39843C48A565F8F04B   # Adoptium GPG key (signs Temurin)
PG_VERSION=19.0
PG_SHA256=a89fd70efbad6a08c7dbed8d4872e3af30170d9e5ca9dc7906523be95b4e692d
VALKEY_VERSION=9.2.2
VALKEY_SHA256=3f9c5968701a17f16497f77396e2d1ea658c65533a455a0584d7d93fb6c072c8   # valkey-io/valkey-hashes
KAFKA_VERSION=4.4.0
KAFKA_SCALA=2.13
KAFKA_SHA512=f5ceba8a265ab6bb2d68362b1f6859a95e15d60ef92ba83b43fdf065b557dc18e98d6383c15b9977320e25b3a2c8b6f11decb17b0fa6c0f163423793a0eb95cb
HAPROXY_VERSION=3.4.11   # the newest LTS branch on haproxy.org
HAPROXY_SHA256=1aa2b702e4a8a9ee59840cfc93ee267df0184b8d8405807c54795ef91972efb7
OPENSSL_VERSION=3.5.10   # 3.5 is the OpenSSL LTS (supported until 2030-04-08)
OPENSSL_SHA256=809c73022dfbda5dc7c6c6908cb838d59cbbace61c02f4e6b5cbf0b3c456ca03
CURL_VERSION=8.24.0
CURL_SHA256=fc2186817a3966cc99567da5d7284bcd5ed0538d654a634f666ebeeeebe4b174
NGHTTP3_VERSION=1.20.0
NGHTTP3_SHA256=f1a1e398cf4351e9f9949165cb8e5051888762e1c69dc0b0d47deb348d1d7864
NGTCP2_VERSION=1.27.0
NGTCP2_SHA256=47a45831928b84f6829834326820b25ecc5728a4971dd1b0cbd7dd4aed99c4d7
NGHTTP2_VERSION=1.72.0
NGHTTP2_SHA256=19c0d906518f5bdd83d15a682380c5feada51af719ba80060d0d8b770ee7ef6e
FLEX_VERSION=2.6.4       # build-only: PostgreSQL tarballs no longer ship generated scanners
FLEX_SHA256=e87aae032bf07c26f85ac0ed3250998c37621d95f8bd748b31f15b33c45ee995
K6_VERSION=2.4.0
K6_SHA256=5a5ecf23529ccf93135bc7e5b0c1cd5126ecf5f2672e22eed1556a0ab74abb87
TOXIPROXY_VERSION=2.13.0
TOXIPROXY_SERVER_SHA256=bf529e8bb9a05cd293f45a3f1d0aa66ff9469680dcdca7e0ebeae21f1b83de89
TOXIPROXY_CLI_SHA256=0cab3a7262ffed75dd4cadfbd69ecc3f0a80e8c10adbc925bac67552b620ced8
PWSH_VERSION=7.7.1
PWSH_SHA256=a65a8c81e51dbc4d4f492c737b0a0c635444107748bfb470b04819932dde79eb
# Amazon Linux 2023 packages (this sandbox's OS), unpacked without root. Their
# SHA-256 comes from the repository metadata and rpmkeys checks the signatures.
DIG_RPMS="bind-utils bind-libs bind-license libmaxminddb fstrm protobuf-c jemalloc lmdb-libs"
PERL_RPMS="perl-FindBin perl-IPC-Cmd perl-Params-Check perl-Module-Load perl-Module-Load-Conditional
  perl-Locale-Maketext-Simple perl-Locale-Maketext perl-I18N-LangTags perl-Module-CoreList
  perl-Module-Metadata perl-version perl-ExtUtils-MM-Utils perl-Time-Piece"
FIREFOX_RPMS="gtk3 gdk-pixbuf2 cairo-gobject libXcursor libXinerama libcloudproviders libepoxy
  libjpeg-turbo libtracker-sparql libwayland-client libwayland-cursor libwayland-egl json-glib"

COMPONENTS=(jdk25 jdk27 postgres valkey kafka openssl haproxy curl-h3 dig k6 toxiproxy pwsh browsers)

# ---------------------------------------------------------------- helpers
dl="$SD_CACHE/dl"
srcs="$SD_CACHE/src"
logs="$SD_CACHE/logs"
build_tools="$SD_OPT/.build"     # flex and Perl modules, needed only while building
jobs="$(nproc 2>/dev/null || echo 4)"
LOG=/dev/null

say() { printf '%s\n' "$*"; }
die() { printf 'setup.sh: %s\n' "$*" >&2; exit 1; }

# run <command…>: one build step, output appended to the component log
run() {
  if ! "$@" >>"$LOG" 2>&1; then
    printf 'setup.sh: step failed: %s\n--- last lines of %s\n' "$*" "$LOG" >&2
    tail -n 40 "$LOG" >&2
    exit 1
  fi
}

# fetch <file> <checksum> <url> [<url>…]: download into the cache unless the
# cached file already matches; the checksum is SHA-256, or "sha512:<hex>".
fetch() {
  local file="$1" want="$2" tool=sha256sum out url got
  shift 2
  case "$want" in sha512:*) tool=sha512sum; want="${want#sha512:}" ;; esac
  out="$dl/$file"
  if [ -f "$out" ] && [ "$($tool "$out" | cut -d' ' -f1)" = "$want" ]; then return 0; fi
  for url in "$@"; do
    say "   download $url"
    if curl -fsSL --retry 3 --connect-timeout 30 -o "$out.part" "$url"; then
      got="$($tool "$out.part" | cut -d' ' -f1)"
      [ "$got" = "$want" ] || { rm -f "$out.part"; die "checksum mismatch for $file: expected $want, got $got"; }
      mv "$out.part" "$out"
      return 0
    fi
  done
  rm -f "$out.part"
  die "cannot download $file"
}

# unpack <archive> <name>: a fresh source tree under $SD_CACHE/src (prints its path)
unpack() {
  local d="$srcs/$2"
  rm -rf "$d" && mkdir -p "$d"
  tar -xf "$dl/$1" -C "$d" --strip-components=1
  printf '%s\n' "$d"
}

installed() { [ -f "$1/.sd-version" ] && [ "$(cat "$1/.sd-version")" = "$2" ]; }

# stage <home>: an empty staging folder next to <home> (prints its path)
stage() { rm -rf "$1.staging" && mkdir -p "$1.staging" && printf '%s\n' "$1.staging"; }

# swap_in <staging> <home> <version>: replace <home> in two renames
swap_in() {
  printf '%s\n' "$3" >"$1/.sd-version"
  rm -rf "$2.old"
  if [ -e "$2" ]; then mv "$2" "$2.old"; fi
  mv "$1" "$2"
  rm -rf "$2.old"
}

# from_destdir <destdir> <prefix> <staging>: move a `make install DESTDIR=…` tree into staging
from_destdir() { rm -rf "$3" && mv "$1$2" "$3" && rm -rf "$1"; }

# al2023 <dest> <package…>: download, verify and unpack Amazon Linux 2023 packages
al2023() {
  local dest="$1" rpms r
  shift
  command -v rpm2archive >/dev/null && command -v rpmkeys >/dev/null || die "rpm2archive and rpmkeys are needed to unpack Amazon Linux packages"
  rpms="$(python3 "$here/al2023-rpms.py" --cache "$dl/al2023" "$@")" || die "cannot download the Amazon Linux packages: $*"
  mkdir -p "$dest"
  for r in $rpms; do
    rpmkeys --checksig "$r" >>"$LOG" 2>&1 || die "bad or missing signature: $r"
    rpm2archive -n - <"$r" | tar -xf - -C "$dest" || die "cannot unpack $r"
    basename "$r" >>"$dest/.packages"
  done
}

# flex and the Perl modules (FindBin, IPC::Cmd) that the PostgreSQL and
# OpenSSL builds need and this image lacks.
need_build_tools() {
  if ! command -v flex >/dev/null 2>&1; then
    if [ ! -x "$build_tools/flex/bin/flex" ]; then
      say "   build flex $FLEX_VERSION (build-only)"
      fetch "flex-$FLEX_VERSION.tar.gz" "$FLEX_SHA256" \
        "https://github.com/westes/flex/releases/download/v$FLEX_VERSION/flex-$FLEX_VERSION.tar.gz"
      local src
      src="$(unpack "flex-$FLEX_VERSION.tar.gz" "flex-$FLEX_VERSION")"
      (cd "$src" && run ./configure --prefix="$build_tools/flex" CFLAGS="-O2 -D_GNU_SOURCE" \
        && run make -j"$jobs" && run make install)
      rm -rf "$src"
    fi
    export PATH="$build_tools/flex/bin:$PATH"
  fi
  local mods="-MFindBin -MIPC::Cmd -MTime::Piece" p="$build_tools/perl5"
  # shellcheck disable=SC2086
  if ! perl $mods -e1 2>/dev/null; then
    export PERL5LIB="$p/usr/share/perl5/vendor_perl:$p/usr/lib64/perl5/vendor_perl:$p/usr/share/perl5:$p/usr/lib64/perl5${PERL5LIB:+:$PERL5LIB}"
    # shellcheck disable=SC2086
    if ! perl $mods -e1 2>/dev/null; then
      say "   unpack Perl modules from Amazon Linux 2023 (build-only)"
      rm -rf "$p"
      # shellcheck disable=SC2086
      al2023 "$p" $PERL_RPMS
      # shellcheck disable=SC2086
      perl $mods -e1 2>>"$LOG" || die "the Perl modules for the builds do not load (see $LOG)"
    fi
  fi
}

# ---------------------------------------------------------------- components
# Eclipse Temurin from the Adoptium release pages on GitHub (where the Adoptium
# API sends its downloads). Checked against the pinned SHA-256 and the Adoptium
# GPG signature.
install_jdk() { # feature release sha256 home
  local feature="$1" release="$2" sha="$3" home="$4" ver file base s
  if installed "$home" "$release"; then say "ok   jdk-$feature $release (installed)"; return; fi
  say "==   jdk-$feature: Eclipse Temurin $release"
  ver="${release#jdk-}"
  file="OpenJDK${feature}U-jdk_x64_linux_hotspot_${ver/+/_}.tar.gz"
  base="https://github.com/adoptium/temurin${feature}-binaries/releases/download/${release/+/%2B}"
  fetch "$file" "$sha" "$base/$file"
  if command -v gpg >/dev/null 2>&1; then
    local g="$SD_CACHE/gnupg"
    mkdir -p "$g" && chmod 700 "$g"
    if ! GNUPGHOME="$g" gpg --batch --list-keys "$ADOPTIUM_KEY" >/dev/null 2>&1; then
      curl -fsSL https://packages.adoptium.net/artifactory/api/gpg/key/public | GNUPGHOME="$g" gpg --batch --import >>"$LOG" 2>&1 || true
    fi
    curl -fsSL --retry 3 -o "$dl/$file.sig" "$base/$file.sig" || die "cannot download $file.sig"
    GNUPGHOME="$g" gpg --batch --status-fd 1 --verify "$dl/$file.sig" "$dl/$file" 2>>"$LOG" | grep -q "VALIDSIG.*$ADOPTIUM_KEY" \
      || die "$file is not signed by the Adoptium key $ADOPTIUM_KEY"
    say "   GPG signature OK (Adoptium key $ADOPTIUM_KEY)"
  else
    say "   (gpg is not installed: checked the pinned SHA-256 only)"
  fi
  s="$(stage "$home")"
  tar -xzf "$dl/$file" -C "$s" --strip-components=1
  "$s/bin/java" -version >>"$LOG" 2>&1 || die "the JDK in $file does not start"
  swap_in "$s" "$home" "$release"
}
c_jdk25() { install_jdk 25 "$JDK25_RELEASE" "$JDK25_SHA256" "$JDK25_HOME"; }
c_jdk27() { install_jdk 27 "$JDK27_RELEASE" "$JDK27_SHA256" "$JDK27_HOME"; }

c_postgres() {
  if installed "$PGHOME" "$PG_VERSION" && [ -f "$SD_PG_SHIM" ]; then say "ok   postgres $PG_VERSION (installed)"; return; fi
  say "==   postgres $PG_VERSION (from source, make world-bin: server, psql, pgbench, contrib)"
  if ! installed "$PGHOME" "$PG_VERSION"; then
    need_build_tools
    fetch "postgresql-$PG_VERSION.tar.bz2" "$PG_SHA256" \
      "https://ftp.postgresql.org/pub/source/v$PG_VERSION/postgresql-$PG_VERSION.tar.bz2"
    local src s
    src="$(unpack "postgresql-$PG_VERSION.tar.bz2" "postgresql-$PG_VERSION")"
    s="$(stage "$PGHOME")"
    cd "$src"
    run ./configure --prefix="$PGHOME" --with-openssl --with-libxml
    run make -j"$jobs" world-bin
    run make install-world-bin DESTDIR="$src/destdir"
    from_destdir "$src/destdir" "$PGHOME" "$s"
    "$s/bin/postgres" --version
    swap_in "$s" "$PGHOME" "$PG_VERSION"
    cd / && rm -rf "$src"
  fi
  mkdir -p "$(dirname "$SD_PG_SHIM")"
  gcc -shared -fPIC -O2 -o "$SD_PG_SHIM.tmp" "$here/fakeuid.c" && mv "$SD_PG_SHIM.tmp" "$SD_PG_SHIM"
}

c_valkey() {
  if installed "$VALKEY_HOME" "$VALKEY_VERSION"; then say "ok   valkey $VALKEY_VERSION (installed)"; return; fi
  say "==   valkey $VALKEY_VERSION (from source)"
  fetch "valkey-$VALKEY_VERSION.tar.gz" "$VALKEY_SHA256" \
    "https://github.com/valkey-io/valkey/archive/refs/tags/$VALKEY_VERSION.tar.gz"
  local src s tls=no
  src="$(unpack "valkey-$VALKEY_VERSION.tar.gz" "valkey-$VALKEY_VERSION")"
  s="$(stage "$VALKEY_HOME")"
  [ -f /usr/include/openssl/ssl.h ] && tls=yes
  cd "$src"
  run make -j"$jobs" BUILD_TLS="$tls" USE_SYSTEMD=no
  run make install PREFIX="$s"
  "$s/bin/valkey-server" --version
  swap_in "$s" "$VALKEY_HOME" "$VALKEY_VERSION"
  cd / && rm -rf "$src"
}

c_kafka() {
  if installed "$KAFKA_HOME" "$KAFKA_VERSION"; then say "ok   kafka $KAFKA_VERSION (installed)"; return; fi
  say "==   kafka $KAFKA_VERSION (binary release, KRaft)"
  local file="kafka_$KAFKA_SCALA-$KAFKA_VERSION.tgz" s
  fetch "$file" "sha512:$KAFKA_SHA512" \
    "https://downloads.apache.org/kafka/$KAFKA_VERSION/$file" \
    "https://archive.apache.org/dist/kafka/$KAFKA_VERSION/$file"
  s="$(stage "$KAFKA_HOME")"
  tar -xzf "$dl/$file" -C "$s" --strip-components=1
  [ -f "$s/libs/kafka-clients-$KAFKA_VERSION.jar" ] || die "unexpected Kafka layout in $file"
  say "   $file"
  swap_in "$s" "$KAFKA_HOME" "$KAFKA_VERSION"
}

c_openssl() {
  if installed "$OPENSSL_HOME" "$OPENSSL_VERSION"; then say "ok   openssl $OPENSSL_VERSION (installed)"; return; fi
  say "==   openssl $OPENSSL_VERSION (from source, static: the openssl command and libraries for curl-h3)"
  need_build_tools
  fetch "openssl-$OPENSSL_VERSION.tar.gz" "$OPENSSL_SHA256" \
    "https://github.com/openssl/openssl/releases/download/openssl-$OPENSSL_VERSION/openssl-$OPENSSL_VERSION.tar.gz"
  local src s
  src="$(unpack "openssl-$OPENSSL_VERSION.tar.gz" "openssl-$OPENSSL_VERSION")"
  s="$(stage "$OPENSSL_HOME")"
  cd "$src"
  run ./Configure linux-x86_64 --prefix="$OPENSSL_HOME" --openssldir="$OPENSSL_HOME/ssl" --libdir=lib no-shared no-tests
  run make -j"$jobs" build_sw
  run make install_sw install_ssldirs DESTDIR="$src/destdir"
  from_destdir "$src/destdir" "$OPENSSL_HOME" "$s"
  # Trust the system's CA bundle, as a distribution build does.
  for ca in /etc/pki/tls/certs/ca-bundle.crt /etc/ssl/certs/ca-certificates.crt; do
    if [ -f "$ca" ]; then ln -sf "$ca" "$s/ssl/cert.pem"; break; fi
  done
  "$s/bin/openssl" version
  swap_in "$s" "$OPENSSL_HOME" "$OPENSSL_VERSION"
  cd / && rm -rf "$src"
}

c_haproxy() {
  if installed "$HAPROXY_HOME" "$HAPROXY_VERSION"; then say "ok   haproxy $HAPROXY_VERSION (installed)"; return; fi
  say "==   haproxy $HAPROXY_VERSION (from source, TARGET=linux-glibc)"
  fetch "haproxy-$HAPROXY_VERSION.tar.gz" "$HAPROXY_SHA256" \
    "https://www.haproxy.org/download/${HAPROXY_VERSION%.*}/src/haproxy-$HAPROXY_VERSION.tar.gz"
  local src s opts=(TARGET=linux-glibc USE_PROMEX=1)
  src="$(unpack "haproxy-$HAPROXY_VERSION.tar.gz" "haproxy-$HAPROXY_VERSION")"
  s="$(stage "$HAPROXY_HOME")"
  # Optional features, each only when this image has the headers.
  if [ -f /usr/include/openssl/ssl.h ]; then opts+=(USE_OPENSSL=1 USE_QUIC=1); else say "   (no OpenSSL headers: building without TLS)"; fi
  [ -f /usr/include/pcre2.h ] && opts+=(USE_PCRE2=1 USE_PCRE2_JIT=1)
  [ -f /usr/include/zlib.h ] && opts+=(USE_ZLIB=1)
  [ -f /usr/include/crypt.h ] || opts+=(USE_LIBCRYPT=)
  cd "$src"
  run make -j"$jobs" "${opts[@]}"
  mkdir -p "$s/bin" && cp haproxy "$s/bin/haproxy"
  "$s/bin/haproxy" -v | head -1
  swap_in "$s" "$HAPROXY_HOME" "$HAPROXY_VERSION"
  cd / && rm -rf "$src"
}

# curl with HTTP/3 (ngtcp2 + nghttp3 on OpenSSL 3.5's QUIC API), linked
# statically and installed only as curl-h3, so the system curl stays as it is.
c_curl_h3() {
  if installed "$CURL_H3_HOME" "$CURL_VERSION"; then say "ok   curl-h3 $CURL_VERSION (installed)"; return; fi
  if [ ! -f "$OPENSSL_HOME/lib/libssl.a" ]; then c_openssl; fi
  say "==   curl-h3: curl $CURL_VERSION with HTTP/3 (ngtcp2 $NGTCP2_VERSION, nghttp3 $NGHTTP3_VERSION, nghttp2 $NGHTTP2_VERSION, OpenSSL $OPENSSL_VERSION)"
  fetch "nghttp3-$NGHTTP3_VERSION.tar.xz" "$NGHTTP3_SHA256" \
    "https://github.com/ngtcp2/nghttp3/releases/download/v$NGHTTP3_VERSION/nghttp3-$NGHTTP3_VERSION.tar.xz"
  fetch "ngtcp2-$NGTCP2_VERSION.tar.xz" "$NGTCP2_SHA256" \
    "https://github.com/ngtcp2/ngtcp2/releases/download/v$NGTCP2_VERSION/ngtcp2-$NGTCP2_VERSION.tar.xz"
  fetch "nghttp2-$NGHTTP2_VERSION.tar.xz" "$NGHTTP2_SHA256" \
    "https://github.com/nghttp2/nghttp2/releases/download/v$NGHTTP2_VERSION/nghttp2-$NGHTTP2_VERSION.tar.xz"
  fetch "curl-$CURL_VERSION.tar.xz" "$CURL_SHA256" "https://curl.se/download/curl-$CURL_VERSION.tar.xz"
  local deps="$srcs/curl-h3-deps" src s lib
  rm -rf "$deps"
  export PKG_CONFIG_PATH="$OPENSSL_HOME/lib/pkgconfig:$deps/lib/pkgconfig"
  for lib in "nghttp3-$NGHTTP3_VERSION" "ngtcp2-$NGTCP2_VERSION" "nghttp2-$NGHTTP2_VERSION"; do
    src="$(unpack "$lib.tar.xz" "$lib")"
    cd "$src"
    run ./configure --prefix="$deps" --enable-lib-only --disable-shared --enable-static --with-pic \
      $([ "${lib%%-*}" = ngtcp2 ] && echo --with-openssl)
    run make -j"$jobs"
    run make install
    cd / && rm -rf "$src"
  done
  src="$(unpack "curl-$CURL_VERSION.tar.xz" "curl-$CURL_VERSION")"
  s="$(stage "$CURL_H3_HOME")"
  cd "$src"
  local ca=/etc/pki/tls/certs/ca-bundle.crt
  [ -f "$ca" ] || ca=/etc/ssl/certs/ca-certificates.crt
  run ./configure --disable-shared --enable-static --with-openssl="$OPENSSL_HOME" \
    --with-ngtcp2="$deps" --with-nghttp3="$deps" --with-nghttp2="$deps" \
    --with-zlib --without-libpsl --without-libidn2 --without-zstd --without-brotli \
    --disable-ldap --disable-manual --disable-docs --with-ca-bundle="$ca" LIBS="-ldl -lpthread"
  run make -j"$jobs"
  mkdir -p "$s/bin" && cp src/curl "$s/bin/curl-h3"
  "$s/bin/curl-h3" -V | grep -qi 'HTTP3' || die "the curl build has no HTTP/3 support (see $LOG)"
  "$s/bin/curl-h3" -V | head -1
  swap_in "$s" "$CURL_H3_HOME" "$CURL_VERSION"
  cd / && rm -rf "$src" "$deps"
}

# dig, host and nslookup from the Amazon Linux 2023 bind-utils package, with
# wrapper scripts that put the unpacked libraries on LD_LIBRARY_PATH.
c_dig() {
  if [ -f "$BIND_UTILS_HOME/.sd-version" ]; then say "ok   dig $(cat "$BIND_UTILS_HOME/.sd-version") (installed)"; return; fi
  say "==   dig (bind-utils from the Amazon Linux 2023 repository)"
  local s t
  s="$(stage "$BIND_UTILS_HOME")"
  # shellcheck disable=SC2086
  al2023 "$s/root" $DIG_RPMS
  mkdir -p "$s/bin"
  for t in dig host nslookup; do
    cat >"$s/bin/$t" <<EOF
#!/bin/sh
# $t from Amazon Linux 2023 bind-utils, unpacked by tools/sandbox/setup.sh.
d="\$(cd "\$(dirname "\$0")/.." && pwd)"
LD_LIBRARY_PATH="\$d/root/usr/lib64\${LD_LIBRARY_PATH:+:\$LD_LIBRARY_PATH}" exec "\$d/root/usr/bin/$t" "\$@"
EOF
    chmod +x "$s/bin/$t"
  done
  "$s/bin/dig" -v 2>&1 | head -1
  swap_in "$s" "$BIND_UTILS_HOME" "$(grep -o 'bind-utils-[^ ]*\.rpm' "$s/root/.packages" | sed 's/^bind-utils-//; s/\.x86_64\.rpm$//')"
}

c_k6() {
  if installed "$K6_HOME" "$K6_VERSION"; then say "ok   k6 $K6_VERSION (installed)"; return; fi
  say "==   k6 $K6_VERSION (release binary)"
  local file="k6-v$K6_VERSION-linux-amd64.tar.gz" s
  fetch "$file" "$K6_SHA256" "https://github.com/grafana/k6/releases/download/v$K6_VERSION/$file"
  s="$(stage "$K6_HOME")"
  tar -xzf "$dl/$file" -C "$s" --strip-components=1
  mkdir -p "$s/bin" && mv "$s/k6" "$s/bin/k6"
  "$s/bin/k6" version | head -1
  swap_in "$s" "$K6_HOME" "$K6_VERSION"
}

c_toxiproxy() {
  if installed "$TOXIPROXY_HOME" "$TOXIPROXY_VERSION"; then say "ok   toxiproxy $TOXIPROXY_VERSION (installed)"; return; fi
  say "==   toxiproxy $TOXIPROXY_VERSION (release binaries)"
  local base="https://github.com/Shopify/toxiproxy/releases/download/v$TOXIPROXY_VERSION" s
  fetch "toxiproxy-server-linux-amd64" "$TOXIPROXY_SERVER_SHA256" "$base/toxiproxy-server-linux-amd64"
  fetch "toxiproxy-cli-linux-amd64" "$TOXIPROXY_CLI_SHA256" "$base/toxiproxy-cli-linux-amd64"
  s="$(stage "$TOXIPROXY_HOME")"
  mkdir -p "$s/bin"
  install -m 755 "$dl/toxiproxy-server-linux-amd64" "$s/bin/toxiproxy-server"
  install -m 755 "$dl/toxiproxy-cli-linux-amd64" "$s/bin/toxiproxy-cli"
  "$s/bin/toxiproxy-server" -version
  swap_in "$s" "$TOXIPROXY_HOME" "$TOXIPROXY_VERSION"
}

# PowerShell 7 to execute the labs' verify.ps1 scripts. The real home folder is
# read-only here, so the wrapper gives pwsh writable XDG folders under $WORK/home.
c_pwsh() {
  if installed "$PWSH_HOME" "$PWSH_VERSION"; then say "ok   pwsh $PWSH_VERSION (installed)"; return; fi
  say "==   pwsh: PowerShell $PWSH_VERSION (Linux tarball)"
  local file="powershell-$PWSH_VERSION-linux-x64.tar.gz" s
  fetch "$file" "$PWSH_SHA256" "https://github.com/PowerShell/PowerShell/releases/download/v$PWSH_VERSION/$file"
  s="$(stage "$PWSH_HOME")"
  mkdir -p "$s/lib" "$s/bin"
  tar -xzf "$dl/$file" -C "$s/lib"
  chmod +x "$s/lib/pwsh"
  cat >"$s/bin/pwsh" <<'EOF'
#!/bin/sh
# PowerShell 7 for the build sandbox (installed by tools/sandbox/setup.sh).
# The home folder is read-only here, so PowerShell's data, config and cache
# folders live under $WORK/home/pwsh; telemetry and update checks are off.
d="$(cd "$(dirname "$0")/.." && pwd)"
h="${WORK:-/projects/sandbox/.work}/home/pwsh"
mkdir -p "$h/data" "$h/config" "$h/cache" 2>/dev/null
XDG_DATA_HOME="$h/data" XDG_CONFIG_HOME="$h/config" XDG_CACHE_HOME="$h/cache" \
POWERSHELL_TELEMETRY_OPTOUT=1 POWERSHELL_UPDATECHECK=Off DOTNET_CLI_TELEMETRY_OPTOUT=1 \
DOTNET_NOLOGO=1 exec "$d/lib/pwsh" "$@"
EOF
  chmod +x "$s/bin/pwsh"
  "$s/bin/pwsh" -NoLogo -NoProfile -Command '$PSVersionTable.PSVersion.ToString()'
  swap_in "$s" "$PWSH_HOME" "$PWSH_VERSION"
}

# Playwright browsers. Chromium was installed with the repository; Firefox
# needs GTK 3, which this image lacks, so its libraries are unpacked from
# Amazon Linux 2023 into $SD_OPT/browser-libs (use LD_LIBRARY_PATH=$SD_BROWSER_LIBS).
# WebKit's build needs glibc 2.38 and this image has 2.34, so it cannot start here.
c_browsers() {
  local pw s
  pw="$(cd "$REPO" && node -p "require('playwright/package.json').version" 2>/dev/null)" || die "run npm install in $REPO first"
  if installed "$SD_OPT/browser-libs" "playwright $pw"; then
    say "ok   browsers: Playwright $pw (check: LD_LIBRARY_PATH=\$SD_BROWSER_LIBS node tools/sandbox/browser-smoke.mjs)"
    return
  fi
  say "==   browsers: Playwright $pw"
  (cd "$REPO" && run npx --no-install playwright install chromium firefox webkit)
  s="$(stage "$SD_OPT/browser-libs")"
  # shellcheck disable=SC2086
  al2023 "$s" $FIREFOX_RPMS
  (cd "$REPO" && LD_LIBRARY_PATH="$s/usr/lib64" node "$here/browser-smoke.mjs") || true
  swap_in "$s" "$SD_OPT/browser-libs" "playwright $pw"
}

# ---------------------------------------------------------------- reports
list() {
  local c home pin
  printf '%-10s %-22s %-22s %s\n' component pinned installed home
  for c in "${COMPONENTS[@]}"; do
    case "$c" in
      jdk25) home="$JDK25_HOME" pin="$JDK25_RELEASE" ;;
      jdk27) home="$JDK27_HOME" pin="$JDK27_RELEASE" ;;
      postgres) home="$PGHOME" pin="$PG_VERSION" ;;
      valkey) home="$VALKEY_HOME" pin="$VALKEY_VERSION" ;;
      kafka) home="$KAFKA_HOME" pin="$KAFKA_VERSION" ;;
      openssl) home="$OPENSSL_HOME" pin="$OPENSSL_VERSION" ;;
      haproxy) home="$HAPROXY_HOME" pin="$HAPROXY_VERSION" ;;
      curl-h3) home="$CURL_H3_HOME" pin="$CURL_VERSION" ;;
      dig) home="$BIND_UTILS_HOME" pin="AL2023 bind-utils" ;;
      k6) home="$K6_HOME" pin="$K6_VERSION" ;;
      toxiproxy) home="$TOXIPROXY_HOME" pin="$TOXIPROXY_VERSION" ;;
      pwsh) home="$PWSH_HOME" pin="$PWSH_VERSION" ;;
      browsers) home="$SD_OPT/browser-libs" pin="(Playwright's)" ;;
    esac
    printf '%-10s %-22s %-22s %s\n' "$c" "$pin" "$(cat "$home/.sd-version" 2>/dev/null || echo missing)" "$home"
  done
}

# Newest upstream releases, to decide when to move a pin.
check() {
  gh_latest() { curl -fsSL "https://api.github.com/repos/$1/releases/latest" | python3 -c 'import json,sys; print(json.load(sys.stdin)["tag_name"].lstrip("v"))'; }
  haproxy_lts() { # the newest version of the newest branch that haproxy.org marks as LTS
    curl -fsSL https://www.haproxy.org/ | python3 -c '
import html, re, sys
rows = re.findall(r"<tr.*?</tr>", sys.stdin.buffer.read().decode("utf-8", "replace"), re.S)
for row in rows:
    cells = [html.unescape(re.sub(r"<[^>]+>", "", c)).strip() for c in re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)]
    if len(cells) > 3 and "(LTS)" in cells[2] and "dev" not in cells[2]:
        print(cells[3] + " (branch " + cells[0] + ", LTS)"); break'
  }
  newest() { grep -oE "$1" | sort -uV | tail -1; }
  temurin() { # Adoptium API first; while it is unavailable, the GitHub release list
    curl -fsSL "https://api.adoptium.net/v3/assets/latest/$1/hotspot?architecture=x64&image_type=jdk&os=linux&vendor=eclipse" 2>/dev/null \
      | sed -n 's/.*"release_name": *"\([^"]*\)".*/\1/p' | head -1 | grep . \
      || curl -fsSL "https://api.github.com/repos/adoptium/temurin$1-binaries/releases?per_page=30" \
      | python3 -c 'import json,sys; print(next(r["tag_name"] for r in json.load(sys.stdin) if not r["prerelease"]) + " (GitHub; Adoptium API unavailable)")'
  }
  printf '%-10s %-16s %s\n' component pinned "newest upstream"
  printf '%-10s %-16s %s\n' jdk25 "$JDK25_RELEASE" "$(temurin 25)"
  printf '%-10s %-16s %s\n' jdk27 "$JDK27_RELEASE" "$(temurin 27)"
  printf '%-10s %-16s %s\n' postgres "$PG_VERSION" "$(curl -fsSL https://ftp.postgresql.org/pub/source/ | newest "v${PG_VERSION%%.*}\.[0-9]+" | tr -d v)"
  printf '%-10s %-16s %s\n' valkey "$VALKEY_VERSION" "$(gh_latest valkey-io/valkey)"
  printf '%-10s %-16s %s\n' kafka "$KAFKA_VERSION" "$(curl -fsSL https://downloads.apache.org/kafka/ | newest "${KAFKA_VERSION%.*}\.[0-9]+")"
  printf '%-10s %-16s %s\n' haproxy "$HAPROXY_VERSION" "$(haproxy_lts)"
  printf '%-10s %-16s %s\n' openssl "$OPENSSL_VERSION" "$(curl -fsSL "https://api.github.com/repos/openssl/openssl/releases?per_page=50" \
    | python3 -c 'import json,sys; print("\n".join(r["tag_name"] for r in json.load(sys.stdin)))' | newest "openssl-${OPENSSL_VERSION%.*}\.[0-9]+$" | sed 's/openssl-//') (LTS branch)"
  printf '%-10s %-16s %s\n' curl "$CURL_VERSION" "$(gh_latest curl/curl | sed 's/curl-//; s/_/./g')"
  printf '%-10s %-16s %s\n' ngtcp2 "$NGTCP2_VERSION" "$(gh_latest ngtcp2/ngtcp2)"
  printf '%-10s %-16s %s\n' nghttp3 "$NGHTTP3_VERSION" "$(gh_latest ngtcp2/nghttp3)"
  printf '%-10s %-16s %s\n' nghttp2 "$NGHTTP2_VERSION" "$(gh_latest nghttp2/nghttp2)"
  printf '%-10s %-16s %s\n' k6 "$K6_VERSION" "$(gh_latest grafana/k6)"
  printf '%-10s %-16s %s\n' toxiproxy "$TOXIPROXY_VERSION" "$(gh_latest Shopify/toxiproxy)"
  printf '%-10s %-16s %s\n' pwsh "$PWSH_VERSION" "$(gh_latest PowerShell/PowerShell)"
}

# ---------------------------------------------------------------- main
case "${1:-}" in
  --list) list; exit 0 ;;
  --check) check; exit 0 ;;
  -h|--help) sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
esac
wanted=("$@")
[ ${#wanted[@]} -gt 0 ] || wanted=("${COMPONENTS[@]}")
for c in "${wanted[@]}"; do
  [[ " ${COMPONENTS[*]} " == *" $c "* ]] || die "unknown component '$c' (components: ${COMPONENTS[*]})"
done
mkdir -p "$dl" "$srcs" "$logs" "$SD_OPT"
# One setup at a time: other developers may run it in the same sandbox.
exec 9>"$SD_CACHE/setup.lock"
flock -w 3600 9 || die "another setup.sh still holds $SD_CACHE/setup.lock"
start=$SECONDS
for c in "${wanted[@]}"; do
  t0=$SECONDS
  LOG="$logs/$c.log"
  (cd / && "c_${c//-/_}")
  [ $((SECONDS - t0)) -lt 2 ] || say "   $c: $((SECONDS - t0)) s (log: $LOG)"
done
say "== done in $((SECONDS - start)) s; $(du -sh "$SD_OPT" 2>/dev/null | cut -f1) under $SD_OPT"
