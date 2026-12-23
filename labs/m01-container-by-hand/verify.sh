#!/usr/bin/env bash
# verify.sh for lab01 "A container by hand".
#
# Start your box first (sudo ./starter/box.sh up, or sudo ./solution/box.sh up), then run:
#   sudo ./verify.sh
# It checks every "done when" item against the running box, then stops the box and removes
# its cgroup, mounts, veth pair and container layer. Set KEEP_BOX=1 to leave the box running.
# Needs root on Linux (or WSL 2) with cgroup v2.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ "$(id -u)" -ne 0 ]; then
  echo "verify: the checks need root; re-running with sudo"
  exec sudo -E bash "$here/verify.sh" "$@"
fi

if [ -f "$here/../infra/lib.sh" ]; then
  # shellcheck source=../infra/lib.sh
  source "$here/../infra/lib.sh"
else
  # Same helpers as labs/infra/lib.sh, for a lab folder downloaded on its own.
  _verify_failed=0
  pass() { printf 'PASS: %s\n' "$*"; }
  fail() { printf 'FAIL: %s\n' "$*"; _verify_failed=1; }
  check() { local m=$1; shift; if "$@" >/dev/null 2>&1; then pass "$m"; else fail "$m"; fi; }
  need() { local c; for c in "$@"; do command -v "$c" >/dev/null 2>&1 || { echo "verify: missing command: $c" >&2; exit 2; }; done; }
  summary() { if [ "$_verify_failed" -eq 0 ]; then echo PASS; exit 0; else echo FAIL; exit 1; fi; }
fi
set +e

BOX=ss-box
CG=/sys/fs/cgroup/$BOX
STATE=${SS_BOX_STATE:-/var/lib/ss-box}
HOST_IF=veth-ss-host
HOST_IP=10.200.0.1
BOX_IP=10.200.0.2
PORT=18080
BOX_PATH=/usr/sbin:/usr/bin:/sbin:/bin
BOX_PID=""
SERVER_PID=""
WWW=""

need nsenter ip findmnt awk python3 readlink

say() { printf 'verify: %s\n' "$*"; }

cg_value() { awk -v k="$2" '$1 == k { print $2; found = 1 } END { if (!found) print 0 }' "$CG/$1" 2>/dev/null; }

find_box_pid() {
  local p
  [ -f "$CG/cgroup.procs" ] || return 1
  while read -r p; do
    [ -n "$p" ] || continue
    if awk '$1 == "NSpid:" && NF > 2 && $NF == 1 { found = 1 } END { exit !found }' "/proc/$p/status" 2>/dev/null; then
      echo "$p"; return 0
    fi
  done < "$CG/cgroup.procs"
  return 1
}

# Like docker exec: put the command in a cgroup of the box first (nsenter does not), then enter the box.
box_exec() {
  local cg=$1; shift
  ( echo "$BASHPID" > "$cg/cgroup.procs" \
      && exec nsenter --target "$BOX_PID" --all --root --wd -- env -i PATH="$BOX_PATH" HOME=/root "$@" )
}

