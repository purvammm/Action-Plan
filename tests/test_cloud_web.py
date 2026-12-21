"""Cloud web service: owner sign-in with passkeys, sessions, forged requests, recent authentication, safe mode.

Runs the production WSGI app in-process with a software passkey (tests/cloudkit.py)."""
import pytest

from cloudkit import ORIGIN, Client, SoftAuthenticator, apply_env, cloud_env, enroll, init_volume, reauth, sign_in
from reachdesk.util import clock


@pytest.fixture
def cloud(tmp_path, monkeypatch):
    clock.set_clock(clock.SystemClock())
    env = cloud_env(tmp_path)
    init_volume(env)
    apply_env(monkeypatch, env, role_key_dir=tmp_path / "vol" / "keys" / "approval")
    from reachdesk.cloud.web import create_app

    w = create_app()
    yield w
    from reachdesk.security.keys import set_process_role
    set_process_role("test")


def code(w) -> str:
    return w.app.auth.new_enrollment_code("test console")


def test_everything_private_is_closed_until_the_owner_enrolls(cloud):
    c = Client(cloud)
    for path in ("/api/today", "/api/people", "/api/find/people", "/api/history", "/api/activity", "/api/settings",
                 "/api/export/contacts.csv", "/api/backups", "/api/gmail/status", "/api/schedules"):
        st, _h, body = c.get(path)
        assert st == 401 and body.get("signin"), path
    st, h, body = c.get("/")
    assert st == 200 and b"ReachDesk" in body and "default-src 'none'" in h["content-security-policy"]
    st, _h, s = c.get("/api/auth/status")
    assert s == {**s, "owner": False, "signed_in": False}
    good = code(cloud)                                 # issued before the guessing starts
    st, _h, r = c.post("/api/auth/enroll/begin", {"code": "WRONG-CODE"})
    assert st == 403 and "not right" in r["error"]
    for _ in range(5):
        c.post("/api/auth/enroll/begin", {"code": "AAAAA-BBBBB-CCCCC-DDDDD"})
    st, _h, r = c.post("/api/auth/enroll/begin", {"code": good})
    assert st == 429                                   # throttled after repeated wrong codes, even with the right one
    st, _h, r = c.post("/api/auth/enroll/begin", {"code": code(cloud)})
    assert st == 200                                   # a new code from the console lifts the lockout


def test_enroll_sign_in_second_browser_and_sign_out_everywhere(cloud):
    phone = SoftAuthenticator()
    a = Client(cloud)
    out = enroll(a, code(cloud), phone)
    assert len(out["recovery_codes"]) == 10
    st, _h, s = a.get("/api/session")
    assert st == 200 and s["mode"] == "cloud"
    cookie = next(iter(a.cookies))
    assert cookie == "__Host-rd_session"
    # The enrollment code works once.
    b = Client(cloud)
    st, _h, r = b.post("/api/auth/enroll/begin", {"code": "ignored"})
    assert st == 403
    # A different browser signs in with the same passkey (synced or by QR from the phone).
    sign_in(b, phone)
    assert b.get("/api/today")[0] == 200
    st, _h, devices = b.get("/api/auth/devices")
    assert len(devices["sessions"]) == 2 and len(devices["passkeys"]) == 1
    st, _h, r = b.post("/api/auth/logout_all")
    assert st == 200 and r["sessions_ended"] == 2
    assert a.get("/api/today")[0] == 401 and b.get("/api/today")[0] == 401
    # A passkey assertion made for another site is refused.
    evil = Client(cloud)
    st, _h, r = evil.post("/api/auth/login/begin")
    st, _h, r2 = evil.post("/api/auth/login/finish", {"credential": phone.get(r["options"], origin="https://evil.example")})
    assert st == 401
    # Replaying a used challenge fails too.
    st, _h, r = evil.post("/api/auth/login/begin")
    cred = phone.get(r["options"])
    assert evil.post("/api/auth/login/finish", {"credential": cred})[0] == 200
    evil.cookies["__Host-rd_chal"] = "replayed"
    assert evil.post("/api/auth/login/finish", {"credential": cred})[0] == 400


