"""Deterministic fictional web for cloud tests and the closed-browser proof run. Every domain is under the reserved
`.example` TLD and every person is invented. Nothing here can reach the network.

Lotus Ledger (lotusledger.example), Ahmedabad, India. It says it is not hiring.
  stage 1  five distinct people; Kabir Nair is listed twice (team page without an address, blog author page with
           it), which must merge into one record. Sara Thomas and Neel Joshi have no published address.
  stage 2  Ira Banerjee joins the team page: one new person.
The stage is read from <home>/fixture/stage on every request: it stands for the outside world changing between
two scheduled runs, not for anything the app does.
"""
from __future__ import annotations

from pathlib import Path
from urllib.parse import urlsplit

from ..demo_people import _card, _page

LOTUS = ("Lotus Ledger", "lotusledger.example", "IN")

TEAM_V1 = [
    ("Aarav Mehta", "Engineering Manager, Java Platform", "aarav.mehta@lotusledger.example", "Ahmedabad, India"),
    ("Diya Kapoor", "Technical Recruiter", "diya.kapoor@lotusledger.example", "Ahmedabad, India"),
    ("Kabir Nair", "QA Lead", None, "Ahmedabad, India"),
    ("Sara Thomas", "HR Business Partner", None, "Ahmedabad, India"),
    ("Neel Joshi", "Senior Java Developer", None, "Gandhinagar, India"),
]
TEAM_V2_EXTRA = [("Ira Banerjee", "Head of Data", "ira.banerjee@lotusledger.example", "Ahmedabad, India")]


def stage_file(home: Path) -> Path:
    return Path(home) / "fixture" / "stage"


def set_stage(home: Path, stage: int) -> None:
    f = stage_file(home)
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(str(int(stage)), encoding="utf-8")


def _stage(home: Path | None) -> int:
    if home is None:
        return 1
    try:
        return int(stage_file(home).read_text(encoding="utf-8").strip() or 1)
    except (OSError, ValueError):
        return 1


def sites(stage: int) -> dict[str, bytes]:
    team = TEAM_V1 + (TEAM_V2_EXTRA if stage >= 2 else [])
    return {
        "https://lotusledger.example/": _page("Lotus Ledger", "<h1>Lotus Ledger</h1><p>Ledger software from Ahmedabad.</p>"
                                              "<a href='/blog/authors/kabir-nair'>Kabir Nair on testing</a>"),
        "https://lotusledger.example/team": _page("Team – Lotus Ledger", "<h1>Our team</h1>" +
                                                  "".join(_card(*p) for p in team)),
        "https://lotusledger.example/careers": _page("Careers – Lotus Ledger",
                                                     "<p>We are not hiring right now.</p><p>Interested candidates can "
                                                     "email talent@lotusledger.example about future openings.</p>"
                                                     "<p>Offices: Ahmedabad, India</p>"),
        "https://lotusledger.example/blog/authors/kabir-nair": _page("Kabir Nair – Lotus Ledger blog",
                                                                     "<p>By Kabir Nair, QA Lead</p><p>Kabir writes about "
                                                                     "testing. Reach him at kabir.nair@lotusledger.example."
                                                                     "</p>"),
        "https://lotusledger.example/about": _page("About – Lotus Ledger", "<p>Founded in 2021.</p>"),
        "https://lotusledger.example/contact": _page("Contact – Lotus Ledger", "<p>Press: press@lotusledger.example</p>"),
    }


def transport(home: Path | None = None, base=None, calls: list | None = None, slow: dict | None = None):
    """SafeFetcher transport: the Lotus Ledger site at the current stage, then `base` (the demo people web) for the
    rest. `slow` maps a URL to seconds to sleep before answering (used to interrupt a worker mid-page)."""
    import time

    def t(method: str, url: str, headers: dict):
        parts = urlsplit(url)
        if parts.hostname == LOTUS[1]:
            if calls is not None:
                calls.append(url)
            if slow and url in slow:
                time.sleep(slow[url])
            if parts.path == "/robots.txt":
                return 200, {"content-type": "text/plain"}, b"User-agent: *\nAllow: /\n"
            page = sites(_stage(home))
            key = f"https://{parts.hostname}{parts.path}"
            body = page.get(key) or page.get(key.rstrip("/"))
            if body is not None:
                return 200, {"content-type": "text/html; charset=utf-8"}, body
            return 404, {"content-type": "text/plain"}, b"not found"
        if base is not None:
            return base(method, url, headers)
        return 404, {"content-type": "text/plain"}, b"not found"

    return t


def fixture_fetcher(home: Path, calls: list | None = None, slow: dict | None = None):
    from ..demo_data import fixture_transport
    from ..demo_people import people_transport
    from ..net.fetch import HostPacer, SafeFetcher

    return SafeFetcher(transport=transport(home, people_transport(fixture_transport(), None, calls), calls, slow),
                       pacer=HostPacer(0))


def register(db) -> str:
    """Put Lotus Ledger and the demo India companies in the registry, as a user's own company list would."""
    from ..demo_people import register_people_fixtures
    from ..discovery import store

    register_people_fixtures(db)
    with db.tx() as c:
        eid = store.find_or_create_employer(c, name=LOTUS[0], domain=LOTUS[1], hq_country=LOTUS[2], origin="user")
        c.execute("UPDATE employers SET domain_status='verified', domain_evidence='fixture' WHERE id=?", (eid,))
    return eid


def mark_fixture_home(db) -> None:
    db.execute("INSERT INTO meta(key, value) VALUES('fixture_home', '1') ON CONFLICT(key) DO UPDATE SET value='1'")
