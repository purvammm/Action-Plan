# Shared by install.sh, upgrade.sh, rollback.sh and reachdesk-admin. Paths here must match reachdesk.env.example
# and the systemd units.
# shellcheck shell=bash
shopt -s inherit_errexit   # a failing step inside $(...) stops the script too

PREFIX=/opt/reachdesk                 # code: src/ (git checkout), releases/<commit>/, current -> releases/<commit>
SRC=$PREFIX/src
ETC=/etc/reachdesk                    # settings, signing keys and secrets (boot disk)
DATA=/var/lib/reachdesk               # the data volume's mount point
HOME_DIR=$DATA/home                   # REACHDESK_HOME
BACKUPS=/var/backups/reachdesk        # encrypted archives, on the boot disk (a different disk from the database)
STATE=$PREFIX/state                   # which release is current, what the last upgrade did
GROUP=reachdesk
SERVICE_USERS=(rd-web rd-disc rd-send rd-tick rd-backup)
PY_VERSION=3.12.16
PBS_RELEASE=20261201                  # python-build-standalone release that bundles SQLite 3.54.1
declare -A PBS_SHA256=(
  [aarch64]=e1ce94941e27f99e4cdbabdfe5e82d05a35b76afbae977b8531d4afcd35b2566
  [x86_64]=ed82eead6b80ced86c75b6c7ecaa204e2dc4cb5b780eea0475f68414595afe55
)
PYBIN=$PREFIX/python/cpython-$PY_VERSION/bin/python3

say() { printf '\n\033[1m== %s\033[0m\n' "$*"; }
note() { printf '   %s\n' "$*"; }
die() { printf '\n\033[31mStopped: %s\033[0m\n' "$*" >&2; exit 1; }
need_root() { [[ $EUID -eq 0 ]] || die "run this with sudo"; }

# mkd MODE OWNER:GROUP DIR...: create if missing, then always set owner and mode.
mkd() {
  local mode=$1 owner=$2
  shift 2
  mkdir -p "$@"
  chown "$owner" "$@"
  chmod "$mode" "$@"
}

# Ownership and modes for every ReachDesk path. Safe to run at any time, also while services run.
fix_perms() {
  mkd 0750 "root:$GROUP" "$ETC" "$ETC/keys" "$ETC/secrets"
  mkd 2750 "root:$GROUP" "$ETC/keys/public"
  mkd 0700 rd-disc:rd-disc "$ETC/keys/discovery"
  mkd 0700 rd-web:rd-web "$ETC/keys/approval"
  mkd 0700 rd-send:rd-send "$ETC/secrets/sender"
  mkd 0700 rd-backup:rd-backup "$ETC/secrets/backup"
  mkd 0700 root:root "$ETC/secrets/duckdns"
  find "$ETC/keys/public" -mindepth 1 -type f -exec chown "root:$GROUP" {} + -exec chmod 0640 {} +
  find "$ETC/keys/discovery" -mindepth 1 -exec chown rd-disc:rd-disc {} + -exec chmod go-rwx {} +
  find "$ETC/keys/approval" -mindepth 1 -exec chown rd-web:rd-web {} + -exec chmod go-rwx {} +
  find "$ETC/secrets/sender" -mindepth 1 -exec chown rd-send:rd-send {} + -exec chmod 0600 {} +
  find "$ETC/secrets/backup" -mindepth 1 -exec chown rd-backup:rd-backup {} + -exec chmod 0600 {} +
  find "$ETC/secrets/duckdns" -mindepth 1 -exec chown root:root {} + -exec chmod 0600 {} +
  if [[ -f $ETC/secrets/discovery.env ]]; then chown root:root "$ETC/secrets/discovery.env"; chmod 0600 "$ETC/secrets/discovery.env"; fi
  if [[ -f $ETC/reachdesk.env ]]; then chown "root:$GROUP" "$ETC/reachdesk.env"; chmod 0640 "$ETC/reachdesk.env"; fi
  chown "root:$GROUP" "$DATA"
  chmod 0750 "$DATA"
  mkd 2770 "root:$GROUP" "$HOME_DIR"
  local d
  for d in db frozen resumes backups exports run logs keys; do mkd 2770 "root:$GROUP" "$HOME_DIR/$d"; done
  mkd 0700 rd-send:rd-send "$DATA/sender"
  mkd 2750 "rd-backup:$GROUP" "$BACKUPS"
  if [[ -f $DATA/.reachdesk-volume ]]; then chown "root:$GROUP" "$DATA/.reachdesk-volume"; chmod 0640 "$DATA/.reachdesk-volume"; fi
  # Files that console commands run as root (init, restore) or other services created.
  find "$HOME_DIR" -xdev ! -group "$GROUP" -exec chgrp -h "$GROUP" {} +
  find "$HOME_DIR" -xdev -type d -exec chmod 2770 {} +
  find "$HOME_DIR" -xdev -type f ! -path "$HOME_DIR/frozen/*" -exec chmod ug+rw,o-rwx {} +
  find "$HOME_DIR/frozen" -xdev -type f -exec chmod 0440 {} +
  find "$BACKUPS" -mindepth 1 -type f -exec chown "rd-backup:$GROUP" {} + -exec chmod 0640 {} +
}

