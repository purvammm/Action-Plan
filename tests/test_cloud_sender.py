"""The cloud sender service keeps every desktop guarantee: fixed batches, one dispatch per tick, re-checks right
before hand-off, a single lease, unknown outcomes never retried, missed windows back to review, token failures
pause sending. Live mode is exercised only with a fake transport: zero real Gmail calls."""
import json
from types import SimpleNamespace

import pytest

from reachdesk import batches, services
from reachdesk.cloud import gmail_web
from reachdesk.cloud.sender_service import SenderService
from reachdesk.sender.transports import FakeTransport, SendOutcome


def cfg_for(tmp_path, gmail=False):
    return SimpleNamespace(sender_secrets=tmp_path / "secrets", sender_state=tmp_path / "state", gmail_enabled=gmail,
                           oauth_bind="127.0.0.1:0", cookie_prefix="__Host-", host="rd.example",
                           public_origin="https://rd.example", oauth_redirect_uri="https://rd.example/oauth/gmail/callback",
                           owner_gmail="owner@example.com", secure_cookies=True)


def three_approved(env, mode="simulation"):
    env.people_search()
    names = ["Rohan Shah", "Arjun Rao", "Oskar Lind"]
    for n in names:
        env.db.execute("UPDATE contacts SET purpose_approved=1 WHERE name=?", (n,))
    ids = [services.generate_draft(env.db, env.db.one("SELECT id FROM contacts WHERE name=?", (n,))["id"])["id"]
           for n in names]
    v, res = env.freeze_approve(ids, mode=mode)
    assert res["approvals_created"] == 3
    return ids, v


def test_only_the_unchanged_eligible_item_reaches_the_fake_transport(env, tmp_path):
    ids, v = three_approved(env)
    # The browser is closed now. Afterwards: one draft is edited, one address is suppressed.
    services.edit_draft(env.db, ids[0], subject="Is your Java team hiring?", body="Hi Rohan,\n\nChanged after approval.\n\n"
                        "Thanks,\nPurvam Prajapati")
    oskar = env.db.one("SELECT email FROM contacts WHERE name='Oskar Lind'")["email"]
    services.suppress(env.db, "address", oskar, "opt-out received")
    svc = SenderService(env.db, env.keys, cfg_for(tmp_path))
    svc.worker.sim = FakeTransport(env.db)
    sent = []
    for _ in range(0, 60 * 24 * 3, 5):
        env.clock.advance(minutes=5)
        sent += [r for r in svc.tick() if r.get("status") == "accepted"]
    assert len(sent) == 1
    item = env.db.one("SELECT * FROM batch_items WHERE id=?", (sent[0]["item_id"],))
    assert item["to_addr"] == env.db.one("SELECT email FROM contacts WHERE name='Arjun Rao'")["email"]
    states = {r["draft_id"]: r["state"] for r in env.db.all("SELECT draft_id, state FROM batch_items")}
    assert states[ids[0]] == "cancelled" and states[ids[2]] == "cancelled"
    att = env.db.one("SELECT * FROM send_attempts")
    sim = env.db.one("SELECT * FROM sim_outbox")
    assert att["raw_sha256"] == sim["raw_sha256"] and att["raw_size"] == sim["raw_size"]   # final bytes recorded
    # A second sender cannot dispatch while the first holds the lease.
    other = SenderService(env.db, env.keys, cfg_for(tmp_path))
    assert other.tick() == [{"status": "not_leader"}]


def test_lost_response_and_crash_after_hand_off_are_never_retried(env, tmp_path):
    three_approved(env)
    svc = SenderService(env.db, env.keys, cfg_for(tmp_path))
    svc.worker.sim = FakeTransport(env.db, behaviour="uncertain_after_accept")
    for _ in range(0, 60 * 24 * 3, 5):
        env.clock.advance(minutes=5)
        svc.tick()
    unknown = env.db.scalar("SELECT COUNT(*) FROM batch_items WHERE state='unknown_check_sent'")
    assert unknown == 3 and env.db.scalar("SELECT COUNT(*) FROM sim_outbox") == 3        # one hand-off each, no retry


