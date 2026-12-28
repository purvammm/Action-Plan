"""Step 3: the HTTP server accepts only valid tokens issued for it (auth.py, PravahTokenVerifier.verify)."""
from __future__ import annotations

import time

import jwt
import pytest
from conftest import ALL_SCOPES, KAVYA

AUD = "http://127.0.0.1:8765/mcp"


@pytest.fixture(scope="module")
def verifier(auth):
    from pravah_mcp.auth import PravahTokenVerifier
    return PravahTokenVerifier(auth.public_pem, audience=AUD)


def test_a_valid_token_names_the_customer_and_its_scopes(auth, verifier):
    token = auth.mint(KAVYA, ALL_SCOPES, AUD, client_id="pravah-mitra-app")
    at = verifier.verify(token)
    assert at is not None, "a valid token for this server must be accepted"
    assert (at.subject, at.client_id, at.resource) == (KAVYA, "pravah-mitra-app", AUD)
    assert at.scopes == ["pravah.read", "pravah.book", "pravah.ticket"] and at.token == token
    assert at.expires_at > time.time() and at.claims == {"iss": "https://login.pravah.example"}


@pytest.mark.parametrize("case", ["another server", "expired", "other issuer", "stranger's key", "tampered",
                                  "no scope claim", "no jti", "an ID token", "revoked customer", "unsigned"])
def test_anything_else_is_refused(auth, verifier, case):
    from pravah_mcp.auth import DemoAuthorisationServer
    now = time.time()
    claims = {"iss": "https://login.pravah.example", "aud": AUD, "sub": KAVYA, "client_id": "x", "scope": ALL_SCOPES,
              "iat": int(now), "exp": int(now) + 600, "jti": "j-1"}
    token = {
        "another server": lambda: auth.mint(KAVYA, ALL_SCOPES, "https://reports.pravah.example/mcp"),
        "expired": lambda: auth.mint(KAVYA, ALL_SCOPES, AUD, now=now - 7200),
        "other issuer": lambda: auth.mint(KAVYA, ALL_SCOPES, AUD, issuer="https://login.evil.example"),
        "stranger's key": lambda: auth.mint(KAVYA, ALL_SCOPES, AUD, key=DemoAuthorisationServer().key),
        "tampered": lambda: auth.mint(KAVYA, "pravah.read", AUD)[:-6] + "AAAAAA",
        "no scope claim": lambda: jwt.encode({k: v for k, v in claims.items() if k != "scope"}, auth.key,
                                             algorithm="RS256", headers={"typ": "at+jwt"}),
        "no jti": lambda: jwt.encode({k: v for k, v in claims.items() if k != "jti"}, auth.key, algorithm="RS256",
                                     headers={"typ": "at+jwt"}),
        "an ID token": lambda: jwt.encode(claims, auth.key, algorithm="RS256", headers={"typ": "JWT"}),
        "revoked customer": lambda: auth.mint("CUS-0010", ALL_SCOPES, AUD),
        "unsigned": lambda: jwt.encode(claims, None, algorithm="none", headers={"typ": "at+jwt"}),
    }[case]()
    assert verifier.verify(token) is None, f"{case}: must be refused (the SDK answers 401)"


def test_the_api_credential_is_the_customers_own_not_the_mcp_token(auth):
    from pravah_api import demo_token
    from pravah_mcp.auth import api_credential
    assert api_credential(KAVYA) == demo_token(KAVYA)
    assert api_credential(KAVYA) != auth.mint(KAVYA, ALL_SCOPES, AUD)
