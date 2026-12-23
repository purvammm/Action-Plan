#!/usr/bin/env bash
# install-tools.sh: install the course's pinned command-line tools into ~/.local/bin,
# verifying every download before anything is installed.
#
#   labs/infra/install-tools.sh                  all twelve tools
#   labs/infra/install-tools.sh kubectl kind     only these
#   labs/infra/install-tools.sh --force trivy    reinstall even if already installed
#   labs/infra/install-tools.sh --list           show the tools, versions and checks
#
# Tools: kubectl kind helm kustomize kubeconform k6 hey cosign trivy syft grype hadolint
# Hosts: Linux (including WSL 2) and macOS, on amd64 (x86_64) or arm64. Needs curl and
# tar; unzip for k6 on macOS; openssl for cosign's signature check.
#
# Every download is checked twice:
#   1. its SHA-256 against the checksum file the project publishes for the release;
#   2. its SHA-256 against the value pinned in checksums.txt (recorded 23 Dec 2026), so
#      an asset swapped after that date is refused even if its published checksum file
#      was swapped too (the March 2026 Trivy compromise replaced release artefacts).
# Then:
#   cosign  openssl checks its ECDSA signature against cosign-release.pub (Sigstore's
#           artifact key, fetched through Sigstore's TUF repository; it is identical to
#           the release-cosign.pub release asset). The verified cosign then checks its
#           own keyless Sigstore bundle (keyless@projectsigstore.iam.gserviceaccount.com,
#           issuer https://accounts.google.com), as the Sigstore install docs describe.
#   trivy   cosign verify-blob checks its Sigstore bundle against the identity Trivy
#           documents: the reusable-release.yaml workflow at the release tag, issuer
#           https://token.actions.githubusercontent.com. cosign is installed first.
#   hey     v0.1.5 has no release binaries, so it is built from source with Go. Go checks
#           the module and its dependencies against sum.golang.org, and this script
#           checks the module hash pinned in checksums.txt. A Go 1.24 or newer on PATH is
#           used; otherwise Go HEY_GO_VERSION is downloaded (SHA-256 checked) to a
#           temporary folder and removed afterwards.
#
# Safe to re-run: a tool this script installed at the pinned version, whose file is
# unchanged since, is skipped. Set INSTALL_DIR to install somewhere else.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=versions.env
source "$here/versions.env"

# cosign comes before trivy because trivy's signature is checked with it.
TOOLS="kubectl kind helm kustomize kubeconform k6 hey cosign trivy syft grype hadolint"
INSTALL_DIR_DEFAULT="$HOME/.local/bin"
INSTALL_DIR=${INSTALL_DIR:-$INSTALL_DIR_DEFAULT}
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/seatsaathi/tools"
PINS="$here/checksums.txt"
COSIGN_KEY="$here/cosign-release.pub"
TRIVY_IDENTITY="https://github.com/aquasecurity/trivy/.github/workflows/reusable-release.yaml@refs/tags/v$TRIVY_VERSION"
TRIVY_ISSUER="https://token.actions.githubusercontent.com"
COSIGN_IDENTITY="keyless@projectsigstore.iam.gserviceaccount.com"
COSIGN_ISSUER="https://accounts.google.com"

say() { printf 'install-tools: %s\n' "$*"; }
warn() { printf 'install-tools: WARNING: %s\n' "$*" >&2; }
die() { printf 'install-tools: ERROR: %s\n' "$*" >&2; exit 1; }

usage() {
  cat <<EOF
Usage: $(basename "$0") [--force] [TOOL...]
       $(basename "$0") --list

Installs the course's pinned CLIs into $INSTALL_DIR (set INSTALL_DIR to change it).
With no TOOL, installs all of: $TOOLS
  --force   reinstall even if the pinned version is already installed
  --list    show each tool, its pinned version and how it is verified
EOF
}

