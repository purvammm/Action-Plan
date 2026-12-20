"""Gmail authorization in cloud mode, owned by the sender service (the web service never sees a Google token).

1. The signed-in owner (recent passkey check) presses Connect Gmail. The web service stores a single-use connection
   request bound to that session (hash only) and sends the browser to /oauth/gmail/start?req=…
2. The sender's endpoint accepts the request only with the same session cookie, creates state, nonce and a PKCE
   verifier (kept encrypted with the sender's own key), sets a short SameSite=Lax cookie for the return trip and
   redirects to Google for gmail.send + openid + email with offline access.
3. On /oauth/gmail/callback the sender checks the state (single use, 10 minutes), exchanges the code on the server
   with the client secret only it can read, verifies the ID token (signature, audience, issuer, expiry, nonce,
   verified email), checks that the granted scopes are exactly those requested and that the account is the one
   expected, encrypts the refresh token for itself and records the account. Live mode is never switched on here.
4. If the callback comes back without the Lax cookie (an iPhone Home Screen app has a cookie jar separate from
   Safari), nothing is weakened: the connection waits as "pending" until you confirm it inside the signed-in app.
"""
from __future__ import annotations

import base64
import hashlib
import json
import os
import secrets
from http.cookies import SimpleCookie
from pathlib import Path
from urllib.parse import parse_qs, urlencode

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from .. import config
from ..db import Database
from ..util import clock
from ..util.logs import log
from ..util.text import jdumps, jloads
from .auth import OwnerAuth, token_hash

CONNECT_TTL_MINUTES = 10
GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN = "https://oauth2.googleapis.com/token"
GOOGLE_REVOKE = "https://oauth2.googleapis.com/revoke"
GOOGLE_ISSUERS = ("https://accounts.google.com", "accounts.google.com")
REQUESTED_SCOPES = ["openid", "email", config.GMAIL_SEND_SCOPE]
ALLOWED_SCOPES = {"openid", "email", "https://www.googleapis.com/auth/userinfo.email", config.GMAIL_SEND_SCOPE}
TOKEN_AAD = b"reachdesk-gmail-token-v1"
VERIFIER_AAD = b"reachdesk-pkce-v1"


class OAuthError(RuntimeError):
    pass


# ------------------------------------------------------------------------------------------------ web side
def create_connect_request(db: Database, session_hash: str) -> str:
    """Called by the web service for a signed-in, recently authenticated owner. Returns the start URL."""
    rid = secrets.token_urlsafe(24)
    now = clock.now()
    from datetime import timedelta

    db.execute("DELETE FROM gmail_connect_requests WHERE expires_at < ?", (clock.iso(now - timedelta(days=1)),))
    db.execute("INSERT INTO gmail_connect_requests(id_hash, session_hash, created_at, expires_at) VALUES(?,?,?,?)",
               (token_hash(rid), session_hash, clock.iso(now), clock.iso(now + timedelta(minutes=CONNECT_TTL_MINUTES))))
    db.audit("user", "gmail.connect_requested", None, None, None)
    return f"/oauth/gmail/start?{urlencode({'req': rid})}"


def confirm_pending(db: Database, confirm: bool) -> dict:
    """Confirm (or discard) a connection that finished outside this browser's session (Home Screen app case)."""
    from ..sender.worker import invalidate_pending_live

    pending = jloads((db.get_control("gmail_pending") or {}).get("value"), None)
    if not pending:
        return {"ok": False, "note": "Nothing is waiting for confirmation."}
    db.execute("DELETE FROM controls WHERE key='gmail_pending'")
    if not confirm:
        db.execute("INSERT INTO sender_requests(id, kind, created_at) VALUES(?,?,?)",
                   ("sreq_" + secrets.token_hex(8), "disconnect", clock.now_iso()))
        db.audit("user", "gmail.pending_discarded", None, None, {"account": pending.get("email")})
        return {"ok": True, "connected": False, "note": "Discarded; the sender deletes the token."}
    prev = (db.get_control("gmail_account") or {}).get("value")
    if prev and prev != pending["email"]:
        invalidate_pending_live(db, f"switched from {prev} to {pending['email']}")
        db.set_control("live_mode", "0", "Gmail account changed", "user")
    db.set_control("gmail_account", pending["email"], "connected via Google (confirmed in the app)", "user")
    db.set_control("gmail_scopes", jdumps(pending.get("scopes") or []), None, "user")
    db.set_control("gmail_last_auth", pending.get("at") or clock.now_iso(), None, "user")
    return {"ok": True, "connected": True, "account": pending["email"], "note": "Connected. Live mode is still off."}


