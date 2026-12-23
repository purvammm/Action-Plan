#!/usr/bin/env bash
# box.sh: a container by hand, from Linux primitives only (lab01, module 1). STARTER VERSION.
#
# Fill in the nine numbered gaps, in order: the script stops at the first gap you have not filled.
# Each gap is a line `gap N`; the comment above it says what it must do. Lessons 1.2 (overlayfs,
# pivot_root), 1.3 (namespaces) and 1.4 (cgroups) have everything you need.
#
#   sudo ./box.sh up            build the image layers (first run only), start the box, wire its network
#   sudo ./box.sh exec [--cgroup NAME] [CMD...]
#                               run CMD inside the box, like docker exec (default: sh); with --cgroup,
#                               in a child cgroup /sys/fs/cgroup/ss-box/NAME (still under the box's limits)
#   sudo ./box.sh status        show the box's PID, namespaces, root filesystem and cgroup counters
#   sudo ./box.sh down          stop the box; remove its cgroup, veth pair and container layer
#
# The box: an Alpine 3.25.1 root filesystem on overlayfs (two read-only layers plus a writable one),
# new PID, mount, UTS, network, IPC and cgroup namespaces, a cgroup with 64 MiB of memory (no swap)
# and 50 tasks, and a veth pair to the host (host 10.200.0.1/24, box 10.200.0.2/24).
#
# Needs a Linux kernel with cgroup v2: Ubuntu on WSL 2 with systemd works; on macOS use a Linux VM.
set -euo pipefail

BOX=ss-box
STATE=${SS_BOX_STATE:-/var/lib/ss-box}   # like /var/lib/containerd: download cache, layers, container layer
CG=/sys/fs/cgroup/$BOX
HOST_IF=veth-ss-host                     # host end of the veth pair
PEER_IF=veth-ss-box                      # box end, renamed to eth0 inside the box
HOST_IP=10.200.0.1
BOX_IP=10.200.0.2
MEMORY_MAX=64M
PIDS_MAX=50
ALPINE_VERSION=3.25.1
BOX_PATH=/usr/sbin:/usr/bin:/sbin:/bin
SELF=$(readlink -f "${BASH_SOURCE[0]}")

say() { printf 'box: %s\n' "$*"; }
die() { printf 'box: error: %s\n' "$*" >&2; exit 1; }
gap() { die "GAP $1 is not filled in yet: edit $SELF and replace the line 'gap $1' with your commands"; }

need_root() { [ "$(id -u)" -eq 0 ] || die "run as root: sudo $SELF $*"; }

preflight() {
  local c
  for c in unshare nsenter pivot_root setsid ip curl sha256sum tar findmnt mknod; do
    command -v "$c" >/dev/null 2>&1 || die "missing command: $c"
  done
  [ "$(stat -fc %T /sys/fs/cgroup)" = cgroup2fs ] \
    || die "/sys/fs/cgroup is not cgroup v2 (on WSL 2 see 'cgroup v2 on WSL' in the README)"
  for c in memory pids; do
    grep -qw "$c" /sys/fs/cgroup/cgroup.controllers || die "the $c cgroup controller is not available"
  done
}

alpine_arch() {
  case "$(uname -m)" in
    x86_64)        ARCH=x86_64;  ALPINE_SHA256=b1382140c8e6c1b83d2aa7a1e2f1ea96d049110e9e75f79ea64af63ec0fa5a53 ;;
    aarch64|arm64) ARCH=aarch64; ALPINE_SHA256=ec3045bc27d4fdb0a6f4405f7f8a71058477832225c03f853f062e949d442964 ;;
    *) die "unsupported CPU architecture $(uname -m) (use x86_64 or aarch64)" ;;
  esac
}

