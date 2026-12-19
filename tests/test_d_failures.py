"""D. Copied approvals, double clicks, concurrency, crashes, uncertainty, expiry, Gmail state, pause, restore."""
import threading

import pytest

from reachdesk import batches, portability, services
from reachdesk.sender.transports import FakeTransport, SendOutcome
from reachdesk.sender.worker import SenderWorker
from reachdesk.util import clock


def _two_drafts(env):
    ds = env.drafts()
    return ds[0], ds[1]


def test_copied_approval_is_rejected(env):
    env.discover()
    a, b = _two_drafts(env)
    v, _ = env.freeze_approve([a["id"], b["id"]])
    ia, ib = v["items"][0]["id"], v["items"][1]["id"]
    appr_a = env.db.one("SELECT * FROM approvals WHERE item_id=?", (ia,))
    env.db.execute("DELETE FROM approvals WHERE item_id=?", (ib,))
    env.db.execute("INSERT INTO approvals(id, batch_id, item_id, nonce, payload, signature, key_id, alg, created_at, expires_at)"
                   " VALUES(?,?,?,?,?,?,?,?,?,?)", ("appr_copy", appr_a["batch_id"], ib, "copied-nonce", appr_a["payload"],
                                                   appr_a["signature"], appr_a["key_id"], appr_a["alg"], appr_a["created_at"],
                                                   appr_a["expires_at"]))
    env.run_sender(env.worker(), 600)
    sent = [r["item_id"] for r in env.db.all("SELECT item_id FROM sim_outbox")]
    assert ia in sent and ib not in sent
    assert "approval_invalid" in env.db.one("SELECT state_reason FROM batch_items WHERE id=?", (ib,))["state_reason"]


def test_double_clicked_approval_creates_one_grant(env):
    env.discover()
    a, _b = _two_drafts(env)
    v = batches.freeze(env.db, env.keys, env.paths, [a["id"]], "simulation")
    b = v["batch"]
    r1 = batches.approve(env.db, env.keys, b["id"], b["freeze_digest"], 1)
    r2 = batches.approve(env.db, env.keys, b["id"], b["freeze_digest"], 1)
    assert r1["approvals_created"] == 1 and r2["status"] == "already_approved"
    assert env.db.scalar("SELECT COUNT(*) FROM approvals") == 1


def test_wrong_digest_or_count_is_refused(env):
    env.discover()
    a, _b = _two_drafts(env)
    v = batches.freeze(env.db, env.keys, env.paths, [a["id"]], "simulation")
    with pytest.raises(batches.BatchError):
        batches.approve(env.db, env.keys, v["batch"]["id"], "0" * 64, 1)
    with pytest.raises(batches.BatchError):
        batches.approve(env.db, env.keys, v["batch"]["id"], v["batch"]["freeze_digest"], 2)


def test_concurrent_workers_send_once(env):
    env.discover()
    a, _b = _two_drafts(env)
    v, _ = env.freeze_approve([a["id"]])
    item = v["items"][0]["id"]
    env.clock.advance(minutes=30)
    w1, w2 = env.worker(worker_id="w1"), env.worker(worker_id="w2")
    assert w1.acquire_lease() and not w2.acquire_lease()     # lease: one active worker
    results = []
    barrier = threading.Barrier(2)

    def go(w):
        barrier.wait()
        results.append(w.process(item))                     # bypass the lease on purpose
    t1, t2 = threading.Thread(target=go, args=(w1,)), threading.Thread(target=go, args=(w2,))
    t1.start(); t2.start(); t1.join(); t2.join()
    assert env.db.scalar("SELECT COUNT(*) FROM sim_outbox") == 1
    assert env.db.scalar("SELECT COUNT(*) FROM send_attempts") == 1
    assert sorted(r["status"] for r in results)[0] in ("accepted",)


def test_worker_crash_after_handoff_never_resends(env):
    env.discover()
    a, _b = _two_drafts(env)
    v, _ = env.freeze_approve([a["id"]])
    env.clock.advance(minutes=30)
    w = env.worker(behaviour="crash_after_accept")
    with pytest.raises(SystemExit):
        w.tick()
    assert env.db.one("SELECT state FROM send_attempts")["state"] == "dispatching"
    w2 = env.worker()
    assert w2.recover() == 1
    env.run_sender(w2, 600)
    assert env.db.scalar("SELECT COUNT(*) FROM sim_outbox") == 1    # the one possible copy, never a second
    assert env.db.one("SELECT state FROM batch_items WHERE id=?", (v["items"][0]["id"],))["state"] == "unknown_check_sent"