list_tools() {
  cat <<EOF
tool         version   verified with
kubectl      $KUBECTL_VERSION   SHA-256 (dl.k8s.io kubectl.sha256 + checksums.txt)
kind         $KIND_VERSION   SHA-256 (kind-OS-ARCH.sha256sum + checksums.txt)
helm         $HELM_VERSION    SHA-256 (get.helm.sh .sha256sum + checksums.txt)
kustomize    $KUSTOMIZE_VERSION    SHA-256 (checksums.txt from the release + checksums.txt)
kubeconform  $KUBECONFORM_VERSION    SHA-256 (CHECKSUMS + checksums.txt)
k6           $K6_VERSION    SHA-256 (k6-$K6_VERSION-checksums.txt + checksums.txt)
hey          $HEY_VERSION    built from source: Go module hash (sum.golang.org + checksums.txt)
cosign       $COSIGN_VERSION     SHA-256, openssl signature check (cosign-release.pub), keyless Sigstore bundle
trivy        $TRIVY_VERSION    SHA-256, Sigstore bundle (cosign verify-blob, Trivy's release workflow identity)
syft         $SYFT_VERSION    SHA-256 (syft_${SYFT_VERSION}_checksums.txt + checksums.txt)
grype        $GRYPE_VERSION   SHA-256 (grype_${GRYPE_VERSION}_checksums.txt + checksums.txt)
hadolint     $HADOLINT_VERSION    SHA-256 (checksums.sha256 + checksums.txt)
EOF
}

require() {
  local c
  for c in "$@"; do
    command -v "$c" >/dev/null 2>&1 || die "$c is needed but not installed (Ubuntu: sudo apt install $c; macOS: brew install $c)"
  done
}

detect_platform() {
  case "$(uname -s)" in
    Linux) OS=linux ;;
    Darwin) OS=darwin ;;
    *) die "unsupported operating system $(uname -s): use Linux (WSL 2 on Windows) or macOS" ;;
  esac
  case "$(uname -m)" in
    x86_64 | amd64) ARCH=amd64 ;;
    aarch64 | arm64) ARCH=arm64 ;;
    *) die "unsupported CPU $(uname -m): the course's tools are built for amd64 and arm64" ;;
  esac
  # A terminal running under Rosetta on Apple silicon reports x86_64; use arm64 tools.
  if [ "$OS" = darwin ] && [ "$ARCH" = amd64 ] && [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)" = 1 ]; then
    ARCH=arm64
  fi
}

sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    shasum -a 256 "$1" | awk '{print $1}'
  fi
}

# pinned KEY: the hash recorded in checksums.txt for a URL (or gomod:MODULE@VERSION).
pinned() {
  awk -v k="$1" '$1 !~ /^#/ && $2 == k { v = $1 } END { if (v != "") print v }' "$PINS"
}

# fetch URL FILE: HTTPS only, also for redirects.
fetch() {
  curl -fsSL --proto '=https' --proto-redir '=https' --tlsv1.2 --retry 3 --retry-delay 2 \
    --connect-timeout 20 -o "$2" "$1" || die "download failed: $1"
}

# published_sum CHECKSUM_URL NAME: the hash for NAME in a published checksum file.
# Understands "HASH  NAME", "HASH *NAME" and files that contain only the hash.
published_sum() {
  local f="$TMP/sums.$RANDOM"
  fetch "$1" "$f"
  awk -v n="$2" '
    function ishash(s) { return length(s) == 64 && s ~ /^[0-9a-f]+$/ }
    NF == 1 && ishash($1) { only = $1 }
    NF >= 2 && ishash($1) { name = $2; sub(/^\*/, "", name); if (name == n && found == "") found = $1 }
    END { if (found != "") print found; else if (only != "") print only }' "$f"
}

# verify_sha FILE URL CHECKSUM_URL NAME: refuse the file unless both hashes match.
verify_sha() {
  local file=$1 url=$2 sums=$3 name=$4 got want pin
  got=$(sha256_of "$file")
  want=$(published_sum "$sums" "$name")
  [ -n "$want" ] || die "no checksum for $name in $sums"
  [ "$got" = "$want" ] || die "SHA-256 mismatch for $name: the download hashes to $got, but $sums says $want. Nothing was installed."
  pin=$(pinned "$url")
  if [ -z "$pin" ]; then
    warn "checksums.txt has no pinned hash for $url; it was checked against the published checksum only"
  elif [ "$got" != "$pin" ]; then
    die "SHA-256 of $name is $got, but checksums.txt pins $pin. The release asset changed after it was pinned: do not install it, investigate first."
  fi
  say "  SHA-256 OK: $name matches the published $(basename "$sums")${pin:+ and the value pinned in labs/infra/checksums.txt}"
}

