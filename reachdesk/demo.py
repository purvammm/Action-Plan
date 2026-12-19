"""Isolated demo: fictional employers under reserved .example domains, the fake transport and a controlled clock.
It refuses to run in your real data folder and can never send real mail."""
from __future__ import annotations

import os
from datetime import datetime, timezone
from pathlib import Path

from . import config


def run_demo(home: Path) -> dict:
    home = Path(home).resolve()
    if home == config.default_home():
        raise SystemExit("The demo needs its own folder; it will not touch your real ReachDesk data.")
    os.environ["REACHDESK_TEST_MODE"] = "1"   # disables Gmail and OAuth in this process
    from .util import clock

    fc = clock.FixedClock(datetime(2026, 12, 21, 5, 0, tzinfo=timezone.utc))
    clock.set_clock(fc)
    from . import batches, services
    from .db import open_db
    from .demo_data import fixture_transport, register_fixture_sources
    from .discovery.runner import DiscoveryRunner
    from .net.fetch import HostPacer, SafeFetcher
    from .security.keys import KeyStore, set_process_role
    from .sender.transports import FakeTransport
    from .sender.worker import SenderWorker

    set_process_role("test")
    paths = config.get_paths(home)
    db = open_db(paths)
    keys = KeyStore(paths.keys, use_keyring=False)
    keys.ensure_keys()
    services.bootstrap(db, seed_registry=False)
    db.set_setting("user_name", "Purvam Prajapati (DEMO DATA)")
    register_fixture_sources(db)
    runner = DiscoveryRunner(db, keys, SafeFetcher(transport=fixture_transport(), pacer=HostPacer(0)), allow_reserved=True)
    rid = runner.create_run("refresh", {"force": True})
    totals = runner.run(rid)
    made = services.prepare_review_drafts(db)
    queue = services.review_queue(db)
    ids = [d["id"] for d in queue["queue"]][:10]
    view = batches.freeze(db, keys, paths, ids, "simulation")
    approval = batches.approve(db, keys, view["batch"]["id"], view["batch"]["freeze_digest"], view["batch"]["item_count"])
    worker = SenderWorker(db, keys, sim_transport=FakeTransport(db))
    dispatched = []
    for _ in range(0, 60 * 24 * 3, 5):
        fc.advance(minutes=5)
        for r in worker.tick():
            if r.get("status") == "accepted":
                dispatched.append(r["item_id"])
    worker.release()
    first = view["items"][0]
    services.record_outcome(db, first["contact_id"], "replied", "Demo: the recruiter replied asking for a CV")
    return {
        "demo_home": str(home),
        "discovery": totals,
        "drafts_prepared": made,
        "batch": {"id": view["batch"]["id"], "items": view["batch"]["item_count"],
                  "excluded": len(view["batch"]["exclusions"]), "approvals": approval["approvals_created"]},
        "simulated_sends": len(dispatched),
        "sim_outbox": db.scalar("SELECT COUNT(*) FROM sim_outbox"),
        "example_email": {"to": first["to_addr"], "subject": first["subject"], "body": first["body"]},
        "open_ui": f"python -m reachdesk --home \"{home}\" serve --no-sender",
        "note": "Fictional data only. The fake transport records a hash of each message; nothing left this computer.",
    }
