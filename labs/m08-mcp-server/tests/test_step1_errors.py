"""Step 1: every API failure reaches the model as an error result it can act on (server.py, tool_error)."""
from __future__ import annotations

import json

from conftest import ARJUN

from pravah_api import ApiError


def body(result):
    """The JSON after the SDK's "Error executing tool <name>: " prefix."""
    text = result.content[0].text
    assert text.startswith("Error executing tool "), text
    return json.loads(text.split(": ", 1)[1])


def test_the_error_json_keeps_what_the_model_and_the_host_need():
    from pravah_mcp.server import tool_error
    e = ApiError(429, "rate_limited", "Too many requests from this token.", hint="Wait 2 seconds, then retry once.",
                 retryable=True, retry_after_s=2, details={"limit": "20 per minute"})
    err = tool_error(e)
    assert type(err).__name__ == "ToolError", "return a ToolError (the tool raises it)"
    assert json.loads(str(err)) == {"status": 429, "code": "rate_limited", "message": "Too many requests from this token.",
                                    "hint": "Wait 2 seconds, then retry once.", "retryable": True, "retry_after_s": 2}
    assert list(json.loads(str(err))) == ["status", "code", "message", "hint", "retryable", "retry_after_s"]


def test_hindi_text_stays_readable_and_nothing_empty_is_sent():
    from pravah_mcp.server import tool_error
    err = json.loads(str(tool_error(ApiError(422, "invalid_summary", "सारांश बहुत छोटा है।"))))
    assert err == {"status": 422, "code": "invalid_summary", "message": "सारांश बहुत छोटा है।", "retryable": False}
    assert "\\u" not in str(tool_error(ApiError(422, "invalid_summary", "सारांश बहुत छोटा है।")))


def test_a_date_past_the_horizon_is_an_error_result_with_the_hint(memory):
    r = memory().call_tool("find_slots", {"centre": "PNQ-BNR", "date_from": "2027-02-01", "date_to": "2027-02-01",
                                          "service_type": "periodic_service"})
    assert r.is_error, "an API failure must set isError: true"
    err = body(r)
    assert (err["status"], err["code"]) == (422, "beyond_booking_horizon")
    assert "25 January 2027" in err["hint"], "the hint tells the model the last bookable day"


def test_another_customers_scooter_is_a_403_the_model_can_explain(memory):
    r = memory().call_tool("check_warranty", {"vehicle_id": "PRVSW25A0001234", "component": "battery"})
    assert r.is_error
    err = body(r)
    assert (err["status"], err["code"]) == (403, "forbidden")
    assert "own vehicles" in err["hint"]


def test_arjun_sees_his_own_scooter(memory):
    r = memory(ARJUN).call_tool("lookup_vehicle", {"registration": "KA03ZZ0917"})
    assert not r.is_error and r.structured_content["vehicles"][0]["vehicle_id"] == "PRVSW25A0001234"
