"""Disaster-recovery archives: encrypted, consistent, verified, uploaded off the VM, restorable on a clean host.

Three different things, kept apart on purpose:
  * migration copy  backups/pre-migration-NNN-*.sqlite3: automatic plaintext copy before a schema upgrade, on the
                    data volume, for rolling an upgrade back on the same server.
  * safe export     Settings → Export: readable JSON without approvals, keys or tokens (for you to read or move).
  * DR archive      this module: SQLite online-backup snapshot + attachments + manifest, scrubbed of sessions,
                    sign-in challenges and Gmail connection state, with every unused approval revoked, then encrypted
                    to your recovery key (X25519 + HKDF-SHA256 + AES-256-GCM in authenticated chunks). The server
                    keeps only the public half of that key, so the server alone cannot read its own backups.

Restoring always fails closed: sending paused, simulation only, Gmail disconnected, unused approvals revoked,
scheduled items withheld, anything that was mid-dispatch marked "Unknown — check Sent", and live approvals blocked
until you have reviewed what happened after the backup was taken. An old outbox is never replayed.
"""
from __future__ import annotations

import base64
import gzip
import hashlib
import io
import json
import os
import secrets
import shutil
import sqlite3
import tarfile
import tempfile
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from .. import __version__
from ..db import SCHEMA_VERSION, Database
from ..util import clock
from ..util.logs import log
from ..util.text import jdumps, jloads, random_id

FORMAT = "reachdesk-dr"
CHUNK = 1024 * 1024
KEEP_DAILY = 7
KEEP_PRE_UPGRADE = 3
SCRUB_TABLES = ("owner_sessions", "auth_challenges", "auth_attempts", "enrollment_codes", "gmail_connect_requests",
                "sender_requests")
KEY_PREFIX = "RDRK1-"


class BackupError(RuntimeError):
    pass


# ------------------------------------------------------------------------------------------------ recovery key
def _kid(pub_raw: bytes) -> str:
    return hashlib.sha256(pub_raw).hexdigest()[:16]


def _encode_private(priv: X25519PrivateKey) -> str:
    raw = priv.private_bytes(serialization.Encoding.Raw, serialization.PrivateFormat.Raw, serialization.NoEncryption())
    body = base64.b32encode(raw + hashlib.sha256(raw).digest()[:4]).decode("ascii").rstrip("=")
    return KEY_PREFIX + "-".join(body[i:i + 8] for i in range(0, len(body), 8))


def decode_private(text: str) -> X25519PrivateKey:
    t = "".join(ch for ch in (text or "").strip().upper() if ch.isalnum())
    if not t.startswith(KEY_PREFIX.replace("-", "")):
        raise BackupError("this is not a ReachDesk recovery key (it starts with RDRK1-)")
    body = t[len(KEY_PREFIX) - 1:]
    raw = base64.b32decode(body + "=" * (-len(body) % 8))
    key, check = raw[:32], raw[32:]
    if hashlib.sha256(key).digest()[:4] != check:
        raise BackupError("the recovery key has a typo (checksum does not match)")
    return X25519PrivateKey.from_private_bytes(key)


def create_recipient_key(cfg, *, replace: bool = False, db: Database | None = None) -> dict:
    """Make the backup key pair. The private half is shown once and never stored on the server."""
    pub_file = Path(cfg.backup_recipient)
    if pub_file.exists() and not replace:
        raise BackupError("A recovery key already exists. Replacing it means older archives need the old key; "
                          "confirm with replace=true.")
    priv = X25519PrivateKey.generate()
    pub = priv.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    pub_file.parent.mkdir(parents=True, exist_ok=True)
    tmp = pub_file.with_suffix(".tmp")
    tmp.write_text(base64.b64encode(pub).decode("ascii"), encoding="ascii")
    os.replace(tmp, pub_file)
    if db is not None:
        db.audit("user", "backup.recovery_key_created", None, None, {"kid": _kid(pub), "replaced": replace})
    return {"recovery_key": _encode_private(priv), "key_id": _kid(pub),
            "note": "Save this recovery key somewhere outside this server (password manager, a note in Files, printed). "
                    "It is shown only now. Without it, backups cannot be restored."}


