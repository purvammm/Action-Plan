#!/usr/bin/env bash
# cleanup.sh for lab01 "A container by hand": removes everything the lab created.
#   sudo ./cleanup.sh
# Stops the box, removes the cgroup /sys/fs/cgroup/ss-box (and any child cgroups), the veth pair,
# any mounts left under the lab directory, and the lab directory itself (/var/lib/ss-box:
# the Alpine download, the image layers and the container layer). Safe to run more than once.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ "$(id -u)" -ne 0 ]; then
  echo "cleanup: needs root; re-running with sudo"
  exec sudo -E bash "$here/cleanup.sh" "$@"
fi

CG=/sys/fs/cgroup/ss-box
STATE=${SS_BOX_STATE:-/var/lib/ss-box}
HOST_IF=veth-ss-host

say() { printf 'cleanup: %s\n' "$*"; }

if [ -d "$CG" ]; then
  # Ask PID 1 of the box to stop first (tini forwards SIGTERM), then kill whatever is left.
  while read -r p; do
    [ -n "$p" ] || continue
    if awk '$1 == "NSpid:" && NF > 2 && $NF == 1 { f = 1 } END { exit !f }' "/proc/$p/status" 2>/dev/null; then
      say "sending SIGTERM to the box's PID 1 (host PID $p)"
      kill -TERM "$p" 2>/dev/null
      for _ in $(seq 50); do kill -0 "$p" 2>/dev/null || break; sleep 0.1; done
    fi
  done < "$CG/cgroup.procs"
  if [ "$(cat "$CG/pids.current" 2>/dev/null || echo 0)" != 0 ]; then
    say "killing the processes left in $CG"
    echo 1 > "$CG/cgroup.kill"
    for _ in $(seq 50); do [ "$(cat "$CG/pids.current" 2>/dev/null || echo 0)" = 0 ] && break; sleep 0.1; done
  fi
  find "$CG" -mindepth 1 -depth -type d -exec rmdir {} \; 2>/dev/null
  if rmdir "$CG" 2>/dev/null; then say "removed cgroup $CG"; else say "WARNING: could not remove $CG; check: cat $CG/cgroup.procs"; fi
else
  say "no cgroup $CG"
fi

if ip link show "$HOST_IF" >/dev/null 2>&1; then
  ip link delete "$HOST_IF" && say "deleted veth $HOST_IF"
else
  say "no veth $HOST_IF"
fi

mounts=$(findmnt -rn -o TARGET | grep "^$STATE/" | sort -r)
if [ -n "$mounts" ]; then
  echo "$mounts" | while read -r m; do umount -l "$m" && say "unmounted $m"; done
fi

# A custom SS_BOX_STATE is deleted only if it looks like a lab directory.
case "$STATE" in
  /var/lib/ss-box|/var/lib/ss-box/) ;;
  *) if [ -d "$STATE" ] && [ ! -d "$STATE/layers" ] && [ ! -d "$STATE/cache" ]; then
       say "refusing to delete $STATE: it has no layers/ or cache/ directory"; exit 1
     fi ;;
esac
if [ -d "$STATE" ]; then
  rm -rf --one-file-system "$STATE" && say "deleted $STATE (download cache, image layers, container layer)"
else
  say "no $STATE"
fi
say "done"
