"""Cloud configuration, read from the environment that systemd gives each service.

Non-secret settings come from /etc/reachdesk/reachdesk.env (readable by every ReachDesk service). Secrets never come
from that file: each service reads its own files from a directory only its Unix user can open (see deploy/).
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlsplit


class ConfigError(RuntimeError):
    pass


def _flag(name: str, default: str = "0") -> bool:
    return (os.environ.get(name, default) or "").strip().lower() in ("1", "true", "yes", "on")


def _path(name: str, default: str | None = None) -> Path | None:
    v = os.environ.get(name, default)
    return Path(v) if v else None


@dataclass(frozen=True)
class CloudConfig:
    home: Path
    data_mount: Path | None
    public_origin: str
    host: str
    rp_id: str
    secure_cookies: bool
    keys_public: Path
    key_dir: Path | None
    gmail_enabled: bool
    owner_gmail: str | None
    sender_secrets: Path | None
    sender_state: Path | None
    web_bind: str
    oauth_bind: str
    backup_dir: Path
    backup_recipient: Path
    backup_upload_url_file: Path | None
    session_idle_minutes: int
    session_hours: int
    trusted_days: int
    recent_auth_minutes: int

    @property
    def oauth_redirect_uri(self) -> str:
        return f"{self.public_origin}/oauth/gmail/callback"

    @property
    def cookie_prefix(self) -> str:
        # "__Host-" makes browsers refuse the cookie unless it is Secure, host-only and Path=/.
        return "__Host-" if self.secure_cookies else ""


def is_cloud() -> bool:
    return os.environ.get("REACHDESK_MODE") == "cloud"


def load() -> CloudConfig:
    origin = (os.environ.get("REACHDESK_PUBLIC_ORIGIN") or "").strip().rstrip("/")
    if not origin:
        raise ConfigError("REACHDESK_PUBLIC_ORIGIN is not set (for example https://yourname.duckdns.org)")
    parts = urlsplit(origin)
    if parts.scheme not in ("https", "http") or not parts.hostname or parts.path not in ("", "/") or parts.query:
        raise ConfigError("REACHDESK_PUBLIC_ORIGIN must be a bare origin such as https://yourname.duckdns.org")
    local = parts.hostname in ("localhost", "127.0.0.1")
    if parts.scheme != "https" and not local:
        raise ConfigError("REACHDESK_PUBLIC_ORIGIN must use https (plain http is only allowed for localhost tests)")
    home = _path("REACHDESK_HOME")
    if home is None:
        raise ConfigError("REACHDESK_HOME is not set")
    host = parts.netloc.lower()
    owner_gmail = (os.environ.get("REACHDESK_OWNER_GMAIL") or "").strip().lower() or None
    return CloudConfig(
        home=home.resolve(),
        data_mount=_path("REACHDESK_DATA_MOUNT"),
        public_origin=f"{parts.scheme}://{host}",
        host=host,
        rp_id=(os.environ.get("REACHDESK_RP_ID") or parts.hostname).lower(),
        secure_cookies=parts.scheme == "https",
        keys_public=_path("REACHDESK_KEYS_PUBLIC", str(home / "keys")),
        key_dir=_path("REACHDESK_KEY_DIR"),
        gmail_enabled=_flag("REACHDESK_GMAIL_ENABLED"),
        owner_gmail=owner_gmail,
        sender_secrets=_path("REACHDESK_SENDER_SECRETS"),
        sender_state=_path("REACHDESK_SENDER_STATE"),
        web_bind=os.environ.get("REACHDESK_WEB_BIND", "127.0.0.1:8770"),
        oauth_bind=os.environ.get("REACHDESK_OAUTH_BIND", "127.0.0.1:8771"),
        backup_dir=_path("REACHDESK_BACKUP_DIR", str(home / "backups" / "dr")),
        backup_recipient=_path("REACHDESK_BACKUP_RECIPIENT", str(home / "keys" / "backup-recipient.pub")),
        backup_upload_url_file=_path("REACHDESK_BACKUP_UPLOAD_URL_FILE"),
        session_idle_minutes=int(os.environ.get("REACHDESK_SESSION_IDLE_MINUTES", "30")),
        session_hours=int(os.environ.get("REACHDESK_SESSION_HOURS", "12")),
        trusted_days=int(os.environ.get("REACHDESK_TRUSTED_DAYS", "30")),
        recent_auth_minutes=int(os.environ.get("REACHDESK_RECENT_AUTH_MINUTES", "10")),
    )


def keystore(cfg: CloudConfig, role: str):
    """The key store for one service: public keys for everyone, a private directory only for its own role."""
    from ..security.keys import KeyStore

    private = {}
    if role in ("discovery", "approval"):
        # The installer's layout: <keys>/public, <keys>/discovery (rd-disc only), <keys>/approval (rd-web only).
        private[role] = cfg.key_dir or (Path(cfg.keys_public).parent / role)
    return KeyStore(cfg.keys_public, use_keyring=False, private_dirs=private, manage_dir=False)
