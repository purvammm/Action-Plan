#!/usr/bin/env bash
# pin-bases.sh: write a digest-pinned copy of every SeatSaathi Dockerfile.
#
#   reads   labs/apps/<service>/Dockerfile
#   writes  work/out/pinned/<service>.Dockerfile
#
# Every base image keeps its tag (for humans) and gains @sha256:<index digest>
# (for machines). Build-stage names, `scratch` and references that are already
# pinned are left alone. A FROM line built from an ARG (FROM ${BASE_IMAGE}) is
# pinned through that ARG's default value. The originals are not modified: review
# the diff, then apply the pins in your own copy of the repository.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
lab="$(cd "$here/.." && pwd)"
# shellcheck source=../lab.env
source "$lab/lab.env"
apps="${APPS_DIR:-$lab/../apps}"
out="$here/out/pinned"
mkdir -p "$out"

resolve() { # image reference with a tag -> index digest
  local ref=$1
  case "$ref" in
    localhost:*|127.0.0.1:*)
      local name=${ref%:*} tag=${ref##*:}
      REGISTRY="${name%%/*}" "$here/digest-of.sh" "${name#*/}" "$tag" ;;
    *)
      docker buildx imagetools inspect "$ref" --format '{{json .Manifest}}' | jq -r .digest ;;
  esac
}

pin_ref() { # print the pinned form of an image reference
  local ref=$1 query=$1 d
  [[ "$ref" == *@sha256:* ]] && { echo "$ref"; return 0; }
  [[ "${ref##*/}" == *:* ]] || query="$ref:latest"   # untagged means :latest; pin it anyway
  d=$(resolve "$query") || return 1
  [[ "$d" =~ ^sha256:[0-9a-f]{64}$ ]] || return 1
  echo "$ref@$d"
}

status=0
for item in $SERVICES; do
  svc=${item%%:*}
  src="$apps/$svc/Dockerfile"
  dst="$out/$svc.Dockerfile"
  if [ ! -f "$src" ]; then
    echo "pin-bases: $src not found" >&2
    status=1
    continue
  fi
  # Build-stage names (FROM ... AS name) and ARG names used inside FROM lines.
  # (grep finds nothing in simple Dockerfiles, hence the `|| true`.)
  stages=" $( { grep -ioE '^[[:space:]]*FROM[[:space:]].*[[:space:]]AS[[:space:]]+[A-Za-z0-9_.-]+' "$src" || true; } | awk '{print tolower($NF)}' | tr '\n' ' ') "
  fromargs=" $( { grep -iE '^[[:space:]]*FROM[[:space:]]' "$src" || true; } | { grep -oE '\$\{?[A-Za-z_][A-Za-z0-9_]*' || true; } | tr -d '${' | sort -u | tr '\n' ' ') "
  : > "$dst"
  while IFS= read -r line || [ -n "$line" ]; do
    if [[ "$line" =~ ^([[:space:]]*[Ff][Rr][Oo][Mm][[:space:]]+)(--platform=[^[:space:]]+[[:space:]]+)?([^[:space:]]+)(.*)$ ]]; then
      pre=${BASH_REMATCH[1]}; plat=${BASH_REMATCH[2]}; ref=${BASH_REMATCH[3]}; rest=${BASH_REMATCH[4]}
      low=$(tr '[:upper:]' '[:lower:]' <<<"$ref")
      if [[ "$ref" == *'$'* || "$low" == scratch || "$stages" == *" $low "* || "$ref" == *@sha256:* ]]; then
        printf '%s\n' "$line" >> "$dst"
      elif pinned=$(pin_ref "$ref"); then
        printf '%s%s%s%s\n' "$pre" "$plat" "$pinned" "$rest" >> "$dst"
        echo "pinned $svc: FROM $pinned"
      else
        echo "pin-bases: cannot resolve $ref in $src" >&2
        printf '%s\n' "$line" >> "$dst"
        status=1
      fi
    elif [[ "$line" =~ ^([[:space:]]*[Aa][Rr][Gg][[:space:]]+)([A-Za-z_][A-Za-z0-9_]*)=([^[:space:]]+)(.*)$ ]] \
         && [[ "$fromargs" == *" ${BASH_REMATCH[2]} "* ]]; then
      pre=${BASH_REMATCH[1]}; name=${BASH_REMATCH[2]}; val=${BASH_REMATCH[3]//\"/}; rest=${BASH_REMATCH[4]}
      if [[ "$val" == *@sha256:* || "$val" == *'$'* ]]; then
        printf '%s\n' "$line" >> "$dst"
      elif pinned=$(pin_ref "$val"); then
        printf '%s%s=%s%s\n' "$pre" "$name" "$pinned" "$rest" >> "$dst"
        echo "pinned $svc: ARG $name=$pinned"
      else
        echo "pin-bases: cannot resolve $val (ARG $name) in $src" >&2
        printf '%s\n' "$line" >> "$dst"
        status=1
      fi
    else
      printf '%s\n' "$line" >> "$dst"
    fi
  done < "$src"
  # A trailing comment, so any parser directive on line 1 stays on line 1.
  echo "# Pinned copy of labs/apps/$svc/Dockerfile, written by pin-bases.sh on $(date -u +%Y-%m-%d)." >> "$dst"
done
exit "$status"
