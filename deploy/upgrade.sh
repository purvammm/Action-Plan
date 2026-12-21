#!/usr/bin/env bash
# Upgrade ReachDesk (sudo reachdesk-admin upgrade [REF]). REF defaults to the newest commit of the deployed branch.
# Order: build the new release while the old one keeps serving -> stop -> encrypted pre-upgrade backup -> switch ->
# migrate -> start -> smoke checks. If any step after the switch fails, it switches back, puts the pre-migration
# copy of the database back if a migration ran, and starts the previous version again.
set -euo pipefail
SELF=$(readlink -f "${BASH_SOURCE[0]}")
# shellcheck source=deploy/lib.sh
. "$(dirname "$SELF")/lib.sh"
need_root
REF=${1:-}
load_env

say "1/6 Fetching from $(git -C "$SRC" remote get-url origin)"
git -C "$SRC" fetch --quiet --prune origin
if [[ -z $REF ]]; then
  branch=$(git -C "$SRC" symbolic-ref --short -q HEAD || true)
  REF=origin/${branch:-reachdesk-v2}
fi
NEW=$(git -C "$SRC" rev-parse --verify --quiet "$REF^{commit}") || die "unknown version: $REF"
OLD_REL=$(readlink -f "$PREFIX/current")
PREV_BEFORE=$(cat "$STATE/previous" 2>/dev/null || true)
OLD=$(basename "$OLD_REL")
if [[ $NEW == "$OLD" ]]; then echo "Already running ${NEW:0:12}."; exit 0; fi
git -C "$SRC" log --oneline --no-decorate "$OLD..$NEW" 2>/dev/null | head -20 || true

say "2/6 Building ${NEW:0:12} (the running version keeps serving)"
REL=$(build_release "$NEW") || die "the build failed; nothing was changed"
have=$(db_schema)
want=$(release_schema "$REL")
[[ -z $have || $want -ge $have ]] || die "that version expects schema $want but the database is on $have; use rollback instead"

say "3/6 Stopping services; encrypted pre-upgrade backup"
systemctl stop reachdesk.target
if rd_as rd-backup backup --kind pre-upgrade; then
  note "pre-upgrade archive written"
else
  note "No pre-upgrade archive (no recovery key yet?). The migration copy below still allows a rollback."
fi

copy=""
back_out() {
  say "Upgrade failed: returning to ${OLD:0:12}"
  systemctl stop reachdesk.target || true
  switch_to "$OLD_REL"
  install_units "$OLD_REL" || true
  printf '%s\n' "$PREV_BEFORE" > "$STATE/previous"     # a later rollback must not pick the failed release
  if [[ -n $copy && -f $copy ]]; then restore_copy "$copy"; fi
  fix_perms
  systemctl start reachdesk.target || true
  if wait_web; then rd_root smoke || true; fi
  die "the upgrade to ${NEW:0:12} was rolled back; ${OLD:0:12} is running again"
}

say "4/6 Switching to ${NEW:0:12} and migrating"
switch_to "$REL"
install_units "$REL" || back_out
out=$(rd_as rd-web migrate) || back_out
copy=$(printf '%s\n' "$out" | "$PYBIN" -c 'import json, sys
lines = [ln for ln in sys.stdin.read().splitlines() if ln.startswith("{")]
print(json.loads(lines[-1]).get("pre_migration_copy") or "")') || back_out
printf '%s\n' "$copy" > "$STATE/last-migration-copy"
note "schema $have -> $want${copy:+ (copy before migrating: $copy)}"
fix_perms || back_out

say "5/6 Starting"
systemctl start reachdesk.target || back_out
wait_web || back_out

say "6/6 Smoke checks"
sleep 5
rd_root smoke || back_out

# Keep the three newest releases plus whatever is current or previous.
keep="$(readlink -f "$PREFIX/current") $(cat "$STATE/previous" 2>/dev/null || true)"
mapfile -t all < <(ls -1dt "$PREFIX"/releases/*/ 2>/dev/null | sed 's#/$##')
for r in "${all[@]:3}"; do
  [[ " $keep " == *" $r "* ]] || rm -rf "$r"
done
echo
echo "Upgraded to ${NEW:0:12}. Undo with: sudo reachdesk-admin rollback"