# Load /etc/reachdesk/reachdesk.env into this shell (exported), as systemd does for the services.
load_env() {
  [[ -f $ETC/reachdesk.env ]] || die "$ETC/reachdesk.env is missing (run deploy/install.sh first)"
  set -a
  # shellcheck disable=SC1091
  . "$ETC/reachdesk.env"
  set +a
}

# as_user USER CMD...: run a command as a service user with the services' group and umask.
as_user() {
  local user=$1
  shift
  (cd / && HOME=/nonexistent PYTHONPATH=$PREFIX/current exec setpriv --reuid="$user" --regid="$GROUP" --init-groups \
     --no-new-privs -- /bin/sh -c 'umask 0007; exec "$@"' sh "$@")
}

# rd [USER] ARGS...: `reachdesk cloud ARGS` with the current release, as USER (default rd-web).
rd_as() {
  local user=$1
  shift
  load_env
  as_user "$user" "$PREFIX/current/.venv/bin/python" -m reachdesk cloud "$@"
}

rd_root() {
  load_env
  (cd / && umask 0007 && PYTHONPATH=$PREFIX/current exec "$PREFIX/current/.venv/bin/python" -m reachdesk cloud "$@")
}

release_schema() {  # the schema version a release's code expects
  PYTHONPATH=$1 "$1/.venv/bin/python" -c 'from reachdesk.db import SCHEMA_VERSION; print(SCHEMA_VERSION)'
}

db_schema() {       # the schema version of the database on the data volume (empty if none)
  local db=$HOME_DIR/db/reachdesk.sqlite3
  [[ -f $db ]] || return 0
  "$PYBIN" - "$db" <<'PY'
import sqlite3, sys
con = sqlite3.connect(f"file:{sys.argv[1]}?mode=ro", uri=True)
row = con.execute("SELECT value FROM meta WHERE key='schema_version'").fetchone()
print(row[0] if row else 0)
PY
}

# build_release COMMIT: export that commit from $SRC into releases/<commit> with its own virtualenv.
# Prints the release directory. An unfinished build (no .complete marker) is removed and rebuilt.
build_release() {
  local sha=$1 rel=$PREFIX/releases/$1
  if [[ -f $rel/.complete ]]; then echo "$rel"; return 0; fi
  rm -rf "$rel"
  mkdir -p "$rel"
  git -C "$SRC" archive --format=tar "$sha" | tar -x -C "$rel" || return 1
  if [[ ! -f $rel/requirements-cloud.lock ]]; then echo "commit $sha has no requirements-cloud.lock" >&2; return 1; fi
  "$PYBIN" -m venv "$rel/.venv" >&2 || return 1
  "$rel/.venv/bin/python" -m pip install --quiet --no-cache-dir --disable-pip-version-check --no-input --no-deps \
    --require-hashes --only-binary=:all: -r "$rel/requirements-cloud.lock" >&2 || return 1
  "$rel/.venv/bin/python" -m compileall -q "$rel/reachdesk" >&2 || return 1
  echo "$sha" > "$rel/.complete"
  echo "$rel"
}

# install_units RELEASE_DIR: that release's systemd units (services, timers, target), then reload systemd.
# Duck DNS units are installed too; their timer is only enabled by install.sh.
install_units() {
  local rel=$1
  install -m 0644 "$rel/deploy/systemd/"*.service "$rel/deploy/systemd/"*.timer "$rel/deploy/systemd/"*.target \
    /etc/systemd/system/
  systemctl daemon-reload
}

# switch_to RELEASE_DIR: point /opt/reachdesk/current at it in one rename (no moment without a `current`).
switch_to() {
  local rel=$1
  mkdir -p "$STATE"
  if [[ -L $PREFIX/current ]]; then readlink -f "$PREFIX/current" > "$STATE/previous"; fi
  ln -sfn "$rel" "$PREFIX/current.new"
  mv -T "$PREFIX/current.new" "$PREFIX/current"
  basename "$rel" > "$STATE/current"
}

# restore_copy FILE: put a pre-migration copy back as the live database (services must be stopped). The current
# database and its WAL are kept next to it as db/rolled-back-<time>.sqlite3, never deleted.
restore_copy() {
  local copy=$1 db=$HOME_DIR/db/reachdesk.sqlite3 aside s
  aside=$HOME_DIR/db/rolled-back-$(date -u +%Y%m%dT%H%M%SZ).sqlite3
  [[ -f $copy ]] || die "migration copy $copy is missing"
  mv "$db" "$aside"
  for s in -wal -shm; do
    if [[ -f $db$s ]]; then mv "$db$s" "$aside$s"; fi
  done
  cp "$copy" "$db"
  note "database returned to $copy (the newer one is kept as $aside)"
}

wait_web() {        # wait up to 60 s for /healthz through the loopback port
  local bind=${REACHDESK_WEB_BIND:-127.0.0.1:8770} host=${REACHDESK_PUBLIC_ORIGIN#https://} i
  for i in $(seq 1 60); do
    if curl -fsS -o /dev/null -H "Host: $host" "http://$bind/healthz"; then return 0; fi
    sleep 1
  done
  return 1
}