# ------------------------------------------------------------------------------------------------ sender side
class TokenBox:
    """The refresh token, encrypted with a key only the sender's Unix user can read (kept on the boot disk, while
    the ciphertext lives on the data volume, so a copy of either alone is useless)."""

    def __init__(self, secrets_dir: Path | None, state_dir: Path | None):
        if not secrets_dir or not state_dir:
            raise OAuthError("REACHDESK_SENDER_SECRETS and REACHDESK_SENDER_STATE must be set for the sender")
        self.secrets_dir, self.state_dir = Path(secrets_dir), Path(state_dir)
        self.key_file = self.secrets_dir / "token.key"
        self.token_file = self.state_dir / "gmail-token.enc"

    def _key(self) -> bytes:
        if not self.key_file.exists():
            self.secrets_dir.mkdir(parents=True, exist_ok=True)
            fd = os.open(str(self.key_file), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, "wb") as fh:
                fh.write(AESGCM.generate_key(bit_length=256))
        data = self.key_file.read_bytes()
        if len(data) != 32:
            raise OAuthError("the sender's token key file is damaged")
        return data

    def seal(self, data: bytes, aad: bytes) -> str:
        nonce = secrets.token_bytes(12)
        return base64.b64encode(nonce + AESGCM(self._key()).encrypt(nonce, data, aad)).decode("ascii")

    def open(self, blob: str, aad: bytes) -> bytes:
        raw = base64.b64decode(blob)
        return AESGCM(self._key()).decrypt(raw[:12], raw[12:], aad)

    def save(self, payload: dict) -> None:
        self.state_dir.mkdir(parents=True, exist_ok=True)
        tmp = self.token_file.with_suffix(".tmp")
        fd = os.open(str(tmp), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="ascii") as fh:
            fh.write(self.seal(json.dumps(payload).encode("utf-8"), TOKEN_AAD))
        os.replace(tmp, self.token_file)

    def load(self) -> dict | None:
        if not self.token_file.exists():
            return None
        try:
            return json.loads(self.open(self.token_file.read_text(encoding="ascii"), TOKEN_AAD))
        except Exception as exc:  # noqa: BLE001 - tampered or wrong key: treat as no token
            log.error("Gmail token unreadable: %s", exc.__class__.__name__)
            return None

    def delete(self) -> bool:
        try:
            self.token_file.unlink()
            return True
        except FileNotFoundError:
            return False


def load_client(cfg) -> dict:
    """The Google 'Web application' OAuth client (created in Personal mode, see docs/GMAIL_SETUP.md)."""
    f = Path(cfg.sender_secrets or "") / "google_oauth_client.json"
    if not f.exists():
        raise OAuthError(f"OAuth client file missing: put your Web application client JSON at {f}")
    data = json.loads(f.read_text(encoding="utf-8"))
    web = data.get("web")
    if not web or not web.get("client_id") or not web.get("client_secret"):
        raise OAuthError("the OAuth client file must be for a 'Web application' client (it has no 'web' section)")
    if cfg.oauth_redirect_uri not in (web.get("redirect_uris") or []):
        raise OAuthError(f"add exactly {cfg.oauth_redirect_uri} as an authorized redirect URI of the client, then "
                         "download the JSON again")
    return web


def _default_http(method: str, url: str, data: dict | None = None):
    if os.environ.get("REACHDESK_TEST_MODE") == "1":
        raise OAuthError("network calls to Google are disabled in test mode")
    import requests

    r = requests.request(method, url, data=data, timeout=20)
    try:
        body = r.json()
    except ValueError:
        body = {}
    return r.status_code, body


def _default_verify(id_token: str, client_id: str) -> dict:
    if os.environ.get("REACHDESK_TEST_MODE") == "1":
        raise OAuthError("ID token verification against Google is disabled in test mode")
    from google.auth.transport.requests import Request
    from google.oauth2 import id_token as gid

    return gid.verify_oauth2_token(id_token, Request(), audience=client_id)


def _page(title: str, text: str, status: str = "200 OK", refresh: bool = False):
    refresh_tag = '<meta http-equiv="refresh" content="3;url=/#settings">' if refresh else ""
    html = (f"<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" "
            f"content=\"width=device-width, initial-scale=1\">{refresh_tag}<title>{title}</title></head><body>"
            f"<h1>{title}</h1><p>{text}</p><p><a href=\"/#settings\">Return to ReachDesk</a></p></body></html>").encode()
    headers = [("Content-Type", "text/html; charset=utf-8"), ("Content-Length", str(len(html))), ("Cache-Control", "no-store"),
               ("Referrer-Policy", "no-referrer"), ("Content-Security-Policy", "default-src 'none'; base-uri 'none'"),
               ("X-Frame-Options", "DENY"), ("X-Content-Type-Options", "nosniff")]
    return status, headers, [html]


