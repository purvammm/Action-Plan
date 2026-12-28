"""The same server over Streamable HTTP, as an OAuth resource server (lesson 8.3).

    python -m pravah_mcp.serve_http                       127.0.0.1:8765, demo keys from .cache/demo-as/
    python -m pravah_mcp.serve_http --port 8800 --db out/pravah.db --public-key keys/public.pem

What every request goes through, in order:

1. Host and Origin checks (the SDK's transport security): a Host that is not this server's is 421, a foreign Origin
   403, the defence against DNS rebinding. Add your real hostname with --allowed-host when you deploy behind one.
2. The bearer token (the SDK's middleware with PravahTokenVerifier): none, a bad signature, an expired token or a
   token issued for another server is 401 with a pointer to the Protected Resource Metadata; a token without
   `pravah.read` is 403 `insufficient_scope`.
3. The tool: `pravah.book` for book_slot and `pravah.ticket` for create_ticket, then the Pravah API with the
   customer's own API credential, whose ownership checks decide which vehicles and bookings they may touch.

Each request is self-contained (revision 2026-07-28), so replicas need no sticky sessions. Behind a proxy, terminate
TLS there and keep this process on 127.0.0.1.
"""
from __future__ import annotations

import argparse
from pathlib import Path

from pydantic import AnyHttpUrl

from mcp.server import CacheHint, MCPServer
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.settings import AuthSettings
from mcp.server.transport_security import TransportSecuritySettings
from pravah_api import PravahClient, Store

from . import config
from .auth import DEMO_KEYS, DemoAuthorisationServer, PravahTokenVerifier, api_credential
from .server import Caller, build_server, role_of


def build_http_server(public_key_pem: bytes, resource: str, store: Store) -> MCPServer:
    """The tools of build_server(), with a caller taken from the verified token of each request."""

    def caller() -> Caller:
        token = get_access_token()               # verified by the middleware before the request reached the tool
        api = PravahClient(store, token=api_credential(token.subject))   # the customer's own API credential
        return Caller(api=api, scopes=frozenset(token.scopes), role=role_of(api))

    return build_server(
        caller, token_verifier=PravahTokenVerifier(public_key_pem, audience=resource),
        auth=AuthSettings(issuer_url=AnyHttpUrl(config.ISSUER), resource_server_url=AnyHttpUrl(resource),
                          required_scopes=[config.SCOPE_READ], validate_token_resource=True),
        cache_hints={"tools/list": CacheHint(ttl_ms=config.TOOLS_TTL_MS, scope="public")})   # same list for everyone


def transport_security(port: int, hosts: list[str], origins: list[str]) -> TransportSecuritySettings:
    return TransportSecuritySettings(allowed_hosts=[f"127.0.0.1:{port}", f"localhost:{port}", *hosts],
                                     allowed_origins=[f"http://127.0.0.1:{port}", f"http://localhost:{port}", *origins])


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--host", default=config.HTTP_HOST, help="the address to listen on (default 127.0.0.1)")
    ap.add_argument("--port", type=int, default=config.HTTP_PORT)
    ap.add_argument("--db", help="SQLite file of the fake API (default: a fresh in-memory world)")
    ap.add_argument("--public-key", type=Path, help="the authorisation server's public key (PEM)")
    ap.add_argument("--allowed-host", action="append", default=[], help="an extra Host value, for example mcp.pravah.example")
    ap.add_argument("--allowed-origin", action="append", default=[], help="an extra Origin, for example https://app.pravah.example")
    a = ap.parse_args()
    pem = a.public_key.read_bytes() if a.public_key else DemoAuthorisationServer(DEMO_KEYS).public_pem
    resource = config.resource_url(a.host, a.port)
    server = build_http_server(pem, resource, Store(a.db or ":memory:"))
    server.run(transport="streamable-http", host=a.host, port=a.port,
               transport_security=transport_security(a.port, a.allowed_host, a.allowed_origin))


if __name__ == "__main__":
    main()
