"""ReachDesk cloud mode: the same application, run as supervised services on one Linux VM.

Processes (each its own Unix user under systemd, see deploy/systemd):
  web        owner sign-in, the dashboard and the JSON API (holds the approval signing key)
  discovery  people-search worker: claims queued runs with a lease and runs them in slices (holds the seal key)
  sender     dispatches approved items one at a time and owns the Gmail callback and token (public keys only)
  tick       a timer that turns due schedules into queued runs and reconciles expired leases (no keys)
  backup     a timer that writes the encrypted disaster-recovery archive (no keys, no tokens)

Nothing here relaxes the desktop rules: approvals, seals, the gate and the sender's final checks are shared code.
"""
from __future__ import annotations

import os

# A worker must renew its lease on a run within this many seconds or another worker may take the run over
# (the timer then returns the run to the queue). Lower only for crash tests.
RUN_LEASE_SECONDS = int(os.environ.get("REACHDESK_RUN_LEASE_SECONDS") or 300)
# How long one worker spends on one run before giving other queued searches a turn.
SLICE_TASKS = 40
SLICE_SECONDS = 90.0
# A service whose heartbeat is older than this is shown as offline, whatever its last status said.
HEARTBEAT_STALE_SECONDS = 180