class OAuthEndpoint:
    """WSGI app served by the sender on a Unix socket (Caddy routes /oauth/gmail/* to it)."""

    def __init__(self, db: Database, cfg, box: TokenBox, *, http=None, verify_id_token=None):
        self.db, self.cfg, self.box = db, cfg, box
        self.http = http or _default_http
        self.verify_id_token = verify_id_token or _default_verify
        self.cookie = f"{cfg.cookie_prefix}rd_oauth"

    def __call__(self, environ, start_response):
        path = environ.get("PATH_INFO") or ""
        try:
            if (environ.get("HTTP_HOST") or "").lower() != self.cfg.host:
                status, headers, body = "421 Misdirected Request", [("Content-Type", "text/plain")], [b"Misdirected request"]
            elif environ.get("REQUEST_METHOD") != "GET":
                status, headers, body = "405 Method Not Allowed", [("Content-Type", "text/plain")], [b"GET only"]
            elif path == "/oauth/gmail/start":
                status, headers, body = self.start(environ)
            elif path == "/oauth/gmail/callback":
                status, headers, body = self.callback(environ)
            else:
                status, headers, body = "404 Not Found", [("Content-Type", "text/plain")], [b"not found"]
        except OAuthError as exc:
            status, headers, body = _page("Gmail was not connected", str(exc), "400 Bad Request")
        except Exception as exc:  # pragma: no cover - logged without query strings or tokens
            log.error("oauth endpoint error on %s: %s", path, exc.__class__.__name__)
            status, headers, body = _page("Gmail was not connected", "Something went wrong; nothing was stored. Try again.",
                                          "500 Internal Server Error")
        start_response(status, headers)
        return body

    def _cookies(self, environ) -> dict:
        c = SimpleCookie()
        try:
            c.load(environ.get("HTTP_COOKIE") or "")
        except Exception:
            return {}
        return {k: v.value for k, v in c.items()}

    def start(self, environ):
        q = parse_qs(environ.get("QUERY_STRING") or "")
        rid = (q.get("req") or [""])[0]
        cookies = self._cookies(environ)
        sess = OwnerAuth(self.db, self.cfg).session(cookies.get(f"{self.cfg.cookie_prefix}rd_session"))
        row = self.db.one("SELECT * FROM gmail_connect_requests WHERE id_hash=?", (token_hash(rid),)) if rid else None
        if not row or row["started_at"] or row["used_at"] or clock.parse_iso(row["expires_at"]) < clock.now():
            raise OAuthError("This connection link expired or was already used. Press Connect Gmail again in ReachDesk.")
        if not sess or sess["id_hash"] != row["session_hash"]:
            raise OAuthError("Open this from the ReachDesk window where you pressed Connect Gmail (you must be signed in).")
        client = load_client(self.cfg)
        state, nonce, verifier, ck = (secrets.token_urlsafe(32), secrets.token_urlsafe(24), secrets.token_urlsafe(64),
                                      secrets.token_urlsafe(24))
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode("ascii")).digest()).rstrip(b"=").decode("ascii")
        n = self.db.execute("UPDATE gmail_connect_requests SET started_at=?, state_hash=?, nonce=?, verifier_enc=?, "
                            "cookie_hash=? WHERE id_hash=? AND started_at IS NULL",
                            (clock.now_iso(), token_hash(state), nonce, self.box.seal(verifier.encode(), VERIFIER_AAD),
                             token_hash(ck), row["id_hash"]))
        if n != 1:
            raise OAuthError("This connection link was already used. Press Connect Gmail again.")
        params = {"client_id": client["client_id"], "redirect_uri": self.cfg.oauth_redirect_uri, "response_type": "code",
                  "scope": " ".join(REQUESTED_SCOPES), "access_type": "offline", "prompt": "consent",
                  "include_granted_scopes": "false", "state": state, "nonce": nonce, "code_challenge": challenge,
                  "code_challenge_method": "S256"}
        if self.cfg.owner_gmail:
            params["login_hint"] = self.cfg.owner_gmail
        cookie = f"{self.cookie}={ck}; Path=/; HttpOnly; SameSite=Lax; Max-Age={CONNECT_TTL_MINUTES * 60}"
        if self.cfg.secure_cookies:
            cookie += "; Secure"
        return "303 See Other", [("Location", f"{GOOGLE_AUTH}?{urlencode(params)}"), ("Set-Cookie", cookie),
                                 ("Cache-Control", "no-store"), ("Referrer-Policy", "no-referrer"), ("Content-Length", "0")], [b""]

    def callback(self, environ):
        q = {k: v[0] for k, v in parse_qs(environ.get("QUERY_STRING") or "").items()}
        state = q.get("state", "")
        clear = f"{self.cookie}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" + ("; Secure" if self.cfg.secure_cookies else "")
        with self.db.tx() as c:
            row = c.execute("SELECT * FROM gmail_connect_requests WHERE state_hash=?", (token_hash(state),)).fetchone() \
                if state else None
            if not row or row["used_at"] or clock.parse_iso(row["expires_at"]) < clock.now():
                raise OAuthError("This Google response is not one ReachDesk asked for, or it expired. Press Connect Gmail "
                                 "again.")
            c.execute("UPDATE gmail_connect_requests SET used_at=? WHERE id_hash=?", (clock.now_iso(), row["id_hash"]))
        if q.get("error"):
            self._result(row, f"google: {q['error'][:60]}")
            raise OAuthError(f"Google did not grant access ({q['error'][:60]}). Nothing was stored.")
        bound = token_hash(self._cookies(environ).get(self.cookie, "-")) == row["cookie_hash"]
        client = load_client(self.cfg)
        verifier = self.box.open(row["verifier_enc"], VERIFIER_AAD).decode("ascii")
        status, tok = self.http("POST", GOOGLE_TOKEN, {"code": q.get("code", ""), "client_id": client["client_id"],
                                                       "client_secret": client["client_secret"],
                                                       "redirect_uri": self.cfg.oauth_redirect_uri,
                                                       "grant_type": "authorization_code", "code_verifier": verifier})
        if status != 200 or not tok.get("refresh_token") or not tok.get("id_token"):
            self._result(row, f"token exchange failed ({status})")
            raise OAuthError(f"Google's token exchange failed (HTTP {status}). Nothing was stored; try again.")
        granted = set((tok.get("scope") or "").split())
        if config.GMAIL_SEND_SCOPE not in granted:
            self._result(row, "gmail.send not granted")
            raise OAuthError("Google did not grant permission to send. Nothing was stored.")
        if granted - ALLOWED_SCOPES:
            self._result(row, "extra scopes")
            raise OAuthError(f"The token carries more access than ReachDesk asked for ({sorted(granted - ALLOWED_SCOPES)}). "
                             "Remove ReachDesk at myaccount.google.com/permissions and connect again.")
        claims = self.verify_id_token(tok["id_token"], client["client_id"])
        if claims.get("iss") not in GOOGLE_ISSUERS or claims.get("aud") != client["client_id"]:
            raise OAuthError("The identity token is not from Google for this client.")
        if claims.get("nonce") != row["nonce"]:
            self._result(row, "nonce mismatch")
            raise OAuthError("The identity token does not match this request.")
        email = (claims.get("email") or "").lower()
        if not email or not claims.get("email_verified"):
            raise OAuthError("Google did not return a verified email address.")
        if self.cfg.owner_gmail and email != self.cfg.owner_gmail:
            self._result(row, "unexpected account")
            raise OAuthError(f"You signed in as {email}, but this ReachDesk is set up for {self.cfg.owner_gmail}. "
                             "Nothing was stored.")
        self.box.save({"refresh_token": tok["refresh_token"], "scopes": sorted(granted), "client_id": client["client_id"],
                       "account": {"email": email, "sub": claims.get("sub")}, "connected_at": clock.now_iso()})
        self._connected(row, email, sorted(granted), claims.get("sub"), bound)
        if bound:
            return self._done(f"{email} is connected. Live mode is still off.", clear)
        return self._done(f"Almost done: open ReachDesk and confirm the connection for {email} in Settings → Gmail. "
                          "(The app you started from keeps its own sign-in, so it asks you to confirm.)", clear)

    def _done(self, text: str, clear_cookie: str):
        status, headers, body = _page("Gmail", text, refresh=True)
        return status, headers + [("Set-Cookie", clear_cookie)], body

    def _result(self, row: dict, result: str) -> None:
        self.db.execute("UPDATE gmail_connect_requests SET result=? WHERE id_hash=?", (result[:120], row["id_hash"]))

    def _connected(self, row: dict, email: str, scopes: list, sub: str | None, bound: bool) -> None:
        from ..sender.worker import invalidate_pending_live

        self._result(row, "connected" if bound else "pending confirmation")
        prev = (self.db.get_control("gmail_account") or {}).get("value")
        if bound:
            if prev and prev != email:
                invalidate_pending_live(self.db, f"switched from {prev} to {email}")
                self.db.set_control("live_mode", "0", "Gmail account changed", "sender")
            self.db.set_control("gmail_account", email, "connected via Google (web client, gmail.send + identity)", "sender")
            self.db.set_control("gmail_scopes", jdumps(scopes), None, "sender")
            self.db.set_control("gmail_last_auth", clock.now_iso(), None, "sender")
            self.db.set_control("gmail_health", "ok", "authorized just now", "sender")
            self.db.execute("DELETE FROM controls WHERE key='gmail_pending'")
        else:
            if prev and prev != email:
                invalidate_pending_live(self.db, f"a new account {email} is waiting for confirmation")
                self.db.set_control("live_mode", "0", "Gmail account changing", "sender")
            self.db.set_control("gmail_account", "", "waiting for you to confirm the new connection", "sender")
            self.db.set_control("gmail_pending", jdumps({"email": email, "sub": sub, "scopes": scopes, "at": clock.now_iso()}),
                                "confirm in Settings → Gmail", "sender")
        self.db.audit("sender", "gmail.connected", None, None, {"bound_to_session": bound})


