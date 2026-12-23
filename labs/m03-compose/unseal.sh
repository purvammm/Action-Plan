#!/usr/bin/env bash
# lab03: print the sealed answers. Try the lab first; the evidence matters more
# than the fix.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
sed -n '/^-----BEGIN SEALED-----$/,/^-----END SEALED-----$/p' "$here/answers.md" \
  | sed '1d;$d' \
  | base64 -d