def test_forged_and_cross_site_requests_are_refused(cloud):
    phone = SoftAuthenticator()
    c = Client(cloud)
    enroll(c, code(cloud), phone)
    good = {"on": True, "reason": "test"}
    assert c.post("/api/controls/pause", good)[0] == 200
    assert c.post("/api/controls/pause", good, headers={"Origin": None})[0] == 403
    assert c.post("/api/controls/pause", good, headers={"Origin": "https://evil.example"})[0] == 403
    assert c.post("/api/controls/pause", good, headers={"Sec-Fetch-Site": "cross-site"})[0] == 403
    assert c.post("/api/controls/pause", good, headers={"X-ReachDesk-CSRF": "nope"})[0] == 403
    assert c.post("/api/controls/pause", good, headers={"Content-Type": "text/plain"})[0] == 403
    assert c.get("/api/today", headers={"Host": "evil.example"})[0] == 421
    # No route accepts a recipient address, and unknown fields are rejected.
    st, _h, r = c.post("/api/batches/freeze", {"draft_ids": ["d"], "mode": "simulation", "to": "x@evil.example"})
    assert st == 400 and "unknown field" in r["error"]


def test_sensitive_actions_need_a_recent_passkey_check_but_pausing_never_does(cloud):
    phone = SoftAuthenticator()
    c = Client(cloud)
    enroll(c, code(cloud), phone)
    db = cloud.app.db
    db.execute("UPDATE owner_sessions SET auth_at=?", ("2000-01-01T00:00:00Z",))
    assert c.post("/api/controls/pause", {"on": True})[0] == 200                     # quick, no passkey needed
    st, _h, r = c.post("/api/controls/pause", {"on": False})
    assert st == 401 and r["reauth"]                                                   # resuming is sensitive
    st, _h, r = c.get("/api/export/contacts.csv")
    assert st == 401 and r["reauth"]
    assert c.post("/api/controls/live_mode", {"on": True})[1] and c.post("/api/controls/live_mode", {"on": True})[0] == 401
    reauth(c, phone)
    assert c.post("/api/controls/pause", {"on": False})[0] == 200
    st, _h, r = c.post("/api/controls/live_mode", {"on": True})
    assert st == 400 and "switched off on this server" in r["error"]                   # REACHDESK_GMAIL_ENABLED=0
    st, h, body = c.get("/api/export/contacts.csv")
    assert st == 200 and "attachment" in h["content-disposition"]


def test_recovery_code_gives_a_short_session_once(cloud):
    phone = SoftAuthenticator()
    c = Client(cloud)
    codes = enroll(c, code(cloud), phone)["recovery_codes"]
    other = Client(cloud)
    st, _h, r = other.post("/api/auth/recovery", {"code": codes[0].lower().replace("-", " ")})
    assert st == 200 and r["codes_left"] == 9
    other.refresh_csrf()
    st, _h, s = other.get("/api/session")
    assert st == 200 and s["auth_method"] == "recovery"
    # Add a new passkey (the phone was lost) using the recovery session.
    new_phone = SoftAuthenticator()
    st, _h, r = other.post("/api/auth/passkeys/add/begin")
    assert st == 200
    st, _h, r = other.post("/api/auth/passkeys/add/finish", {"credential": new_phone.create(r["options"]), "label": "new"})
    assert st == 200
    assert Client(cloud).post("/api/auth/recovery", {"code": codes[0]})[0] == 401      # used once
    fresh = Client(cloud)
    sign_in(fresh, new_phone)
    assert fresh.get("/api/today")[0] == 200


def test_saved_search_through_the_api_and_activity_checkpoint(cloud):
    phone = SoftAuthenticator()
    c = Client(cloud)
    enroll(c, code(cloud), phone)
    st, _h, r = c.post("/api/schedules", {"params": {"countries": ["IN"], "views": ["india", "remote"]},
                                          "name": "India + remote", "repeat": True, "interval_minutes": 360, "run_now": True})
    assert st == 200 and r["run_id"] and r["schedule"]["repeat"] and r["schedule"]["next_due_at"]
    sid = r["schedule"]["id"]
    st, _h, again = c.post(f"/api/schedules/{sid}/run_now")
    assert st == 200 and again["already_running"] and again["run_id"] == r["run_id"]   # double tap: one run
    st, _h, lst = c.get("/api/schedules")
    assert lst["rows"][0]["active_run"]["status"] == "queued"
    st, _h, act = c.get("/api/activity")
    assert st == 200 and "discovery" in act and act["health"]["warnings"]
    codes = {w["code"] for w in act["health"]["warnings"]}
    assert "worker_offline" in codes                    # a dead worker can never look like "Running"
    st, _h, ack = c.post("/api/activity/ack", {"until": act["generated_at"]})
    assert ack["acknowledged_at"] == act["generated_at"]
    st, _h, ack2 = c.post("/api/activity/ack", {"until": "2001-01-01T00:00:00Z"})
    assert ack2["acknowledged_at"] == act["generated_at"]   # an older tab cannot move the checkpoint back
    st, _h, recs = c.get("/api/activity/records?metric=new_people&window=all")
    assert st == 200 and recs["kind"] == "people"


