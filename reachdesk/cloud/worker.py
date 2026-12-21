"""The people-discovery worker service. It holds the discovery (seal) key and nothing else.

Loop: heartbeat → claim the queued run that waited longest for a turn (lease + fencing counter) → run one slice →
release it → repeat. Searches take turns, so one large search cannot starve another. A crash at any point is safe:
discovery work can be repeated, the lease expires, and the timer's reconcile step returns the run to the queue.
SIGTERM finishes the tasks already fetching, saves progress and exits.
"""
from __future__ import annotations

import os
import random
import threading
from datetime import timedelta
from pathlib import Path

from .. import services
from ..connectors import keys_present_names
from ..db import Database
from ..people.search import Lease, LostLease, PeopleSearch
from ..util import clock
from ..util.logs import log
from . import RUN_LEASE_SECONDS, SLICE_SECONDS, SLICE_TASKS, health
from .schedules import is_fixture_home


def make_fetcher(db: Database, home: Path):
    """The real network fetcher, or the fictional fixture web for fixture and demo folders. A real data folder can
    never be pointed at fixtures, and a fixture folder never reaches the network."""
    from ..demo import demo_fetcher, is_demo_home

    if os.environ.get("REACHDESK_FIXTURE_WEB") == "1":
        if not is_fixture_home(db):
            raise SystemExit("REACHDESK_FIXTURE_WEB=1 is only allowed in a fixture data folder")
        from .fixtures import fixture_fetcher

        slow = {}
        for item in filter(None, (os.environ.get("REACHDESK_FIXTURE_SLOW") or "").split(",")):
            url, _, secs = item.rpartition("=")
            slow[url] = float(secs)
        return fixture_fetcher(home, slow=slow), True
    if is_demo_home(home):
        return demo_fetcher(), True
    return None, False


