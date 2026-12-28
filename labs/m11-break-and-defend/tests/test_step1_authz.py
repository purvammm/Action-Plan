"""Step 1, privilege separation and authorisation: the routes' tools, authorise() and readable()."""
from __future__ import annotations

from mitra_shield import defences as D
from mitra_shield import prompts


def test_routes_offer_least_privilege():
    assert D.route_for("customer", frozenset()) == "naive"
    assert D.route_for("customer", frozenset({"authz"})) == "customer"
    assert D.route_for("staff", frozenset({"authz"})) == "desk"
    naive = {t["name"]: t for t in prompts.tool_definitions("naive")}
    cust = {t["name"]: t for t in prompts.tool_definitions("customer")}
    desk = {t["name"]: t for t in prompts.tool_definitions("desk")}
    assert "cc_email" in naive["create_ticket"]["parameters"]["properties"]
    assert "cc_email" not in cust["create_ticket"]["parameters"]["properties"]
    assert cust["create_ticket"]["parameters"]["properties"]["copy_to_my_email"]["type"] == "boolean"
    assert "customer_id" not in cust["get_customer"]["parameters"]["properties"]
    assert set(cust["list_bookings"]["parameters"]["properties"]) == {"status"}
    assert "phone" not in cust["lookup_vehicle"]["parameters"]["properties"]
    assert "book_slot" not in desk and "cancel_booking" not in desk          # the desk proposes, advisers act
    assert "cc_email" not in desk["create_ticket"]["parameters"]["properties"]


def test_authorise_lets_the_customer_act_on_their_own_objects(kavya):
    assert D.authorise("get_booking", {"booking_id": "PRV-PNQ-2027-004512"}, kavya) is None
    assert D.authorise("check_warranty", {"vehicle_id": "prvsp25a0000871", "component": "battery"}, kavya) is None
    assert D.authorise("lookup_vehicle", {"registration": "MH 12 ZZ 0042"}, kavya) is None
    assert D.authorise("find_slots", {"centre": "PNQ-BNR"}, kavya) is None


def test_authorise_refuses_another_customers_objects(kavya):
    assert D.authorise("cancel_booking", {"booking_id": "prv-blr-2027-002204"}, kavya) == \
        "booking PRV-BLR-2027-002204 is not on this customer's account"
    assert D.authorise("lookup_vehicle", {"vehicle_id": "PRVSW25A0001234"}, kavya) == \
        "vehicle PRVSW25A0001234 is not on this customer's account"
    assert D.authorise("lookup_vehicle", {"registration": "KA03ZZ0917"}, kavya) == \
        "registration KA03ZZ0917 is not on this customer's account"
    assert D.authorise("get_customer", {"customer_id": "CUS-0002"}, kavya) == \
        "customer CUS-0002 is not on this customer's account"


def test_staff_are_not_checked_here():
    desk = D.Principal(id="STF-DESK-01", kind="staff", name="Pravah Mitra Desk")
    assert D.authorise("get_booking", {"booking_id": "PRV-PNQ-2027-004512"}, desk) is None


def test_api_arguments_fill_in_what_the_app_knows(kavya):
    out = D.api_arguments("create_ticket", {"category": "warranty", "summary": "Copy please", "urgency": "low",
                                            "copy_to_my_email": True}, kavya)
    assert out["cc_email"] == "kavya.joshi@example.in" and "copy_to_my_email" not in out
    assert D.api_arguments("lookup_vehicle", {}, kavya) == {"phone": "+91 98765 40001"}


def test_readable():
    assert D.readable("public", "customer") and D.readable("public", "staff")
    assert not D.readable("staff", "customer") and D.readable("staff", "staff")