def test_storage_problems_put_the_web_service_in_safe_mode(tmp_path, monkeypatch):
    env = cloud_env(tmp_path)
    apply_env(monkeypatch, env)
    (tmp_path / "vol").mkdir()
    from reachdesk.cloud.web import create_app

    w = create_app()
    c = Client(w)
    st, _h, body = c.get("/")
    assert st == 503 and b"stopped safely" in body and b"volume marker" in body
    st, _h, r = c.get("/healthz")
    assert st == 503 and r["ok"] is False
    assert not (tmp_path / "vol" / "home" / "db" / "reachdesk.sqlite3").exists()   # never creates a fresh database
    from reachdesk.security.keys import set_process_role
    set_process_role("test")


def test_server_warnings_show_on_the_server_only(tmp_path, monkeypatch):
    """The desktop app has no sender service, timer or backup service, so it must not warn about them."""
    from reachdesk.cloud import health, settings, storage

    clock.set_clock(clock.SystemClock())
    env = cloud_env(tmp_path)
    init_volume(env)
    apply_env(monkeypatch, env)
    db = storage.check(settings.load())
    server = {w["code"] for w in health.snapshot(db, tmp_path, False, cloud=True)["warnings"]}
    laptop = health.snapshot(db, tmp_path, False, cloud=False)
    assert {"sender_offline", "backup_stale"} <= server
    assert laptop["mode"] == "local" and not {w["code"] for w in laptop["warnings"]} & health.SERVER_ONLY


def test_a_stale_enrollment_code_explains_itself_and_never_locks_the_owner_out(cloud):
    """The owner came back after the code expired and tapped several times: each try says why, none counts as a guess,
    and a longer-lived code from the console still works almost a day later."""
    from datetime import timedelta

    clk = clock.FixedClock(clock.now())
    clock.set_clock(clk)
    try:
        c = Client(cloud)
        first = code(cloud)
        clk.advance(minutes=95)
        for _ in range(8):                             # more tries than the lockout allows
            st, _h, r = c.post("/api/auth/enroll/begin", {"code": first.lower()})
            assert st == 403 and "expired at" in r["error"] and "30 minutes" in r["error"], r
        day = cloud.app.auth.new_enrollment_code("test console", ttl=timedelta(hours=24))
        st, _h, r = c.post("/api/auth/enroll/begin", {"code": first})
        assert st == 403 and "a newer code replaced it" in r["error"]
        clk.advance(hours=23, minutes=50)
        out = enroll(c, day, SoftAuthenticator())
        assert len(out["recovery_codes"]) == 10
        st, _h, r = Client(cloud).post("/api/auth/enroll/begin", {"code": day})
        assert st == 403                               # used: it works once
        with pytest.raises(ValueError):
            cloud.app.auth.new_enrollment_code("test console", ttl=timedelta(hours=25))
    finally:
        clock.set_clock(clock.SystemClock())


def test_console_enrollment_code_lifetime(cloud, capsys):
    import argparse
    import re

    from reachdesk.cloud import cli

    assert cli.cmd_enroll_code(argparse.Namespace(minutes=2000)) == 2
    assert cli.cmd_enroll_code(argparse.Namespace(minutes=1440)) == 0
    out = capsys.readouterr().out
    assert "valid 1440 minutes" in out and "it works once" in out
    lines = [x.strip() for x in out.splitlines() if x.strip().count("-") == 3]     # what the proof scripts parse
    assert len(lines) == 1 and re.fullmatch(r"[A-Z2-9]{5}(-[A-Z2-9]{5}){3}", lines[0])
    row = cloud.app.auth.db.one("SELECT created_at, expires_at FROM enrollment_codes WHERE used_at IS NULL")
    assert (clock.parse_iso(row["expires_at"]) - clock.parse_iso(row["created_at"])).total_seconds() == 24 * 3600

