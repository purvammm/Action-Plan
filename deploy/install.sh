#!/usr/bin/env bash
# ReachDesk server installer for one Ubuntu VM (Oracle Cloud Always Free Ampere A1, or any Ubuntu 22.04/24.04 on
# ARM64 or x86_64). First install, from OCI Cloud Shell after `ssh ubuntu@<VM address>`:
#
#   sudo git clone -b reachdesk-v2 https://github.com/purvammm/Action-Plan.git /opt/reachdesk/src
#   sudo /opt/reachdesk/src/deploy/install.sh --domain yourname.duckdns.org --data-device /dev/sdb --format --new
#
# Safe to run again (for example after editing settings): it never deletes data, never replaces keys or secrets,
# and formats a disk only with --format and only if the disk has no filesystem at all. docs/RUNBOOK.md explains
# every step it takes.
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=deploy/lib.sh
. "$HERE/lib.sh"

ORIG_ARGS=("$@")
DOMAIN="" DEVICE="" FORMAT=0 NEW=0 BOOT_DISK_OK=0 DUCKDNS=1 FIREWALL=1 SEED=0
usage() {
  cat <<'EOF'
Usage: sudo deploy/install.sh --domain NAME [options]
  --domain NAME        public name, for example yourname.duckdns.org (remembered after the first run)
  --data-device DEV    block volume for the data (for example /dev/sdb or /dev/oracleoci/oraclevdb)
  --format             allow formatting DEV, only if it has no filesystem yet
  --new                no database yet: create a new, empty ReachDesk and print a sign-in enrollment code
  --seed-registry      with --new: add the starter employer list
  --boot-disk-ok       keep the data on the boot disk (trial only: no separate volume)
  --no-duckdns         you manage DNS yourself (no Duck DNS updater)
  --no-firewall        do not open ports 80 and 443 in the VM's own firewall
To restore a backup instead of --new: run the installer without --new, then `sudo reachdesk-admin restore FILE`.
EOF
}
while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain) DOMAIN=${2:-}; shift 2 ;;
    --data-device) DEVICE=${2:-}; shift 2 ;;
    --format) FORMAT=1; shift ;;
    --new) NEW=1; shift ;;
    --seed-registry) SEED=1; shift ;;
    --boot-disk-ok) BOOT_DISK_OK=1; shift ;;
    --no-duckdns) DUCKDNS=0; shift ;;
    --no-firewall) FIREWALL=0; shift ;;
    -h|--help) usage; exit 0 ;;
    *) usage; die "unknown option: $1" ;;
  esac
done

need_root
umask 0022
. /etc/os-release
[[ ${ID:-} == ubuntu ]] || die "this installer supports Ubuntu 22.04 or 24.04 (found ${PRETTY_NAME:-unknown})"
ARCH=$(uname -m)
[[ -n ${PBS_SHA256[$ARCH]:-} ]] || die "unsupported CPU architecture: $ARCH"
if [[ -z $DOMAIN && -f $ETC/reachdesk.env ]]; then
  DOMAIN=$(sed -n 's#^REACHDESK_PUBLIC_ORIGIN=https://##p' "$ETC/reachdesk.env")
fi
DOMAIN=${DOMAIN,,}
[[ $DOMAIN =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]] \
  || die "give the public name with --domain, for example --domain yourname.duckdns.org"

# The code always comes from $SRC; if the installer was started from another checkout, copy that commit there.
REPO=$(cd "$HERE/.." && pwd)
if [[ $REPO != "$SRC" ]]; then
  say "Copying the code to $SRC"
  if [[ ! -d $SRC/.git ]]; then
    mkdir -p "$PREFIX"
    git -c safe.directory="$REPO" clone --quiet "$REPO" "$SRC"
    url=$(git -c safe.directory="$REPO" -C "$REPO" remote get-url origin 2>/dev/null || true)
    if [[ -n $url ]]; then git -C "$SRC" remote set-url origin "$url"; fi
  fi
  sha=$(git -c safe.directory="$REPO" -C "$REPO" rev-parse HEAD)
  git -c safe.directory="$REPO" -C "$SRC" fetch --quiet "$REPO" HEAD
  git -C "$SRC" checkout --quiet --detach "$sha"
  exec "$SRC/deploy/install.sh" "${ORIG_ARGS[@]}"
