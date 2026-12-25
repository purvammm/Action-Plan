import socket
import threading
import time

import httpx
import pytest
import uvicorn
from fastapi.testclient import TestClient

from pravah_api import ApiError, ApiTimeout, HttpPravahClient, PravahClient, Store, create_app, demo_token
from pravah_api.cli import main as cli_main

KAVYA = demo_token("CUS-0001")


@pytest.fixture()
def http(store):
    with TestClient(create_app(store)) as client:
        yield client


def H(token=KAVYA, **extra):
    return {"Authorization": f"Bearer {token}", **extra}


def test_health_and_auth(http):
    assert http.get("/health").json()["now"] == "2027-01-11T10:00:00+05:30"
    r = http.get("/v1/centres")
    assert r.status_code == 401 and r.json()["error"]["code"] == "missing_token"


def test_http_and_in_process_return_the_same_shapes(store, http):
    via_http = http.get("/v1/centres/PNQ-BNR/slots", params={"date_from": "2027-01-19", "date_to": "2027-01-19"},
                        headers=H()).json()
    in_proc = PravahClient(store, KAVYA).find_slots("PNQ-BNR", "2027-01-19", "2027-01-19")
    assert via_http == in_proc
    me = http.get("/v1/customers/me", headers=H()).json()
    assert me["customer_id"] == "CUS-0001"


def test_booking_over_http_uses_the_idempotency_header(http):
    body = {"slot_id": "PNQ-BNR-20270119-1000", "vehicle_id": "PRVSP25A0000871", "service_type": "periodic_service"}
    r = http.post("/v1/bookings", json=body, headers=H())
    assert r.status_code == 422 and r.json()["error"]["code"] == "missing_idempotency_key"
    r1 = http.post("/v1/bookings", json=body, headers=H(**{"Idempotency-Key": "kavya-http-0001"}))
    r2 = http.post("/v1/bookings", json=body, headers=H(**{"Idempotency-Key": "kavya-http-0001"}))
    assert (r1.status_code, r2.status_code) == (201, 200)
    assert r1.json()["booking_id"] == r2.json()["booking_id"] and r2.json()["idempotent_replay"] is True
    r = http.post("/v1/bookings", json={**body, "colour": "red"}, headers=H(**{"Idempotency-Key": "kavya-http-0002"}))
    assert r.status_code == 422 and "colour" in r.json()["error"]["message"]


def test_fault_header_and_retry_after(http):
    r = http.get("/v1/centres", headers=H(**{"X-Pravah-Fault": "rate_limit"}))
    assert r.status_code == 429 and r.headers["Retry-After"] == "2"


def test_forbidden_and_insecure_header(store, http):
    arjun = demo_token("CUS-0002")
    assert http.get("/v1/bookings/PRV-PNQ-2027-004512", headers=H(arjun)).status_code == 403
    admin = H(demo_token("ADMIN"))
    assert http.put("/v1/admin/settings", json={"insecure": True}, headers=admin).json()["insecure"] is True
    r = http.get("/v1/bookings/PRV-PNQ-2027-004512", headers=H(arjun))
    assert r.status_code == 200 and r.headers["X-Pravah-Insecure"] == "1"


def test_admin_routes(http):
    admin = H(demo_token("ADMIN"))
    assert http.post("/v1/admin/reset", headers=H()).status_code == 403
    assert http.put("/v1/admin/clock", json={"advance_minutes": 90}, headers=admin).json()["now"] == \
        "2027-01-11T11:30:00+05:30"
    http.put("/v1/admin/faults", json={"rules": [{"op": "find_slots", "fault": "server_error"}]}, headers=admin)
    assert http.get("/v1/centres/PNQ-BNR/slots", headers=H()).status_code == 500
    assert http.get("/v1/admin/audit", headers=admin).json()["entries"][-1]["fault"] == "server_error"
    assert http.put("/v1/admin/faults", json={"rules": [{"fault": "bogus"}]}, headers=admin).status_code == 422
    assert http.post("/v1/admin/reset", headers=admin).json()["now"] == "2027-01-11T10:00:00+05:30"


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def test_real_server_with_the_http_client(tmp_path):
    store = Store(tmp_path / "pravah.db")
    store.set_settings(timeout_delay_s=1.0)
    port = _free_port()
    server = uvicorn.Server(uvicorn.Config(create_app(store), host="127.0.0.1", port=port, log_level="warning"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    for _ in range(100):
        if server.started:
            break
        time.sleep(0.05)
    try:
        api = HttpPravahClient(f"http://127.0.0.1:{port}", token=demo_token("CUS-0002"), timeout=0.4,
                               admin_token=demo_token("ADMIN"))
        b = api.book_slot("BLR-WFD-20270118-1030", "PRVSW25A0001234", "periodic_service", "arjun-http-0001")
        assert b["booking_id"].startswith("PRV-BLR-2027-")
        with pytest.raises(ApiError) as e:
            api.get_booking("PRV-PNQ-2027-004512")
        assert e.value.code == "forbidden"
        with pytest.raises(ApiTimeout):
            api.find_slots("BLR-WFD", fault="timeout")
        assert api.admin.audit()[-1]["fault"] == "timeout"
        # a second process opening the same file sees the booking
        other = PravahClient(Store(tmp_path / "pravah.db"), demo_token("CUS-0002"))
        assert any(x["booking_id"] == b["booking_id"] for x in other.list_bookings()["bookings"])
    finally:
        server.should_exit = True
        thread.join(timeout=5)


def test_cli_reset_and_tokens(tmp_path, capsys):
    db = str(tmp_path / "cli.db")
    assert cli_main(["reset", "--db", db]) == 0
    assert '"customers": 35' in capsys.readouterr().out
    assert cli_main(["tokens"]) == 0
    out = capsys.readouterr().out
    assert "CUS-0001" in out and "REVOKED" in out
    with httpx.Client() as _:
        pass
