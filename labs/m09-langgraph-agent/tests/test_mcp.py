"""The booking agent's MCP server: lab 8's six tools unchanged, three more, all pinned."""
import json

import anyio
import pytest

from mcp import Client
from pravah_api import PravahClient, Store, demo_token
from pravah_graph import config, deps
from pravah_graph.mcp_server import build
from pravah_graph.mcp_tools import BookingTools, Connection, lock_fingerprints, read_lock
from pravah_mcp.pins import check_pins, definition, fingerprint
from pravah_mcp.server import Caller


def listed(customer="CUS-0001", store=None):
    api = PravahClient(store or Store.memory(), token=demo_token(customer))
    server = build(lambda: Caller(api=api))

    async def go():
        async with Client(server) as c:
            return (await c.list_tools()).tools
    return anyio.run(go), server


def test_every_tool_matches_the_reviewed_lock():
    tools, _ = listed()
    allowed, verdicts = check_pins(lock_fingerprints(), tools)
    assert len(allowed) == 9 and set(verdicts.values()) == {"ok"}
    assert read_lock()["version"] == config.SERVER_VERSION


NULLABLE_ESTIMATE = {"find_slots", "book_slot"}       # mcp_server.replace_estimate_tools: output schema only


def test_lab_8s_six_definitions_are_unchanged_where_the_model_sees_them():
    lab8 = json.loads((deps.FOUND["pravah_mcp"].parent / "mcp-tools.lock.json").read_text(encoding="utf-8"))
    tools, _ = listed()
    mine = {definition(t)["name"]: t for t in tools}
    for name, entry in lab8["tools"].items():
        if name not in NULLABLE_ESTIMATE:
            assert fingerprint(mine[name]) == entry["sha256"], name
            continue
        # Name, title, description, input schema and annotations: identical. The output schema lets the estimate
        # be null (a warranty inspection has no estimate), the one change this lab makes to lab 8's tools.
        ours, theirs = definition(mine[name]), dict(entry["definition"])
        assert {k: v for k, v in ours.items() if k != "outputSchema"} == {
            k: v for k, v in theirs.items() if k != "outputSchema"}, name
        assert ours["outputSchema"] != theirs["outputSchema"], name
        assert "null" in json.dumps(ours["outputSchema"]["properties"]["estimate_inr"]), name


def test_the_booking_route_hides_the_idempotency_key_and_search_manual():
    store = Store.memory()
    api = PravahClient(store, token=demo_token("CUS-0001"))
    with Connection(build(lambda: Caller(api=api))) as conn:
        tools = BookingTools(conn)
        assert list(tools.defs) == list(config.BOOKING_ROUTE)
        for d in tools.defs.values():
            assert "idempotency_key" not in d["parameters"].get("properties", {})
            assert "idempotency_key" not in d["parameters"].get("required", [])


def test_list_get_and_cancel_act_for_the_caller_only():
    store = Store.memory()
    kavya = PravahClient(store, token=demo_token("CUS-0001"))
    with Connection(build(lambda: Caller(api=kavya))) as conn:
        tools = BookingTools(conn)
        mine = tools.call("list_bookings", {})
        assert [b["booking_id"] for b in mine["bookings"]] == ["PRV-PNQ-2027-004512"]
        assert mine["bookings"][0]["day"] == "Thursday 14 January 2027"
        with pytest.raises(Exception) as other:
            tools.call("get_booking", {"booking_id": "PRV-BLR-2027-002198"})
        assert getattr(other.value, "status", None) == 403
        with pytest.raises(Exception) as missing_key:
            tools.call("cancel_booking", {"booking_id": "PRV-PNQ-2027-004512"})
        assert getattr(missing_key.value, "status", None) == 422
        done = tools.call("cancel_booking", {"booking_id": "PRV-PNQ-2027-004512", "idempotency_key": "k-test-0001"})
        again = tools.call("cancel_booking", {"booking_id": "PRV-PNQ-2027-004512", "idempotency_key": "k-test-0001"})
        assert done["status"] == "cancelled" and again["idempotent_replay"]


def test_a_full_slot_comes_back_with_the_apis_alternatives():
    store = Store.memory()
    store.set_faults([{"op": "book_slot", "fault": "slot_taken", "times": 1}])
    omkar = PravahClient(store, token=demo_token("CUS-0013"))
    with Connection(build(lambda: Caller(api=omkar))) as conn:
        with pytest.raises(Exception) as full:
            BookingTools(conn).call("book_slot", {"slot_id": "PNQ-BNR-20270115-0900", "vehicle_id": "PRVSW25A0004386",
                                                  "service_type": "periodic_service", "idempotency_key": "k-test-0002"})
    error = full.value.to_dict()["error"]
    assert error["code"] == "slot_full"
    assert [a["centre_name"] for a in error["details"]["alternatives"]][:2] == ["Hadapsar", "Baner"]


def test_cancelling_inside_the_cut_off_gives_the_centres_number():
    store = Store.memory()
    meera = PravahClient(store, token=demo_token("CUS-0020"))
    with Connection(build(lambda: Caller(api=meera))) as conn:
        with pytest.raises(Exception) as late:
            BookingTools(conn).call("cancel_booking", {"booking_id": "PRV-BLR-2027-002198",
                                                       "idempotency_key": "k-test-0003"})
    error = late.value.to_dict()["error"]
    assert error["code"] == "cancellation_window_closed" and "98765 41004" in error["hint"]
