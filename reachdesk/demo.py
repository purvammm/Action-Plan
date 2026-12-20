"""Isolated demo: fictional companies and people under reserved .example domains, the fake transport and a
controlled clock. It refuses to run in your real data folder and can never send real mail.

The demo follows the v2 flow: Find people (no vacancies), decide which work addresses suit an enquiry, draft,
freeze, approve and simulate. Searches you start from the demo UI also use the fictional web.
"""
from __future__ import annotations

import os
from datetime import datetime, timezone
from pathlib import Path

from . import config


def _is_prepared_demo(db_file: Path) -> bool:
    import sqlite3

    try:
        con = sqlite3.connect(str(db_file))
        try:
            row = con.execute("SELECT value FROM meta WHERE key='demo_prepared'").fetchone()
        finally:
            con.close()
    except sqlite3.Error:
        return False
    return bool(row and row[0] == "1")


def is_demo_home(home: Path) -> bool:
    return _is_prepared_demo(Path(home) / "db" / "reachdesk.sqlite3")


def demo_fetcher():
    from .demo_data import fixture_transport
    from .demo_people import people_transport
    from .net.fetch import HostPacer, SafeFetcher

    return SafeFetcher(transport=people_transport(fixture_transport()), pacer=HostPacer(0))


def _force_remove(func, path, _exc_info):
    os.chmod(path, 0o700)   # frozen attachment copies are read-only
    func(path)


def run_demo(home: Path, reset: bool = False) -> dict:
    home = Path(home).resolve()
    if home == config.default_home():
        raise SystemExit("The demo needs its own folder; it will not touch your real ReachDesk data.")
    open_ui = f"python -m reachdesk --home \"{home}\" serve --no-sender"
    db_file = home / "db" / "reachdesk.sqlite3"
    if db_file.exists():
        prepared = _is_prepared_demo(db_file)
        if not prepared:
            raise SystemExit(f"{home} holds a ReachDesk database that is not a demo; choose another folder.")
        if not reset:
            return {"demo_home": str(home), "open_ui": open_ui,
                    "note": "Demo already prepared; showing it again. Use 'demo --reset' to rebuild it."}
        import shutil
        import sys

        if sys.version_info >= (3, 12):
            shutil.rmtree(home, onexc=lambda func, path, _exc: _force_remove(func, path, None))
        else:
            shutil.rmtree(home, onerror=_force_remove)
    os.environ["REACHDESK_TEST_MODE"] = "1"   # disables Gmail and OAuth in this process
    from .util import clock

    fc = clock.FixedClock(datetime(2026, 12, 21, 5, 0, tzinfo=timezone.utc))
    clock.set_clock(fc)
    from . import batches, services
    from .db import open_db
    from .demo_people import register_people_fixtures
    from .people.search import PeopleSearch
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
    db.execute("INSERT INTO meta(key, value) VALUES('demo_prepared', '1') ON CONFLICT(key) DO UPDATE SET value='1'")
    register_people_fixtures(db)
    ps = PeopleSearch(db, keys, demo_fetcher(), allow_reserved=True, max_workers=2)
    _sid, rid = ps.create({"countries": [], "views": ["india", "overseas", "remote"]})
    totals = ps.run(rid)
    services.refresh_relevance(db)
    # Your decision, per person: these work addresses were published on team pages; the demo approves the purpose
    # for the most relevant manager or recruiter at each company, as you would after reading the evidence.
    approved = []
    for emp in db.all("SELECT id FROM employers WHERE excluded=0"):
        row = db.one("SELECT id FROM contacts WHERE employer_id=? AND route_state='confirmed' AND email_class='published' "
                     "AND status='active' AND contact_type IN ('engineering_manager','recruiter','talent_acquisition',"
                     "'team_lead','head_of_department','cto') ORDER BY relevance DESC LIMIT 1", (emp["id"],))
        if row:
            db.execute("UPDATE contacts SET purpose_approved=1 WHERE id=?", (row["id"],))
            approved.append(row["id"])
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
    services.record_outcome(db, first["contact_id"], "resume_requested", "Demo: they asked for a résumé")
    return {
        "demo_home": str(home),
        "people_search": {k: v for k, v in totals.items() if k != "tasks"},
        "purpose_decisions": len(approved),
        "drafts_prepared": made,
        "jobs_in_database": db.scalar("SELECT COUNT(*) FROM jobs"),
        "batch": {"id": view["batch"]["id"], "items": view["batch"]["item_count"],
                  "excluded": len(view["batch"]["exclusions"]), "approvals": approval["approvals_created"]},
        "simulated_sends": len(dispatched),
        "sim_outbox": db.scalar("SELECT COUNT(*) FROM sim_outbox"),
        "example_email": {"to": first["to_addr"], "subject": first["subject"], "body": first["body"]},
        "open_ui": open_ui,
        "note": "Fictional data only. No vacancies were used. The fake transport records a hash of each message; "
                "nothing left this computer.",
    }
