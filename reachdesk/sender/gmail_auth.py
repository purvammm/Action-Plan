"""Gmail connection for a desktop app: Google OAuth with the system browser, loopback redirect on 127.0.0.1,
state validation and PKCE (handled by google-auth-oauthlib / oauthlib), scopes limited to gmail.send plus the
identity scopes needed to show and bind the account.

Credentials live only in the OS credential store. If none is available, persistent sending fails closed.
Only the sender process imports this module.
"""
from __future__ import annotations

import json
import os
from pathlib import Path

from .. import config
from ..util import clock

KEYRING_SERVICE = "ReachDesk-gmail"
TOKEN_KEY = "oauth-token"


class AuthError(RuntimeError):
    pass


def secure_store():
    from ..security.keys import secure_store_available

    if not secure_store_available():
        raise AuthError("No OS credential store is available. ReachDesk will not store Gmail credentials in a file. "
                        "Use a desktop session with a keyring (macOS Keychain, Windows Credential Manager, "
                        "GNOME Keyring/KWallet), or run the sender with --session-only.")
    import keyring  # type: ignore

    return keyring


def run_oauth(client_file: Path) -> tuple[object, dict]:
    if os.environ.get("REACHDESK_TEST_MODE") == "1":
        raise AuthError("OAuth is disabled in test mode")
    from google.oauth2 import id_token
    from google.auth.transport.requests import Request
    from google_auth_oauthlib.flow import InstalledAppFlow

    data = json.loads(Path(client_file).read_text(encoding="utf-8"))
    if "installed" not in data:
        raise AuthError("The OAuth client file must be for a 'Desktop app' client (it has no 'installed' section).")
    flow = InstalledAppFlow.from_client_config(data, scopes=config.ALL_OAUTH_SCOPES, autogenerate_code_verifier=True)
    creds = flow.run_local_server(host="127.0.0.1", bind_addr="127.0.0.1", port=0, open_browser=True,
                                  access_type="offline", prompt="consent",
                                  authorization_prompt_message="Opening your browser to sign in with Google…",
                                  success_message="ReachDesk received the authorisation. You can close this tab.")
    granted = set(creds.scopes or [])
    if config.GMAIL_SEND_SCOPE not in granted:
        raise AuthError("Google did not grant gmail.send")
    extra = granted - set(config.ALL_OAUTH_SCOPES) - {"email", "https://www.googleapis.com/auth/userinfo.email", "openid"}
    if extra:
        raise AuthError(f"Unexpected scopes granted: {sorted(extra)}")
    info = id_token.verify_oauth2_token(creds.id_token, Request(), data["installed"]["client_id"])
    if not info.get("email_verified"):
        raise AuthError("Google account email is not verified")
    account = {"email": info["email"], "sub": info["sub"], "connected_at": clock.now_iso(),
               "scopes": sorted(granted)}
    return creds, account


def save_credentials(creds, account: dict) -> None:
    kr = secure_store()
    payload = json.dumps({"refresh_token": creds.refresh_token, "client_id": creds.client_id,
                          "client_secret": creds.client_secret, "token_uri": creds.token_uri,
                          "scopes": list(creds.scopes or []), "account": account})
    kr.set_password(KEYRING_SERVICE, TOKEN_KEY, payload)


def load_credentials():
    from google.oauth2.credentials import Credentials

    kr = secure_store()
    raw = kr.get_password(KEYRING_SERVICE, TOKEN_KEY)
    if not raw:
        return None, None
    d = json.loads(raw)
    creds = Credentials(token=None, refresh_token=d["refresh_token"], client_id=d["client_id"],
                        client_secret=d["client_secret"], token_uri=d["token_uri"], scopes=d["scopes"])
    return creds, d.get("account")


def delete_credentials() -> bool:
    try:
        kr = secure_store()
        kr.delete_password(KEYRING_SERVICE, TOKEN_KEY)
        return True
    except Exception:
        return False


def revoke() -> str:
    import requests

    creds, _account = load_credentials()
    if not creds:
        return "no stored credentials"
    r = requests.post("https://oauth2.googleapis.com/revoke", params={"token": creds.refresh_token},
                      headers={"content-type": "application/x-www-form-urlencoded"}, timeout=20)
    delete_credentials()
    return "revoked" if r.status_code == 200 else f"revoke returned HTTP {r.status_code}; local credentials deleted"
