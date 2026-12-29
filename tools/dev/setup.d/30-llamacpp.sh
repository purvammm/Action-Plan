#!/usr/bin/env bash
# llama.cpp for Module 12 (lessons 12.4 and 12.6) and lab 12a: the GGUF converter and the quantisation tool.
#
# Installs, under /root/.cache/llama.cpp/<build>/:
#   src/  the source tree at the tag (convert_hf_to_gguf.py, the conversion/ package and gguf-py), which the course
#         venv runs directly: the converter puts its own gguf-py first on the import path;
#   bin/  the prebuilt CPU release for Linux x86-64 (llama-quantize, llama-cli, llama-server, llama-perplexity, ...).
# and links llama-quantize, llama-cli, llama-server and llama-perplexity into /root/.cache/tools/bin (on PATH via
# env.sh), plus /root/.cache/llama.cpp/current -> <build>. Lab 12a's export step passes
# --llama-cpp /root/.cache/llama.cpp/current/src.
#
# The build is pinned: b13368 is the commit GitHub's v1.2.0 release points to (its nightly-tag.txt), the latest
# non-pre-release on 29 December 2026. Downloads are checked against the SHA-256 digests recorded below.
# Idempotent: when the pinned build is installed it only reports it. SETUP_UPGRADE=1 reinstalls it.
set -euo pipefail

BUILD=b13368
SRC_SHA256=81e1232e7d10e175aeb1fcde4457c8f560475883c227639f18e7a7d995039f19
BIN_SHA256=20bc773e5520fd593df1cd7f51d9845f4b7e565296fbda940db739727358ba83
ROOT=/root/.cache/llama.cpp
DEST=$ROOT/$BUILD
DL=/root/.cache/downloads/llamacpp
TOOLS_BIN=/root/.cache/tools/bin
SRC_URL=https://github.com/ggml-org/llama.cpp/archive/refs/tags/$BUILD.tar.gz
BIN_URL=https://github.com/ggml-org/llama.cpp/releases/download/$BUILD/llama-$BUILD-bin-ubuntu-x64.tar.gz

installed() {  # llama-quantize prints its usage with exit code 1, so probe llama-cli --version instead
  [ -x "$DEST/bin/llama-quantize" ] && [ -f "$DEST/src/convert_hf_to_gguf.py" ] &&
    "$DEST/bin/llama-cli" --version >/dev/null 2>&1
}

link_tools() {
  mkdir -p "$TOOLS_BIN"
  for tool in llama-quantize llama-cli llama-server llama-perplexity; do
    ln -sfn "$DEST/bin/$tool" "$TOOLS_BIN/$tool"
  done
  ln -sfn "$DEST" "$ROOT/current"
}

if installed && [ "${SETUP_UPGRADE:-0}" != 1 ]; then
  link_tools
  echo "llama.cpp $BUILD already installed ($DEST; $("$DEST/bin/llama-cli" --version 2>&1 | head -1))"
  exit 0
fi

fetch() {  # url file sha256
  if [ ! -f "$2" ] || ! echo "$3  $2" | sha256sum -c --status; then
    curl -fsSL --retry 3 -o "$2.part" "$1"
    mv "$2.part" "$2"
  fi
  echo "$3  $2" | sha256sum -c --status || { echo "checksum mismatch for $2" >&2; exit 1; }
}

mkdir -p "$DL" "$ROOT"
fetch "$SRC_URL" "$DL/llama.cpp-$BUILD-src.tar.gz" "$SRC_SHA256"
fetch "$BIN_URL" "$DL/llama-$BUILD-bin-ubuntu-x64.tar.gz" "$BIN_SHA256"

work=$(mktemp -d "$ROOT/.install.XXXXXX")
trap 'rm -rf "$work"' EXIT
tar -xzf "$DL/llama.cpp-$BUILD-src.tar.gz" -C "$work"
tar -xzf "$DL/llama-$BUILD-bin-ubuntu-x64.tar.gz" -C "$work"
rm -rf "$DEST"
mkdir -p "$DEST"
mv "$work/llama.cpp-$BUILD" "$DEST/src"
mv "$work/llama-$BUILD" "$DEST/bin"
link_tools

installed || { echo "llama.cpp $BUILD did not install: the binaries do not run on this system" >&2; exit 1; }
echo "llama.cpp $BUILD installed in $DEST ($("$DEST/bin/llama-cli" --version 2>&1 | head -1))"