def test_timeout_after_possible_acceptance_is_held_and_reconciled(env):
    env.discover()
    a, _b = _two_drafts(env)
    v, _ = env.freeze_approve([a["id"]])
    iid = v["items"][0]["id"]
    out = env.run_sender(env.worker(behaviour="uncertain_after_accept"), 600)
    assert [r["status"] for r in out] == ["uncertain"]
    assert env.db.one("SELECT state FROM batch_items WHERE id=?", (iid,))["state"] == "unknown_check_sent"
    env.run_sender(env.worker(), 600)
    assert env.db.scalar("SELECT COUNT(*) FROM sim_outbox") == 1
    services.reconcile(env.db, iid, found_in_sent=False)
    assert env.db.one("SELECT state FROM batch_items WHERE id=?", (iid,))["state"] == "not_sent_confirmed"
    env.run_sender(env.worker(), 600)
    assert env.db.scalar("SELECT COUNT(*) FROM sim_outbox") == 1    # no automatic retry even after reconciliation


def test_expired_freeze_and_expired_grant(env):
    env.discover()
    a, b = _two_drafts(env)
    v = batches.freeze(env.db, env.keys, env.paths, [a["id"]], "simulation")
    env.clock.advance(minutes=60)                                   # freeze TTL is 45 minutes
    with pytest.raises(batches.BatchError):
        batches.approve(env.db, env.keys, v["batch"]["id"], v["batch"]["freeze_digest"], 1)
    v2, _ = env.freeze_approve([b["id"]])
    end = clock.parse_iso(env.db.one("SELECT expires_at FROM approvals")["expires_at"])
    env.clock.set(end.replace(minute=end.minute) + __import__("datetime").timedelta(minutes=1))
    env.worker().tick()
    assert env.db.scalar("SELECT COUNT(*) FROM sim_outbox") == 0
    assert env.db.one("SELECT state FROM batch_items WHERE id=?", (v2["items"][0]["id"],))["state"] == "missed_needs_review"


class FakeLive:
    name = "gmail-fake"

    def __init__(self, db, account_ok=True):
        self.db, self.account_ok, self.sent = db, account_ok, []

    def verify_account(self, expected):
        return None if self.account_ok else "connected account differs"

    def send(self, raw, **kw):
        self.sent.append(kw)
        return SendOutcome("accepted", message_id="live-fake-1", detail="fake live accept")


def _enable_live_prereqs(env, account="purvam.test@example.com"):
    env.db.set_control("gmail_account", account, "test", "test")
    env.db.set_control("live_mode", "1", "test", "test")
    env.db.set_setting("profile_confirmed_at", clock.now_iso())
    env.db.set_setting("caps_confirmed", True)
    env.db.execute("UPDATE policy_checks SET user_confirmed_at=?", (clock.now_iso(),))


def test_live_needs_connection_and_simulation_never_becomes_live(env):
    env.discover()
    a, b = _two_drafts(env)
    with pytest.raises(batches.BatchError):
        batches.freeze(env.db, env.keys, env.paths, [a["id"]], "live")        # Gmail disconnected
    v_sim, _ = env.freeze_approve([a["id"]])                                   # simulation approval
    _enable_live_prereqs(env)
    live = FakeLive(env.db)
    w = SenderWorker(env.db, env.keys, sim_transport=FakeTransport(env.db), live_transport=live,
                     live_account="purvam.test@example.com")
    env.run_sender(w, 600)
    assert live.sent == []                                                      # simulation stayed simulation
    assert env.db.scalar("SELECT COUNT(*) FROM sim_outbox") == 1


