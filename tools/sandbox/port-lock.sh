#!/usr/bin/env bash
# Runs a command while holding an exclusive lock on a TCP port number, so that
# several builds in the sandbox never start two servers on the same fixed port.
#
#   tools/sandbox/port-lock.sh 8081 -- java -jar target/catalogue.jar
set -euo pipefail
port="$1"; shift
[ "${1:-}" = "--" ] && shift
lock_dir="${COURSE_CACHE:-/root/.cache/course}/locks"
mkdir -p "$lock_dir"
exec flock -w 1800 "$lock_dir/port-$port.lock" "$@"
