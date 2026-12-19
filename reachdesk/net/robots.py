"""robots.txt checks for HTML pages (documented JSON APIs are governed by their own published terms)."""
from __future__ import annotations

import urllib.robotparser
from datetime import timedelta
from urllib.parse import urlsplit

from .. import config
from ..util import clock
from .fetch import FetchError, SafeFetcher

ROBOTS_TTL = timedelta(hours=24)


class RobotsChecker:
    def __init__(self, db, fetcher: SafeFetcher, agent: str = "ReachDesk"):
        self.db = db
        self.fetcher = fetcher
        self.agent = agent

    def _load(self, scheme: str, host: str) -> tuple[int, str]:
        row = self.db.one("SELECT body, status, fetched_at FROM robots_cache WHERE host=?", (host,))
        if row:
            fetched = clock.parse_iso(row["fetched_at"])
            if fetched and clock.now() - fetched < ROBOTS_TTL:
                return int(row["status"]), row["body"] or ""
        status, body = 0, ""
        try:
            resp = self.fetcher.get(f"{scheme}://{host}/robots.txt", max_bytes=500_000, accept="text/plain")
            status, body = resp.status, resp.text()
        except FetchError as exc:
            status = exc.status or 599
        self.db.execute(
            "INSERT INTO robots_cache(host, body, status, fetched_at) VALUES(?,?,?,?) "
            "ON CONFLICT(host) DO UPDATE SET body=excluded.body, status=excluded.status, fetched_at=excluded.fetched_at",
            (host, body, status, clock.now_iso()),
        )
        return status, body

    def allowed(self, url: str) -> tuple[bool, str]:
        parts = urlsplit(url)
        host = (parts.hostname or "").lower()
        status, body = self._load(parts.scheme or "https", host)
        if 400 <= status < 500:
            return True, f"robots.txt HTTP {status}: no restrictions published"
        if status == 0 or status >= 500:
            return False, f"robots.txt unavailable (HTTP {status}); treated as disallowed for now"
        rp = urllib.robotparser.RobotFileParser()
        rp.parse(body.splitlines())
        ok = rp.can_fetch(self.agent, url) and rp.can_fetch(config.USER_AGENT, url)
        return ok, "allowed by robots.txt" if ok else "disallowed by robots.txt"
