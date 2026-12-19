"""Adapter interface for documented job feeds and permitted pages."""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from datetime import datetime, timezone

from ...net.fetch import FetchError, SafeFetcher
from ...util.text import sha256_hex


@dataclass
class JobRecord:
    external_id: str
    title: str
    url: str
    description: str = ""
    apply_url: str | None = None
    requisition_id: str | None = None
    team: str | None = None
    department: str | None = None
    locations: list[str] = field(default_factory=list)
    country_codes: list[str] = field(default_factory=list)
    workplace: str | None = None
    employment_type: str | None = None
    posted_at: str | None = None
    updated_at: str | None = None
    deadline: str | None = None
    salary_text: str | None = None
    structured_contacts: list[dict] = field(default_factory=list)
    employer_name: str | None = None
    employer_url: str | None = None
    explicit_remote_scope: str | None = None
    lang: str | None = None
    summary_en: str | None = None
    grouping_key: str | None = None

    def content_hash(self) -> str:
        payload = json.dumps([self.title, self.description, self.locations, self.requisition_id, self.deadline,
                              self.structured_contacts, self.apply_url], ensure_ascii=False, sort_keys=True)
        return sha256_hex(payload)

    def evidence_basis(self) -> str:
        """The exact text the discovery worker parsed for this job (used for sealing)."""
        lines = [self.title, self.description or ""]
        for c in self.structured_contacts:
            lines.append(" | ".join(str(c.get(k) or "") for k in ("name", "title", "email", "description")))
        return "\n".join(lines)


@dataclass
class FeedResult:
    jobs: list[JobRecord]
    complete: bool
    fetched_url: str
    http_status: int
    raw_sha256: str
    elapsed_ms: int = 0
    board_name: str | None = None
    note: str | None = None
    pages: int = 1


class Adapter:
    kind = "base"
    documented_at = ""
    permission_note = ""

    def fetch(self, fetcher: SafeFetcher, locator: str, *, max_bytes: int, params: dict | None = None) -> FeedResult:
        raise NotImplementedError

    @staticmethod
    def get_json(fetcher: SafeFetcher, url: str, max_bytes: int, headers: dict | None = None):
        resp = fetcher.get(url, max_bytes=max_bytes, accept="application/json", headers=headers)
        if resp.status == 404:
            raise FetchError("board not found (HTTP 404)", status=404)
        if resp.status >= 400:
            raise FetchError(f"HTTP {resp.status}", status=resp.status, transient=resp.status >= 500)
        try:
            data = json.loads(resp.body.decode("utf-8", errors="replace"))
        except ValueError:
            raise FetchError("response was not JSON", status=resp.status)
        return data, resp


def ms_to_iso(ms) -> str | None:
    try:
        return datetime.fromtimestamp(int(ms) / 1000, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except (TypeError, ValueError, OverflowError, OSError):
        return None


def norm_iso(value) -> str | None:
    if not value:
        return None
    from ...util.clock import iso, parse_iso

    dt = parse_iso(str(value))
    return iso(dt) if dt else None