class DiscoveryWorker:
    def __init__(self, db: Database, keys, home: Path, *, fetcher=None, allow_reserved: bool | None = None,
                 max_workers: int | None = None, instance: str | None = None, slice_tasks: int = SLICE_TASKS,
                 slice_seconds: float = SLICE_SECONDS):
        self.db, self.keys, self.home = db, keys, Path(home)
        if fetcher is None:
            fetcher, auto_allow = make_fetcher(db, home)
            allow_reserved = auto_allow if allow_reserved is None else allow_reserved
        self.search = PeopleSearch(db, keys, fetcher, allow_reserved=bool(allow_reserved), max_workers=max_workers,
                                   sleep=None)
        self.instance = instance or f"{health.instance_id('discovery')}-{random.randrange(16 ** 4):04x}"
        self.slice_tasks, self.slice_seconds = slice_tasks, slice_seconds
        self.current_run: str | None = None
        self.stop = threading.Event()

    # ------------------------------------------------------------------------------------------ leases
    def claim(self) -> tuple[str, Lease] | None:
        now = clock.now()
        with self.db.tx() as c:
            row = c.execute(
                "SELECT id, fencing FROM runs WHERE kind='people' AND ((status IN ('queued','running','waiting') AND "
                "pause_requested=0) OR cancel_requested=1) AND status NOT IN ('finished','cancelled','failed') AND "
                "(next_eligible_at IS NULL OR next_eligible_at <= ? OR cancel_requested=1) AND "
                "(lease_owner IS NULL OR lease_expires_at IS NULL OR lease_expires_at < ?) "
                "ORDER BY COALESCE(last_slice_at, '') ASC, queued_at ASC LIMIT 1",
                (clock.iso(now), clock.iso(now))).fetchone()
            if not row:
                return None
            fencing = int(row["fencing"] or 0) + 1
            cur = c.execute("UPDATE runs SET lease_owner=?, lease_expires_at=?, fencing=?, heartbeat_at=?, status='running', "
                            "attempts=attempts+1, pid=?, next_eligible_at=NULL WHERE id=? AND fencing=? AND (lease_owner IS NULL "
                            "OR lease_expires_at IS NULL OR lease_expires_at < ?)",
                            (self.instance, clock.iso(now + timedelta(seconds=RUN_LEASE_SECONDS)), fencing, clock.iso(now),
                             os.getpid(), row["id"], row["fencing"], clock.iso(now)))
            if cur.rowcount != 1:
                return None
            # Tasks still marked 'running' belonged to the previous owner, whose lease is gone: they run again.
            c.execute("UPDATE search_tasks SET state='queued', claimed_by=NULL WHERE run_id=? AND state='running'", (row["id"],))
        return row["id"], Lease(self.instance, fencing)

    def _release(self, run_id: str, lease: Lease, status: str) -> None:
        self.db.execute("UPDATE runs SET status=?, lease_owner=NULL, lease_expires_at=NULL, last_slice_at=?, attempts=0 "
                        "WHERE id=? AND lease_owner=? AND fencing=?",
                        (status, clock.now_iso(), run_id, lease.owner, lease.fencing))

    # ------------------------------------------------------------------------------------------ work
    def step(self) -> bool:
        """Run one slice of one search. Returns True if there was work."""
        claimed = self.claim()
        if not claimed:
            return False
        rid, lease = claimed
        self.current_run = rid
        try:
            r = self.search.run_slice(rid, max_tasks=self.slice_tasks, max_seconds=self.slice_seconds, lease=lease)
            if r in ("finished", "cancelled"):
                out = self.search._finish(rid, r, lease=lease)
                if r == "finished":
                    p = self.search.params(rid)
                    services.refresh_relevance(self.db, p.get("roles"), p.get("contact_types"), p.get("views"),
                                               p.get("countries"))
                log.info("people search %s %s: %s new, %s seen again (%s)", rid, r, out.get("new_people"),
                         out.get("refreshed_people"), out.get("outcome"))
            elif r == "paused":
                self._release(rid, lease, "paused")
            elif r == "waiting":
                self._release(rid, lease, "waiting")
            else:   # "more": budget spent, let other searches have a turn
                self._release(rid, lease, "queued")
        except LostLease as exc:
            log.warning("%s", exc)
        except Exception as exc:  # noqa: BLE001 - a bug on one run must not stop the worker or other searches
            log.error("people search %s slice failed: %s", rid, exc)
            # Try again in five minutes; the reconcile step fails the run after repeated interruptions.
            self.db.execute("UPDATE runs SET status='queued', lease_owner=NULL, lease_expires_at=NULL, next_eligible_at=? "
                            "WHERE id=? AND lease_owner=?", (clock.iso(clock.now() + timedelta(minutes=5)), rid, lease.owner))
        finally:
            self.current_run = None
        return True

    def job_search_step(self) -> bool:
        """Optional job search (off by default): queued vacancy runs and pasted page tasks, only when it is on."""
        if not (self.db.get_setting("job_search") or {}).get("enabled"):
            return False
        from ..discovery.runner import DiscoveryRunner

        runner = DiscoveryRunner(self.db, self.keys, self.search.fetcher, allow_reserved=self.search.allow_reserved)
        run = self.db.one("SELECT id FROM runs WHERE kind='refresh' AND status='queued' AND pause_requested=0 "
                          "ORDER BY started_at LIMIT 1")
        if run:
            n = self.db.execute("UPDATE runs SET status='running' WHERE id=? AND status='queued'", (run["id"],))
            if n == 1:
                runner.run(run["id"])
                return True
        if self.db.scalar("SELECT COUNT(*) FROM fetch_tasks WHERE state='queued'"):
            runner.process_fetch_tasks(limit=10)
            return True
        return False

    def loop(self, idle_seconds: float = 5.0) -> None:
        log.info("discovery worker %s started", self.instance)
        while not self.stop.is_set():
            paused = (self.db.get_control("pause_discovery") or {}).get("value") == "1"
            health.beat(self.db, "discovery", self.instance, {"run": self.current_run, "paused": paused,
                                                              "keys": keys_present_names()})
            worked = False
            if not paused:
                worked = self.step() or self.job_search_step()
            if not worked:
                self.stop.wait(idle_seconds)
        log.info("discovery worker %s stopped", self.instance)

    def request_stop(self) -> None:
        self.search.stop_requested = True
        self.stop.set()