cleanup_box() {
  local i pid
  [ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null && wait "$SERVER_PID" 2>/dev/null
  SERVER_PID=""
  [ -n "$WWW" ] && rm -rf "$WWW"
  WWW=""
  if [ "${KEEP_BOX:-0}" = 1 ]; then say "KEEP_BOX=1: leaving the box running"; return 0; fi
  say "cleaning up: stopping the box, removing its cgroup, veth pair, mounts and container layer"
  if pid=$(find_box_pid); then
    kill -TERM "$pid" 2>/dev/null
    for i in $(seq 50); do kill -0 "$pid" 2>/dev/null || break; sleep 0.1; done
  fi
  if [ -d "$CG" ]; then
    echo 1 > "$CG/cgroup.kill" 2>/dev/null
    for i in $(seq 50); do [ "$(cat "$CG/pids.current" 2>/dev/null || echo 0)" = 0 ] && break; sleep 0.1; done
    find "$CG" -mindepth 1 -depth -type d -exec rmdir {} \; 2>/dev/null
    rmdir "$CG" 2>/dev/null || say "warning: could not remove $CG"
  fi
  ip link show "$HOST_IF" >/dev/null 2>&1 && ip link delete "$HOST_IF" 2>/dev/null
  findmnt -rn -o TARGET | grep "^$STATE/" | sort -r | xargs -r -n1 umount -l 2>/dev/null
  rm -rf "$STATE/box" "$STATE/box.pid" "$STATE/box.log"
}
trap cleanup_box EXIT

# Clean up first, so that PASS or FAIL from summary is always the last line.
finish() { cleanup_box; trap - EXIT; summary; }

# ---------------------------------------------------------------- environment
if [ "$(stat -fc %T /sys/fs/cgroup 2>/dev/null)" != cgroup2fs ]; then
  echo "verify: /sys/fs/cgroup is not cgroup v2; see 'cgroup v2 on WSL' in README.md" >&2
  exit 2
fi
say "host: $(uname -r), PID 1 is $(ps -p 1 -o comm=), cgroup v2"

# ---------------------------------------------------------------- the box and PID 1
if [ ! -d "$CG" ]; then
  fail "cgroup $CG exists (start the box first: sudo ./solution/box.sh up, or your starter/box.sh up)"
  finish
fi
if ! BOX_PID=$(find_box_pid); then
  fail "a process in $CG is PID 1 of its own PID namespace"
  finish
fi
pass "the box's main process is PID 1 in its own PID namespace (host PID $BOX_PID, $(cat "/proc/$BOX_PID/comm"))"

for ns in pid mnt uts net; do
  if [ "$(readlink "/proc/$BOX_PID/ns/$ns")" != "$(readlink /proc/1/ns/$ns)" ]; then
    pass "new $ns namespace ($(readlink "/proc/$BOX_PID/ns/$ns"))"
  else
    fail "new $ns namespace (the box shares the host's $(readlink /proc/1/ns/$ns))"
  fi
done

host_name=$(nsenter --target "$BOX_PID" --uts hostname 2>/dev/null)
if [ "$host_name" = ss-box ]; then pass "hostname inside the box is ss-box"; else fail "hostname inside the box is ss-box (got '${host_name}')"; fi

# ---------------------------------------------------------------- root filesystem
root_fs=$(findmnt -N "$BOX_PID" -n -o FSTYPE --mountpoint / 2>/dev/null | tail -n 1)
root_opts=$(findmnt -N "$BOX_PID" -n -o OPTIONS --mountpoint / 2>/dev/null | tail -n 1)
if [ "$root_fs" = overlay ] && [[ "$root_opts" == *lowerdir=* ]] && [[ "$root_opts" == *upperdir=* ]] && [[ "$root_opts" == *workdir=* ]]; then
  pass "the box's / is overlayfs with lowerdir, upperdir and workdir"
else
  fail "the box's / is overlayfs with lowerdir, upperdir and workdir (got '${root_fs:-nothing}')"
fi
if [ -f "/proc/$BOX_PID/root/etc/alpine-release" ]; then
  pass "the root filesystem is Alpine $(cat "/proc/$BOX_PID/root/etc/alpine-release")"
else
  fail "the root filesystem is Alpine (no /etc/alpine-release inside the box)"
fi
if [ "$(stat -Lc %d:%i "/proc/$BOX_PID/root/")" != "$(stat -Lc %d:%i /)" ]; then
  pass "the box's root is not the host's root"
else
  fail "the box's root is not the host's root"
fi

# ---------------------------------------------------------------- cgroup limits
mem_max=$(cat "$CG/memory.max" 2>/dev/null)
if [ "$mem_max" = 67108864 ]; then pass "memory.max is 64 MiB (67108864)"; else fail "memory.max is 64 MiB (got '${mem_max:-missing}')"; fi
pids_max=$(cat "$CG/pids.max" 2>/dev/null)
if [ "$pids_max" = 50 ]; then pass "pids.max is 50"; else fail "pids.max is 50 (got '${pids_max:-missing}')"; fi
if [ "$(awk 'NR > 1' /proc/swaps | wc -l)" -gt 0 ]; then
  swap_max=$(cat "$CG/memory.swap.max" 2>/dev/null)
  if [ "$swap_max" = 0 ]; then pass "memory.swap.max is 0, so the box cannot hide in swap"
  else fail "memory.swap.max is 0 (got '${swap_max:-missing}'): this host has swap, so the OOM test needs it"; fi
fi

# ---------------------------------------------------------------- network
peer_type=$(ip -o -d link show "$HOST_IF" 2>/dev/null | grep -o 'veth' | head -n 1)
box_addr=$(nsenter --target "$BOX_PID" --net ip -o -4 addr show 2>/dev/null | awk -v ip="$BOX_IP" '$4 ~ "^"ip"/" { print $2 }' | head -n 1)
box_if_type=$(nsenter --target "$BOX_PID" --net ip -o -d link show "${box_addr:-none}" 2>/dev/null | grep -o 'veth' | head -n 1)
if [ "$peer_type" = veth ] && [ -n "$box_addr" ] && [ "$box_if_type" = veth ]; then
  pass "veth pair: $HOST_IF on the host <-> $box_addr ($BOX_IP) in the box"
else
  fail "veth pair: $HOST_IF on the host <-> a veth with $BOX_IP in the box"
fi

WWW=$(mktemp -d)
token="seatsaathi-$RANDOM$RANDOM"
echo "$token" > "$WWW/booking.txt"
python3 -m http.server "$PORT" --bind "$HOST_IP" --directory "$WWW" >/dev/null 2>&1 &
SERVER_PID=$!
for i in $(seq 50); do
  python3 -c "import socket; socket.create_connection(('$HOST_IP', $PORT), 1)" 2>/dev/null && break
  sleep 0.1
done
if ! nsenter --target "$BOX_PID" --mount --root -- /bin/sh -c 'command -v curl' >/dev/null 2>&1; then
  fail "curl inside the box reaches a server on the host (curl is not installed in the box's root filesystem)"
else
  got=$(box_exec "$CG" curl -fsS --max-time 5 "http://$HOST_IP:$PORT/booking.txt" 2>&1)
  if [ "$got" = "$token" ]; then
    pass "curl inside the box reached a server on the host (http://$HOST_IP:$PORT)"
  else
    fail "curl inside the box reaches a server on the host (http://$HOST_IP:$PORT): ${got:-no output}"
  fi
fi
kill "$SERVER_PID" 2>/dev/null; wait "$SERVER_PID" 2>/dev/null; SERVER_PID=""

# ---------------------------------------------------------------- OOM kill
oom_before=$(cg_value memory.events oom_kill)
say "allocating 100 MiB inside the box (limit 64 MiB)"
( box_exec "$CG" dd if=/dev/zero of=/dev/null bs=100M count=1 >/dev/null 2>&1 ) 2>/dev/null
rc=$?
oom_after=$(cg_value memory.events oom_kill)
if [ "$rc" -eq 137 ] && [ "$oom_after" -gt "$oom_before" ]; then
  pass "the 100 MiB allocation was OOM-killed: exit code 137, memory.events oom_kill $oom_before -> $oom_after"
else
  fail "a 100 MiB allocation is OOM-killed (exit code $rc, memory.events oom_kill $oom_before -> $oom_after)"
fi
if kill -0 "$BOX_PID" 2>/dev/null; then pass "the box's PID 1 survived the OOM kill (only the hog was killed)"; else fail "the box's PID 1 survived the OOM kill"; fi

# ---------------------------------------------------------------- fork bomb
max_before=$(cg_value pids.events max)
mkdir -p "$CG/verify-bomb"
say "starting a fork bomb inside the box for 3 seconds"
( box_exec "$CG/verify-bomb" /bin/sh -c 'bomb() { bomb | bomb & }; bomb' >/dev/null 2>&1 ) >/dev/null 2>&1 &
bomb_launcher=$!
highest=0
for i in $(seq 30); do
  n=$(cat "$CG/pids.current" 2>/dev/null || echo 0)
  [ "$n" -gt "$highest" ] && highest=$n
  sleep 0.1
done
peak=$(cat "$CG/pids.peak" 2>/dev/null || echo "")
max_after=$(cg_value pids.events max)
echo 1 > "$CG/verify-bomb/cgroup.kill" 2>/dev/null
wait "$bomb_launcher" 2>/dev/null
for i in $(seq 50); do [ -z "$(cat "$CG/verify-bomb/cgroup.procs" 2>/dev/null)" ] && break; sleep 0.1; done
rmdir "$CG/verify-bomb" 2>/dev/null
refused=$((max_after - max_before))
if [ "$refused" -gt 0 ] && [ "$highest" -le 50 ] && { [ -z "$peak" ] || [ "$peak" -eq 50 ]; }; then
  pass "the fork bomb stopped at 50 processes: ${peak:+pids.peak $peak, }$refused forks refused (pids.events max)"
else
  fail "a fork bomb stops at 50 processes (highest pids.current $highest, pids.peak ${peak:-n/a}, forks refused $refused)"
fi
if kill -0 "$BOX_PID" 2>/dev/null && sh -c true; then
  pass "the box's PID 1 and the host both survived the fork bomb"
else
  fail "the box's PID 1 and the host both survived the fork bomb"
fi

cleanup_box
trap - EXIT
if [ "${KEEP_BOX:-0}" != 1 ]; then
  if [ ! -d "$CG" ] && ! ip link show "$HOST_IF" >/dev/null 2>&1 && [ ! -d "$STATE/box" ]; then
    pass "cleanup removed the box, its cgroup, the veth pair and the container layer"
  else
    fail "cleanup removed the box, its cgroup, the veth pair and the container layer"
  fi
fi
summary
