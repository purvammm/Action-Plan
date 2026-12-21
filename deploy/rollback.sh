#!/usr/bin/env bash
# Go back to the release that ran before the last upgrade (sudo reachdesk-admin rollback).
# If that release needs an older database schema, the pre-migration copy is put back, and anything changed since the
# upgrade is set aside (kept, not deleted) as db/rolled-back-<time>.sqlite3. You are asked before that happens.
set -euo pipefail
SELF=$(readlink -f "${BASH_SOURCE[0]}")
# shellcheck source=deploy/lib.sh
. "$(dirname "$SELF")/lib.sh"
need_root
load_env
prev=$(cat "$STATE/previous" 2>/dev/null || true)
cur=$(readlink -f "$PREFIX/current")
[[ -n $prev && -f $prev/.complete ]] || die "no previous release is recorded"
[[ $prev != "$cur" ]] || die "the previous release is the one running now"
have=$(db_schema)
want=$(release_schema "$prev")
say "Rolling back from $(basename "$cur" | cut -c1-12) to $(basename "$prev" | cut -c1-12)"
copy=""
if [[ -n $have && $want != "$have" ]]; then
  copy=$(cat "$STATE/last-migration-copy" 2>/dev/null || true)
  [[ -n $copy && -f $copy ]] || die "the previous release needs schema $want (the database is on $have) and no migration copy is recorded; restore a backup instead"
  echo "The previous release needs the database as it was before the upgrade:"
  echo "  $copy"
  echo "Changes made since then are set aside (not deleted)."
  read -r -p "Type ROLLBACK to continue: " answer
  [[ $answer == ROLLBACK ]] || die "cancelled; nothing changed"
fi
systemctl stop reachdesk.target
if [[ -n $copy ]]; then restore_copy "$copy"; fi
switch_to "$prev"
install_units "$prev"
fix_perms
systemctl start reachdesk.target
wait_web || die "the web service did not answer (sudo reachdesk-admin logs web)"
rd_root smoke || true
echo "Now running $(basename "$prev" | cut -c1-12)."
