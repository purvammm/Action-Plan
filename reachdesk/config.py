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

USER_AGENT = "ReachDesk/0.1 (private job-search tool; respects robots.txt and documented API terms)"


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
    # Ranking weights (sum 100), editable.
    "score_weights": {"fit": 30, "freshness": 20, "person": 20, "geo": 15, "provenance": 15},
    "review_queue_size": 10,
    "review_per_track": 2,
    # Drafting.
    "follow_ups_enabled": False,
    "learn_from_edits": False,
    "draft_word_range": [55, 110],
    # Optional paid / external services: all disabled, zero budget.
    "model_adapter": {"enabled": False, "provider": "none", "endpoint": "", "model": "", "budget_usd": 0.0,
                      "share_fields": ["job_title", "employer_name", "approved_fact_text", "draft_text"]},
    "enrichment": {"hunter": {"enabled": False, "budget_credits": 0, "used_credits": 0}},
    "search_api": {"enabled": False, "provider": "none", "budget_queries": 0},
    # Privacy.
    "retention_days": {"closed_jobs": 180, "inactive_contacts": 365, "logs": 30},
    "profile_confirmed_at": None,
    # Discovery.
    "discovery": {"max_concurrency": 4, "per_host_interval_s": 1.5, "page_max_bytes": 2_000_000,
                  "feed_max_bytes": 25_000_000, "auto_refresh_hours": 0, "contact_pages_per_employer": 4},
    "tracks": ["software", "qa", "support", "data", "training"],
}
