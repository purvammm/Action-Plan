"""Post-deploy checks (`sudo reachdesk-admin smoke`). Run after every install, upgrade and restore.

As root it also proves the service users cannot read each other's secrets, and that the units carry the network
restrictions (no cloud metadata or private networks from the crawler)."""
from __future__ import annotations

import http.client
import json
import os
import socket
import subprocess
from pathlib import Path

from ..db import SCHEMA_VERSION
from . import health

USERS = {"web": os.environ.get("REACHDESK_USER_WEB", "rd-web"), "discovery": os.environ.get("REACHDESK_USER_DISC", "rd-disc"),
         "sender": os.environ.get("REACHDESK_USER_SEND", "rd-send"), "tick": os.environ.get("REACHDESK_USER_TICK", "rd-tick"),
         "backup": os.environ.get("REACHDESK_USER_BACKUP", "rd-backup")}
# Units and the network rule each must carry: "none" = no network but loopback, "public" = internet without the
# cloud metadata service or private ranges.
UNITS = {"reachdesk-web": "none", "reachdesk-tick": "none", "reachdesk-discovery": "public", "reachdesk-sender": "public",
         "reachdesk-backup": "public"}


class _UnixHTTPConnection(http.client.HTTPConnection):
    def __init__(self, path: str):
        super().__init__("localhost", timeout=5)
        self._path = path

    def connect(self):
        s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        s.settimeout(5)
        s.connect(self._path)
        self.sock = s


def _get(bind: str, host: str, path: str) -> tuple[int, str]:
    if bind.startswith("unix:"):
        conn = _UnixHTTPConnection(bind[5:])
    else:
        h, _, p = bind.rpartition(":")
        conn = http.client.HTTPConnection(h, int(p), timeout=5)
    conn.request("GET", path, headers={"Host": host})
    r = conn.getresponse()
    return r.status, r.read(2000).decode("utf-8", "replace")


def _can_read(user: str, path: Path) -> bool:
    r = subprocess.run(["runuser", "-u", user, "--", "test", "-r", str(path)], capture_output=True)
    return r.returncode == 0


def run(cfg, db, as_root: bool = False) -> list[dict]:
    out = []

    def add(name, ok, detail, required=True):
        out.append({"name": name, "ok": bool(ok), "detail": detail, "required": required})

    add("storage", True, f"data volume and database OK ({db.path})")
    add("schema", db.schema_version() == SCHEMA_VERSION, f"schema version {db.schema_version()}")
    sq = health.sqlite_status()
    add("sqlite", sq["wal_reset_fixed"], f"SQLite {sq['version']} ({sq['note']})")
    try:
        st, body = _get(cfg.web_bind, cfg.host, "/healthz")
        add("web", st == 200 and json.loads(body).get("ok"), f"/healthz answered {st}")
        st, body = _get(cfg.web_bind, cfg.host, "/api/today")
        add("web requires sign-in", st == 401, f"/api/today without a session answered {st}")
        st, body = _get(cfg.web_bind, "evil.example", "/healthz")
        add("web checks Host", st == 421, f"wrong Host answered {st}")
    except OSError as exc:
        add("web", False, f"cannot reach the web service on {cfg.web_bind}: {exc}")
    snap = health.snapshot(db, cfg.home, cfg.gmail_enabled, cloud=True)
    for svc in ("discovery", "sender", "tick"):
        s = snap["services"][svc]
        add(f"{svc} heartbeat", s["status"] == "ok", f"{s['status']} (last {s['heartbeat_at'] or 'never'})", required=False)
    if not as_root:
        add("permissions", True, "skipped (run as root to check that service users cannot read each other's secrets)",
            required=False)
        return out
    base = Path(cfg.keys_public).parent
    secrets_dir = Path(cfg.sender_secrets or "/etc/reachdesk/secrets/sender")
    etc = secrets_dir.parent
    private = {"discovery": base / "discovery" / "discovery.key", "approval": base / "approval" / "approval.key",
               "token key": secrets_dir / "token.key", "oauth client": secrets_dir / "google_oauth_client.json",
               "backup upload link": Path(cfg.backup_upload_url_file or etc / "backup" / "upload-url"),
               "Duck DNS token": etc / "duckdns" / "token", "provider keys": etc / "discovery.env"}
    allowed = {"discovery": {"discovery"}, "approval": {"web"}, "token key": {"sender"}, "oauth client": {"sender"},
               "backup upload link": {"backup"}, "Duck DNS token": set(), "provider keys": set()}
    optional = ("oauth client", "backup upload link", "Duck DNS token", "provider keys")
    for label, path in private.items():
        if not path.exists():
            add(f"secret {label}", label in optional, f"{path} not present" + (" yet" if label in optional else ""),
                required=label not in optional)
            continue
        for role, user in USERS.items():
            can = _can_read(user, path)
            want = role in allowed[label]
            add(f"{user} {'can' if want else 'cannot'} read {label}", can == want,
                f"{path}: {'readable' if can else 'not readable'} by {user}")
    seen_users = set()
    for unit, rule in UNITS.items():
        r = subprocess.run(["systemctl", "show", unit, "-p", "IPAddressDeny", "-p", "User", "-p", "NoNewPrivileges"],
                           capture_output=True, text=True)
        props = dict(line.split("=", 1) for line in r.stdout.splitlines() if "=" in line)
        deny = props.get("IPAddressDeny", "")
        everything = "any" in deny or "0.0.0.0/0" in deny
        ok = everything if rule == "none" else (everything or "169.254.0.0/16" in deny)
        add(f"{unit} network limits", ok, f"IPAddressDeny={deny or 'none'} (expected: {rule})")
        user = props.get("User") or ""
        add(f"{unit} runs unprivileged", user not in ("", "root") and props.get("NoNewPrivileges") == "yes",
            f"User={user or '?'} NoNewPrivileges={props.get('NoNewPrivileges')}")
        add(f"{unit} has its own user", user not in seen_users, f"User={user or '?'}")
        seen_users.add(user)
    r = subprocess.run(["ss", "-ltnH"], capture_output=True, text=True)
    public = sorted({ln.split()[3] for ln in r.stdout.splitlines() if ln.split() and
                     ln.split()[3].rsplit(":", 1)[0] in ("0.0.0.0", "*", "[::]")})
    ports = {p.rsplit(":", 1)[1] for p in public}
    add("only SSH and the HTTPS gateway listen publicly", ports <= {"80", "443", "22"}, f"public listeners: {public}",
        required=False)
    return out