# state_ok TOOL VERSION: true if this script installed TOOL at VERSION and the file is unchanged.
state_ok() {
  local f="$STATE_DIR/$1" bin="$INSTALL_DIR/$1" v="" h=""
  [ -f "$f" ] && [ -x "$bin" ] || return 1
  read -r v h <"$f" || return 1
  [ "$v" = "$2" ] && [ "$h" = "$(sha256_of "$bin")" ]
}

# install_bin SRC TOOL VERSION: atomic replace, then record what was installed.
install_bin() {
  local dest="$INSTALL_DIR/$2"
  mkdir -p "$INSTALL_DIR" "$STATE_DIR"
  cp "$1" "$dest.new.$$"
  chmod 0755 "$dest.new.$$"
  mv -f "$dest.new.$$" "$dest"
  printf '%s %s\n' "$3" "$(sha256_of "$dest")" >"$STATE_DIR/$2"
}

# extract ARCHIVE BINARY: unpack and print the path of BINARY inside it.
extract() {
  local dir="$TMP/x.$2" found
  rm -rf "$dir"
  mkdir -p "$dir"
  case $1 in
    *.zip) require unzip; unzip -q "$1" -d "$dir" ;;
    *) tar -xzf "$1" -C "$dir" ;;
  esac
  found=$(find "$dir" -type f -name "$2" | awk 'NR == 1')
  [ -n "$found" ] || die "$2 not found inside $(basename "$1")"
  printf '%s\n' "$found"
}

# plan TOOL: set URL, SUMS (published checksum file), ASSET (name in that file) and
# RAW (1 if the download is the binary itself, 0 if it is an archive).
plan() {
  local base o a
  RAW=0
  case $1 in
    kubectl)
      URL="https://dl.k8s.io/release/$KUBECTL_VERSION/bin/$OS/$ARCH/kubectl"
      SUMS="$URL.sha256"; ASSET=kubectl; RAW=1 ;;
    kind)
      ASSET="kind-$OS-$ARCH"
      URL="https://github.com/kubernetes-sigs/kind/releases/download/$KIND_VERSION/$ASSET"
      SUMS="$URL.sha256sum"; RAW=1 ;;
    helm)
      ASSET="helm-$HELM_VERSION-$OS-$ARCH.tar.gz"
      URL="https://get.helm.sh/$ASSET"; SUMS="$URL.sha256sum" ;;
    kustomize)
      base="https://github.com/kubernetes-sigs/kustomize/releases/download/kustomize%2F$KUSTOMIZE_VERSION"
      ASSET="kustomize_${KUSTOMIZE_VERSION}_${OS}_${ARCH}.tar.gz"
      URL="$base/$ASSET"; SUMS="$base/checksums.txt" ;;
    kubeconform)
      base="https://github.com/yannh/kubeconform/releases/download/$KUBECONFORM_VERSION"
      ASSET="kubeconform-$OS-$ARCH.tar.gz"
      URL="$base/$ASSET"; SUMS="$base/CHECKSUMS" ;;
    k6)
      base="https://github.com/grafana/k6/releases/download/$K6_VERSION"
      if [ "$OS" = darwin ]; then ASSET="k6-$K6_VERSION-macos-$ARCH.zip"; else ASSET="k6-$K6_VERSION-linux-$ARCH.tar.gz"; fi
      URL="$base/$ASSET"; SUMS="$base/k6-$K6_VERSION-checksums.txt" ;;
    trivy)
      base="https://github.com/aquasecurity/trivy/releases/download/v$TRIVY_VERSION"
      if [ "$OS" = darwin ]; then o=macOS; else o=Linux; fi
      if [ "$ARCH" = arm64 ]; then a=ARM64; else a=64bit; fi
      ASSET="trivy_${TRIVY_VERSION}_$o-$a.tar.gz"
      URL="$base/$ASSET"; SUMS="$base/trivy_${TRIVY_VERSION}_checksums.txt" ;;
    syft)
      base="https://github.com/anchore/syft/releases/download/v$SYFT_VERSION"
      ASSET="syft_${SYFT_VERSION}_${OS}_${ARCH}.tar.gz"
      URL="$base/$ASSET"; SUMS="$base/syft_${SYFT_VERSION}_checksums.txt" ;;
    grype)
      base="https://github.com/anchore/grype/releases/download/v$GRYPE_VERSION"
      ASSET="grype_${GRYPE_VERSION}_${OS}_${ARCH}.tar.gz"
      URL="$base/$ASSET"; SUMS="$base/grype_${GRYPE_VERSION}_checksums.txt" ;;
    cosign)
      base="https://github.com/sigstore/cosign/releases/download/v$COSIGN_VERSION"
      ASSET="cosign-$OS-$ARCH"
      URL="$base/$ASSET"; SUMS="$base/cosign_checksums.txt"; RAW=1 ;;
    hadolint)
      base="https://github.com/hadolint/hadolint/releases/download/v$HADOLINT_VERSION"
      if [ "$OS" = darwin ]; then o=macos; else o=linux; fi
      if [ "$ARCH" = arm64 ]; then a=arm64; else a=x86_64; fi
      ASSET="hadolint-$o-$a"
      URL="$base/$ASSET"; SUMS="$base/checksums.sha256"; RAW=1 ;;
    *) die "no download plan for $1" ;;
  esac
}