def test_disconnected_gmail_and_wrong_sender(env):
    env.discover()
    a, b = _two_drafts(env)
    _enable_live_prereqs(env)
    v, _ = env.freeze_approve([a["id"]], mode="live")
    env.db.set_control("gmail_account", "", "disconnected", "test")           # disconnect
    live = FakeLive(env.db)
    w = SenderWorker(env.db, env.keys, live_transport=live, live_account="purvam.test@example.com")
    env.run_sender(w, 120)
    assert live.sent == []
    env.db.set_control("gmail_account", "purvam.test@example.com", "reconnected", "test")
    w2 = SenderWorker(env.db, env.keys, live_transport=live, live_account="someone.else@example.com")  # wrong sender
    env.run_sender(w2, 120)
    assert live.sent == []
    st = env.db.one("SELECT state, state_reason FROM batch_items WHERE id=?", (v["items"][0]["id"],))
    assert st["state"] == "withheld" and "wrong_sender" in st["state_reason"]


def test_live_path_with_fake_gmail_sends_exactly_the_approved_item(env):
    env.discover()
    a, _b = _two_drafts(env)
    _enable_live_prereqs(env)
    v, _ = env.freeze_approve([a["id"]], mode="live")
    live = FakeLive(env.db)
    w = SenderWorker(env.db, env.keys, live_transport=live, live_account="purvam.test@example.com")
    env.run_sender(w, 600)
    assert len(live.sent) == 1 and live.sent[0]["to_addr"] == v["items"][0]["to_addr"]


def test_stale_approval_is_withheld(env):
    env.discover()
    a, b = _two_drafts(env)
    v, _ = env.freeze_approve([a["id"], b["id"]])
    # (1) underlying evidence pointer replaced after approval
    other = env.db.one("SELECT id FROM evidence WHERE id<>? LIMIT 1", (env.db.one("SELECT email_evidence_id FROM contacts WHERE id=?",
                                                                                  (a["contact_id"],))["email_evidence_id"],))
    env.db.execute("UPDATE contacts SET email_evidence_id=? WHERE id=?", (other["id"], a["contact_id"]))
    # (2) evidence too old for the configured freshness limit
    env.db.set_setting("evidence_max_age_days", 0)
    env.run_sender(env.worker(), 60)
    assert env.db.scalar("SELECT COUNT(*) FROM sim_outbox") == 0
    reasons = [r["state_reason"] or "" for r in env.db.all("SELECT state_reason FROM batch_items")]
    assert any("evidence_changed" in r for r in reasons) or any("evidence_stale" in r for r in reasons)


def test_pause_just_before_dispatch(env, monkeypatch):
    env.discover()
    a, _b = _two_drafts(env)
    v, _ = env.freeze_approve([a["id"]])
    iid = v["items"][0]["id"]
    env.clock.advance(minutes=30)
    import reachdesk.sender.worker as wmod
    real = wmod.inspect_message

    def inspect_then_pause(*args, **kw):
        env.db.set_control("pause_all", "1", "user pressed pause", "test")
        return real(*args, **kw)
    monkeypatch.setattr(wmod, "inspect_message", inspect_then_pause)
    r = env.worker().process(iid)
    assert r["status"] == "waiting" and r["code"] == "paused"
    assert env.db.one("SELECT state FROM batch_items WHERE id=?", (iid,))["state"] == "scheduled"
    assert env.db.one("SELECT consumed_at FROM approvals WHERE item_id=?", (iid,))["consumed_at"] is None
    monkeypatch.setattr(wmod, "inspect_message", real)
    env.db.set_control("pause_all", "0", "resume", "test")
    assert env.worker().process(iid)["status"] == "accepted"


def test_restore_old_backup_does_not_restart_campaigns_or_erase_suppressions(env):
    env.discover()
    a, b = _two_drafts(env)
    old = env.paths.backups / "old.json"
    portability.export_backup(env.db, old)                       # backup taken before anything was approved
    v, _ = env.freeze_approve([a["id"], b["id"]])
    env.run_sender(env.worker(), 60 * 8)
    services.suppress(env.db, "address", "later.optout@payments.example", "opt-out after backup")
    sent_before = env.db.scalar("SELECT COUNT(*) FROM sim_outbox")
    portability.restore(env.db, old, env.paths.backups)
    assert env.db.scalar("SELECT COUNT(*) FROM batch_items WHERE state IN ('scheduled','pending_approval')") == 0
    assert env.db.one("SELECT * FROM suppressions WHERE value='later.optout@payments.example'")
    env.run_sender(env.worker(), 60 * 24)
    assert env.db.scalar("SELECT COUNT(*) FROM sim_outbox") == sent_before