def load_recipient(cfg) -> tuple[X25519PublicKey, str]:
    f = Path(cfg.backup_recipient)
    if not f.exists():
        raise BackupError("No recovery key yet: create one in Settings → Backups (or `reachdesk cloud backup-key`).")
    raw = base64.b64decode(f.read_text(encoding="ascii").strip())
    return X25519PublicKey.from_public_bytes(raw), _kid(raw)


# ------------------------------------------------------------------------------------------------ encryption
def _derive(shared: bytes, salt: bytes, epk: bytes, rpk: bytes) -> bytes:
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=salt, info=b"reachdesk-dr-v1" + epk + rpk).derive(shared)


def encrypt_stream(src, dst, recipient: X25519PublicKey, kid: str, meta: dict) -> str:
    """Write header + authenticated chunks. Returns the SHA-256 of everything written."""
    eph = X25519PrivateKey.generate()
    epk = eph.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    rpk = recipient.public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    salt = secrets.token_bytes(16)
    key = AESGCM(_derive(eph.exchange(recipient), salt, epk, rpk))
    header = json.dumps({"format": FORMAT, "v": 1, "alg": "X25519+HKDF-SHA256+AES-256-GCM", "recipient": kid,
                         "epk": base64.b64encode(epk).decode(), "salt": base64.b64encode(salt).decode(), "chunk": CHUNK,
                         **meta}, sort_keys=True).encode() + b"\n"
    hdr_hash = hashlib.sha256(header).digest()
    digest = hashlib.sha256()
    dst.write(header)
    digest.update(header)
    i = 0
    buf = src.read(CHUNK)
    while True:
        nxt = src.read(CHUNK)
        final = not nxt
        ct = key.encrypt(i.to_bytes(12, "big"), buf, hdr_hash + i.to_bytes(8, "big") + (b"\x01" if final else b"\x00"))
        part = len(ct).to_bytes(4, "big") + ct
        dst.write(part)
        digest.update(part)
        if final:
            break
        buf, i = nxt, i + 1
    return digest.hexdigest()


def decrypt_stream(src, dst, private: X25519PrivateKey) -> dict:
    header = src.readline()
    try:
        h = json.loads(header)
    except ValueError:
        raise BackupError("not a ReachDesk backup archive")
    if h.get("format") != FORMAT or h.get("v") != 1:
        raise BackupError("not a ReachDesk backup archive (or from a newer version)")
    rpk = private.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    if _kid(rpk) != h.get("recipient"):
        raise BackupError("this archive was encrypted to a different recovery key")
    epk, salt = base64.b64decode(h["epk"]), base64.b64decode(h["salt"])
    key = AESGCM(_derive(private.exchange(X25519PublicKey.from_public_bytes(epk)), salt, epk, rpk))
    hdr_hash = hashlib.sha256(header).digest()
    i, done = 0, False
    while True:
        ln = src.read(4)
        if not ln:
            break
        ct = src.read(int.from_bytes(ln, "big"))
        peek = src.peek(1) if hasattr(src, "peek") else b""
        final = not peek
        try:
            pt = key.decrypt(i.to_bytes(12, "big"), ct, hdr_hash + i.to_bytes(8, "big") + (b"\x01" if final else b"\x00"))
        except Exception:
            raise BackupError("the archive is damaged or was altered (authentication failed)")
        dst.write(pt)
        done = final
        i += 1
    if not done:
        raise BackupError("the archive is truncated")
    return h


# ------------------------------------------------------------------------------------------------ create
def _snapshot(db: Database, dest: Path) -> dict:
    """Consistent copy with SQLite's online backup API, then scrub secrets and reusable authority from the copy."""
    src = sqlite3.connect(str(db.path))
    dst = sqlite3.connect(str(dest))
    try:
        src.backup(dst)
    finally:
        src.close()
    try:
        now = clock.now_iso()
        for t in SCRUB_TABLES:
            dst.execute(f"DELETE FROM {t}")
        dst.execute("UPDATE approvals SET revoked_at=?, revoke_reason=? WHERE consumed_at IS NULL AND revoked_at IS NULL",
                    (now, "backup copy: approvals are never restored"))
        dst.execute("DELETE FROM controls WHERE key IN ('gmail_pending')")
        dst.commit()
        dst.execute("PRAGMA journal_mode=DELETE")
        dst.execute("VACUUM")    # drop freed pages so deleted secrets do not linger in the file
        ok = dst.execute("PRAGMA integrity_check").fetchone()[0]
        if ok != "ok":
            raise BackupError(f"snapshot failed its integrity check: {ok}")
        counts = {t: dst.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in
                  ("employers", "contacts", "evidence", "drafts", "batch_items", "send_attempts", "suppressions",
                   "events", "search_schedules", "runs")}
        schema = int(dst.execute("SELECT value FROM meta WHERE key='schema_version'").fetchone()[0])
        dep = (dst.execute("SELECT value FROM meta WHERE key='deployment_id'").fetchone() or [None])[0]
    finally:
        dst.close()
    return {"counts": counts, "schema_version": schema, "deployment_id": dep}