fi
SHA=$(git -C "$SRC" rev-parse HEAD)
if [[ -n $(git -C "$SRC" status --porcelain --untracked-files=no) ]]; then
  note "Note: $SRC has uncommitted changes; the installer deploys the committed version $SHA only."
fi

say "1/9 System packages and Caddy (HTTPS gateway)"
export DEBIAN_FRONTEND=noninteractive
# A fresh VM may still be running cloud-init or its first automatic updates: wait for them instead of failing.
if command -v cloud-init >/dev/null; then cloud-init status --wait >/dev/null 2>&1 || true; fi
apt_get() { apt-get -o DPkg::Lock::Timeout=600 "$@"; }
apt_get update -q
apt_get install -y -q ca-certificates curl git gnupg util-linux iptables >/dev/null
mem_kb=$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)
if (( mem_kb < 1800000 )) && [[ -z $(swapon --show=NAME --noheadings) && ! -e /swapfile ]]; then
  # 1 GB VMs (Azure B-series, Oracle E2.1.Micro): a swap file keeps upgrades and installs from running out of memory.
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap -q /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo 'vm.swappiness=10' > /etc/sysctl.d/90-reachdesk-swap.conf
  sysctl -q -p /etc/sysctl.d/90-reachdesk-swap.conf
  note "added a 2 GB swap file (this VM has $((mem_kb / 1024)) MB of memory)"
fi
if ! command -v caddy >/dev/null; then
  # Caddy's own package repository; the signing key's fingerprint is checked before apt trusts it.
  key=$(mktemp)
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key -o "$key"
  fpr=$(gpg --show-keys --with-colons "$key" 2>/dev/null | awk -F: '/^fpr/ {print $10; exit}')
  [[ $fpr == 65760C51EDEA2017CEA2CA15155B6D79CA56EA34 ]] || die "Caddy's signing key has an unexpected fingerprint ($fpr)"
  gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg "$key"
  rm -f "$key"
  echo "deb [signed-by=/usr/share/keyrings/caddy-stable-archive-keyring.gpg] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main" \
    > /etc/apt/sources.list.d/caddy-stable.list
  apt_get update -q
  apt_get install -y -q caddy >/dev/null
fi
note "$(caddy version | head -1)"

say "2/9 Service users (one per service, sharing the group '$GROUP')"
getent group "$GROUP" >/dev/null || groupadd --system "$GROUP"
for u in "${SERVICE_USERS[@]}"; do
  if ! id "$u" >/dev/null 2>&1; then
    useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin "$u"
  fi
  usermod -a -G "$GROUP" "$u"
done
note "${SERVICE_USERS[*]}"

say "3/9 Data volume at $DATA"
mkdir -p "$DATA"
if [[ -n $DEVICE ]]; then
  [[ -b $DEVICE ]] || die "$DEVICE is not a block device (check the volume is attached: lsblk)"
  elsewhere=$(findmnt -rno TARGET -S "$DEVICE" 2>/dev/null | grep -vx "$DATA" || true)
  [[ -z $elsewhere ]] || die "$DEVICE is already in use at $elsewhere; that is not the spare data volume"
  fstype=$(blkid -o value -s TYPE "$DEVICE" 2>/dev/null || true)
  if [[ -z $fstype ]]; then
    if [[ -n $(lsblk -no NAME "$DEVICE" | tail -n +2) ]]; then die "$DEVICE has partitions; give the partition instead"; fi
    [[ $FORMAT == 1 ]] || die "$DEVICE has no filesystem. Re-run with --format to create one (this erases $DEVICE)."
    note "Formatting $DEVICE as ext4 (label reachdesk-data)"
    mkfs.ext4 -q -L reachdesk-data "$DEVICE"
    fstype=ext4
  fi
  [[ $fstype == ext4 || $fstype == xfs ]] || die "$DEVICE has a $fstype filesystem; expected ext4 or xfs"
  uuid=$(blkid -o value -s UUID "$DEVICE")
  if ! grep -q "UUID=$uuid" /etc/fstab; then
    cp /etc/fstab "/etc/fstab.before-reachdesk-$(date +%Y%m%d%H%M%S)"
    echo "UUID=$uuid $DATA $fstype defaults,_netdev,nofail,noatime,x-systemd.device-timeout=30s 0 2" >> /etc/fstab
  fi
  systemctl daemon-reload
  mountpoint -q "$DATA" || mount "$DATA"
