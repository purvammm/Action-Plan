"""Storage safety, encrypted backups, restore on a clean host (in lockdown) and importing laptop history twice."""
import json
import sqlite3
from pathlib import Path

import pytest

from cloudkit import apply_env, cloud_env, init_volume
from reachdesk.util import clock


def load_cfg(env, monkeypatch, key_dir=None):
    apply_env(monkeypatch, env, key_dir)
    from reachdesk.cloud import settings
    return settings.load()


# ------------------------------------------------------------------------------------------------ storage
def test_storage_refuses_missing_mount_marker_empty_corrupt_foreign_and_emptied(tmp_path, monkeypatch):
    from reachdesk.cloud import storage

    env = cloud_env(tmp_path)
    init_volume(env)
    cfg = load_cfg(env, monkeypatch)
    db = storage.check(cfg)
    storage.update_watermark(db)
    monkeypatch.delenv("REACHDESK_ALLOW_UNMOUNTED")
    with pytest.raises(storage.StorageProblem, match="not a mounted volume"):
        storage.check(cfg)
    monkeypatch.setenv("REACHDESK_ALLOW_UNMOUNTED", "1")
    marker = storage.sentinel_path(cfg)
    saved = marker.read_text()
    marker.unlink()
    with pytest.raises(storage.StorageProblem, match="volume marker"):
        storage.check(cfg)
    marker.write_text(saved)
    dbp = storage.db_path(cfg.home)
    good = dbp.read_bytes()
    db.checkpoint("TRUNCATE")
    good = dbp.read_bytes()
    dbp.write_bytes(b"")
    with pytest.raises(storage.StorageProblem, match="empty file"):
        storage.check(cfg)
    dbp.write_bytes(good[:4096] + b"\x00garbage" * 2000 + good[4096 + 16000:])
    for suffix in ("-wal", "-shm"):
        Path(str(dbp) + suffix).unlink(missing_ok=True)
    with pytest.raises(storage.StorageProblem):
        storage.check(cfg)
    dbp.write_bytes(good)
    marker.write_text(json.dumps({"deployment_id": "dep_someoneelse"}))
    with pytest.raises(storage.StorageProblem, match="different install"):
        storage.check(cfg)
    marker.write_text(saved)
    db = storage.check(cfg)
    db.execute("INSERT INTO suppressions(kind, value, display, reason, source, created_at) VALUES('domain','x.example',"
               "'x.example','test','test',?)", (clock.now_iso(),))
    storage.update_watermark(db)
    db.execute("DELETE FROM suppressions")
    with pytest.raises(storage.StorageProblem, match="unexpectedly empty"):
        storage.check(cfg)
    dep = json.loads(saved)["deployment_id"]
    monkeypatch.setenv("REACHDESK_ACCEPT_STORAGE", dep)        # the owner's explicit override after checking
    storage.check(cfg)


def test_a_read_only_volume_is_reported(tmp_path, monkeypatch):
    """Simulated: the sandbox runs as root, so the write failure is injected at the SQLite call."""
    from reachdesk import db as dbmod
    from reachdesk.cloud import storage

    env = cloud_env(tmp_path)
    init_volume(env)
    cfg = load_cfg(env, monkeypatch)
    real = dbmod.Database.execute

    def ro(self, sql, params=()):
        if "storage_checked_at" in sql:
            raise sqlite3.OperationalError("attempt to write a readonly database")
        return real(self, sql, params)
    monkeypatch.setattr(dbmod.Database, "execute", ro)
    with pytest.raises(storage.StorageProblem, match="not writable"):
        storage.check(cfg)