def _sha(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for b in iter(lambda: fh.read(65536), b""):
            h.update(b)
    return h.hexdigest()


def create_archive(db: Database, cfg, *, kind: str = "dr", upload: bool = True, http_put=None) -> dict:
    """Write one encrypted archive into the backup folder, keep a bounded number, upload it if configured."""
    recipient, kid = load_recipient(cfg)
    bid = random_id("bk")
    started = clock.now_iso()
    db.execute("INSERT INTO backup_log(id, kind, started_at, status) VALUES(?,?,?,?)", (bid, kind, started, "running"))
    out_dir = Path(cfg.backup_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    stamp = clock.now().strftime("%Y%m%dT%H%M%SZ")
    name = f"reachdesk-dr-{stamp}{'-pre-upgrade' if kind == 'pre-upgrade' else ''}.rdbk"
    final = out_dir / name
    try:
        with tempfile.TemporaryDirectory(dir=str(out_dir)) as tmp:
            snap = Path(tmp) / "reachdesk.sqlite3"
            info = _snapshot(db, snap)
            files = [("db/reachdesk.sqlite3", snap)]
            home = Path(cfg.home)
            for sub in ("frozen", "resumes"):
                for p in sorted((home / sub).rglob("*")) if (home / sub).exists() else []:
                    if p.is_file():
                        files.append((f"{sub}/{p.relative_to(home / sub)}", p))
            pubdir = Path(cfg.keys_public)
            for p in sorted(pubdir.glob("*.pub")) if pubdir.exists() else []:
                files.append((f"keys/public/{p.name}", p))
            manifest = {"format": "reachdesk-dr-archive", "v": 1, "created_at": started, "app_version": __version__,
                        "schema_version": info["schema_version"], "deployment_id": info["deployment_id"],
                        "sqlite_version": sqlite3.sqlite_version, "counts": info["counts"], "kind": kind,
                        "files": [{"path": a, "sha256": _sha(p), "size": p.stat().st_size} for a, p in files],
                        "excluded": ["private signing keys", "Gmail tokens and OAuth client", "sessions and sign-in "
                                     "challenges", "reusable approvals (all unused ones are revoked in the copy)"]}
            plain = Path(tmp) / "archive.tar.gz"
            with tarfile.open(plain, "w:gz") as tf:
                data = json.dumps(manifest, indent=1).encode()
                ti = tarfile.TarInfo("manifest.json")
                ti.size = len(data)
                tf.addfile(ti, io.BytesIO(data))
                for arc, p in files:
                    tf.add(str(p), arcname=arc, recursive=False)
            part = Path(tmp) / (name + ".part")
            with open(plain, "rb") as src, open(part, "wb") as dst:
                digest = encrypt_stream(src, dst, recipient, kid, {"created_at": started, "kind": kind,
                                                                   "schema_version": info["schema_version"]})
            os.chmod(part, 0o640)
            os.replace(part, final)
        size = final.stat().st_size
        db.execute("UPDATE backup_log SET finished_at=?, status='ok', file_name=?, bytes=?, sha256=?, schema_version=?, "
                   "counts=?, verified_at=? WHERE id=?",
                   (clock.now_iso(), name, size, digest, info["schema_version"], jdumps(info["counts"]), clock.now_iso(), bid))
        _retain(out_dir)
        result = {"id": bid, "file": name, "bytes": size, "sha256": digest, "counts": info["counts"]}
        if upload:
            result["upload"] = upload_archive(db, cfg, bid, final, http_put=http_put)
        return result
    except Exception as exc:
        db.execute("UPDATE backup_log SET finished_at=?, status='failed', error=? WHERE id=?",
                   (clock.now_iso(), str(exc)[:300], bid))
        raise


def _retain(out_dir: Path) -> None:
    daily = sorted(p for p in out_dir.glob("reachdesk-dr-*.rdbk") if "pre-upgrade" not in p.name)
    pre = sorted(p for p in out_dir.glob("reachdesk-dr-*-pre-upgrade.rdbk"))
    for p in daily[:-KEEP_DAILY] + pre[:-KEEP_PRE_UPGRADE]:
        try:
            p.unlink()
        except OSError:
            pass


def object_url(base: str, name: str) -> str | None:
    """Where one archive goes, from a write-only link: an Oracle Object Storage pre-authenticated request (ends with
    /o/) or an Azure Blob container SAS URL with only the Create permission (`https://ACCOUNT.blob.core.windows.net/
    CONTAINER?sv=...`). None if the link is not one of those shapes."""
    parts = urlsplit((base or "").strip())
    if parts.scheme != "https" or not parts.hostname or parts.fragment or parts.username or parts.password:
        return None
    if not parts.query and not parts.path.endswith("/"):
        return None
    return urlunsplit((parts.scheme, parts.netloc, parts.path.rstrip("/") + "/" + name, parts.query, ""))


def upload_archive(db: Database, cfg, bid: str, path: Path, *, http_put=None) -> str:
    """PUT the archive through a link that can only write (it cannot read, list, overwrite or delete)."""
    f = cfg.backup_upload_url_file
    if not f or not Path(f).exists():
        return "not configured (the archive stays on this server only)"
    url = object_url(Path(f).read_text(encoding="utf-8"), path.name)
    if url is None:
        db.execute("UPDATE backup_log SET upload_detail=? WHERE id=?",
                   ("upload link must be https: an Oracle link ending in /o/ or an Azure container SAS URL", bid))
        return "upload URL invalid"
    data = path.read_bytes()
    md5 = base64.b64encode(hashlib.md5(data).digest()).decode()  # noqa: S324 - integrity check required by the API
    headers = {"Content-MD5": md5, "Content-Type": "application/octet-stream"}
    if (urlsplit(url).hostname or "").endswith(".blob.core.windows.net"):
        headers["x-ms-blob-type"] = "BlockBlob"
    if http_put is None:
        if os.environ.get("REACHDESK_TEST_MODE") == "1":
            raise BackupError("uploads are disabled in test mode")
        import requests

        def http_put(url, body, headers):
            r = requests.put(url, data=body, headers=headers, timeout=120)
            return r.status_code, {k.lower(): v for k, v in r.headers.items()}
    status, reply = http_put(url, data, headers)
    echoed = reply.get("opc-content-md5") or reply.get("content-md5")
    ok = 200 <= status < 300 and (echoed is None or echoed == md5)
    detail = f"HTTP {status}" + ("" if ok else " (not stored off-VM)")
    db.execute("UPDATE backup_log SET uploaded_at=?, upload_detail=? WHERE id=?", (clock.now_iso() if ok else None, detail, bid))
    if not ok:
        log.error("backup upload failed: %s", detail)
    return detail


def due(db: Database, hours: float = 24.0) -> bool:
    last = db.one("SELECT finished_at FROM backup_log WHERE kind='dr' AND status='ok' ORDER BY finished_at DESC LIMIT 1")
    req = (db.get_control("backup_requested") or {}).get("value")
    if req and (not last or req > last["finished_at"]):
        return True
    t = clock.parse_iso((last or {}).get("finished_at"))
    return t is None or (clock.now() - t).total_seconds() > hours * 3600


def upload_configured(db: Database, cfg) -> bool:
    """Whether archives go off the VM. The upload URL file is readable only by the backup service's user, so the web
    service (which cannot even look inside that folder) falls back to what the last backup recorded."""
    f = cfg.backup_upload_url_file
    if not f:
        return False
    try:
        return Path(f).exists()
    except OSError:
        last = db.one("SELECT uploaded_at, upload_detail FROM backup_log WHERE kind IN ('dr','pre-upgrade') AND "
                      "status='ok' ORDER BY finished_at DESC LIMIT 1")
        return bool(last and last["uploaded_at"])


def status(db: Database, cfg) -> dict:
    out_dir = Path(cfg.backup_dir)
    try:
        _pub, kid = load_recipient(cfg)
    except BackupError:
        kid = None
    files = []
    if out_dir.exists():
        for p in sorted(out_dir.glob("reachdesk-dr-*.rdbk"), reverse=True):
            files.append({"name": p.name, "bytes": p.stat().st_size, "download": f"/api/backups/download/{p.name}"})
    return {"recovery_key_id": kid, "upload_configured": upload_configured(db, cfg),
            "archives": files, "log": db.all("SELECT kind, started_at, finished_at, status, file_name, bytes, uploaded_at, "
                                             "upload_detail, error FROM backup_log ORDER BY started_at DESC LIMIT 15"),
            "lockdown": jloads(db.scalar("SELECT value FROM meta WHERE key='restore_lockdown'"), None),
            "kinds": {"migration copy": "automatic plaintext copy before a schema upgrade (this server only)",
                      "safe export": "readable JSON without approvals, keys or tokens (Settings → Export)",
                      "disaster-recovery archive": "encrypted to your recovery key; restore on a new server"}}


def read_archive(cfg, name: str) -> bytes:
    p = Path(cfg.backup_dir) / name
    if p.parent != Path(cfg.backup_dir) or not p.exists():
        raise BackupError("no such archive")
    return p.read_bytes()


# ------------------------------------------------------------------------------------------------ restore
def unpack(archive: Path, recovery_key: str, workdir: Path) -> dict:
    """Decrypt and verify an archive into workdir. Returns the manifest."""
    priv = decode_private(recovery_key)
    workdir = Path(workdir)
    workdir.mkdir(parents=True, exist_ok=True)
    plain = workdir / "archive.tar.gz"
    with open(archive, "rb") as src, open(plain, "wb") as dst:
        decrypt_stream(src, dst, priv)
    out = workdir / "content"
    out.mkdir()
    with tarfile.open(plain, "r:gz") as tf:
        for m in tf.getmembers():
            if not m.isfile() or m.name.startswith("/") or ".." in Path(m.name).parts:
                raise BackupError(f"unexpected entry in archive: {m.name}")
        tf.extractall(out, filter="data")
    manifest = json.loads((out / "manifest.json").read_text(encoding="utf-8"))
    for f in manifest["files"]:
        p = out / f["path"]
        if not p.exists() or _sha(p) != f["sha256"]:
            raise BackupError(f"file {f['path']} does not match the manifest")
    con = sqlite3.connect(str(out / "db" / "reachdesk.sqlite3"))
    try:
        if con.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise BackupError("the database in the archive failed its integrity check")
    finally:
        con.close()
    if int(manifest["schema_version"]) > SCHEMA_VERSION:
        raise BackupError("this archive comes from a newer ReachDesk; update the code first")
    return manifest


def lockdown(db: Database, manifest: dict, reason: str) -> dict:
    """Make a restored database safe: nothing can be sent until you review the gap after the backup."""
    now = clock.now_iso()
    out = {}
    with db.tx() as c:
        out["approvals_revoked"] = c.execute("UPDATE approvals SET revoked_at=?, revoke_reason=? WHERE consumed_at IS NULL "
                                             "AND revoked_at IS NULL", (now, reason)).rowcount
        items = c.execute("SELECT id, draft_id FROM batch_items WHERE state IN ('pending_approval','scheduled')").fetchall()
        for it in items:
            c.execute("UPDATE batch_items SET state='withheld', state_reason=?, updated_at=? WHERE id=?",
                      (f"restored: {reason}; approve again if still wanted", now, it["id"]))
            c.execute("UPDATE drafts SET state='review', updated_at=? WHERE id=? AND state IN ('frozen','scheduled')",
                      (now, it["draft_id"]))
        out["items_withheld"] = len(items)
        unk = c.execute("SELECT id, item_id FROM send_attempts WHERE state='dispatching'").fetchall()
        for a in unk:
            c.execute("UPDATE send_attempts SET state='unknown', error=? WHERE id=?",
                      ("in progress when the backup was taken", a["id"]))
            c.execute("UPDATE batch_items SET state='unknown_check_sent', state_reason=?, updated_at=? WHERE id=?",
                      ("Unknown — check Sent in Gmail (restored from a backup)", now, a["item_id"]))
        out["marked_unknown"] = len(unk)
        for key, val, why in (("pause_all", "1", f"restored from the backup of {manifest.get('created_at')}: review before "
                                                 "sending"), ("live_mode", "0", "restored from a backup"),
                              ("gmail_account", "", "reconnect Gmail after a restore")):
            c.execute("INSERT INTO controls(key, value, reason, updated_at) VALUES(?,?,?,?) ON CONFLICT(key) DO UPDATE SET "
                      "value=excluded.value, reason=excluded.reason, updated_at=excluded.updated_at", (key, val, why, now))
        c.execute("DELETE FROM controls WHERE key IN ('gmail_pending','gmail_health')")
        c.execute("UPDATE worker_lease SET holder=NULL, expires_at=NULL WHERE id=1")
        c.execute("UPDATE runs SET lease_owner=NULL, lease_expires_at=NULL, status=CASE WHEN status='running' THEN 'queued' "
                  "ELSE status END WHERE status IN ('running','queued','waiting')")
        c.execute("DELETE FROM meta WHERE key='row_watermark'")
        gap = (clock.now() - clock.parse_iso(manifest["created_at"])).total_seconds() / 3600
        lock = {"restored_at": now, "backup_created_at": manifest["created_at"], "gap_hours": round(gap, 1),
                "steps": ["Open Gmail Sent and look for messages sent after the backup time; record each one (person → "
                          "Record outcome) so nobody is contacted twice.",
                          "Record replies, opt-outs and bounces you received after that time.",
                          "If you have a newer safe export, import it (it only adds history and suppressions).",
                          "Reconnect Gmail if you use live mode."]}
        c.execute("INSERT INTO meta(key, value) VALUES('restore_lockdown', ?) ON CONFLICT(key) DO UPDATE SET "
                  "value=excluded.value", (jdumps(lock),))
    db.audit("restore", "restore.lockdown", None, None, {**out, "gap_hours": lock["gap_hours"]})
    return {**out, "lockdown": lock}


def restore(archive: Path, recovery_key: str, cfg, *, private_dirs: dict | None = None, replace: bool = False) -> dict:
    """Restore onto this server's data volume. A database already there is moved aside, never overwritten in place."""
    from ..db import open_db
    from ..security.keys import KeyStore
    from . import storage

    home = Path(cfg.home)
    target = storage.db_path(home)
    with tempfile.TemporaryDirectory() as tmp:
        manifest = unpack(Path(archive), recovery_key, Path(tmp))
        content = Path(tmp) / "content"
        moved = None
        if target.exists():
            if not replace:
                raise BackupError(f"{target} exists. Restore onto a clean volume, or pass --replace to move the current "
                                  "database aside first.")
            moved = target.with_name(f"pre-restore-{clock.now().strftime('%Y%m%dT%H%M%SZ')}.sqlite3")
            os.replace(target, moved)
            for suffix in ("-wal", "-shm"):
                w = target.with_name(target.name + suffix)
                if w.exists():
                    os.replace(w, moved.with_name(moved.name + suffix))
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(content / "db" / "reachdesk.sqlite3", target)
        for sub in ("frozen", "resumes"):
            src = content / sub
            if src.exists():
                shutil.copytree(src, home / sub, dirs_exist_ok=True)
    db = open_db(db_path=target, create=False, migrate=True)
    reinstalled = _reinstall_recipient(cfg, recovery_key)
    if private_dirs:
        KeyStore(cfg.keys_public, use_keyring=False, private_dirs=private_dirs, manage_dir=False).ensure_keys()
    out = lockdown(db, manifest, "approvals are never restored")
    dep = manifest.get("deployment_id") or db.scalar("SELECT value FROM meta WHERE key='deployment_id'")
    storage.sentinel_path(cfg).write_text(json.dumps({"deployment_id": dep, "created_at": clock.now_iso(),
                                                      "restored_from": manifest["created_at"]}), encoding="utf-8")
    return {"restored": str(target), "moved_aside": str(moved) if moved else None, "manifest_counts": manifest["counts"],
            "backup_created_at": manifest["created_at"], "recovery_key_reinstalled": reinstalled, **out}


def _reinstall_recipient(cfg, recovery_key: str) -> str | None:
    """On a new server, keep backing up to the same recovery key: its public half is derived from the key you just
    used, so new archives open with the key you already hold. An existing recipient file is never replaced."""
    pub_file = Path(cfg.backup_recipient)
    if pub_file.exists():
        return None
    pub = decode_private(recovery_key).public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    pub_file.parent.mkdir(parents=True, exist_ok=True)
    tmp = pub_file.with_suffix(".tmp")
    tmp.write_text(base64.b64encode(pub).decode("ascii"), encoding="ascii")
    os.replace(tmp, pub_file)
    return _kid(pub)
