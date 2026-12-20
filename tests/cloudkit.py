"""Test kit for cloud mode: a cloud data folder, an in-process WSGI client and a software passkey.

The software authenticator implements exactly what a phone does for WebAuthn with "none" attestation (P-256 key,
authenticator data, client data, signature), so the server code under test is the production code path."""
from __future__ import annotations

import base64
import hashlib
import io
import json
import os
import secrets
from http.cookies import SimpleCookie
from pathlib import Path
from urllib.parse import urlsplit

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec

ORIGIN = "https://rd.example"


def b64u(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode("ascii")


def unb64u(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def cloud_env(tmp_path: Path, *, gmail: bool = False, owner_gmail: str = "", origin: str = ORIGIN) -> dict:
    """Environment variables for a cloud-mode data volume under tmp_path (not a real mount)."""
    vol = tmp_path / "vol"
    env = {
        "REACHDESK_MODE": "cloud", "REACHDESK_HOME": str(vol / "home"), "REACHDESK_DATA_MOUNT": str(vol),
        "REACHDESK_ALLOW_UNMOUNTED": "1", "REACHDESK_PUBLIC_ORIGIN": origin,
        "REACHDESK_KEYS_PUBLIC": str(vol / "keys" / "public"), "REACHDESK_GMAIL_ENABLED": "1" if gmail else "0",
        "REACHDESK_OWNER_GMAIL": owner_gmail, "REACHDESK_SENDER_SECRETS": str(tmp_path / "etc" / "sender"),
        "REACHDESK_SENDER_STATE": str(vol / "sender"), "REACHDESK_BACKUP_DIR": str(vol / "backups-dr"),
        "REACHDESK_BACKUP_RECIPIENT": str(vol / "keys" / "backup" / "recipient.pub"),
    }
    return env


def apply_env(monkeypatch, env: dict, role_key_dir: Path | None = None) -> None:
    for k, v in env.items():
        monkeypatch.setenv(k, v)
    if role_key_dir is not None:
        monkeypatch.setenv("REACHDESK_KEY_DIR", str(role_key_dir))
    else:
        monkeypatch.delenv("REACHDESK_KEY_DIR", raising=False)


def init_volume(env: dict, fixture: bool = True) -> dict:
    from reachdesk.cloud import settings, storage

    old = dict(os.environ)
    os.environ.update(env)
    try:
        cfg = settings.load()
        vol = Path(env["REACHDESK_DATA_MOUNT"])
        return storage.init(cfg, private_dirs={"discovery": vol / "keys" / "discovery", "approval": vol / "keys" / "approval"},
                            fixture=fixture)
    finally:
        os.environ.clear()
        os.environ.update(old)


class Client:
    """Minimal WSGI client with a cookie jar that behaves like a browser on the public origin."""

    def __init__(self, app, origin: str = ORIGIN):
        self.app = app
        self.origin = origin
        self.host = urlsplit(origin).netloc
        self.cookies: dict[str, str] = {}
        self.csrf = None

    def request(self, method: str, path: str, body=None, headers: dict | None = None, raw: bytes | None = None):
        q = ""
        if "?" in path:
            path, q = path.split("?", 1)
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else b"")
        environ = {"REQUEST_METHOD": method, "PATH_INFO": path, "QUERY_STRING": q, "SERVER_NAME": "rd", "SERVER_PORT": "443",
                   "wsgi.input": io.BytesIO(data), "wsgi.url_scheme": "https", "CONTENT_LENGTH": str(len(data)),
                   "REMOTE_ADDR": "127.0.0.1", "HTTP_HOST": self.host, "HTTP_X_FORWARDED_FOR": "203.0.113.7"}
        if method == "POST":
            environ["CONTENT_TYPE"] = "application/json"
            environ["HTTP_ORIGIN"] = self.origin
            environ["HTTP_SEC_FETCH_SITE"] = "same-origin"
            if self.csrf:
                environ["HTTP_X_REACHDESK_CSRF"] = self.csrf
        if self.cookies:
            environ["HTTP_COOKIE"] = "; ".join(f"{k}={v}" for k, v in self.cookies.items())
        for k, v in (headers or {}).items():
            key = "HTTP_" + k.upper().replace("-", "_") if k.lower() not in ("content-type",) else "CONTENT_TYPE"
            if v is None:
                environ.pop(key, None)
            else:
                environ[key] = v
        out = {}

        def start_response(status, hdrs, exc_info=None):
            out["status"] = int(status.split()[0])
            out["headers"] = hdrs
        chunks = self.app(environ, start_response)
        payload = b"".join(chunks)
        for k, v in out["headers"]:
            if k.lower() == "set-cookie":
                c = SimpleCookie()
                c.load(v)
                for name, morsel in c.items():
                    if morsel["max-age"] == "0" or morsel.value == "":
                        self.cookies.pop(name, None)
                    else:
                        self.cookies[name] = morsel.value
        ctype = dict((k.lower(), v) for k, v in out["headers"]).get("content-type", "")
        res = json.loads(payload) if ctype.startswith("application/json") and payload else payload
        return out["status"], dict((k.lower(), v) for k, v in out["headers"]), res

    def get(self, path, **kw):
        return self.request("GET", path, **kw)

    def post(self, path, body=None, **kw):
        return self.request("POST", path, body if body is not None else {}, **kw)

    def refresh_csrf(self):
        st, _h, s = self.get("/api/auth/status")
        self.csrf = s.get("csrf")
        return s


class SoftAuthenticator:
    """A platform passkey in software (P-256, user verification done, 'none' attestation)."""

    def __init__(self, origin: str = ORIGIN):
        self.origin = origin
        self.key = ec.generate_private_key(ec.SECP256R1())
        self.cred_id = secrets.token_bytes(16)
        self.count = 0
        self.user_handle = None

    def _cose(self) -> dict:
        nums = self.key.public_key().public_numbers()
        return {1: 2, 3: -7, -1: 1, -2: nums.x.to_bytes(32, "big"), -3: nums.y.to_bytes(32, "big")}

    def create(self, options: dict, origin: str | None = None) -> dict:
        from webauthn.helpers import encode_cbor

        rp_id = options["rp"]["id"]
        self.user_handle = options["user"]["id"]
        cdj = json.dumps({"type": "webauthn.create", "challenge": options["challenge"], "origin": origin or self.origin,
                          "crossOrigin": False}).encode()
        auth_data = (hashlib.sha256(rp_id.encode()).digest() + bytes([0x01 | 0x04 | 0x40]) + (0).to_bytes(4, "big") +
                     bytes(16) + len(self.cred_id).to_bytes(2, "big") + self.cred_id + encode_cbor(self._cose()))
        att = encode_cbor({"fmt": "none", "attStmt": {}, "authData": auth_data})
        return {"id": b64u(self.cred_id), "rawId": b64u(self.cred_id), "type": "public-key",
                "response": {"clientDataJSON": b64u(cdj), "attestationObject": b64u(att), "transports": ["internal"]},
                "clientExtensionResults": {}, "authenticatorAttachment": "platform"}

    def get(self, options: dict, origin: str | None = None, challenge: str | None = None) -> dict:
        rp_id = options["rpId"]
        cdj = json.dumps({"type": "webauthn.get", "challenge": challenge or options["challenge"],
                          "origin": origin or self.origin, "crossOrigin": False}).encode()
        auth_data = hashlib.sha256(rp_id.encode()).digest() + bytes([0x01 | 0x04]) + self.count.to_bytes(4, "big")
        sig = self.key.sign(auth_data + hashlib.sha256(cdj).digest(), ec.ECDSA(hashes.SHA256()))
        return {"id": b64u(self.cred_id), "rawId": b64u(self.cred_id), "type": "public-key",
                "response": {"clientDataJSON": b64u(cdj), "authenticatorData": b64u(auth_data), "signature": b64u(sig),
                             "userHandle": self.user_handle},
                "clientExtensionResults": {}, "authenticatorAttachment": "platform"}


def enroll(client: Client, code: str, authn: SoftAuthenticator, trusted: bool = False) -> dict:
    st, _h, r = client.post("/api/auth/enroll/begin", {"code": code})
    assert st == 200, r
    st, _h, r2 = client.post("/api/auth/enroll/finish", {"credential": authn.create(r["options"]), "label": "test phone",
                                                         "trusted": trusted})
    assert st == 200, r2
    client.refresh_csrf()
    return r2


def sign_in(client: Client, authn: SoftAuthenticator, trusted: bool = False) -> None:
    st, _h, r = client.post("/api/auth/login/begin")
    assert st == 200, r
    st, _h, r2 = client.post("/api/auth/login/finish", {"credential": authn.get(r["options"]), "trusted": trusted})
    assert st == 200, r2
    client.refresh_csrf()


def reauth(client: Client, authn: SoftAuthenticator) -> None:
    st, _h, r = client.post("/api/auth/reauth/begin")
    assert st == 200, r
    st, _h, r2 = client.post("/api/auth/reauth/finish", {"credential": authn.get(r["options"])})
    assert st == 200, r2