# ------------------------------------------------------------------------------------------------ backup / restore
def _populate(cfg):
    """A cloud volume with people, a suppression, a scheduled approval and a mid-dispatch attempt."""
    from reachdesk import batches, services
    from reachdesk.cloud import schedules, settings, storage
    from reachdesk.cloud.fixtures import fixture_fetcher, set_stage
    from reachdesk.cloud.worker import DiscoveryWorker
    from reachdesk.security.keys import KeyStore, set_process_role

    set_process_role("test")
    db = storage.check(cfg)
    base = Path(cfg.keys_public).parent
    keys = KeyStore(cfg.keys_public, use_keyring=False, manage_dir=False,
                    private_dirs={"discovery": base / "discovery", "approval": base / "approval"})
    set_stage(cfg.home, 1)
    schedules.create(db, {"countries": ["IN"], "views": ["india"], "sources": ["registry", "websites"],
                          "limits": {"recheck_hours": 0.5}}, repeat=False, run_now=True)
    w = DiscoveryWorker(db, keys, cfg.home, fetcher=fixture_fetcher(cfg.home), allow_reserved=True, max_workers=2)
    while w.step():
        pass
    services.suppress(db, "address", "diya.kapoor@lotusledger.example", "opt-out")
    for name in ("Aarav Mehta", "Rohan Shah"):
        db.execute("UPDATE contacts SET purpose_approved=1 WHERE name=?", (name,))
    services.prepare_review_drafts(db, max_new=10)
    ids = [d["id"] for d in db.all("SELECT id FROM drafts WHERE state='review'")]
    from reachdesk import config
    v = batches.freeze(db, keys, config.Paths(home=Path(cfg.home)), ids, "simulation")
    batches.approve(db, keys, v["batch"]["id"], v["batch"]["freeze_digest"], v["batch"]["item_count"])
    db.execute("INSERT INTO owner_sessions(id_hash, csrf, created_at, last_seen_at, idle_seconds, expires_at, auth_at, "
               "auth_method) VALUES('h','c',?,?,600,?,?, 'passkey')", (clock.now_iso(),) * 4)
    return db, keys