def credentials(box: TokenBox, cfg, db: Database):
    """google-auth Credentials for the confirmed account, or (None, None)."""
    data = box.load()
    if not data:
        return None, None
    acct = (data.get("account") or {}).get("email")
    if not acct or (db.get_control("gmail_account") or {}).get("value") != acct:
        return None, None
    from google.oauth2.credentials import Credentials

    client = load_client(cfg)
    creds = Credentials(token=None, refresh_token=data["refresh_token"], client_id=client["client_id"],
                        client_secret=client["client_secret"], token_uri=GOOGLE_TOKEN, scopes=data.get("scopes"))
    return creds, acct


def process_requests(db: Database, box: TokenBox, cfg, http=None) -> list[dict]:
    """Disconnect, revoke and connection checks the web service queued for the sender."""
    http = http or _default_http
    out = []
    for r in db.all("SELECT * FROM sender_requests WHERE processed_at IS NULL ORDER BY created_at LIMIT 10"):
        result = "done"
        try:
            if r["kind"] in ("disconnect", "revoke"):
                data = box.load()
                if r["kind"] == "revoke" and data:
                    st, _ = http("POST", GOOGLE_REVOKE, {"token": data["refresh_token"]})
                    result = "revoked at Google" if st == 200 else f"Google answered HTTP {st}; local token deleted"
                result = (result + "; token deleted") if box.delete() else (result + "; no token was stored")
                db.set_control("gmail_health", "disconnected", result[:120], "sender")
            elif r["kind"] == "check":
                result = check_connection(db, box, cfg)
        except Exception as exc:  # noqa: BLE001
            result = f"failed: {exc.__class__.__name__}"
        db.execute("UPDATE sender_requests SET processed_at=?, result=? WHERE id=?", (clock.now_iso(), result[:200], r["id"]))
        out.append({"id": r["id"], "kind": r["kind"], "result": result})
    return out


def check_connection(db: Database, box: TokenBox, cfg) -> str:
    from ..sender.transports import GmailTransport

    creds, acct = credentials(box, cfg, db)
    if not creds:
        db.set_control("gmail_health", "not_connected", "no confirmed Gmail connection", "sender")
        return "not connected"
    try:
        problem = GmailTransport(creds).verify_account(acct)
    except Exception as exc:  # noqa: BLE001 - refresh errors, network errors
        problem = f"authorization failed ({exc.__class__.__name__})"
    if problem:
        token_failed(db, problem)
        return problem
    db.set_control("gmail_health", "ok", f"checked {acct}", "sender")
    db.set_control("gmail_last_auth", clock.now_iso(), None, "sender")
    return "ok"


def token_failed(db: Database, problem: str) -> None:
    """A Gmail token problem pauses sending (visibly); discovery is not affected."""
    db.set_control("gmail_health", "failed", problem[:200], "sender")
    paused, _why = db.is_paused()
    if not paused:
        db.set_control("pause_all", "1", f"Gmail authorization problem: {problem[:120]}. Reconnect in Settings → Gmail.",
                       "sender")