fi
ALLOW_UNMOUNTED=0
if ! mountpoint -q "$DATA"; then
  if [[ $BOOT_DISK_OK == 1 ]]; then
    ALLOW_UNMOUNTED=1
    note "Data stays on the boot disk (--boot-disk-ok). Keep backups going off the VM."
  else
    die "$DATA is not a mounted volume. Attach a block volume and pass --data-device, or --boot-disk-ok for a trial."
  fi
fi
note "$(df -h "$DATA" | tail -1)"

say "4/9 Python $PY_VERSION (bundled SQLite) in $PREFIX/python"
if [[ ! -x $PYBIN ]]; then
  file="cpython-${PY_VERSION}+${PBS_RELEASE}-${ARCH}-unknown-linux-gnu-install_only.tar.gz"
  tmp=$(mktemp -d)
  curl -fsSL --retry 3 -o "$tmp/py.tgz" \
    "https://github.com/astral-sh/python-build-standalone/releases/download/${PBS_RELEASE}/${file//+/%2B}"
  echo "${PBS_SHA256[$ARCH]}  $tmp/py.tgz" | sha256sum -c --quiet - || die "the Python download failed its checksum"
  rm -rf "$PREFIX/python/cpython-$PY_VERSION"
  mkdir -p "$PREFIX/python/cpython-$PY_VERSION"
  tar -xzf "$tmp/py.tgz" -C "$PREFIX/python/cpython-$PY_VERSION" --strip-components=1
  rm -rf "$tmp"
fi
note "$("$PYBIN" -c 'import sqlite3, sys; print("Python", sys.version.split()[0], "with SQLite", sqlite3.sqlite_version)')"

say "5/9 Release ${SHA:0:12} (hash-checked dependencies)"
rel=$(build_release "$SHA") || die "could not build the release (see the messages above)"
have=$(db_schema)
want=$(release_schema "$rel")
if [[ -n $have && $have != "$want" ]]; then
  die "the database is on schema $have and this version needs $want: use 'sudo reachdesk-admin upgrade' for upgrades"
fi
if [[ $(readlink -f "$PREFIX/current" 2>/dev/null || true) != "$rel" ]] && systemctl is-active --quiet reachdesk.target; then
  systemctl stop reachdesk.target      # never let running services load code from two releases
fi
switch_to "$rel"
ln -sfn "$PREFIX/current/deploy/reachdesk-admin" /usr/local/sbin/reachdesk-admin
note "$PREFIX/current -> $rel"

say "6/9 Settings, keys and secrets folders"
mkdir -p "$ETC"
if [[ ! -f $ETC/reachdesk.env ]]; then
  sed -e "s#https://yourname.duckdns.org#https://$DOMAIN#" "$HERE/reachdesk.env.example" > "$ETC/reachdesk.env"
  note "wrote $ETC/reachdesk.env"
else
  current=$(sed -n 's#^REACHDESK_PUBLIC_ORIGIN=##p' "$ETC/reachdesk.env")
  [[ $current == "https://$DOMAIN" ]] || note "Keeping $ETC/reachdesk.env (it says $current; edit it to change the name)."
fi
if [[ $ALLOW_UNMOUNTED == 1 ]] && ! grep -q '^REACHDESK_ALLOW_UNMOUNTED=1' "$ETC/reachdesk.env"; then
  echo "REACHDESK_ALLOW_UNMOUNTED=1" >> "$ETC/reachdesk.env"
fi
fix_perms
if [[ ! -f $ETC/secrets/sender/token.key ]]; then
  # The key that encrypts the Gmail token (if you ever connect Gmail). Only the sender's user can read it.
  head -c 32 /dev/urandom > "$ETC/secrets/sender/token.key"
  chown rd-send:rd-send "$ETC/secrets/sender/token.key"
  chmod 0600 "$ETC/secrets/sender/token.key"
fi
mkdir -p "$STATE"

say "7/9 systemd services, HTTPS gateway and firewall"
install -m 0644 "$PREFIX/current/deploy/systemd/"*.service "$PREFIX/current/deploy/systemd/"*.timer \
  "$PREFIX/current/deploy/systemd/"*.target /etc/systemd/system/
systemctl daemon-reload
if [[ -f /etc/caddy/Caddyfile ]] && ! grep -q 'ReachDesk' /etc/caddy/Caddyfile; then
  cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.before-reachdesk"
fi
sed -e "s#__DOMAIN__#$DOMAIN#g" "$PREFIX/current/deploy/Caddyfile" > /etc/caddy/Caddyfile.new
caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile.new >/dev/null 2>&1 \
  || { caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile.new; die "the Caddy configuration is invalid"; }