def test_encrypted_backup_restores_on_a_clean_host_in_lockdown(tmp_path, monkeypatch):
    from reachdesk.cloud import backup, storage
    from reachdesk.sender.transports import FakeTransport
    from reachdesk.sender.worker import SenderWorker

    clock.set_clock(clock.SystemClock())
    env = cloud_env(tmp_path / "a")
    init_volume(env)
    cfg = load_cfg(env, monkeypatch)
    db, keys = _populate(cfg)
    scheduled = db.scalar("SELECT COUNT(*) FROM batch_items WHERE state='scheduled'")
    assert scheduled >= 1
    key = backup.create_recipient_key(cfg)["recovery_key"]
    out_kid = backup.load_recipient(cfg)[1]
    out = backup.create_archive(db, cfg, upload=False)
    arc = Path(cfg.backup_dir) / out["file"]
    blob = arc.read_bytes()
    for plain in (b"Aarav Mehta", b"lotusledger.example", b"SQLite format 3", b"approval.key"):
        assert plain not in blob                                   # encrypted to the recovery key
    assert db.one("SELECT status, verified_at FROM backup_log WHERE id=?", (out["id"],))["status"] == "ok"
    # Wrong key, a flipped byte and a truncated file are all refused.
    other = backup.decode_private(backup.create_recipient_key(cfg, replace=True)["recovery_key"])
    with pytest.raises(backup.BackupError):
        backup.unpack(arc, backup._encode_private(other), tmp_path / "w1")
    bad = tmp_path / "bad.rdbk"
    bad.write_bytes(blob[:-40] + bytes([blob[-40] ^ 1]) + blob[-39:])
    (tmp_path / "w2").mkdir()
    with pytest.raises(backup.BackupError):
        backup.unpack(bad, key, tmp_path / "w2")
    trunc = tmp_path / "trunc.rdbk"
    trunc.write_bytes(blob[: len(blob) // 2])
    (tmp_path / "w3").mkdir()
    with pytest.raises(backup.BackupError):
        backup.unpack(trunc, key, tmp_path / "w3")
    # Clean host: a new, empty volume.
    env2 = cloud_env(tmp_path / "b")
    (tmp_path / "b" / "vol").mkdir(parents=True)
    cfg2 = load_cfg(env2, monkeypatch)
    base2 = Path(cfg2.keys_public).parent
    res = backup.restore(arc, key, cfg2, private_dirs={"discovery": base2 / "discovery", "approval": base2 / "approval"})
    db2 = storage.check(cfg2)
    assert res["items_withheld"] == scheduled
    # The new server keeps encrypting backups to the recovery key that was just used (its public half).
    assert res["recovery_key_reinstalled"] == backup.load_recipient(cfg2)[1] == out_kid
    # Unused approvals were already revoked inside the archive itself, and none is usable after the restore.
    assert db2.scalar("SELECT COUNT(*) FROM approvals WHERE revoked_at IS NULL AND consumed_at IS NULL") == 0
    assert db2.scalar("SELECT COUNT(*) FROM approvals WHERE revoke_reason LIKE 'backup copy%'") == scheduled
    assert db2.is_paused()[0] and (db2.get_control("live_mode") or {})["value"] == "0"
    assert not (db2.get_control("gmail_account") or {})["value"]
    assert db2.scalar("SELECT COUNT(*) FROM owner_sessions") == 0                 # sessions never travel in a backup
    assert db2.scalar("SELECT COUNT(*) FROM suppressions WHERE value='diya.kapoor@lotusledger.example'") == 1
    assert db2.scalar("SELECT COUNT(*) FROM contacts") == db.scalar("SELECT COUNT(*) FROM contacts")
    assert json.loads(db2.scalar("SELECT value FROM meta WHERE key='restore_lockdown'"))["backup_created_at"]
    # Nothing is replayed: even after resuming, revoked approvals cannot send.
    db2.set_control("pause_all", "0", "test resume", "test")
    w = SenderWorker(db2, keys, sim_transport=FakeTransport(db2))
    for _ in range(5):
        w.tick()
    assert db2.scalar("SELECT COUNT(*) FROM sim_outbox") == 0
    # A clean host has new signing keys: old seals no longer verify, so contacts need fresh discovery.
    from reachdesk.cloud import settings
    from reachdesk.gate import evidence_failures
    ct = db2.one("SELECT * FROM contacts WHERE email_evidence_id IS NOT NULL LIMIT 1")
    with db2.conn() as c:
        fails = evidence_failures(c, settings.keystore(cfg2, "sender"), ct["email_evidence_id"], ct["email"],
                                  ct["employer_id"], 30)
    assert fails and fails[0]["code"] == "evidence_invalid"


def test_previous_code_version_runs_on_the_migrated_database(tmp_path):
    """Rollback proof: the 0.2.0 schema code (migrations 001-003) still reads and uses a version-4 database."""
    import subprocess, sys, os
    home = tmp_path / "home"
    from reachdesk import config
    from reachdesk.db import open_db
    db = open_db(config.get_paths(home))
    assert db.schema_version() == 4
    ROOT = Path(__file__).resolve().parents[1]
    old = tmp_path / "v020"
    r = subprocess.run(["git", "-C", str(ROOT), "worktree", "add", "--detach", str(old), "eb8d8bd"], capture_output=True,
                       text=True)
    if r.returncode != 0:
        pytest.skip("git worktree of 0.2.0 not available: " + r.stderr[-200:])
    try:
        env = {**os.environ, "REACHDESK_TEST_MODE": "1", "PYTHONPATH": str(old)}
        for args in (["report"], ["connectors"], ["sender", "run", "--once"], ["pause"]):
            p = subprocess.run([sys.executable, "-m", "reachdesk", "--home", str(home), *args], cwd=str(old), env=env,
                               capture_output=True, text=True, timeout=120)
            assert p.returncode == 0, (args, p.stderr[-800:])
        assert open_db(config.get_paths(home)).schema_version() == 4      # 0.2.0 did not downgrade or rewrite it
    finally:
        subprocess.run(["git", "-C", str(ROOT), "worktree", "remove", "--force", str(old)], capture_output=True)


# ------------------------------------------------------------------------------------------------ laptop import
def test_importing_laptop_history_twice_keeps_the_most_restrictive_state(env, tmp_path, monkeypatch):
    from reachdesk import services
    from reachdesk.cloud import importer, storage

    # The laptop: a desktop ReachDesk with people, an opt-out and one live message accepted by Gmail.
    env.people_search()
    services.record_outcome(env.db, env.db.one("SELECT id FROM contacts WHERE name='Imran Patel'")["id"], "stop_contacting")
    rohan = env.db.one("SELECT * FROM contacts WHERE name='Rohan Shah'")
    now = clock.now_iso()
    env.db.execute("INSERT INTO batches(id, mode, sender_account, state, item_count, freeze_digest, created_at, approve_by) "
                   "VALUES('batch_l','live','me@example.com','approved',1,'d',?,?)", (now, now))
    env.db.execute("INSERT INTO batch_items(id, batch_id, seq, draft_id, draft_version, contact_id, employer_id, purpose, "
                   "to_addr, evidence_id, evidence_seal_sha256, from_addr, subject, body, scheduled_utc, window_start_utc, "
                   "window_end_utc, item_hash, state, updated_at) VALUES('item_l','batch_l',1,'d',1,?,?,'exploratory',?,"
                   "'ev','s','me@example.com','Is your Java team hiring?','Hi Rohan, ...',?,?,?,'h','accepted',?)",
                   (rohan["id"], rohan["employer_id"], rohan["email"], now, now, now, now))
    env.db.execute("INSERT INTO send_attempts(send_key, item_id, approval_id, worker_id, mode, transport, to_addr, from_addr, "
                   "employer_id, contact_id, state, claimed_at, dispatched_at) VALUES('k','item_l','a','w','live','gmail',"
                   "?, 'me@example.com', ?, ?, 'accepted', ?, ?)", (rohan["email"], rohan["employer_id"], rohan["id"], now, now))
    env.db.checkpoint("TRUNCATE")
    laptop_file = tmp_path / "laptop.sqlite3"
    laptop_file.write_bytes(env.paths.db.read_bytes())
    # The cloud: its own fresh discovery of the same companies (same deterministic ids), nobody contacted yet.
    cenv = cloud_env(tmp_path / "cloud")
    init_volume(cenv)
    cfg = load_cfg(cenv, monkeypatch)
    from reachdesk.cloud import schedules
    from reachdesk.cloud.fixtures import fixture_fetcher
    from reachdesk.cloud.worker import DiscoveryWorker
    from reachdesk.security.keys import KeyStore

    cdb = storage.check(cfg)
    base = Path(cfg.keys_public).parent
    ckeys = KeyStore(cfg.keys_public, use_keyring=False, manage_dir=False,
                     private_dirs={"discovery": base / "discovery", "approval": base / "approval"})
    schedules.create(cdb, {"countries": ["IN"], "views": ["india"], "sources": ["registry", "websites"]}, run_now=True)
    w = DiscoveryWorker(cdb, ckeys, cfg.home, fetcher=fixture_fetcher(cfg.home), allow_reserved=True, max_workers=2)
    while w.step():
        pass
    before = cdb.scalar("SELECT COUNT(*) FROM contacts")
    report = importer.dry_run(cdb, laptop_file)
    assert report["would_merge"]["people"] >= 1 and report["would_add"]["past_messages"] == 1
    assert any(c["kept"] == "do_not_contact" for c in report["conflicts"])
    assert cdb.scalar("SELECT COUNT(*) FROM imported_history") == 0                      # a dry run changes nothing
    first = importer.apply(cdb, laptop_file, Path(cfg.home) / "backups")
    assert first["added"]["past_messages"] == 1 and first["added"]["suppressions"] >= 1
    assert cdb.one("SELECT status FROM contacts WHERE name='Imran Patel'")["status"] == "do_not_contact"
    assert cdb.one("SELECT last_contacted_at FROM contacts WHERE name='Rohan Shah'")["last_contacted_at"]
    assert cdb.is_paused()[0]                                                              # paused after an import
    laptop_file.write_bytes(env.paths.db.read_bytes())
    again = importer.apply(cdb, laptop_file, Path(cfg.home) / "backups")
    assert sum(again["added"].values()) == 0                                              # importing twice adds nothing
    assert cdb.scalar("SELECT COUNT(*) FROM imported_history") == 1
    assert cdb.scalar("SELECT COUNT(*) FROM contacts") >= before
    # Imported history makes the checks stricter: Rohan counts as already contacted.
    from reachdesk import gate
    with cdb.conn() as c:
        ct = cdb.one("SELECT * FROM contacts WHERE name='Rohan Shah'")
        fails = gate.history_failures(c, ct, ct["employer_id"], "exploratory", 14)
    assert any(f["code"] == "already_contacted" for f in fails)


def test_backup_status_works_for_a_service_that_cannot_see_the_upload_url(tmp_path, monkeypatch):
    """On the VM the upload URL sits in a folder only the backup user can open; the web page must still load."""
    import dataclasses
    import pathlib

    from reachdesk.cloud import backup, storage

    env = cloud_env(tmp_path)
    init_volume(env)
    cfg = dataclasses.replace(load_cfg(env, monkeypatch), backup_upload_url_file=tmp_path / "secret" / "upload-url")
    db = storage.check(cfg)
    real_exists = pathlib.Path.exists

    def exists(self, *a, **k):
        if "secret" in self.parts:
            raise PermissionError(13, "Permission denied", str(self))
        return real_exists(self, *a, **k)

    monkeypatch.setattr(pathlib.Path, "exists", exists)
    assert backup.status(db, cfg)["upload_configured"] is False
    db.execute("INSERT INTO backup_log(id, kind, started_at, finished_at, status, uploaded_at) VALUES('bk_1','dr',"
               "'2026-12-20T00:00:00Z','2026-12-20T00:01:00Z','ok','2026-12-20T00:01:05Z')")
    assert backup.status(db, cfg)["upload_configured"] is True


def test_uploads_go_to_oracle_or_azure_write_only_links(tmp_path, monkeypatch):
    """The archive is PUT through the write-only link: an Oracle pre-authenticated request or an Azure SAS URL."""
    import dataclasses

    from reachdesk.cloud import backup, storage

    assert backup.object_url("https://objectstorage.ap-hyderabad-1.oraclecloud.com/p/tok/n/ns/b/bk/o/", "a.rdbk") == \
        "https://objectstorage.ap-hyderabad-1.oraclecloud.com/p/tok/n/ns/b/bk/o/a.rdbk"
    assert backup.object_url("https://acct.blob.core.windows.net/reachdesk-backups?sv=2022-11-02&si=w&sr=c&sig=x%2B",
                             "a.rdbk") == "https://acct.blob.core.windows.net/reachdesk-backups/a.rdbk?sv=2022-11-02&si=w&sr=c&sig=x%2B"
    for bad in ("http://acct.blob.core.windows.net/c?sig=x", "https://example.com/no-slash", "https://u:p@example.com/o/", ""):
        assert backup.object_url(bad, "a.rdbk") is None
    env = cloud_env(tmp_path)
    init_volume(env)
    link = tmp_path / "upload-url"
    cfg = dataclasses.replace(load_cfg(env, monkeypatch), backup_upload_url_file=link)
    db = storage.check(cfg)
    arc = tmp_path / "reachdesk-dr-20261221T000000Z.rdbk"
    arc.write_bytes(b"encrypted bytes")
    calls = []

    def put(url, body, headers):
        calls.append((url, headers))
        return 201, {"content-md5": headers["Content-MD5"]}

    db.execute("INSERT INTO backup_log(id, kind, started_at, status) VALUES('bk_az','dr','2026-12-21T00:00:00Z','ok')")
    link.write_text("https://acct.blob.core.windows.net/reachdesk-backups?sv=2022-11-02&sig=abc\n", encoding="utf-8")
    assert backup.upload_archive(db, cfg, "bk_az", arc, http_put=put) == "HTTP 201"
    url, headers = calls[-1]
    assert url == "https://acct.blob.core.windows.net/reachdesk-backups/reachdesk-dr-20261221T000000Z.rdbk?sv=2022-11-02&sig=abc"
    assert headers["x-ms-blob-type"] == "BlockBlob"
    assert db.scalar("SELECT uploaded_at FROM backup_log WHERE id='bk_az'")
    # A reply whose checksum does not match is not counted as stored off the VM.
    db.execute("INSERT INTO backup_log(id, kind, started_at, status) VALUES('bk_oci','dr','2026-12-21T00:00:00Z','ok')")
    link.write_text("https://objectstorage.example.oraclecloud.com/p/t/n/ns/b/bk/o/", encoding="utf-8")
    assert backup.upload_archive(db, cfg, "bk_oci", arc, http_put=lambda u, b, h: (200, {"opc-content-md5": "wrong"})) \
        == "HTTP 200 (not stored off-VM)"
    assert db.scalar("SELECT uploaded_at FROM backup_log WHERE id='bk_oci'") is None


def test_backup_timer_waits_for_the_recovery_key(tmp_path, monkeypatch):
    """The ten-minute timer must not fail before the owner has created a recovery key; a manual backup still does."""
    import argparse

    from reachdesk.cloud import cli, health, storage

    env = cloud_env(tmp_path)
    init_volume(env)
    cfg = load_cfg(env, monkeypatch)
    timer = argparse.Namespace(if_due=True, kind="dr", no_upload=True)
    assert cli.cmd_backup(timer) == 0
    db = storage.check(cfg)
    assert db.scalar("SELECT COUNT(*) FROM backup_log") == 0
    assert health.snapshot(db, cfg.home, False, cloud=True)["services"]["backup"]["detail"] == {"skipped": "no recovery key yet"}
    assert cli.cmd_backup(argparse.Namespace(if_due=False, kind="dr", no_upload=True)) == 5
