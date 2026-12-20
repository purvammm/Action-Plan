"""Security controls: SSRF guards, key roles, Gmail disabled in tests, local service auth/CSRF/Host, CSV formulas."""
import http.client
import json
import socket
import threading
import zlib
from http.server import ThreadingHTTPServer
from pathlib import Path

import pytest

from reachdesk import portability
from reachdesk.app_context import Context
from reachdesk.net.fetch import BlockedDestination, FetchError, HostPacer, SafeFetcher, _gunzip_limited, validate_url
from reachdesk.security import keys as keymod
from reachdesk.security.keys import KeyAccessError, set_process_role


@pytest.mark.parametrize("url", [
    "http://localhost/", "http://127.0.0.1/", "http://10.0.0.5/", "http://192.168.1.1/", "http://169.254.169.254/latest",
    "http://[::1]/", "file:///etc/passwd", "ftp://example.com/", "http://user:pw@example.com/", "http://example.com:8080/",
    "http://printer.local/", "http://intranet/", "javascript:alert(1)", "http://100.64.1.1/",
])
def test_unsafe_urls_blocked(url):
    with pytest.raises(BlockedDestination):
        validate_url(url)


def test_dns_to_private_address_blocked():
    f = SafeFetcher(resolver=lambda h, p: ["10.1.2.3"], pacer=HostPacer(0))
    with pytest.raises(BlockedDestination):
        f.get("https://rebind.example.com/")


def test_redirect_to_private_target_blocked():
    def transport(method, url, headers):
        if "start" in url:
            return 302, {"location": "http://127.0.0.1/admin"}, b""
        return 200, {}, b"ok"
    f = SafeFetcher(transport=transport, pacer=HostPacer(0))
    with pytest.raises(BlockedDestination):
        f.get("https://good.example.com/start")


def test_decompression_bomb_limited():
    bomb = zlib.compress(b"0" * 5_000_000)
    gz = zlib.compressobj(wbits=16 + zlib.MAX_WBITS)
    data = gz.compress(b"0" * 5_000_000) + gz.flush()
    with pytest.raises(FetchError):
        _gunzip_limited(data, 1_000_000)
    assert bomb


def test_key_roles(tmp_path):
    ks = keymod.KeyStore(tmp_path / "keys", use_keyring=False)
    ks.ensure_keys()
    set_process_role("server")
    with pytest.raises(KeyAccessError):
        ks.sign("discovery", b"x")                 # the UI service cannot mint evidence seals
    alg, kid, sig = ks.sign("approval", b"payload")
    set_process_role("sender")
    with pytest.raises(KeyAccessError):
        ks.sign("approval", b"x")                  # the sender cannot mint approvals
    assert ks.verify("approval", b"payload", sig, kid)
    set_process_role("discovery")
    with pytest.raises(KeyAccessError):
        ks.sign("approval", b"x")
    set_process_role("test")


def test_gmail_and_oauth_disabled_in_test_mode(tmp_path):
    from reachdesk.sender import gmail_auth
    from reachdesk.sender.transports import GmailTransport
    with pytest.raises(RuntimeError):
        GmailTransport(credentials=None)
    with pytest.raises(gmail_auth.AuthError):
        gmail_auth.run_oauth(tmp_path / "client.json")


def test_csv_formula_protection():
    for v in ["=HYPERLINK(\"x\")", "+1", "-1", "@SUM(A1)", "\tcmd"]:
        assert portability.csv_safe(v).startswith("'")
    assert portability.csv_safe("normal") == "normal"


def test_ui_never_uses_innerhtml():
    js = (Path(__file__).resolve().parents[1] / "reachdesk" / "web" / "app.js").read_text(encoding="utf-8")
    assert "innerHTML" not in js and "outerHTML" not in js and "insertAdjacentHTML" not in js and "eval(" not in js


@pytest.fixture
def server(env):
    from reachdesk.server.app import App, make_handler
    s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
    set_process_role("test")
    app = App(Context(paths=env.paths, db=env.db, keys=env.keys), port)
    httpd = ThreadingHTTPServer(("127.0.0.1", port), make_handler(app))
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    yield app, port
    httpd.shutdown()
    httpd.server_close()


def _req(port, method, path, headers=None, body=None):
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
    h = {"Host": f"127.0.0.1:{port}", **(headers or {})}
    c.request(method, path, body=body, headers=h)
    r = c.getresponse()
    data = r.read()
    out = (r.status, dict(r.getheaders()), data)
    c.close()
    return out


def _login(app, port):
    token = app.new_login_token()
    st, hdr, _ = _req(port, "GET", f"/login?t={token}")
    assert st == 303
    cookie = hdr["Set-Cookie"].split(";")[0]
    assert "HttpOnly" in hdr["Set-Cookie"] and "SameSite=Strict" in hdr["Set-Cookie"]
    st2, _, _ = _req(port, "GET", f"/login?t={token}")
    assert st2 == 403                                   # one-time link
    # A fresh, unused link replaces it in run/login-url.txt (used by `reachdesk open`).
    fresh = (app.ctx.paths.runtime / "login-url.txt").read_text(encoding="utf-8").strip().split("t=", 1)[1]
    assert fresh != token
    assert _req(port, "GET", f"/login?t={fresh}")[0] == 303
    st, _, body = _req(port, "GET", "/api/session", {"Cookie": cookie})
    return cookie, json.loads(body)["csrf"]


def test_local_service_auth_host_origin_csrf(server):
    app, port = server
    assert _req(port, "GET", "/api/today")[0] == 401
    assert _req(port, "GET", "/", {"Host": "evil.example:80"})[0] == 421      # DNS-rebinding guard
    cookie, csrf = _login(app, port)
    st, hdr, _ = _req(port, "GET", "/", {"Cookie": cookie})
    assert st == 200 and "default-src 'none'" in hdr["Content-Security-Policy"]
    body = json.dumps({"on": True, "reason": "test"}).encode()
    base = {"Cookie": cookie, "Content-Type": "application/json"}
    assert _req(port, "POST", "/api/controls/pause", base, body)[0] == 403                       # no CSRF
    assert _req(port, "POST", "/api/controls/pause", {**base, "X-ReachDesk-CSRF": csrf, "Origin": "https://evil.example"}, body)[0] == 403
    assert _req(port, "POST", "/api/controls/pause", {**base, "X-ReachDesk-CSRF": csrf, "Sec-Fetch-Site": "cross-site"}, body)[0] == 403
    assert _req(port, "POST", "/api/controls/pause", {**base, "X-ReachDesk-CSRF": csrf}, body)[0] == 200
    bad = json.dumps({"draft_ids": ["x"], "mode": "simulation", "to": "x@evil.example"}).encode()
    st, _, b = _req(port, "POST", "/api/batches/freeze", {**base, "X-ReachDesk-CSRF": csrf}, bad)
    assert st == 400 and b"unknown field" in b
    assert _req(port, "GET", "/api/today", {"Cookie": cookie})[0] == 200