def test_restart_after_a_possible_hand_off_marks_unknown(env, tmp_path):
    three_approved(env)
    svc = SenderService(env.db, env.keys, cfg_for(tmp_path))
    svc.worker.sim = FakeTransport(env.db, behaviour="crash_after_accept")
    with pytest.raises(SystemExit):
        for _ in range(0, 60 * 24, 5):
            env.clock.advance(minutes=5)
            svc.tick()
    assert env.db.scalar("SELECT COUNT(*) FROM send_attempts WHERE state='dispatching'") == 1
    env.clock.advance(minutes=10)                     # the old process is gone; its lease expires
    restarted = SenderService(env.db, env.keys, cfg_for(tmp_path))
    restarted.worker.sim = FakeTransport(env.db)
    assert restarted.worker.acquire_lease()
    assert restarted.worker.recover() == 1
    for _ in range(0, 60 * 24 * 3, 5):
        env.clock.advance(minutes=5)
        restarted.tick()
    first = env.db.one("SELECT item_id FROM send_attempts ORDER BY id LIMIT 1")["item_id"]
    assert env.db.one("SELECT state FROM batch_items WHERE id=?", (first,))["state"] == "unknown_check_sent"
    assert env.db.scalar("SELECT COUNT(*) FROM sim_outbox WHERE item_id=?", (first,)) == 1


def test_missed_window_goes_back_to_review(env, tmp_path):
    three_approved(env)
    env.clock.advance(days=12)                         # the VM was off past every approved window
    svc = SenderService(env.db, env.keys, cfg_for(tmp_path))
    svc.worker.sim = FakeTransport(env.db)
    for _ in range(4):
        svc.tick()
    assert env.db.scalar("SELECT COUNT(*) FROM batch_items WHERE state='missed_needs_review'") == 3
    assert env.db.scalar("SELECT COUNT(*) FROM sim_outbox") == 0


class FakeLive:
    """Stands in for GmailTransport. No network: it only returns outcomes."""
    name = "gmail"

    def __init__(self, outcome):
        self.outcome = outcome
        self.sent = []

    def verify_account(self, expected):
        return None

    def send(self, raw, **kw):
        self.sent.append(kw["to_addr"])
        return self.outcome


def _go_live(env, tmp_path):
    db = env.db
    db.set_setting("caps_confirmed", True)
    db.set_setting("profile_confirmed_at", "2026-12-20T00:00:00Z")
    db.execute("UPDATE policy_checks SET user_confirmed_at='2026-12-20T00:00:00Z'")
    db.set_control("gmail_account", "owner@example.com", "test", "test")
    db.set_control("live_mode", "1", "test", "test")
    cfg = cfg_for(tmp_path, gmail=True)
    (tmp_path / "secrets").mkdir(parents=True, exist_ok=True)
    (tmp_path / "secrets" / "google_oauth_client.json").write_text(json.dumps({"web": {
        "client_id": "cid", "client_secret": "sec", "redirect_uris": [cfg.oauth_redirect_uri]}}))
    gmail_web.TokenBox(cfg.sender_secrets, cfg.sender_state).save(
        {"refresh_token": "rt", "scopes": [], "client_id": "cid", "account": {"email": "owner@example.com"}})
    return cfg


def test_revoked_gmail_credentials_pause_sending_visibly(env, tmp_path):
    cfg = _go_live(env, tmp_path)
    three_approved(env, mode="live")
    fake = FakeLive(SendOutcome("rejected", detail="Gmail authentication failed (not sent)",
                                pause_reason="Gmail authentication failed"))
    svc = SenderService(env.db, env.keys, cfg, live_factory=lambda creds: fake)
    for _ in range(0, 60 * 24 * 3, 5):
        env.clock.advance(minutes=5)
        svc.tick()
    paused, why = env.db.is_paused()
    assert paused and "authentication" in why.lower()
    assert len(fake.sent) == 1                                   # it stopped after the first refusal
    assert env.db.scalar("SELECT COUNT(*) FROM batch_items WHERE state='failed_not_sent'") == 1


def test_live_needs_the_server_switch_and_a_confirmed_account(env, tmp_path):
    cfg = _go_live(env, tmp_path)
    three_approved(env, mode="live")
    fake = FakeLive(SendOutcome("accepted", message_id="m1", detail="accepted"))
    cfg.gmail_enabled = False                                    # REACHDESK_GMAIL_ENABLED=0 on the server
    svc = SenderService(env.db, env.keys, cfg, live_factory=lambda creds: fake)
    for _ in range(0, 60 * 24, 5):
        env.clock.advance(minutes=5)
        svc.tick()
    assert fake.sent == []
    cfg.gmail_enabled = True
    env.db.set_control("gmail_account", "", "disconnected", "test")   # account no longer confirmed
    for _ in range(0, 60 * 6, 5):
        env.clock.advance(minutes=5)
        svc.tick()
    assert fake.sent == []
