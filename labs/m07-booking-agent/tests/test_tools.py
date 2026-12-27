"""The tool layer (given code): validation, what code fills in, summaries, and errors the model can act on."""
from __future__ import annotations

from datetime import date

from fakes import call, calls, make_agent, text

from booking_agent.agent import centre_directory
from booking_agent.tools import enrich, normalise, summarise, tool_definitions, validate

DEFS = {d["name"]: d for d in tool_definitions()}


def test_the_five_tools_and_no_hidden_arguments():
    assert list(DEFS) == ["lookup_vehicle", "check_warranty", "find_slots", "book_slot", "create_ticket"]
    for d in DEFS.values():
        props = d["parameters"]["properties"]
        assert d["parameters"]["additionalProperties"] is False
        assert not {"idempotency_key", "phone", "customer_id", "token", "cc_email"} & set(props), \
            f"{d['name']}: code fills these in, the model never does"


def test_validation_rejects_what_the_schema_does_not_allow():
    _, err = validate(DEFS["find_slots"], {"centre": "Baner", "date_from": "2027-01-16", "date_to": "2027-01-16",
                                           "service_type": "periodic_service"})
    assert err["code"] == "invalid_argument" and err["field"] == "centre" and "PNQ-BNR" in err["message"]
    _, err = validate(DEFS["book_slot"], {"slot_id": "PNQ-BNR-20270116-0930", "vehicle_id": "PRVSW25A0004386"})
    assert err["code"] == "missing_argument" and err["field"] == "service_type"
    _, err = validate(DEFS["book_slot"], {"slot_id": "X", "vehicle_id": "Y", "service_type": "periodic_service",
                                          "idempotency_key": "mine"})
    assert err["code"] == "unknown_argument", "the model cannot choose the idempotency key"


def test_validation_cleans_harmless_formatting():
    args, err = validate(DEFS["lookup_vehicle"], {"registration": " mh12zz0042 ", "vehicle_id": ""})
    assert err is None and args == {"registration": "mh12zz0042"}
    assert normalise("lookup_vehicle", args) == {"registration": "MH12ZZ0042"}


def test_summaries_keep_ids_exactly_and_drop_what_the_model_does_not_need(store):
    from pravah_api import PravahClient, demo_token
    arjun = PravahClient(store, token=demo_token("CUS-0002"))
    full = arjun.find_slots("BLR-WFD", "2027-01-18", "2027-01-24")
    short = summarise("find_slots", full)
    assert [s["slot_id"] for s in short["free_slots"]] == [s["slot_id"] for s in full["slots"][:6]]
    assert short["total_free_slots"] == full["total_free_slots"] and short["note"].startswith("first 6 of")
    assert short["closed"] == ["Sunday 24 January: Closed on Sundays"] or "Sunday 24 January" in short["closed"][0]
    vehicle = summarise("lookup_vehicle", arjun.lookup_vehicle(vehicle_id="PRVSW25A0001234"))["vehicles"][0]
    assert vehicle["vehicle_id"] == "PRVSW25A0001234" and "owner_name" not in vehicle and "customer_id" not in vehicle


def test_list_my_scooters_uses_the_sessions_phone_and_the_model_never_sees_it(store):
    agent, s, model, tracer = make_agent(store, [calls(call("lookup_vehicle", {}, "c1")), text("You have a Swift.")],
                                         customer="CUS-0004")
    agent.run_turn(s, "Which scooters are on my account?")
    sent = next(sp for sp in tracer.records() if sp["name"] == "pravah.api lookup_vehicle")
    assert sent["content"]["pravah.api.request"] == {"phone": "[redacted phone]"}, "filled in by code, redacted in traces"
    assert "PRVSW25A0004010" in model.seen() and "PRVSP25A0001102" in model.seen()
    assert "98765 42004" not in model.seen() and "9876542004" not in model.seen()


def test_errors_get_facts_computed_in_code():
    today = date(2027, 1, 11)
    horizon = {"status": 422, "code": "beyond_booking_horizon", "message": "2027-02-01 is more than 14 days ahead.",
               "hint": "The last bookable day is Monday 25 January 2027 (2027-01-25).", "field": "date_from"}
    err = enrich("find_slots", {"date_from": "2027-02-01"}, horizon, today)
    assert err["hint"].startswith("Tell the customer that booking for Monday 1 February opens on Monday 18 January 2027.")
    reg = {"status": 422, "code": "invalid_vehicle_id", "message": "'MH12ZZ0042' is not a vehicle ID.",
           "hint": "Vehicle IDs look like PRVSW25A0001234.", "field": "vehicle_id"}
    assert "call lookup_vehicle with registration=MH12ZZ0042" in enrich("check_warranty", {"vehicle_id": "MH12ZZ0042"},
                                                                         reg, today)["hint"]


def test_a_vague_error_gets_a_safe_next_step():
    vague = {"status": 400, "code": "bad_request", "message": "Invalid request. Please try again."}
    err = enrich("find_slots", {"centre": "BLR-WFD"}, vague, date(2027, 1, 11), centre_directory())
    assert "+91 98765 41004" in err["hint"] and "Do not tell the customer that nothing is free" in err["hint"]
    assert "hint" not in vague, "the API's error is not changed in place"
