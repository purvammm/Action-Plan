"""Paths and default settings.

Data lives outside the code tree, under REACHDESK_HOME (default ~/.reachdesk). Private research data,
keys, credentials and backups never live inside the shareable code bundle.
"""
from __future__ import annotations

import os
import stat
from dataclasses import dataclass
from pathlib import Path

APP_NAME = "ReachDesk"
PACKAGE_DIR = Path(__file__).resolve().parent
MIGRATIONS_DIR = PACKAGE_DIR / "migrations"
WEB_DIR = PACKAGE_DIR / "web"
DATA_DIR = PACKAGE_DIR / "data"

GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send"
IDENTITY_SCOPES = ["openid", "https://www.googleapis.com/auth/userinfo.email"]
ALL_OAUTH_SCOPES = [GMAIL_SEND_SCOPE, *IDENTITY_SCOPES]

USER_AGENT = "ReachDesk/0.2 (private job-search tool; respects robots.txt and documented API terms)"


@dataclass(frozen=True)
class Paths:
    home: Path

    @property
    def db(self) -> Path:
        return self.home / "db" / "reachdesk.sqlite3"

    @property
    def keys(self) -> Path:
        return self.home / "keys"

    @property
    def secrets(self) -> Path:
        return self.home / "secrets"

    @property
    def frozen(self) -> Path:
        return self.home / "frozen"

    @property
    def resumes(self) -> Path:
        return self.home / "resumes"

    @property
    def logs(self) -> Path:
        return self.home / "logs"

    @property
    def backups(self) -> Path:
        return self.home / "backups"

    @property
    def exports(self) -> Path:
        return self.home / "exports"

    @property
    def runtime(self) -> Path:
        return self.home / "run"

    def ensure(self) -> "Paths":
        for p, private in [
            (self.home, True), (self.db.parent, True), (self.keys, True), (self.secrets, True),
            (self.frozen, True), (self.resumes, True), (self.logs, True), (self.backups, True),
            (self.exports, True), (self.runtime, True),
        ]:
            p.mkdir(parents=True, exist_ok=True)
            if private and os.name == "posix":
                try:
                    os.chmod(p, stat.S_IRWXU)
                except OSError:
                    pass
        return self


def default_home() -> Path:
    env = os.environ.get("REACHDESK_HOME")
    if env:
        return Path(env).expanduser().resolve()
    return (Path.home() / ".reachdesk").resolve()


def get_paths(home: Path | None = None) -> Paths:
    return Paths(home=(home or default_home())).ensure()


def is_test_mode() -> bool:
    return os.environ.get("REACHDESK_TEST_MODE") == "1"


DEFAULT_SETTINGS: dict = {
    "user_name": "Purvam Prajapati",
    "signature_full": "Purvam Prajapati",
    "signature_short": "Purvam",
    "user_timezone": "Asia/Kolkata",
    # Recipient-local working window used to propose schedules.
    "work_hours_local": {"start": "09:30", "end": "16:30"},
    # Ceilings. caps_confirmed must be set by the user before the first live batch.
    "daily_cap": 10,
    "hourly_cap": 3,
    "min_spacing_minutes": 7,
    "caps_confirmed": False,
    "employer_cooldown_days": 14,
    "max_active_contacts_per_employer": 1,
    # Approval lifetimes.
    "freeze_ttl_minutes": 45,
    "approval_max_days": 10,
    "evidence_max_age_days": 30,
    # Job-search ranking weights (sum 100), editable. Used only by the optional job search.
    "score_weights": {"fit": 30, "freshness": 20, "person": 20, "geo": 15, "provenance": 15},
    # People ranking weights (sum 100). No component rewards a vacancy.
    "person_weights": {"role": 30, "team": 20, "market": 20, "evidence": 15, "route": 15},
    "review_queue_size": 10,
    "review_per_track": 2,
    # Drafting.
    "follow_ups_enabled": False,
    "learn_from_edits": False,
    "draft_word_range": [15, 60],
    # Named people in these regions get one short clause saying where their address was found.
    "source_line_regions": ["EU_EEA", "GB"],
    # Provider-reported addresses (Hunter "found", Apollo "verified") stay out of the send queue unless this is on
    # AND you approve each person. Inferred addresses are never sendable.
    "allow_provider_reported": False,
    # Optional paid / external services: all disabled, zero budget, zero spending limit.
    "spending_limit_usd": 0,
    "model_adapter": {"enabled": False, "provider": "none", "endpoint": "", "model": "", "budget_usd": 0.0,
                      "share_fields": ["target_role", "employer_name", "first_name", "draft_text"]},
    "enrichment": {"hunter": {"enabled": False, "budget_credits": 0, "used_credits": 0}},
    "search_api": {"enabled": False, "provider": "none", "budget_queries": 0},
    "connectors": {
        "remoteintech": {"enabled": True},
        "himalayas": {"enabled": True, "max_pages": 3},
        "websites": {"enabled": True},
        "directory_pages": {"enabled": True},
        "apollo_search": {"enabled": False, "budget_requests": 0},
        "apollo_enrich": {"enabled": False, "budget_credits": 0},
        "snov": {"enabled": False, "budget_credits": 0},
    },
    # Vacancy feeds are a separate, optional feature. People searches never use them unless you ask.
    "job_search": {"enabled": False},
    # Privacy.
    "retention_days": {"closed_jobs": 180, "inactive_contacts": 365, "logs": 30},
    "profile_confirmed_at": None,
    # Discovery.
    "discovery": {"max_concurrency": 4, "per_host_interval_s": 1.5, "page_max_bytes": 2_000_000,
                  "feed_max_bytes": 25_000_000, "auto_refresh_hours": 0, "contact_pages_per_employer": 4},
    # People search: limits are per company page budgets and politeness, never a cap on people found.
    "people_search": {"pages_per_company": 12, "link_depth": 2, "recheck_days": 14, "max_companies_per_run": 0,
                      "task_retry_limit": 4},
    "tracks": ["software", "qa", "support", "data", "training"],
    "custom_roles": [],
}


def merged_setting(db, key: str) -> dict:
    """A dict setting with defaults filled in, so new keys appear for databases saved by an older version."""
    import json as _json

    base = _json.loads(_json.dumps(DEFAULT_SETTINGS.get(key) or {}))
    cur = db.get_setting(key) or {}
    if isinstance(base, dict) and isinstance(cur, dict):
        for k, v in cur.items():
            if isinstance(v, dict) and isinstance(base.get(k), dict):
                base[k] = {**base[k], **v}
            else:
                base[k] = v
        return base
    return cur
