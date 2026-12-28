"""OAuth for the Streamable HTTP transport: the server is a resource server, never a token forwarder (lesson 8.3).

Pravah's authorisation server (`login.pravah.example`, fictional) issues JWT access tokens in the RFC 9068 shape:
`iss`, `aud` (this server's canonical URL, the RFC 8707 resource), `sub` (the customer), `client_id`, `scope`,
`iat` and `exp`, signed with RS256. The MCP server holds only the public key, so a compromised server cannot mint
tokens. On every request the SDK's middleware asks `PravahTokenVerifier` about the bearer token and then answers
401 for a missing, invalid, expired or foreign token and 403 `insufficient_scope` when `pravah.read` is missing.
The tools check `pravah.book` and `pravah.ticket` themselves (server.py).

The server never passes the token it received to the Pravah API. `api_credential()` gets the API credential of the
same customer instead; in production that is an OAuth token exchange (RFC 8693) at the authorisation server, here it
is the fake API's demo token. So the API sees the customer, its ownership checks apply, and a token stolen from
another service is useless here.

`DemoAuthorisationServer` stands in for login.pravah.example in the tests and the demos: it creates a key pair
(kept in .cache/demo-as/ for the command line) and mints tokens. A real deployment fetches the public keys from
the authorisation server's JWKS instead.
"""
from __future__ import annotations

import argparse
import time
import uuid
from pathlib import Path

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

from mcp.server.auth.provider import AccessToken, TokenVerifier
from pravah_api import demo_token

from . import config

REQUIRED_CLAIMS = ["iss", "aud", "sub", "client_id", "scope", "iat", "exp", "jti"]   # RFC 9068 section 2.2
ACCESS_TOKEN_TYPES = ("at+jwt", "application/at+jwt")    # RFC 9068 section 4: an ID token is not an access token


# ----------------------------------------------------------------------------------------------- step 3

class PravahTokenVerifier(TokenVerifier):
    """Checks each bearer token for this server; the SDK turns None into a 401."""

    def __init__(self, public_key_pem: bytes, audience: str, issuer: str = config.ISSUER) -> None:
        self.public_key = serialization.load_pem_public_key(public_key_pem)
        self.audience, self.issuer = audience, issuer

    async def verify_token(self, token: str) -> AccessToken | None:
        return self.verify(token)

    def verify(self, token: str) -> AccessToken | None:
        """Step 3: the AccessToken for a valid token issued for this server, or None for anything else.

        Decode with jwt.decode_complete(token, self.public_key, algorithms=["RS256"], audience=self.audience,
        issuer=self.issuer, options={"require": REQUIRED_CLAIMS}), which returns {"header": ..., "payload": ...}
        after checking the signature (only RS256: a token signed another way, or not at all, is refused), the
        issuer, the audience (a token issued for another server is refused: no token passthrough), the expiry and
        that every required claim is present. Any jwt.InvalidTokenError means None. Return None too when the
        header's "typ" is not one of ACCESS_TOKEN_TYPES, and when the subject has no API credential
        (`api_credential` raises KeyError, for example for a revoked customer). Otherwise, with claims = the
        payload, return AccessToken(token=token, client_id=claims["client_id"], scopes=claims["scope"].split(),
        expires_at=claims["exp"], resource=self.audience, subject=claims["sub"], claims={"iss": claims["iss"]}).
        """
        try:
            decoded = jwt.decode_complete(token, self.public_key, algorithms=["RS256"], audience=self.audience,
                                          issuer=self.issuer, options={"require": REQUIRED_CLAIMS})
            if decoded["header"].get("typ") not in ACCESS_TOKEN_TYPES:
                return None
            claims = decoded["payload"]
            api_credential(claims["sub"])
        except (jwt.InvalidTokenError, KeyError):
            return None
        return AccessToken(token=token, client_id=claims["client_id"], scopes=claims["scope"].split(),
                           expires_at=claims["exp"], resource=self.audience, subject=claims["sub"],
                           claims={"iss": claims["iss"]})


def api_credential(subject: str) -> str:
    """The Pravah API credential of the customer the MCP token names: a stand-in for an RFC 8693 token exchange."""
    return demo_token(subject)


# ----------------------------------------------------------------------------------------------- the demo AS

class DemoAuthorisationServer:
    """Pravah's authorisation server for tests and demos: an RSA key pair and a function that mints tokens."""

    def __init__(self, key_dir: Path | None = None) -> None:
        private = key_dir / "private.pem" if key_dir else None
        if private and private.exists():
            self.key = serialization.load_pem_private_key(private.read_bytes(), password=None)
        else:
            self.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
            if key_dir:
                key_dir.mkdir(parents=True, exist_ok=True)
                private.write_bytes(self.key.private_bytes(serialization.Encoding.PEM,
                                                           serialization.PrivateFormat.PKCS8,
                                                           serialization.NoEncryption()))
                private.chmod(0o600)
                (key_dir / "public.pem").write_bytes(self.public_pem)

    @property
    def public_pem(self) -> bytes:
        return self.key.public_key().public_bytes(serialization.Encoding.PEM,
                                                  serialization.PublicFormat.SubjectPublicKeyInfo)

    def mint(self, subject: str, scopes: list[str] | str, audience: str, *, client_id: str = "pravah-mitra-app",
             lifetime_s: int = 3600, issuer: str = config.ISSUER, now: float | None = None, key=None) -> str:
        """An access token as login.pravah.example would issue it (`key` lets a test sign with a stranger's key)."""
        now = int(now if now is not None else time.time())
        claims = {"iss": issuer, "aud": audience, "sub": subject, "client_id": client_id,
                  "scope": scopes if isinstance(scopes, str) else " ".join(scopes), "iat": now,
                  "exp": now + lifetime_s, "jti": uuid.uuid4().hex}
        return jwt.encode(claims, key or self.key, algorithm="RS256", headers={"typ": "at+jwt"})


DEMO_KEYS = config.CACHE / "demo-as"


def main() -> None:
    """python -m pravah_mcp.auth --customer CUS-0001 [--scope "pravah.read pravah.book"]: print a demo token."""
    ap = argparse.ArgumentParser(description=main.__doc__)
    ap.add_argument("--customer", default="CUS-0001")
    ap.add_argument("--scope", default=f"{config.SCOPE_READ} {config.SCOPE_BOOK} {config.SCOPE_TICKET}")
    ap.add_argument("--audience", default=config.resource_url())
    ap.add_argument("--minutes", type=int, default=60)
    a = ap.parse_args()
    print(DemoAuthorisationServer(DEMO_KEYS).mint(a.customer, a.scope, a.audience, lifetime_s=a.minutes * 60))


if __name__ == "__main__":
    main()
