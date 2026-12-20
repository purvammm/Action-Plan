"""Cloud Gmail authorization: the sender-owned web OAuth flow, with Google replaced by fakes.

No request reaches Google: REACHDESK_TEST_MODE=1 makes the real HTTP client, ID-token verification and the Gmail
transport refuse to run, so these tests can only use the injected fakes."""
import json
from urllib.parse import parse_qs, urlsplit

import pytest

from cloudkit import Client, SoftAuthenticator, apply_env, cloud_env, enroll, init_volume, reauth
from reachdesk.util import clock

OWNER = "owner@example.com"
CLIENT_ID = "test-client.apps.googleusercontent.example"
SCOPES_OK = "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/gmail.send"


class FakeGoogle:
    def __init__(self):
        self.calls = []
        self.scope = SCOPES_OK
        self.email = OWNER
        self.nonce_override = None
        self.nonce = None

    def http(self, method, url, data=None):
        self.calls.append((method, url))
        if url.endswith("/token"):
            assert data["code_verifier"] and data["client_secret"] == "test-secret" and data["code"] == "auth-code"
            return 200, {"access_token": "at", "refresh_token": "rt-SECRET-123", "id_token": "idt", "scope": self.scope,
                         "expires_in": 3599, "token_type": "Bearer"}
        if url.endswith("/revoke"):
            return 200, {}
        return 404, {}

    def verify(self, token, client_id):
        return {"iss": "https://accounts.google.com", "aud": client_id, "sub": "1234567890",
                "email": self.email, "email_verified": True, "nonce": self.nonce_override or self.nonce}


@pytest.fixture
def setup(tmp_path, monkeypatch):
    clock.set_clock(clock.SystemClock())
    env = cloud_env(tmp_path, gmail=True, owner_gmail=OWNER)
    init_volume(env)
    apply_env(monkeypatch, env, role_key_dir=tmp_path / "vol" / "keys" / "approval")
    sec = tmp_path / "etc" / "sender"
    sec.mkdir(parents=True)
    (sec / "google_oauth_client.json").write_text(json.dumps({"web": {
        "client_id": CLIENT_ID, "client_secret": "test-secret",
        "redirect_uris": ["https://rd.example/oauth/gmail/callback"]}}))
    from reachdesk.cloud import gmail_web, settings
    from reachdesk.cloud.web import create_app

    w = create_app()
    cfg = settings.load()
    g = FakeGoogle()
    box = gmail_web.TokenBox(cfg.sender_secrets, cfg.sender_state)
    endpoint = gmail_web.OAuthEndpoint(w.app.db, cfg, box, http=g.http, verify_id_token=g.verify)
    phone = SoftAuthenticator()
    web = Client(w)
    enroll(web, w.app.auth.new_enrollment_code("test"), phone)
    yield {"web": web, "w": w, "endpoint": endpoint, "google": g, "box": box, "cfg": cfg, "db": w.app.db, "phone": phone}
    from reachdesk.security.keys import set_process_role
    set_process_role("test")


def start(s, cookies=None):
    st, _h, r = s["web"].post("/api/gmail/connect")
    assert st == 200, r
    oauth = Client(s["endpoint"])
    oauth.cookies = dict(s["web"].cookies) if cookies is None else cookies
    st, h, _ = oauth.get(r["url"])
    return oauth, st, h


def google_redirect(s, h):
    loc = urlsplit(h["location"])
    q = {k: v[0] for k, v in parse_qs(loc.query).items()}
    assert loc.netloc == "accounts.google.com"
    assert q["scope"] == "openid email https://www.googleapis.com/auth/gmail.send" and q["access_type"] == "offline"
    assert q["code_challenge_method"] == "S256" and q["login_hint"] == OWNER and q["redirect_uri"].endswith("/callback")
    s["google"].nonce = q["nonce"]
    return q