mv /etc/caddy/Caddyfile.new /etc/caddy/Caddyfile
if [[ $FIREWALL == 1 ]]; then
  # Oracle's Ubuntu images ship an iptables policy that rejects everything except SSH. Open 80 and 443 just
  # before that reject rule and save it. (The VCN security list must allow them too: see docs/RUNBOOK.md.)
  for port in 80 443; do
    if ! iptables -C INPUT -p tcp --dport "$port" -m conntrack --ctstate NEW -j ACCEPT 2>/dev/null; then
      pos=$(iptables -L INPUT --line-numbers -n | awk '$2=="REJECT" {print $1; exit}')
      if [[ -n $pos ]]; then
        iptables -I INPUT "$pos" -p tcp --dport "$port" -m conntrack --ctstate NEW -j ACCEPT
      else
        iptables -A INPUT -p tcp --dport "$port" -m conntrack --ctstate NEW -j ACCEPT
      fi
    fi
  done
  if command -v netfilter-persistent >/dev/null; then netfilter-persistent save >/dev/null 2>&1 || true; fi
  if command -v ufw >/dev/null && [[ $(ufw status 2>/dev/null) == *"Status: active"* ]]; then
    ufw allow 80/tcp >/dev/null
    ufw allow 443/tcp >/dev/null
  fi
  note "ports 80 and 443 open in the VM firewall"
fi
if ! grep -q '^nameserver 127.0.0.53' /etc/resolv.conf; then
  note "Warning: /etc/resolv.conf does not use systemd-resolved. The services block cloud metadata and host"
  note "addresses (169.254.0.0/16, and 168.63.129.16 on Azure), which can also be the DNS server; lookups may fail."
fi

say "8/9 Duck DNS"
if [[ $DUCKDNS == 1 && $DOMAIN == *.duckdns.org ]]; then
  if [[ ! -s $ETC/secrets/duckdns/token ]]; then
    if [[ -t 0 ]]; then
      read -r -s -p "   Duck DNS token (from duckdns.org, shown at the top after you sign in): " token
      echo
      [[ $token =~ ^[0-9a-f-]{36}$ ]] || die "that does not look like a Duck DNS token"
      printf '%s' "$token" > "$ETC/secrets/duckdns/token"
      chmod 0600 "$ETC/secrets/duckdns/token"
    else
      die "no Duck DNS token yet: run 'sudo reachdesk-admin duckdns-token' and re-run the installer"
    fi
  fi
  echo "DUCKDNS_DOMAIN=${DOMAIN%.duckdns.org}" > "$ETC/duckdns.env"
  systemctl enable --now reachdesk-duckdns.timer >/dev/null
  systemctl start reachdesk-duckdns.service || die "the Duck DNS update failed (journalctl -u reachdesk-duckdns)"
  note "$DOMAIN now points at this VM"
else
  note "skipped (point $DOMAIN at this VM's public address yourself)"
fi

say "9/9 Database and services"
db=$HOME_DIR/db/reachdesk.sqlite3
if [[ ! -f $db ]]; then
  if [[ $NEW == 1 ]]; then
    init_args=(init)
    if [[ $SEED == 1 ]]; then init_args+=(--seed-registry); fi
    rd_root "${init_args[@]}"
    fix_perms
  else
    note "No database on the data volume yet. Either:"
    note "  new install:     sudo /opt/reachdesk/src/deploy/install.sh --new"
    note "  restore backup:  sudo reachdesk-admin restore /path/to/reachdesk-dr-....rdbk   (asks for the recovery key)"
    exit 0
  fi
fi
rd_as rd-web check
systemctl enable reachdesk.target >/dev/null
systemctl restart reachdesk.target
systemctl restart caddy
load_env
wait_web || die "the web service did not answer (journalctl -u reachdesk-web)"
sleep 5
reachdesk-admin smoke || note "Some checks failed: see above (heartbeats can take a minute after a first start)."

echo
echo "ReachDesk is installed: https://$DOMAIN"
if [[ $NEW == 1 ]]; then
  echo "Open that address on your iPhone and choose 'Set up this ReachDesk'. Your one-time code:"
  rd_as rd-web enroll-code
fi
echo "Next: Settings → Backups → create your recovery key, then add the off-VM upload link (docs/RUNBOOK.md)."
