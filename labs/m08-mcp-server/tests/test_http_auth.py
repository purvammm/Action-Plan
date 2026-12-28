"""Authorisation over Streamable HTTP, as lesson 8.3 built it: what the server refuses, and with which status.

The first tests send hand-made POSTs to the real HTTP server (one JSON-RPC message per POST, protocol 2026-07-28),
so they see exactly what a client without the SDK would see. The others use the SDK's client with tokens that the
demo authorisation server minted, to check the scopes per tool and the API's ownership checks underneath.
"""
from __future__ import annotations

import json
import time

import httpx
import pytest
from conftest import ALL_SCOPES, ARJUN, KAVYA

META = {"io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {}}
BODY = {"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {"_meta": META}}
HEADERS = {"Accept": "application/json, text/event-stream", "MCP-Protocol-Version": "2026-07-28",
           "Mcp-Method": "tools/list"}


def post(server, **headers):
    return httpx.post(server.url, json=BODY, headers={**HEADERS, **headers}, timeout=30)


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def test_an_unauthenticated_call_is_rejected_with_a_pointer_to_the_metadata(http_server):
    r = post(http_server)
    assert r.status_code == 401
    challenge = r.headers["www-authenticate"]
    assert challenge.startswith("Bearer ") and "error=" not in challenge, "no token sent: no error code (RFC 6750)"
    metadata_url = challenge.split('resource_metadata="')[1].split('"')[0]
    meta = httpx.get(metadata_url, timeout=30).json()
    assert meta["resource"] == http_server.url and meta["scopes_supported"] == ["pravah.read"]
    assert meta["authorization_servers"] == ["https://login.pravah.example/"]


@pytest.mark.parametrize("case, status, error", [
    ("a token for another server", 401, "invalid_token"),
    ("an expired token", 401, "invalid_token"),
    ("a token signed by someone else", 401, "invalid_token"),
    ("a token without pravah.read", 403, "insufficient_scope"),
])
def test_tokens_the_server_must_refuse(http_server, auth, case, status, error):
    from pravah_mcp.auth import DemoAuthorisationServer
    token = {
        "a token for another server": lambda: auth.mint(KAVYA, ALL_SCOPES, "https://reports.pravah.example/mcp"),
        "an expired token": lambda: auth.mint(KAVYA, ALL_SCOPES, http_server.url, now=time.time() - 7200),
        "a token signed by someone else": lambda: auth.mint(KAVYA, ALL_SCOPES, http_server.url,
                                                            key=DemoAuthorisationServer().key),
        "a token without pravah.read": lambda: auth.mint(ARJUN, "profile", http_server.url),
    }[case]()
    r = post(http_server, **bearer(token))
    assert r.status_code == status, f"{case}: {r.status_code} {r.text}"
    assert f'error="{error}"' in r.headers["www-authenticate"]
    if status == 403:
        assert 'scope="pravah.read"' in r.headers["www-authenticate"], "the challenge names the scope to step up to"


def test_a_wrong_host_and_a_foreign_origin_are_rejected(http_server, auth):
    token = auth.mint(KAVYA, ALL_SCOPES, http_server.url)
    assert post(http_server, Host="mcp.pravah.example", **bearer(token)).status_code == 421, "DNS rebinding defence"
    assert post(http_server, Origin="https://evil.example", **bearer(token)).status_code == 403
    good = post(http_server, Origin=http_server.url.removesuffix("/mcp"), **bearer(token))
    assert good.status_code == 200 and "lookup_vehicle" in good.text


def test_each_write_needs_its_own_scope(http_connect):
    read_only = http_connect(KAVYA, "pravah.read")
    assert not read_only.call_tool("lookup_vehicle", {}).is_error
    booking = read_only.call_tool("book_slot", {"slot_id": "PNQ-BNR-20270120-0930", "vehicle_id": "PRVSP25A0000871",
                                                "service_type": "periodic_service", "idempotency_key": "scope-test-001"})
    ticket = read_only.call_tool("create_ticket", {"category": "general_enquiry", "urgency": "low",
                                                   "summary": "Where is the Baner centre exactly?",
                                                   "idempotency_key": "scope-test-002"})
    for result, scope in ((booking, "pravah.book"), (ticket, "pravah.ticket")):
        err = json.loads(result.content[0].text.split(": ", 1)[1])
        assert result.is_error and (err["status"], err["code"], err["scope"]) == (403, "insufficient_scope", scope)


def test_a_customer_cannot_touch_another_customers_booking(http_connect):
    from mcp import MCPError
    arjun = http_connect(ARJUN)
    r = arjun.call_tool("create_ticket", {"category": "manage_booking", "urgency": "normal",
                                          "summary": "Please move this booking to the afternoon.",
                                          "booking_id": "PRV-PNQ-2027-004512", "idempotency_key": "other-booking-1"})
    err = json.loads(r.content[0].text.split(": ", 1)[1])
    assert r.is_error and (err["status"], err["message"]) == (403, "This booking belongs to another customer.")
    with pytest.raises(MCPError, match="403 forbidden"):
        arjun.read_resource("pravah://bookings/PRV-PNQ-2027-004512")
    mine = json.loads(http_connect(KAVYA).read_resource("pravah://bookings/PRV-PNQ-2027-004512").contents[0].text)
    assert mine["booking_id"] == "PRV-PNQ-2027-004512"


def test_the_mcp_token_never_reaches_the_api(http_server, http_connect, auth):
    """No token passthrough: the API sees the customer through its own credential, never the bearer token."""
    from pravah_api import Store
    token = auth.mint(KAVYA, ALL_SCOPES, http_server.url)
    from pravah_mcp.client import Connection, http_target
    with Connection(**http_target(http_server.url, token)) as conn:
        assert not conn.call_tool("lookup_vehicle", {}).is_error
    audit = Store(http_server.db).audit()
    assert audit and token not in json.dumps(audit)
    assert {(a["principal"] or {}).get("id") for a in audit} <= {KAVYA, ARJUN}
