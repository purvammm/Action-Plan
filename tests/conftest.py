"""Test harness: fictional data under reserved .example domains, a controlled clock, a fake transport.
A real outbound email is impossible here: REACHDESK_TEST_MODE=1 disables the Gmail transport and OAuth."""
from __future__ import annotations

import os
import sys
from datetime import datetime, timezone
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ["REACHDESK_TEST_MODE"] = "1"

from reachdesk import batches, config, services  # noqa: E402
from reachdesk.db import open_db  # noqa: E402
from reachdesk.demo_data import fixture_transport, register_fixture_sources  # noqa: E402
from reachdesk.discovery.runner import DiscoveryRunner  # noqa: E402
from reachdesk.net.fetch import HostPacer, SafeFetcher  # noqa: E402
from reachdesk.security.keys import KeyStore, set_process_role  # noqa: E402
from reachdesk.sender.transports import FakeTransport  # noqa: E402
from reachdesk.sender.worker import SenderWorker  # noqa: E402
from reachdesk.util import clock  # noqa: E402

START = datetime(2026, 12, 21, 5, 0, tzinfo=timezone.utc)  # Monday 10:30 IST


class Env:
    def __init__(self, home: Path):
        set_process_role("test")
        self.clock = clock.FixedClock(START)
        clock.set_clock(self.clock)
        self.paths = config.get_paths(home)
        self.db = open_db(self.paths)
        self.keys = KeyStore(self.paths.keys, use_keyring=False)
        self.keys.ensure_keys()
        services.bootstrap(self.db, seed_registry=False)
        self.overrides: dict = {}
        self.people_overrides: dict = {}
        self.fetcher = SafeFetcher(transport=fixture_transport(self.overrides), pacer=HostPacer(0))
        self.runner = DiscoveryRunner(self.db, self.keys, self.fetcher, allow_reserved=True)

    def discover(self, force=True) -> dict:
        register_fixture_sources(self.db)
        rid = self.runner.create_run("refresh", {"force": force})
        return self.runner.run(rid)

    # -- people-first (v2) -----------------------------------------------------------------------
    def people_search(self, params: dict | None = None, *, http=None, fetch_calls: list | None = None,
                      register: bool = True, run: bool = True):
        """Run Find people against the fictional people web (and the job fixtures for anything else)."""
        from reachdesk.demo_people import people_transport, register_people_fixtures
        from reachdesk.people.search import PeopleSearch

        if register:
            register_people_fixtures(self.db)
        fetcher = SafeFetcher(transport=people_transport(fixture_transport(self.overrides), self.people_overrides,
                                                         fetch_calls), pacer=HostPacer(0))
        ps = PeopleSearch(self.db, self.keys, fetcher, http=http, allow_reserved=True, max_workers=2,
                          sleep=lambda s: None)
        base = {"countries": ["IN", "SE", "PT", "SG", "CA", "US"], "views": ["india", "overseas", "remote"]}
        sid, rid = ps.create({**base, **(params or {})})
        out = ps.run(rid) if run else None
        services.refresh_relevance(self.db)
        return ps, rid, out

    def drafts(self) -> list[dict]:
        services.prepare_review_drafts(self.db, max_new=100)
        return self.db.all("SELECT * FROM drafts WHERE state='review' ORDER BY score DESC, id")

    def freeze_approve(self, draft_ids, mode="simulation"):
        v = batches.freeze(self.db, self.keys, self.paths, draft_ids, mode)
        b = v["batch"]
        res = batches.approve(self.db, self.keys, b["id"], b["freeze_digest"], b["item_count"])
        return v, res

    def worker(self, behaviour="accept", worker_id=None) -> SenderWorker:
        return SenderWorker(self.db, self.keys, worker_id=worker_id, sim_transport=FakeTransport(self.db, behaviour))

    def run_sender(self, worker: SenderWorker, minutes: int, step: int = 5) -> list[dict]:
        out = []
        for _ in range(0, minutes, step):
            self.clock.advance(minutes=step)
            for r in worker.tick():
                if r.get("status") not in ("waiting", "skip", "not_leader"):
                    out.append(r)
        return out

    def contact_by_email(self, addr: str) -> dict:
        return self.db.one("SELECT * FROM contacts WHERE email=?", (addr,))


@pytest.fixture
def env(tmp_path) -> Env:
    e = Env(tmp_path / "home")
    yield e
    clock.set_clock(clock.SystemClock())