version_of() {
  case $1 in
    kubectl) echo "$KUBECTL_VERSION" ;;
    kind) echo "$KIND_VERSION" ;;
    helm) echo "$HELM_VERSION" ;;
    kustomize) echo "$KUSTOMIZE_VERSION" ;;
    kubeconform) echo "$KUBECONFORM_VERSION" ;;
    k6) echo "$K6_VERSION" ;;
    hey) echo "$HEY_VERSION" ;;
    cosign) echo "$COSIGN_VERSION" ;;
    trivy) echo "$TRIVY_VERSION" ;;
    syft) echo "$SYFT_VERSION" ;;
    grype) echo "$GRYPE_VERSION" ;;
    hadolint) echo "$HADOLINT_VERSION" ;;
  esac
}

# version_line TOOL: the version the installed binary reports (hey has no version flag).
version_line() {
  local b="$INSTALL_DIR/$1"
  case $1 in
    kubectl) "$b" version --client 2>/dev/null | awk 'NR == 1' ;;
    kind) "$b" version ;;
    helm) "$b" version --short ;;
    kustomize) "$b" version ;;
    kubeconform) "$b" -v ;;
    k6) "$b" version | awk 'NR == 1' ;;
    cosign) "$b" version 2>&1 | awk '/GitVersion/ && !seen { print; seen = 1 }' ;;
    trivy) "$b" --version | awk 'NR == 1' ;;
    syft) SYFT_CHECK_FOR_APP_UPDATE=false "$b" --version ;;
    grype) GRYPE_CHECK_FOR_APP_UPDATE=false "$b" --version ;;
    hadolint) "$b" --version ;;
  esac
}

