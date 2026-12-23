#!/usr/bin/env bash
# peak-mem.sh: measure the peak memory a lab needs.
#   labs/infra/peak-mem.sh -- CMD [ARG...]
# Runs CMD in the foreground while a background loop samples `docker stats`
# and adds up the memory of every running container (kind nodes include the
# Pods inside them). When CMD ends, prints one last line:
#   PEAK_MEMORY_MB=<highest total seen>
# MB here are MiB (1,048,576 bytes), the unit docker stats reports; usage
# excludes the page cache, as docker stats does. Exits with CMD's exit code.
# PEAK_MEM_INTERVAL sets the pause between samples in seconds (default 1);
# each `docker stats --no-stream` call itself takes about a second or two.
# Memory used outside containers (the JVM of a host build, Trivy on the host)
# is not counted; the lab page says when that matters.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$here/lib.sh"

usage() { echo "Usage: $(basename "$0") -- CMD [ARG...]" >&2; exit 2; }
[ "${1:-}" = "--" ] && shift
[ $# -gt 0 ] || usage
interval=${PEAK_MEM_INTERVAL:-1}
case $interval in '' | *[!0-9.]*) echo "peak-mem: PEAK_MEM_INTERVAL must be a number of seconds" >&2; exit 2 ;; esac
need docker

# total_mib: sum of the "used" half of MemUsage ("1.2GiB / 7.6GiB") over all containers.
total_mib() {
  docker stats --no-stream --format '{{.MemUsage}}' 2>/dev/null | awk '
    function bytes(s,   n, u) {
      n = s + 0; u = s; sub(/^[0-9.]+/, "", u)
      if (u == "KiB") return n * 1024
      if (u == "MiB") return n * 1048576
      if (u == "GiB") return n * 1073741824
      if (u == "TiB") return n * 1099511627776
      if (u == "kB" || u == "KB") return n * 1000
      if (u == "MB") return n * 1000000
      if (u == "GB") return n * 1000000000
      return n
    }
    { total += bytes($1) }
    END { printf "%d\n", total / 1048576 }'
}

peak_file=$(mktemp "${TMPDIR:-/tmp}/peak-mem.XXXXXX")
echo 0 >"$peak_file"

sampler() {
  set +e
  local peak=0 now
  while :; do
    now=$(total_mib)
    case $now in '' | *[!0-9]*) now=0 ;; esac
    if [ "$now" -gt "$peak" ]; then
      peak=$now
      echo "$peak" >"$peak_file.tmp" && mv -f "$peak_file.tmp" "$peak_file"
    fi
    sleep "$interval"
  done
}

sampler &
sampler_pid=$!
cleanup() {
  kill "$sampler_pid" 2>/dev/null || true
  wait "$sampler_pid" 2>/dev/null || true
  rm -f "$peak_file" "$peak_file.tmp"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

rc=0
"$@" || rc=$?

# One more sample, for commands shorter than a sampling round.
last=$(total_mib)
case $last in '' | *[!0-9]*) last=0 ;; esac
kill "$sampler_pid" 2>/dev/null || true
wait "$sampler_pid" 2>/dev/null || true
peak=$(cat "$peak_file" 2>/dev/null || echo 0)
case $peak in '' | *[!0-9]*) peak=0 ;; esac
[ "$last" -gt "$peak" ] && peak=$last
echo "PEAK_MEMORY_MB=$peak"
exit "$rc"