def test_connect_flow_stores_an_encrypted_token_and_never_turns_on_live_mode(setup):
    s = setup
    oauth, st, h = start(s)
    assert st == 303
    q = google_redirect(s, h)
    st, _h, page = oauth.get(f"/oauth/gmail/callback?state={q['state']}&code=auth-code&scope=x")
    assert st == 200 and b"is connected" in page
    db = s["db"]
    assert db.get_control("gmail_account")["value"] == OWNER
    assert (db.get_control("live_mode") or {}).get("value") != "1"
    raw = s["box"].token_file.read_text()
    assert "rt-SECRET-123" not in raw and s["box"].load()["refresh_token"] == "rt-SECRET-123"
    assert b"rt-SECRET" not in page and b"auth-code" not in page
    # The web service cannot read the token: its process holds no token key path and the status API shows none.
    st, _h, gs = s["web"].get("/api/gmail/status")
    assert gs["account"] == OWNER and "rt-SECRET" not in json.dumps(gs)
    # Replaying the same callback fails: state is single-use.
    st, _h, page = oauth.get(f"/oauth/gmail/callback?state={q['state']}&code=auth-code")
    assert st == 400


def test_invalid_state_wrong_session_and_expiry_are_refused(setup):
    s = setup
    oauth = Client(s["endpoint"])
    assert oauth.get("/oauth/gmail/callback?state=forged&code=auth-code")[0] == 400
    st, _h, r = s["web"].post("/api/gmail/connect")
    stranger = Client(s["endpoint"])                      # another browser without the owner's session
    assert stranger.get(r["url"])[0] == 400
    oauth2, st, h = start(s)
    q = google_redirect(s, h)
    s["db"].execute("UPDATE gmail_connect_requests SET expires_at='2000-01-01T00:00:00Z'")
    assert oauth2.get(f"/oauth/gmail/callback?state={q['state']}&code=auth-code")[0] == 400
    assert not s["box"].token_file.exists()


def test_wrong_account_extra_scopes_and_bad_nonce_store_nothing(setup):
    s = setup
    for change in ({"email": "someone.else@example.com"}, {"scope": SCOPES_OK + " https://www.googleapis.com/auth/gmail.readonly"},
                   {"nonce_override": "not-the-nonce"}):
        g = s["google"]
        g.email, g.scope, g.nonce_override = OWNER, SCOPES_OK, None
        for k, v in change.items():
            setattr(g, k, v)
        oauth, st, h = start(s)
        q = google_redirect(s, h)
        st, _h, page = oauth.get(f"/oauth/gmail/callback?state={q['state']}&code=auth-code")
        assert st == 400, change
        assert not s["box"].token_file.exists() and not (s["db"].get_control("gmail_account") or {}).get("value")


def test_home_screen_return_without_the_cookie_waits_for_confirmation(setup):
    s = setup
    oauth, st, h = start(s)
    q = google_redirect(s, h)
    safari = Client(s["endpoint"])                         # Google returned to Safari, not the Home Screen app
    st, _h, page = safari.get(f"/oauth/gmail/callback?state={q['state']}&code=auth-code")
    assert st == 200 and b"confirm the connection" in page
    db = s["db"]
    assert not (db.get_control("gmail_account") or {}).get("value")          # not usable yet
    st, _h, r = s["web"].post("/api/gmail/confirm", {"confirm": True})
    assert st == 200 and r["connected"] and db.get_control("gmail_account")["value"] == OWNER


def test_disconnect_and_revoke_go_through_the_sender(setup):
    from reachdesk.cloud import gmail_web

    s = setup
    oauth, st, h = start(s)
    q = google_redirect(s, h)
    oauth.get(f"/oauth/gmail/callback?state={q['state']}&code=auth-code")
    st, _h, r = s["web"].post("/api/gmail/revoke")
    assert st == 200 and not (s["db"].get_control("gmail_account") or {}).get("value")
    done = gmail_web.process_requests(s["db"], s["box"], s["cfg"], http=s["google"].http)
    assert done and "revoked at Google" in done[0]["result"] and not s["box"].token_file.exists()
    assert ("POST", "https://oauth2.googleapis.com/revoke") in s["google"].calls


def test_gmail_switch_off_blocks_connect_and_live_mode(tmp_path, monkeypatch):
    env = cloud_env(tmp_path, gmail=False)
    init_volume(env)
    apply_env(monkeypatch, env, role_key_dir=tmp_path / "vol" / "keys" / "approval")
    from reachdesk.cloud.web import create_app

    w = create_app()
    c = Client(w)
    phone = SoftAuthenticator()
    enroll(c, w.app.auth.new_enrollment_code("t"), phone)
    st, _h, r = c.post("/api/gmail/connect")
    assert st == 400 and "switched off" in r["error"]
    from reachdesk.security.keys import set_process_role
    set_process_role("test")