# check_cosign FILE: signature checks for a downloaded cosign binary.
check_cosign() {
  local file=$1 base="https://github.com/sigstore/cosign/releases/download/v$COSIGN_VERSION" sig
  require openssl
  fetch "$base/cosign-$OS-$ARCH-kms.sigstore.json" "$TMP/cosign-kms.sigstore.json"
  # The bundle's messageSignature.signature: base64 of a DER ECDSA signature over the file.
  sig=$(tr -d ' \t\r\n' <"$TMP/cosign-kms.sigstore.json" | awk '
    !done && match($0, /"signature":"[A-Za-z0-9+\/=]*"/) { print substr($0, RSTART + 13, RLENGTH - 14); done = 1 }')
  [ -n "$sig" ] || die "no signature found in cosign-$OS-$ARCH-kms.sigstore.json"
  printf '%s' "$sig" | openssl base64 -d -A >"$TMP/cosign.sig"
  if ! openssl dgst -sha256 -verify "$COSIGN_KEY" -signature "$TMP/cosign.sig" "$file" >"$TMP/openssl.log" 2>&1; then
    cat "$TMP/openssl.log" >&2
    die "openssl could not verify cosign-$OS-$ARCH against cosign-release.pub. Nothing was installed."
  fi
  say "  signature OK: openssl verified cosign-$OS-$ARCH with Sigstore's release key (cosign-release.pub)"
  fetch "$base/cosign-$OS-$ARCH.sigstore.json" "$TMP/cosign.sigstore.json"
  chmod 0755 "$file"
  if ! "$file" verify-blob "$file" --bundle "$TMP/cosign.sigstore.json" \
    --certificate-identity "$COSIGN_IDENTITY" --certificate-oidc-issuer "$COSIGN_ISSUER" >"$TMP/cosign-verify.log" 2>&1; then
    cat "$TMP/cosign-verify.log" >&2
    die "cosign's keyless Sigstore bundle did not verify. Nothing was installed."
  fi
  say "  signature OK: keyless Sigstore bundle signed by $COSIGN_IDENTITY"
}

# check_trivy FILE: verify trivy's Sigstore bundle with the cosign installed by this script.
check_trivy() {
  local file=$1
  fetch "$URL.sigstore.json" "$TMP/trivy.sigstore.json"
  if ! "$INSTALL_DIR/cosign" verify-blob "$file" --bundle "$TMP/trivy.sigstore.json" \
    --certificate-oidc-issuer "$TRIVY_ISSUER" --certificate-identity "$TRIVY_IDENTITY" >"$TMP/trivy-verify.log" 2>&1; then
    cat "$TMP/trivy-verify.log" >&2
    die "trivy's Sigstore bundle did not verify against $TRIVY_IDENTITY. Nothing was installed."
  fi
  say "  signature OK: Sigstore bundle signed by $TRIVY_IDENTITY"
}

# find_go: set GO_BIN to a Go 1.24+ toolchain, downloading Go HEY_GO_VERSION if needed.
find_go() {
  local v major minor rest url
  if command -v go >/dev/null 2>&1; then
    v=$(GOTOOLCHAIN=local go env GOVERSION 2>/dev/null || true)
    v=${v#go}
    major=${v%%.*}
    rest=${v#*.}
    minor=${rest%%.*}
    case "$major.$minor" in
      *[!0-9.]* | .* | *.) ;;
      *)
        if [ "$major" -gt 1 ] || { [ "$major" -eq 1 ] && [ "$minor" -ge 24 ]; }; then
          GO_BIN=$(command -v go)
          say "  building with the installed Go $v ($GO_BIN)"
          return 0
        fi ;;
    esac
  fi
  url="https://dl.google.com/go/go$HEY_GO_VERSION.$OS-$ARCH.tar.gz"
  say "  no Go 1.24+ on PATH: downloading Go $HEY_GO_VERSION to a temporary folder"
  fetch "$url" "$TMP/go.tar.gz"
  verify_sha "$TMP/go.tar.gz" "$url" "$url.sha256" "go$HEY_GO_VERSION.$OS-$ARCH.tar.gz"
  mkdir -p "$TMP/goroot"
  tar -xzf "$TMP/go.tar.gz" -C "$TMP/goroot"
  GO_BIN="$TMP/goroot/go/bin/go"
}

# go_clean CMD...: run Go in a clean, private environment outside any module, so the
# learner's go env, proxies, workspaces and checksum-database exceptions cannot
# change what is fetched or how it is verified.
go_clean() {
  (cd "$TMP" && env GOENV=off GOWORK=off GOFLAGS=-modcacherw GOTOOLCHAIN=local \
    GOPROXY=https://proxy.golang.org,direct GOSUMDB=sum.golang.org \
    GONOSUMDB= GOPRIVATE= GONOPROXY= GOINSECURE= CGO_ENABLED=0 \
    GOPATH="$TMP/gopath" GOMODCACHE="$TMP/gopath/pkg/mod" GOCACHE="$TMP/gocache" GOBIN="$TMP/gobin" \
    "$GO_BIN" "$@")
}

install_hey() {
  local module=github.com/rakyll/hey want json sum
  want=$(pinned "gomod:$module@$HEY_VERSION")
  [ -n "$want" ] || die "checksums.txt has no module hash for gomod:$module@$HEY_VERSION"
  find_go
  json=$(go_clean mod download -json "$module@$HEY_VERSION") || die "go mod download $module@$HEY_VERSION failed"
  sum=$(printf '%s\n' "$json" | awk -F'"' '/"Sum":/ { print $4 }')
  [ "$sum" = "$want" ] || die "module hash of $module@$HEY_VERSION is '$sum', but checksums.txt pins $want. Nothing was installed."
  say "  module OK: $module@$HEY_VERSION has hash $sum, as in sum.golang.org and checksums.txt"
  go_clean install -trimpath "$module@$HEY_VERSION" || die "go install $module@$HEY_VERSION failed"
  install_bin "$TMP/gobin/hey" hey "$HEY_VERSION"
  say "hey installed: built from $module@$HEY_VERSION"
}

install_tool() {
  local tool=$1 version file bin line
  version=$(version_of "$tool")
  if [ "$FORCE" -eq 0 ] && state_ok "$tool" "$version"; then
    say "$tool $version is already installed in $INSTALL_DIR (unchanged since it was verified); skipping"
    return 0
  fi
  say "$tool $version for $OS/$ARCH"
  if [ "$tool" = hey ]; then
    install_hey
    return 0
  fi
  plan "$tool"
  file="$TMP/$ASSET"
  fetch "$URL" "$file"
  verify_sha "$file" "$URL" "$SUMS" "$ASSET"
  case $tool in
    cosign) check_cosign "$file" ;;
    trivy) check_trivy "$file" ;;
  esac
  if [ "$RAW" -eq 1 ]; then bin=$file; else bin=$(extract "$file" "$tool"); fi
  install_bin "$bin" "$tool" "$version"
  line=$(version_line "$tool" 2>&1 || true)
  case $line in
    *"${version#v}"*) say "$tool installed: $line" ;;
    *) die "$INSTALL_DIR/$tool reports '$line', expected $version" ;;
  esac
}