# The host PID of the box's PID 1: the process in the box's cgroup whose PID in its own namespace is 1.
box_pid() {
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

build_layers() {
  alpine_arch
  local url tarball
  url="https://dl-cdn.alpinelinux.org/alpine/v${ALPINE_VERSION%.*}/releases/$ARCH/alpine-minirootfs-$ALPINE_VERSION-$ARCH.tar.gz"
  tarball="$STATE/cache/alpine-minirootfs-$ALPINE_VERSION-$ARCH.tar.gz"
  mkdir -p "$STATE/cache" "$STATE/layers"
  if [ ! -f "$tarball" ]; then
    say "downloading $url"
    curl -fsSL --retry 3 -o "$tarball.part" "$url"
    mv "$tarball.part" "$tarball"
  fi
  # GAP 1: never unpack a download you have not verified.
  #   Check "$tarball" against "$ALPINE_SHA256" with sha256sum. On a mismatch, delete the file
  #   and stop with die "SHA-256 mismatch ...". (sha256sum -c reads lines of the form "HASH  FILE".)
  gap 1
  say "Alpine $ALPINE_VERSION ($ARCH) download verified: sha256 $ALPINE_SHA256"

  if [ ! -f "$STATE/layers/alpine/etc/alpine-release" ]; then
    say "unpacking layer 1: the Alpine base"
    rm -rf "$STATE/layers/alpine"
    mkdir -p "$STATE/layers/alpine"
    tar -xzf "$tarball" -C "$STATE/layers/alpine"
  fi

  if [ ! -x "$STATE/layers/app/usr/bin/curl" ] || [ ! -x "$STATE/layers/app/sbin/tini" ]; then
    say "building layer 2: apk add curl tini, on an overlay (what a Dockerfile RUN step does)"
    rm -rf "$STATE/layers/app" "$STATE/build"
    mkdir -p "$STATE/layers/app" "$STATE/build/work" "$STATE/build/merged"
    # The build's overlay lives in a private mount namespace, so it disappears when the build ends.
    #    Its upperdir, layers/app, becomes the second read-only layer of the image.
    #    A clean environment keeps host settings out of the image; only proxy settings are passed on.
    local proxy=() v
    for v in http_proxy https_proxy no_proxy HTTP_PROXY HTTPS_PROXY NO_PROXY; do
      [ -n "${!v:-}" ] && proxy+=("$v=${!v}")
    done
    unshare --mount -- /bin/bash -c '
      set -euo pipefail
      s=$1; shift
      mount -t overlay overlay -o "lowerdir=$s/layers/alpine,upperdir=$s/layers/app,workdir=$s/build/work" "$s/build/merged"
      cp -L /etc/resolv.conf "$s/build/merged/etc/resolv.conf"
      env -i PATH=/usr/sbin:/usr/bin:/sbin:/bin "$@" chroot "$s/build/merged" /sbin/apk add --no-cache --quiet curl tini
      rm -f "$s/build/merged/etc/resolv.conf"
    ' build "$STATE" "${proxy[@]}"
    rm -rf "$STATE/build"
  fi
}

# Runs as PID 1 of the new PID namespace (started by unshare), still on the host's filesystem.
init_box() {
  local root="$STATE/box/merged"
  # GAP 4: this process is already in a new UTS namespace. Set the hostname to "$BOX" (ss-box).
  gap 4
  # GAP 5: mount the root filesystem on "$root" with overlayfs:
  #   read-only layers (top first): "$STATE/layers/app", then "$STATE/layers/alpine"
  #   writable container layer: "$STATE/box/upper", work directory: "$STATE/box/work"
  gap 5
  mount -t proc proc "$root/proc"
  mount -t tmpfs -o mode=0755,size=64k tmpfs "$root/dev"
  mknod -m 0666 "$root/dev/null" c 1 3
  mknod -m 0666 "$root/dev/zero" c 1 5
  mknod -m 0666 "$root/dev/random" c 1 8
  mknod -m 0666 "$root/dev/urandom" c 1 9
  mknod -m 0666 "$root/dev/tty" c 5 0
  mkdir -p "$root/.old-root"
  cd "$root"
  # GAP 6: make the overlay the root of this mount namespace with pivot_root, putting the old root
  #   at /.old-root, then lazily unmount /.old-root and remove the directory.
  #   After pivot_root only the box's own programs exist, so call them by path: /bin/umount, /bin/rmdir.
  gap 6
  /bin/touch /run/ss-ready
  # tini is a tiny init: as PID 1 it forwards SIGTERM to its child, reaps orphans and never forks again.
  exec /usr/bin/env -i PATH="$BOX_PATH" HOME=/root /sbin/tini -- /bin/sleep 2147483647
}

up() {
  need_root up
  preflight
  [ ! -d "$CG" ] || die "$CG already exists: is a box running? Stop it with: sudo $SELF down"
  # If any step below fails, take down whatever was created, so the next run starts clean.
  trap 'rc=$?; if [ $rc -ne 0 ]; then say "start-up failed; cleaning up"; down >/dev/null 2>&1 || true; fi' EXIT
  build_layers

  say "creating a fresh container layer in $STATE/box"
  rm -rf "$STATE/box"
  mkdir -p "$STATE/box/upper" "$STATE/box/work" "$STATE/box/merged"

  local c
  for c in memory pids; do
    grep -qw "$c" /sys/fs/cgroup/cgroup.subtree_control || echo "+$c" > /sys/fs/cgroup/cgroup.subtree_control
  done
  mkdir "$CG"
  # GAP 2: write the limits into the cgroup's files: memory.max = $MEMORY_MAX, pids.max = $PIDS_MAX,
  #   and memory.swap.max = 0 (if that file exists) so the box cannot escape the limit into swap.
  gap 2
  say "cgroup $CG: memory.max $(cat "$CG/memory.max"), pids.max $(cat "$CG/pids.max")"

  say "starting the box in new PID, mount, UTS, network, IPC and cgroup namespaces"
  (
    # GAP 3: first move this subshell into the box's cgroup (write $BASHPID to "$CG/cgroup.procs"),
    #   then replace it with unshare: new PID (with --fork, so the child is PID 1), mount, UTS, network,
    #   IPC and cgroup namespaces, and --kill-child. The program to run is: bash "$SELF" __init
    #   Prefix the unshare with setsid so the box does not belong to your terminal session.
    gap 3
  ) </dev/null >"$STATE/box.log" 2>&1 &
  local pid="" i
  # The box's PID 1 writes /run/ss-ready, which lands in the container layer on the host.
  for i in $(seq 100); do
    [ -f "$STATE/box/upper/run/ss-ready" ] && break
    if [ "$i" -gt 10 ] && [ -z "$(cat "$CG/cgroup.procs")" ]; then
      cat "$STATE/box.log" >&2; die "the box exited during start-up (log above)"
    fi
    sleep 0.1
  done
  [ -f "$STATE/box/upper/run/ss-ready" ] || { cat "$STATE/box.log" >&2; die "the box was not ready after 10 seconds"; }
  pid=$(box_pid) || die "cannot find the box's PID 1 in $CG"
  echo "$pid" > "$STATE/box.pid"

  say "wiring a veth pair: $HOST_IF ($HOST_IP) on the host <-> eth0 ($BOX_IP) in the box"
  # GAP 7: create a veth pair "$HOST_IF" <-> "$PEER_IF", move "$PEER_IF" into the network namespace
  #   of process "$pid", give "$HOST_IF" the address "$HOST_IP/24" and bring it up.
  gap 7
  # GAP 8: enter only the network namespace of "$pid" (so the host's ip binary still works) and:
  #   bring lo up, rename "$PEER_IF" to eth0, add "$BOX_IP/24" to eth0, bring eth0 up,
  #   and add a default route via "$HOST_IP".
  gap 8
  trap - EXIT
  say "the box is up: host PID $pid is PID 1 inside. Try: sudo $SELF exec sh"
}

box_exec() {
  need_root exec
  local pid target=$CG
  pid=$(box_pid) || die "no box is running; start one with: sudo $SELF up"
  if [ "${1:-}" = --cgroup ]; then
    [ -n "${2:-}" ] && [[ "$2" =~ ^[a-z0-9-]+$ ]] || die "usage: exec --cgroup NAME CMD... (NAME: lower-case letters, digits, -)"
    target=$CG/$2; shift 2
    mkdir -p "$target"
  fi
  [ $# -gt 0 ] || set -- sh
  (
    # GAP 9: behave like docker exec. Move this subshell into "$target" (nsenter alone does NOT
    #   join a cgroup), then exec nsenter into all namespaces of "$pid", with the box's root
    #   directory and working directory, running: env -i PATH="$BOX_PATH" HOME=/root TERM="${TERM:-xterm}" "$@"
    gap 9
  )
}

status() {
  need_root status
  local pid ns f
  pid=$(box_pid) || { say "no box is running"; return 1; }
  echo "PID 1 of the box is host PID $pid"
  grep -E '^(Name|NSpid):' "/proc/$pid/status"
  for ns in pid mnt uts net ipc cgroup; do
    printf '  %-7s host %-20s box %s\n' "$ns" "$(readlink /proc/self/ns/$ns)" "$(readlink "/proc/$pid/ns/$ns")"
  done
  echo "hostname:   $(nsenter --target "$pid" --uts hostname)"
  echo "root fs:    $(findmnt -N "$pid" -n -o FSTYPE --mountpoint /), Alpine $(cat "/proc/$pid/root/etc/alpine-release")"
  echo "box eth0:   $(nsenter --target "$pid" --net ip -brief -4 addr show dev eth0 2>/dev/null)"
  for f in memory.max memory.current memory.peak pids.max pids.current; do
    [ -f "$CG/$f" ] && printf '%-15s %s\n' "$f" "$(cat "$CG/$f")"
  done
  echo "memory.events: $(tr '\n' ' ' < "$CG/memory.events")"
  echo "pids.events:   $(tr '\n' ' ' < "$CG/pids.events")"
}

down() {
  need_root down
  local pid i
  if pid=$(box_pid); then
    say "sending SIGTERM to the box's PID 1 (host PID $pid)"
    kill -TERM "$pid" 2>/dev/null || true
    for i in $(seq 50); do kill -0 "$pid" 2>/dev/null || break; sleep 0.1; done
  fi
  if [ -d "$CG" ]; then
    if [ -n "$(cat "$CG/cgroup.procs")" ] || [ "$(cat "$CG/pids.current" 2>/dev/null || echo 0)" != 0 ]; then
      say "killing every process left in $CG and its child cgroups"
      echo 1 > "$CG/cgroup.kill"
    fi
    for i in $(seq 50); do [ -z "$(cat "$CG/cgroup.procs")" ] && break; sleep 0.1; done
    # Child cgroups (from exec --cgroup) must go first: a cgroup can only be removed when it is empty.
    find "$CG" -mindepth 1 -depth -type d -exec rmdir {} \; 2>/dev/null || true
    if rmdir "$CG" 2>/dev/null; then say "removed cgroup $CG"; else say "could not remove $CG (still busy)"; fi
  fi
  if ip link show "$HOST_IF" >/dev/null 2>&1; then
    ip link delete "$HOST_IF" 2>/dev/null || true
    say "deleted veth $HOST_IF"
  fi
  # The overlay was mounted only inside the box's mount namespace, so it vanished with the box.
  # Unmount anything a half-finished run may have left mounted on the host.
  findmnt -rn -o TARGET | grep "^$STATE/" | sort -r | xargs -r -n1 umount -l || true
  rm -rf "$STATE/box" "$STATE/box.pid" "$STATE/box.log"
  say "down (the image layers stay in $STATE/layers; ../cleanup.sh removes everything)"
}

case "${1:-}" in
  up) up ;;
  exec) shift; box_exec "$@" ;;
  status) status ;;
  down) down ;;
  __init) init_box ;;
  *) echo "usage: sudo $0 up | exec [--cgroup NAME] [CMD...] | status | down" >&2; exit 2 ;;
esac
