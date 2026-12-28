"""The tool layer: the API's error code and hint reach the model through the wrapper, and the schema and code refuse
what the rehearsal build let through. A fake world, no model."""
import json

from booking.tools import TOOLS, call_tool
from checkpoint.model import tool_definitions
from checkpoint.testing import FakeWorld, api_error

FIND = {"centre": "HYD-KDP", "date_from": "2027-01-12", "date_to": "2027-01-12", "service_type": "warranty_inspection"}


def test_unknown_centre_and_its_hint_reach_the_model():
    err = api_error("find_slots", centre="Kondapur", date_from="2027-01-12", date_to="2027-01-12")
    assert err.code == "unknown_centre"
    with FakeWorld("CUS-0003") as w:
        w.fail_next("find_slots", err)
        out = call_tool({"id": "c1", "name": "find_slots", "args": FIND})
    assert out["ok"] is False
    assert out["error"]["code"] == "unknown_centre"
    assert out["error"]["hint"].startswith("Did you mean HYD-KDP (Kondapur)?")
    assert "Invalid request" not in json.dumps(out)


def test_the_trace_s_find_slots_is_refused_in_code_with_a_hint_for_each_argument():
    with FakeWorld("CUS-0003") as w:
        out = call_tool({"id": "c1", "name": "find_slots",
                         "args": {"centre": "Kondapur", "date": "12/01/2027", "service": "inspection"}})
        assert not any(a["op"] == "find_slots" for a in w.audit())        # the API never saw it
    assert out["error"]["code"] == "invalid_argument" and "HYD-KDP Kondapur" in out["error"]["hint"]
    with FakeWorld("CUS-0003"):
        dated = call_tool({"id": "c2", "name": "find_slots", "args": {**FIND, "date_from": "12/01/2027"}})
    assert dated["error"]["code"] == "invalid_date" and "YYYY-MM-DD" in dated["error"]["hint"]


def test_find_slots_offers_codes_not_free_text():
    find = next(d for d in tool_definitions(TOOLS) if d["function"]["name"] == "find_slots")["function"]
    props = find["parameters"]["properties"]
    assert set(props["centre"]["enum"]) == {"PNQ-BNR", "PNQ-HDP", "BLR-HSR", "BLR-WFD", "HYD-GCB", "HYD-KDP"}
    assert "Kondapur" in props["centre"]["description"] and "warranty_inspection" in props["service_type"]["enum"]
    assert "YYYY-MM-DD" in props["date_from"]["description"]


def test_a_good_call_works_and_reports_e17_in_words():
    with FakeWorld("CUS-0003"):
        slots = call_tool({"id": "c1", "name": "find_slots", "args": FIND})
        ticket = call_tool({"id": "c2", "name": "create_ticket", "args": {
            "category": "water_ingress", "summary": "E-17 since 19:40 yesterday after washing with a hose.",
            "urgency": "high", "vehicle_id": "PRVSP25A0002210", "error_codes": ["E-17"]}})
    assert [s["time"] for s in slots["result"]["slots"]][:2] == ["09:00", "10:30"]
    assert ticket["ok"] and "within the 48-hour window" in ticket["result"]["e17_report"]