FORCE=0
want=""
for arg in "$@"; do
  case $arg in
    --force) FORCE=1 ;;
    --list) list_tools; exit 0 ;;
    -h | --help) usage; exit 0 ;;
    -*) usage >&2; die "unknown option $arg" ;;
    *)
      case " $TOOLS " in
        *" $arg "*) want="$want $arg" ;;
        *) die "unknown tool '$arg'. Tools: $TOOLS" ;;
      esac ;;
  esac
done
[ -n "$want" ] || want=" $TOOLS"
case " $want " in
  *" trivy "*)
    case " $want " in
      *" cosign "*) ;;
      *) want="$want cosign"; say "trivy's signature is checked with cosign, so cosign is installed too" ;;
    esac ;;
esac

if [ "$(id -u)" -eq 0 ] && [ "$INSTALL_DIR" = "$INSTALL_DIR_DEFAULT" ] && [ -z "${CI:-}" ]; then
  warn "running as root installs into $INSTALL_DIR; run without sudo to install for your own user"
fi

require curl tar awk sed find
detect_platform
TMP=$(mktemp -d "${TMPDIR:-/tmp}/ss-tools.XXXXXX")
trap 'chmod -R u+w "$TMP" 2>/dev/null || true; rm -rf "$TMP"' EXIT

installed=""
for t in $TOOLS; do
  case " $want " in
    *" $t "*) install_tool "$t"; installed="$installed $t" ;;
  esac
done

case ":$PATH:" in
  *":$INSTALL_DIR:"*)
    for t in $installed; do
      p=$(command -v "$t" 2>/dev/null || true)
      if [ -n "$p" ] && [ "$p" != "$INSTALL_DIR/$t" ]; then
        warn "'$t' on your PATH is $p, not $INSTALL_DIR/$t. Put $INSTALL_DIR first in PATH so the pinned version runs."
      fi
    done ;;
  *)
    say "$INSTALL_DIR is not on your PATH yet."
    if [ "$OS" = darwin ]; then
      say "Add it for zsh with:  echo 'export PATH=\"\$HOME/.local/bin:\$PATH\"' >> ~/.zprofile  then open a new terminal."
    else
      say "Ubuntu's ~/.profile adds ~/.local/bin when it exists: open a new terminal (or run: source ~/.profile)."
    fi ;;
esac
say "done:${installed}"
